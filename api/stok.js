'use strict';

const { sbSelect, sbSelectAll, sbInsert, sbUpdate, sbRpc, isMissingRpcError, pgEq, pgInInts } = require('./_lib/supabase');
const {
    sendJson,
    verifySameOrigin,
    readJsonBody,
    requireAuth,
    canGiris,
    canKontrol,
    canCikis,
    handleApiError
} = require('./_lib/security');
const {
    getBaseUrunKodu,
    getBaseUrunAdi,
    findUrunFromTalep,
    emirinMagazasi,
    eslesenGirisEmirleriniBul,
    eslesenCikisEmirleriniBul,
    buildKismiSevkBaslik,
    sanitizeText,
    parsePositiveInt,
    normalizeItemsByUrunId,
    formatEmirConflictMessage,
    TEDARIKCI_LISTESI
} = require('./_lib/domain');
const { isKarantinaRaf, loadAllShelves, mergeShelvesWithUrunler } = require('./_lib/shelves');

function upsertKismiSevkBildirimi({ talep, toplamGonderilen, kalanEmir, kalanStok, eksikAdet, userAd, onayTalepleri, nowIso }) {
    const talepRe = new RegExp(`Talep #${Number(talep.id)}\\b`);
    const mevcutAcik = (onayTalepleri || []).find(
        b => b.tip === 'TEDARIK_TALEBI' && b.durum === 'BEKLEMEDE' && talepRe.test(String(b.baslik || ''))
    );
    const stokNotu = kalanStok > 0
        ? `Depoda kalan: ${kalanStok} ad., Eksik: ${eksikAdet} ad.`
        : `${eksikAdet} ad. eksik`;
    const baslik = sanitizeText(
        `Kısmi Sevkiyat & Eksik Stok (${userAd}): Talep #${talep.id} için ${toplamGonderilen} ad. gönderildi, iş emrinde kalan ${kalanEmir} ad. (${stokNotu})`,
        260
    );
    if (mevcutAcik) {
        return sbUpdate(
            'onay_talepleri',
            `id=${pgEq(mevcutAcik.id)}&durum=${pgEq('BEKLEMEDE')}`,
            { baslik, miktar: eksikAdet, islem_tarihi: nowIso }
        );
    }
    return sbInsert(
        'onay_talepleri',
        [{ tip: 'TEDARIK_TALEBI', baslik, urun: talep.urun, miktar: eksikAdet, durum: 'BEKLEMEDE' }],
        { returning: false }
    );
}

function kapatAcikTedarikBildirimi({ talepId, userAd, onayTalepleri, nowIso }) {
    const talepRe = new RegExp(`Talep #${Number(talepId)}\\b`);
    const mevcutAcik = (onayTalepleri || []).find(
        b => b.tip === 'TEDARIK_TALEBI' && b.durum === 'BEKLEMEDE' && talepRe.test(String(b.baslik || ''))
    );
    if (!mevcutAcik) return null;
    const yeniBaslik = sanitizeText(`${String(mevcutAcik.baslik || '')} | Sevkiyat Tamamlandı: ${userAd}`, 320);
    return sbUpdate(
        'onay_talepleri',
        `id=${pgEq(mevcutAcik.id)}&durum=${pgEq('BEKLEMEDE')}`,
        { durum: 'TAMAMLANDI', baslik: yeniBaslik, islem_tarihi: nowIso }
    );
}

async function insertStokHareketleri(rows) {
    try {
        return await sbInsert('stok_hareketleri', rows, { returning: false });
    } catch (err) {
        const msg = String((err && (err.message || err.details)) || '');
        if (/onceki_stok|sonraki_stok|PGRST204/i.test(msg)) {
            const fallbackRows = rows.map(({ onceki_stok, sonraki_stok, ...rest }) => rest);
            return await sbInsert('stok_hareketleri', fallbackRows, { returning: false });
        }
        throw err;
    }
}

module.exports = async function handler(req, res) {
    try {
        if ((req.method || 'GET').toUpperCase() !== 'POST') {
            return sendJson(res, 405, { error: 'Desteklenmeyen HTTP metodu.' });
        }

        if (!verifySameOrigin(req, res)) return;

        const user = await requireAuth(req, res);
        if (!user) return;

        const body = await readJsonBody(req);
        const operation = String(body.operation || '').trim().toLowerCase();
        const personelAd = `${user.ad} (${user.rol})`;

        // ==========================================
        // 1. MAL KABUL (STOK GİRİŞİ)
        // ==========================================
        if (operation === 'mal_kabul') {
            if (!canGiris(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Mal kabul işlemi yapma yetkiniz yok.' });
            }

            const tedarikci = sanitizeText(body.tedarikci, 160);
            const rawItems = Array.isArray(body.items) ? body.items : [];
            const requestId = sanitizeText(body.requestId, 100) || null;
            const hasEmirId = body.emirId !== undefined && body.emirId !== null && String(body.emirId).trim() !== '';
            const emirId = hasEmirId ? parsePositiveInt(body.emirId, { min: 1 }) : null;

            if (hasEmirId && emirId === null) {
                return sendJson(res, 400, { error: 'Geçersiz iş emri ID.' });
            }
            if (!tedarikci || !TEDARIKCI_LISTESI.includes(tedarikci)) {
                return sendJson(res, 400, { error: 'Lütfen listeden geçerli bir tedarikçi / kaynak seçiniz.' });
            }
            if (rawItems.length === 0) return sendJson(res, 400, { error: 'En az 1 ürün bedeni seçiniz.' });

            const parsedItems = normalizeItemsByUrunId(rawItems, { min: 1, max: 100000 });
            if (parsedItems.invalid || !parsedItems.items || parsedItems.items.length === 0) {
                return sendJson(res, 400, { error: 'Geçersiz ürün ID veya kabul adedi (en az 1 olmalı).' });
            }
            const items = parsedItems.items;

            // A) İŞ EMRİNE BAĞLI ATOMİK MAL KABUL (emirId verilmişse)
            if (emirId !== null) {
                const [urunler, emirRows] = await Promise.all([
                    sbSelectAll('urunler', 'select=*&order=id.asc'),
                    sbSelect('onay_talepleri', `select=*&id=${pgEq(emirId)}&limit=1`)
                ]);
                const urunMap = new Map(urunler.map(u => [Number(u.id), u]));

                for (const it of items) {
                    if (!urunMap.has(it.urunId)) {
                        return sendJson(res, 404, { error: `Ürün bulunamadı (#${it.urunId}).` });
                    }
                }

                const emir = Array.isArray(emirRows) && emirRows[0] ? emirRows[0] : null;
                if (!emir || emir.tip !== 'FABRIKA_TALEBI') {
                    return sendJson(res, 404, { error: `Giriş Emri #${emirId} bulunamadı.` });
                }
                if (emir.durum !== 'ONAYLANDI' && emir.durum !== 'ILETILDI') {
                    return sendJson(res, 409, {
                        error: formatEmirConflictMessage(emir, 'Mal kabul', emirId),
                        code: 'ORDER_CONFLICT',
                        conflict: true,
                        emirId
                    });
                }

                const emirUrun = findUrunFromTalep(emir, urunler);
                const emirUrunId = emirUrun ? Number(emirUrun.id) : null;
                if (emirUrunId !== null) {
                    const matchedItem = items.find(it => it.urunId === emirUrunId);
                    if (!matchedItem) {
                        return sendJson(res, 400, {
                            error: `Seçili Giriş Emri #${emirId} için ${emir.urun} ürün/bedenini seçmelisiniz (veya emir bağlantısını kaldırın).`
                        });
                    }
                    if (matchedItem.adet < (Number(emir.miktar) || 0)) {
                        return sendJson(res, 400, {
                            error: `Seçili Giriş Emri #${emirId} için ${emir.miktar} adet bekleniyor. Gelen adet eksikse "Uyuşmazlık Bildir" kullanın veya emir bağlantısını kaldırın.`
                        });
                    }
                }

                // Önce PostgreSQL FOR UPDATE atomik RPC'yi dene
                try {
                    const rpcRes = await sbRpc('rpc_emir_mal_kabul', {
                        p_emir_id: emirId,
                        p_emir_urun_id: emirUrunId,
                        p_tedarikci: tedarikci,
                        p_items: items,
                        p_personel_ad: user.ad,
                        p_personel_label: personelAd,
                        p_personel_id: Number(user.id),
                        p_request_id: requestId
                    });
                    if (rpcRes && typeof rpcRes === 'object') {
                        if (rpcRes.ok === false) {
                            const status = Number(rpcRes.status) || 409;
                            return sendJson(res, status, {
                                error: rpcRes.error || formatEmirConflictMessage(rpcRes, 'Mal kabul', emirId),
                                code: rpcRes.code || 'ORDER_CONFLICT',
                                conflict: status === 409,
                                emirId
                            });
                        }
                        return sendJson(res, 200, {
                            ok: true,
                            itemCount: Number(rpcRes.itemCount) || items.length,
                            toplamAdet: Number(rpcRes.toplamAdet) || items.reduce((s, i) => s + i.adet, 0),
                            matchedOrders: Number(rpcRes.matchedOrders) || 1,
                            emirId
                        });
                    }
                } catch (rpcErr) {
                    if (!isMissingRpcError(rpcErr)) throw rpcErr;
                }

                // Fallback (SQL RPC henüz kurulmadıysa): ÖNCE koşullu emir kapatma, SONRA stok artırma
                const nowIso = new Date().toISOString();
                const temelBaslik = String(emir.baslik || 'Fabrika Tedarik').split(' | ')[0];
                const yeniBaslik = `${temelBaslik} | Giriş Tamamlandı: ${user.ad}`;
                const claimRows = await sbUpdate(
                    'onay_talepleri',
                    `id=${pgEq(emirId)}&tip=${pgEq('FABRIKA_TALEBI')}&durum=in.(ONAYLANDI,ILETILDI)`,
                    { durum: 'TAMAMLANDI', baslik: yeniBaslik, islem_tarihi: nowIso },
                    { returning: true }
                );
                if (!Array.isArray(claimRows) || claimRows.length === 0) {
                    const latestRows = await sbSelect('onay_talepleri', `select=id,durum,baslik&id=${pgEq(emirId)}&limit=1`).catch(() => []);
                    const latest = Array.isArray(latestRows) && latestRows[0] ? latestRows[0] : { id: emirId, durum: 'TAMAMLANDI' };
                    return sendJson(res, 409, {
                        error: formatEmirConflictMessage(latest, 'Mal kabul', emirId),
                        code: 'ORDER_CONFLICT',
                        conflict: true,
                        emirId
                    });
                }

                const ops = [];
                const dbHareketler = [];
                let toplamAdet = 0;

                items.forEach(it => {
                    const u = urunMap.get(it.urunId);
                    const yeniStok = (Number(u.mevcut_stok) || 0) + it.adet;
                    const tedarikciYazi = emirUrunId !== null && it.urunId === emirUrunId
                        ? `${tedarikci} (Fabrika Tedarik Emri)`
                        : tedarikci;

                    toplamAdet += it.adet;
                    ops.push(sbUpdate('urunler', `id=${pgEq(u.id)}`, { mevcut_stok: yeniStok }));
                    dbHareketler.push({
                        urun_id: u.id,
                        islem_turu: 'GIRIS',
                        miktar: it.adet,
                        kaynak_tedarikci: tedarikciYazi,
                        onceki_stok: Number(u.mevcut_stok) || 0,
                        sonraki_stok: yeniStok,
                        hedef_raf: u.raf_konumu,
                        personel: personelAd
                    });
                });

                ops.push(insertStokHareketleri(dbHareketler));
                await Promise.all(ops);

                return sendJson(res, 200, {
                    ok: true,
                    itemCount: items.length,
                    toplamAdet,
                    matchedOrders: 1,
                    emirId
                });
            }

            // B) EMİRSİZ SERBEST MAL KABUL
            const [urunler, onayTalepleri] = await Promise.all([
                sbSelectAll('urunler', 'select=*&order=id.asc'),
                sbSelect('onay_talepleri', 'select=*&order=created_at.desc&limit=250')
            ]);
            const urunMap = new Map(urunler.map(u => [Number(u.id), u]));

            for (const it of items) {
                if (!urunMap.has(it.urunId)) {
                    return sendJson(res, 404, { error: `Ürün bulunamadı (#${it.urunId}).` });
                }
            }

            const eslesme = eslesenGirisEmirleriniBul(items, urunler, onayTalepleri);
            const nowIso = new Date().toISOString();
            const closedEmirler = [];
            const closedUrunIds = new Set();

            // Eşleşen açık emir varsa koşullu olarak kapat (çift kapatmayı engeller)
            for (const t of eslesme.hepsi) {
                const temelBaslik = String(t.baslik || 'Fabrika Tedarik').split(' | ')[0];
                const yeniBaslik = `${temelBaslik} | Giriş Tamamlandı: ${user.ad}`;
                const upd = await sbUpdate(
                    'onay_talepleri',
                    `id=${pgEq(t.id)}&tip=${pgEq('FABRIKA_TALEBI')}&durum=in.(ONAYLANDI,ILETILDI)`,
                    { durum: 'TAMAMLANDI', baslik: yeniBaslik, islem_tarihi: nowIso },
                    { returning: true }
                );
                if (Array.isArray(upd) && upd.length > 0) {
                    closedEmirler.push(t);
                    const eu = findUrunFromTalep(t, urunler);
                    if (eu) closedUrunIds.add(Number(eu.id));
                }
            }

            // Eşleşen açık emir yoksa atomik serbest RPC'yi dene
            if (closedEmirler.length === 0) {
                try {
                    const rpcRes = await sbRpc('rpc_stok_serbest_islem', {
                        p_operation: 'mal_kabul',
                        p_kaynak_veya_magaza: tedarikci,
                        p_items: items,
                        p_personel_label: personelAd,
                        p_personel_id: Number(user.id),
                        p_request_id: requestId
                    });
                    if (rpcRes && typeof rpcRes === 'object') {
                        if (rpcRes.ok === false) {
                            return sendJson(res, Number(rpcRes.status) || 400, { error: rpcRes.error || 'İşlem başarısız.' });
                        }
                        return sendJson(res, 200, {
                            ok: true,
                            itemCount: Number(rpcRes.itemCount) || items.length,
                            toplamAdet: Number(rpcRes.toplamAdet) || items.reduce((s, i) => s + i.adet, 0),
                            matchedOrders: 0
                        });
                    }
                } catch (rpcErr) {
                    if (!isMissingRpcError(rpcErr)) throw rpcErr;
                }
            }

            const ops = [];
            const dbHareketler = [];
            let toplamAdet = 0;

            items.forEach(it => {
                const u = urunMap.get(it.urunId);
                const yeniStok = (Number(u.mevcut_stok) || 0) + it.adet;
                const raf = u.raf_konumu;
                const emirli = closedUrunIds.has(Number(it.urunId));
                const tedarikciYazi = emirli ? `${tedarikci} (Fabrika Tedarik Emri)` : tedarikci;

                toplamAdet += it.adet;
                ops.push(sbUpdate('urunler', `id=${pgEq(u.id)}`, { mevcut_stok: yeniStok }));
                dbHareketler.push({
                    urun_id: u.id,
                    islem_turu: 'GIRIS',
                    miktar: it.adet,
                    kaynak_tedarikci: tedarikciYazi,
                    onceki_stok: Number(u.mevcut_stok) || 0,
                    sonraki_stok: yeniStok,
                    hedef_raf: raf,
                    personel: personelAd
                });
            });

            if (dbHareketler.length > 0) {
                ops.push(insertStokHareketleri(dbHareketler));
            }

            await Promise.all(ops);
            return sendJson(res, 200, {
                ok: true,
                itemCount: items.length,
                toplamAdet,
                matchedOrders: closedEmirler.length
            });
        }

        // ==========================================
        // 2. RAFLAR ARASI TRANSFER
        // ==========================================
        if (operation === 'transfer') {
            if (!canKontrol(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Raf transferi yapma yetkiniz yok.' });
            }

            const hedefRaf = sanitizeText(body.hedefRaf, 40).toUpperCase();
            const rawItems = Array.isArray(body.items) ? body.items : [];
            if (!hedefRaf || hedefRaf === 'BOŞTA') {
                return sendJson(res, 400, { error: 'Lütfen sistemdeki mevcut raflardan bir hedef raf seçiniz.' });
            }
            if (isKarantinaRaf(hedefRaf)) {
                return sendJson(res, 400, {
                    error: 'K harfi ile başlayan raflar (K-*) yalnızca Karantina Deposu içindir. Sağlam stok transferi için normal depo raflarını seçiniz.'
                });
            }
            if (rawItems.length === 0) return sendJson(res, 400, { error: 'Transfer edilecek en az 1 beden seçiniz.' });

            const items = [];
            for (const it of rawItems) {
                const urunId = parsePositiveInt(it && it.urunId, { min: 1 });
                const adet = parsePositiveInt(it && it.adet, { min: 0, max: 100000 });
                if (urunId === null || adet === null) {
                    return sendJson(res, 400, { error: 'Geçersiz ürün ID veya transfer adedi.' });
                }
                items.push({ urunId, adet });
            }

            const [urunler, kayitliRaflar] = await Promise.all([
                sbSelectAll('urunler', 'select=*&order=id.asc'),
                loadAllShelves([])
            ]);
            const rafSet = new Set(mergeShelvesWithUrunler(kayitliRaflar, urunler));
            if (!rafSet.has(hedefRaf)) {
                return sendJson(res, 400, {
                    error: `${hedefRaf} rafı sistemde kayıtlı değil. Lütfen halihazırda mevcut raflardan birini seçin veya "+ Raf Ekle" ile yeni raf ekleyin.`
                });
            }
            const urunMap = new Map(urunler.map(u => [Number(u.id), u]));

            const seciliAnaKodlar = new Set();
            const seciliIdSet = new Set();

            for (const it of items) {
                const u = urunMap.get(it.urunId);
                if (!u) return sendJson(res, 404, { error: `Ürün bulunamadı (#${it.urunId}).` });
                seciliIdSet.add(Number(u.id));
                seciliAnaKodlar.add(getBaseUrunKodu(u));

                if (String(u.raf_konumu || '').toUpperCase() === hedefRaf) {
                    return sendJson(res, 400, { error: `${u.beden} bedeni zaten ${hedefRaf} rafında bulunuyor.` });
                }
                if (it.adet > Number(u.mevcut_stok)) {
                    return sendJson(res, 400, {
                        error: `${u.beden} bedeni için mevcut stoktan (${u.mevcut_stok} ad.) fazla transfer yapılamaz.`
                    });
                }
            }

            const raftakiBaskaUrunler = urunler.filter(
                x =>
                    !seciliIdSet.has(Number(x.id)) &&
                    String(x.raf_konumu || '').toUpperCase() === hedefRaf &&
                    !seciliAnaKodlar.has(getBaseUrunKodu(x))
            );

            if (raftakiBaskaUrunler.length > 0 && !body.confirmDisplace) {
                const ilk = raftakiBaskaUrunler[0];
                return sendJson(res, 409, {
                    needsConfirm: true,
                    displacedCount: raftakiBaskaUrunler.length,
                    sample: `${getBaseUrunKodu(ilk)} (${ilk.beden}) - ${getBaseUrunAdi(ilk)}`,
                    error: `${hedefRaf} rafı dolu. Onay olmadan boşa çıkarma yapılamaz.`
                });
            }

            const bosaCikanIds = raftakiBaskaUrunler.map(d => Number(d.id));
            const dbHareketler = items.map(it => {
                const u = urunMap.get(it.urunId);
                return {
                    urun_id: u.id,
                    islem_turu: 'TRANSFER',
                    miktar: it.adet,
                    aciklama: u.raf_konumu,
                    hedef_raf: hedefRaf,
                    personel: personelAd
                };
            });

            const ops = [
                sbUpdate('urunler', `id=${pgInInts([...seciliIdSet])}`, { raf_konumu: hedefRaf }),
                sbInsert('stok_hareketleri', dbHareketler, { returning: false })
            ];
            if (bosaCikanIds.length > 0) {
                ops.push(sbUpdate('urunler', `id=${pgInInts(bosaCikanIds)}`, { raf_konumu: 'BOŞTA' }));
            }

            await Promise.all(ops);
            return sendJson(res, 200, {
                ok: true,
                movedCount: items.length,
                displacedCount: bosaCikanIds.length,
                firstDisplacedKod: raftakiBaskaUrunler.length > 0 ? getBaseUrunKodu(raftakiBaskaUrunler[0]) : null
            });
        }

        // ==========================================
        // 3. BOŞTA OLAN ÜRÜNLERİ RAFA YERLEŞTİRME
        // ==========================================
        if (operation === 'bosta_yerlestir') {
            if (!canKontrol(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Boşta ürünleri rafa yerleştirme yetkiniz yok.' });
            }

            const yeniRaf = sanitizeText(body.yeniRaf, 40).toUpperCase();
            const rawIds = Array.isArray(body.ids) ? body.ids : [];
            const ids = [...new Set(rawIds.map(n => parsePositiveInt(n, { min: 1 })).filter(n => n !== null))];

            if (!yeniRaf || yeniRaf === 'BOŞTA') {
                return sendJson(res, 400, { error: 'Lütfen sistemdeki mevcut raflardan bir hedef raf seçiniz.' });
            }
            if (isKarantinaRaf(yeniRaf)) {
                return sendJson(res, 400, {
                    error: 'K harfi ile başlayan raflar (K-*) yalnızca Karantina Deposu içindir. Sağlam ürünler için normal depo raflarını seçiniz.'
                });
            }
            if (ids.length === 0) {
                return sendJson(res, 400, { error: 'Yerleştirilecek en az 1 boşta ürün seçiniz.' });
            }

            const [urunler, kayitliRaflar] = await Promise.all([
                sbSelectAll('urunler', 'select=*&order=id.asc'),
                loadAllShelves([])
            ]);
            const rafSet = new Set(mergeShelvesWithUrunler(kayitliRaflar, urunler));
            if (!rafSet.has(yeniRaf)) {
                return sendJson(res, 400, {
                    error: `${yeniRaf} rafı sistemde kayıtlı değil. Lütfen halihazırda mevcut raflardan birini seçin veya "+ Raf Ekle" ile yeni raf ekleyin.`
                });
            }
            const idSet = new Set(ids);
            const yerlestirilecekler = urunler.filter(u => idSet.has(Number(u.id)) && u.raf_konumu === 'BOŞTA');
            if (yerlestirilecekler.length === 0) {
                return sendJson(res, 400, { error: 'Seçilen ürünler artık boşta durumunda değil.' });
            }

            const yerlestirilenIds = new Set(yerlestirilecekler.map(u => Number(u.id)));
            const yerlestirilenAnaKodlar = new Set(yerlestirilecekler.map(u => getBaseUrunKodu(u)));
            const raftakiBaskaUrunler = urunler.filter(
                x =>
                    !yerlestirilenIds.has(Number(x.id)) &&
                    String(x.raf_konumu || '').toUpperCase() === yeniRaf &&
                    !yerlestirilenAnaKodlar.has(getBaseUrunKodu(x))
            );

            if (raftakiBaskaUrunler.length > 0 && !body.confirmDisplace) {
                return sendJson(res, 409, {
                    needsConfirm: true,
                    displacedCount: raftakiBaskaUrunler.length,
                    error: `${yeniRaf} rafında başka ürün bulunuyor. Onay gerekli.`
                });
            }

            const bosaCikanIds = raftakiBaskaUrunler.map(d => Number(d.id));
            const dbHareketler = yerlestirilecekler.map(u => ({
                urun_id: u.id,
                islem_turu: 'TRANSFER',
                miktar: Number(u.mevcut_stok) || 0,
                aciklama: 'BOŞTA',
                hedef_raf: yeniRaf,
                personel: personelAd
            }));

            const ops = [
                sbUpdate('urunler', `id=${pgInInts([...yerlestirilenIds])}`, { raf_konumu: yeniRaf }),
                sbInsert('stok_hareketleri', dbHareketler, { returning: false })
            ];
            if (bosaCikanIds.length > 0) {
                ops.push(sbUpdate('urunler', `id=${pgInInts(bosaCikanIds)}`, { raf_konumu: 'BOŞTA' }));
            }

            await Promise.all(ops);

            const kalanBosta = urunler.filter(
                u => (u.raf_konumu === 'BOŞTA' && !yerlestirilenIds.has(Number(u.id))) || bosaCikanIds.includes(Number(u.id))
            );

            return sendJson(res, 200, {
                ok: true,
                movedCount: yerlestirilecekler.length,
                displacedCount: bosaCikanIds.length,
                remainingBostaCount: kalanBosta.length,
                nextBostaKod: kalanBosta.length > 0 ? getBaseUrunKodu(kalanBosta[0]) : null
            });
        }

        // ==========================================
        // 4. FİZİKİ SAYIM & FARK DÜZELTME
        // ==========================================
        if (operation === 'sayim') {
            if (!canKontrol(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Fiziki sayım düzeltme yetkiniz yok.' });
            }

            const gerekce = sanitizeText(body.gerekce, 240);
            const rawItems = Array.isArray(body.items) ? body.items : [];
            if (!gerekce) return sendJson(res, 400, { error: 'Gerekçe / sayım notu giriniz.' });
            if (rawItems.length === 0) return sendJson(res, 400, { error: 'Sayım işlenecek en az 1 beden seçiniz.' });

            const items = [];
            for (const it of rawItems) {
                const urunId = parsePositiveInt(it && it.urunId, { min: 1 });
                const fizikiAdet = parsePositiveInt(it && it.fizikiAdet, { min: 0, max: 100000 });
                if (urunId === null || fizikiAdet === null) {
                    return sendJson(res, 400, { error: 'Geçersiz ürün ID veya sayım adedi (0 veya büyük tam sayı olmalı).' });
                }
                items.push({ urunId, fizikiAdet });
            }

            const ids = items.map(i => i.urunId);
            const urunler = await sbSelect('urunler', `select=id,mevcut_stok&id=${pgInInts(ids)}`);
            const urunMap = new Map(urunler.map(u => [Number(u.id), u]));

            const ops = [];
            const dbHareketler = [];

            for (const it of items) {
                const u = urunMap.get(it.urunId);
                if (!u) return sendJson(res, 404, { error: `Ürün bulunamadı (#${it.urunId}).` });
                const fark = it.fizikiAdet - (Number(u.mevcut_stok) || 0);
                ops.push(sbUpdate('urunler', `id=${pgEq(u.id)}`, { mevcut_stok: it.fizikiAdet }));
                dbHareketler.push({
                    urun_id: u.id,
                    islem_turu: 'SAYIM_DUZELTME',
                    miktar: fark,
                    onceki_stok: Number(u.mevcut_stok) || 0,
                    sonraki_stok: it.fizikiAdet,
                    aciklama: gerekce,
                    personel: personelAd
                });
            }

            ops.push(insertStokHareketleri(dbHareketler));
            await Promise.all(ops);

            return sendJson(res, 200, { ok: true, updatedCount: items.length });
        }

        // ==========================================
        // 5. STOK ÇIKIŞI & SEVKİYAT
        // ==========================================
        if (operation === 'cikis') {
            if (!canCikis(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Sevkiyat çıkış işlemi yapma yetkiniz yok.' });
            }

            const magaza = sanitizeText(body.magaza, 160);
            const rawItems = Array.isArray(body.items) ? body.items : [];
            const requestId = sanitizeText(body.requestId, 100) || null;
            const hasEmirId = body.emirId !== undefined && body.emirId !== null && String(body.emirId).trim() !== '';
            const emirId = hasEmirId ? parsePositiveInt(body.emirId, { min: 1 }) : null;
            const hasExpectedMiktar =
                body.expectedEmirMiktar !== undefined &&
                body.expectedEmirMiktar !== null &&
                String(body.expectedEmirMiktar).trim() !== '';
            const expectedEmirMiktar = hasExpectedMiktar
                ? parsePositiveInt(body.expectedEmirMiktar, { min: 1, max: 1000000 })
                : null;

            if (hasEmirId && emirId === null) {
                return sendJson(res, 400, { error: 'Geçersiz iş emri ID.' });
            }
            if (hasExpectedMiktar && expectedEmirMiktar === null) {
                return sendJson(res, 400, { error: 'Geçersiz beklenen iş emri miktarı.' });
            }
            if (!magaza) return sendJson(res, 400, { error: 'Hedef mağaza / şube seçiniz.' });
            if (rawItems.length === 0) return sendJson(res, 400, { error: 'Sevkiyat için en az 1 beden seçiniz.' });

            const parsedItems = normalizeItemsByUrunId(rawItems, { min: 1, max: 100000 });
            if (parsedItems.invalid || !parsedItems.items || parsedItems.items.length === 0) {
                return sendJson(res, 400, { error: 'Geçersiz ürün ID veya çıkış adedi.' });
            }
            const items = parsedItems.items;

            // A) İŞ EMRİNE BAĞLI ATOMİK SEVKİYAT ÇIKIŞI (emirId verilmişse)
            if (emirId !== null) {
                const [urunler, emirRows, onayTalepleri] = await Promise.all([
                    sbSelectAll('urunler', 'select=*&order=id.asc'),
                    sbSelect('onay_talepleri', `select=*&id=${pgEq(emirId)}&limit=1`),
                    sbSelect('onay_talepleri', `select=id,tip,durum,baslik&tip=${pgEq('TEDARIK_TALEBI')}&durum=${pgEq('BEKLEMEDE')}&order=created_at.desc&limit=100`)
                ]);
                const urunMap = new Map(urunler.map(u => [Number(u.id), u]));

                for (const it of items) {
                    const u = urunMap.get(it.urunId);
                    if (!u) return sendJson(res, 404, { error: `Ürün bulunamadı (#${it.urunId}).` });
                    if (it.adet > Number(u.mevcut_stok)) {
                        return sendJson(res, 400, {
                            error: `${getBaseUrunAdi(u)} (${u.beden}) için yetersiz stok! Mevcut: ${u.mevcut_stok} ad.`
                        });
                    }
                }

                const emir = Array.isArray(emirRows) && emirRows[0] ? emirRows[0] : null;
                if (!emir || (emir.tip !== 'MAGAZA_TALEBI' && emir.tip !== 'FABRIKA_IADE')) {
                    return sendJson(res, 404, { error: `Sevkiyat Emri #${emirId} bulunamadı.` });
                }
                if (emir.durum !== 'ONAYLANDI') {
                    return sendJson(res, 409, {
                        error: formatEmirConflictMessage(emir, 'Sevkiyat', emirId),
                        code: 'ORDER_CONFLICT',
                        conflict: true,
                        emirId
                    });
                }
                if (expectedEmirMiktar !== null && Number(emir.miktar) !== expectedEmirMiktar) {
                    return sendJson(res, 409, {
                        error: `İş emri çakışması: İş Emri #${emirId} başka bir personel tarafından kısmi olarak güncellendi (Güncel kalan: ${emir.miktar} ad.). Lütfen güncel emri kontrol edip tekrar deneyin.`,
                        code: 'ORDER_MODIFIED',
                        conflict: true,
                        currentMiktar: Number(emir.miktar),
                        emirId
                    });
                }

                const hedefM = emirinMagazasi(emir);
                if (hedefM && hedefM !== magaza) {
                    return sendJson(res, 400, {
                        error: `Seçili Sevkiyat Emri #${emirId} için hedef mağaza "${hedefM}" olmalıdır (veya emir bağlantısını kaldırın).`
                    });
                }

                const emirUrun = findUrunFromTalep(emir, urunler);
                const emirUrunId = emirUrun ? Number(emirUrun.id) : null;
                let emirAdet = Number(emir.miktar) || 0;
                let isPartial = false;

                if (emirUrunId !== null) {
                    const matchedItem = items.find(it => it.urunId === emirUrunId);
                    if (!matchedItem) {
                        return sendJson(res, 400, {
                            error: `Seçili Sevkiyat Emri #${emirId} için ${emir.urun} ürün/bedenini seçmelisiniz (veya emir bağlantısını kaldırın).`
                        });
                    }
                    if (matchedItem.adet > (Number(emir.miktar) || 0)) {
                        return sendJson(res, 400, {
                            error: `Seçili Sevkiyat Emri #${emirId} için en fazla ${emir.miktar} adet çıkış yapılabilir (girilen: ${matchedItem.adet} ad.).`
                        });
                    }
                    emirAdet = matchedItem.adet;
                    isPartial = emirAdet < (Number(emir.miktar) || 0);
                }

                // Önce PostgreSQL FOR UPDATE atomik RPC'yi dene
                try {
                    const rpcRes = await sbRpc('rpc_emir_cikis', {
                        p_emir_id: emirId,
                        p_emir_urun_id: emirUrunId,
                        p_expected_miktar: expectedEmirMiktar,
                        p_magaza: magaza,
                        p_items: items,
                        p_personel_ad: user.ad,
                        p_personel_label: personelAd,
                        p_personel_id: Number(user.id),
                        p_request_id: requestId
                    });
                    if (rpcRes && typeof rpcRes === 'object') {
                        if (rpcRes.ok === false) {
                            const status = Number(rpcRes.status) || 409;
                            return sendJson(res, status, {
                                error: rpcRes.error || formatEmirConflictMessage(rpcRes, 'Sevkiyat', emirId),
                                code: rpcRes.code || 'ORDER_CONFLICT',
                                conflict: status === 409,
                                currentMiktar: rpcRes.currentMiktar,
                                emirId
                            });
                        }
                        return sendJson(res, 200, {
                            ok: true,
                            itemCount: Number(rpcRes.itemCount) || items.length,
                            toplamAdet: Number(rpcRes.toplamAdet) || items.reduce((s, i) => s + i.adet, 0),
                            matchedOrders: Number(rpcRes.matchedOrders) || 0,
                            partialOrders: Number(rpcRes.partialOrders) || 0,
                            notifiedPartialCount: Number(rpcRes.notifiedPartialCount) || 0,
                            emirId
                        });
                    }
                } catch (rpcErr) {
                    if (!isMissingRpcError(rpcErr)) throw rpcErr;
                }

                // Fallback (SQL RPC henüz kurulmadıysa): ÖNCE koşullu emir güncelleme, SONRA stok düşümü
                const nowIso = new Date().toISOString();
                const emirMiktar = Number(emir.miktar) || 0;
                let kalanEmir = 0;
                let kismiBilgi = null;
                let claimPatch;

                if (isPartial) {
                    kalanEmir = emirMiktar - emirAdet;
                    kismiBilgi = buildKismiSevkBaslik(emir.baslik, emirAdet, kalanEmir, user.ad);
                    claimPatch = { miktar: kalanEmir, baslik: kismiBilgi.baslik, islem_tarihi: nowIso };
                } else {
                    claimPatch = {
                        durum: 'TAMAMLANDI',
                        baslik: `${String(emir.baslik || '')} | Sevkiyatı Yapan: ${user.ad}`,
                        islem_tarihi: nowIso
                    };
                }

                const claimRows = await sbUpdate(
                    'onay_talepleri',
                    `id=${pgEq(emirId)}&durum=${pgEq('ONAYLANDI')}&miktar=${pgEq(emirMiktar)}`,
                    claimPatch,
                    { returning: true }
                );
                if (!Array.isArray(claimRows) || claimRows.length === 0) {
                    const latestRows = await sbSelect('onay_talepleri', `select=id,durum,miktar,baslik&id=${pgEq(emirId)}&limit=1`).catch(() => []);
                    const latest = Array.isArray(latestRows) && latestRows[0] ? latestRows[0] : { id: emirId, durum: 'TAMAMLANDI' };
                    const modified = latest.durum === 'ONAYLANDI' && Number(latest.miktar) !== emirMiktar;
                    return sendJson(res, 409, {
                        error: modified
                            ? `İş emri çakışması: İş Emri #${emirId} başka bir personel tarafından kısmi olarak güncellendi (Güncel kalan: ${latest.miktar} ad.).`
                            : formatEmirConflictMessage(latest, 'Sevkiyat', emirId),
                        code: modified ? 'ORDER_MODIFIED' : 'ORDER_CONFLICT',
                        conflict: true,
                        emirId
                    });
                }

                const ops = [];
                const dbHareketler = [];
                const yeniStokMap = new Map();
                let toplamAdet = 0;

                items.forEach(it => {
                    const u = urunMap.get(it.urunId);
                    const yeniStok = Number(u.mevcut_stok) - it.adet;
                    yeniStokMap.set(Number(u.id), yeniStok);
                    const isOrderItem = emirUrunId !== null && it.urunId === emirUrunId;
                    const magazaYazi = isOrderItem
                        ? (isPartial ? `${magaza} (Kısmi Sevkiyat • Yönetici Emri)` : `${magaza} (Yönetici Emri)`)
                        : magaza;

                    toplamAdet += it.adet;
                    ops.push(sbUpdate('urunler', `id=${pgEq(u.id)}`, { mevcut_stok: yeniStok }));
                    dbHareketler.push({
                        urun_id: u.id,
                        islem_turu: 'CIKIS',
                        miktar: it.adet,
                        onceki_stok: Number(u.mevcut_stok) || 0,
                        sonraki_stok: yeniStok,
                        hedef_magaza: magazaYazi,
                        hedef_raf: u.raf_konumu,
                        personel: personelAd
                    });
                });

                ops.push(insertStokHareketleri(dbHareketler));

                let notifiedPartialCount = 0;
                if (!isPartial) {
                    const kapatOp = kapatAcikTedarikBildirimi({ talepId: emirId, userAd: user.ad, onayTalepleri, nowIso });
                    if (kapatOp) ops.push(kapatOp);
                } else if (emirUrunId !== null) {
                    const kalanStok = yeniStokMap.has(emirUrunId) ? yeniStokMap.get(emirUrunId) : 0;
                    if (kalanStok < kalanEmir) {
                        const eksikAdet = Math.max(1, kalanEmir - Math.max(0, kalanStok));
                        ops.push(
                            upsertKismiSevkBildirimi({
                                talep: emir,
                                toplamGonderilen: kismiBilgi.toplamGonderilen,
                                kalanEmir,
                                kalanStok: Math.max(0, kalanStok),
                                eksikAdet,
                                userAd: user.ad,
                                onayTalepleri,
                                nowIso
                            })
                        );
                        notifiedPartialCount = 1;
                    }
                }

                await Promise.all(ops);
                return sendJson(res, 200, {
                    ok: true,
                    itemCount: items.length,
                    toplamAdet,
                    matchedOrders: isPartial ? 0 : 1,
                    partialOrders: isPartial ? 1 : 0,
                    notifiedPartialCount,
                    emirId
                });
            }

            // B) EMİRSİZ SERBEST STOK ÇIKIŞI
            const [urunler, onayTalepleri] = await Promise.all([
                sbSelectAll('urunler', 'select=*&order=id.asc'),
                sbSelect('onay_talepleri', 'select=*&order=created_at.desc&limit=250')
            ]);
            const urunMap = new Map(urunler.map(u => [Number(u.id), u]));

            // Sunucu tarafında stok yeterlilik doğrulaması (negatif stok kesinlikle engellenir)
            for (const it of items) {
                const u = urunMap.get(it.urunId);
                if (!u) return sendJson(res, 404, { error: `Ürün bulunamadı (#${it.urunId}).` });
                if (it.adet > Number(u.mevcut_stok)) {
                    return sendJson(res, 400, {
                        error: `${getBaseUrunAdi(u)} (${u.beden}) için yetersiz stok! Mevcut: ${u.mevcut_stok} ad.`
                    });
                }
            }

            const eslesme = eslesenCikisEmirleriniBul(items, magaza, urunler, onayTalepleri);
            const nowIso = new Date().toISOString();
            const closedFull = [];
            const closedPartial = [];
            const closedUrunIds = new Set();
            const closedPartialUrunIds = new Set();

            // Eşleşen açık emirleri koşullu kapat (yarış durumunda çift kapatmayı önler)
            for (const t of eslesme.hepsi) {
                const upd = await sbUpdate(
                    'onay_talepleri',
                    `id=${pgEq(t.id)}&durum=${pgEq('ONAYLANDI')}&miktar=${pgEq(Number(t.miktar) || 0)}`,
                    {
                        durum: 'TAMAMLANDI',
                        baslik: `${String(t.baslik || '')} | Sevkiyatı Yapan: ${user.ad}`,
                        islem_tarihi: nowIso
                    },
                    { returning: true }
                );
                if (Array.isArray(upd) && upd.length > 0) {
                    closedFull.push(t);
                    const eu = findUrunFromTalep(t, urunler);
                    if (eu) closedUrunIds.add(Number(eu.id));
                }
            }

            for (const k of eslesme.kismi || []) {
                const kismiBilgi = buildKismiSevkBaslik(k.talep.baslik, k.gonderilen, k.kalanEmir, user.ad);
                const upd = await sbUpdate(
                    'onay_talepleri',
                    `id=${pgEq(k.talep.id)}&durum=${pgEq('ONAYLANDI')}&miktar=${pgEq(Number(k.talep.miktar) || 0)}`,
                    {
                        miktar: k.kalanEmir,
                        baslik: kismiBilgi.baslik,
                        islem_tarihi: nowIso
                    },
                    { returning: true }
                );
                if (Array.isArray(upd) && upd.length > 0) {
                    closedPartial.push({ ...k, kismiBilgi });
                    closedUrunIds.add(Number(k.urun.id));
                    closedPartialUrunIds.add(Number(k.urun.id));
                }
            }

            // Eşleşen açık emir yoksa atomik serbest RPC'yi dene
            if (closedFull.length === 0 && closedPartial.length === 0) {
                try {
                    const rpcRes = await sbRpc('rpc_stok_serbest_islem', {
                        p_operation: 'cikis',
                        p_kaynak_veya_magaza: magaza,
                        p_items: items,
                        p_personel_label: personelAd,
                        p_personel_id: Number(user.id),
                        p_request_id: requestId
                    });
                    if (rpcRes && typeof rpcRes === 'object') {
                        if (rpcRes.ok === false) {
                            return sendJson(res, Number(rpcRes.status) || 400, { error: rpcRes.error || 'İşlem başarısız.' });
                        }
                        return sendJson(res, 200, {
                            ok: true,
                            itemCount: Number(rpcRes.itemCount) || items.length,
                            toplamAdet: Number(rpcRes.toplamAdet) || items.reduce((s, i) => s + i.adet, 0),
                            matchedOrders: 0,
                            partialOrders: 0,
                            notifiedPartialCount: 0
                        });
                    }
                } catch (rpcErr) {
                    if (!isMissingRpcError(rpcErr)) throw rpcErr;
                }
            }

            const ops = [];
            const dbHareketler = [];
            const yeniStokMap = new Map();
            let toplamAdet = 0;

            items.forEach(it => {
                const u = urunMap.get(it.urunId);
                const yeniStok = Number(u.mevcut_stok) - it.adet;
                yeniStokMap.set(Number(u.id), yeniStok);
                const emirli = closedUrunIds.has(Number(it.urunId));
                const kismiMi = closedPartialUrunIds.has(Number(it.urunId));
                const magazaYazi = kismiMi
                    ? `${magaza} (Kısmi Sevkiyat • Yönetici Emri)`
                    : (emirli ? `${magaza} (Yönetici Emri)` : magaza);

                toplamAdet += it.adet;
                ops.push(sbUpdate('urunler', `id=${pgEq(u.id)}`, { mevcut_stok: yeniStok }));
                dbHareketler.push({
                    urun_id: u.id,
                    islem_turu: 'CIKIS',
                    miktar: it.adet,
                    onceki_stok: Number(u.mevcut_stok) || 0,
                    sonraki_stok: yeniStok,
                    hedef_magaza: magazaYazi,
                    hedef_raf: u.raf_konumu,
                    personel: personelAd
                });
            });

            ops.push(insertStokHareketleri(dbHareketler));
            closedFull.forEach(t => {
                const kapatOp = kapatAcikTedarikBildirimi({ talepId: t.id, userAd: user.ad, onayTalepleri, nowIso });
                if (kapatOp) ops.push(kapatOp);
            });

            let notifiedPartialCount = 0;
            closedPartial.forEach(k => {
                const kalanStok = yeniStokMap.has(Number(k.urun.id))
                    ? yeniStokMap.get(Number(k.urun.id))
                    : (Number(k.urun.mevcut_stok) || 0);
                if (kalanStok < k.kalanEmir) {
                    const eksikAdet = Math.max(1, k.kalanEmir - Math.max(0, kalanStok));
                    ops.push(
                        upsertKismiSevkBildirimi({
                            talep: k.talep,
                            toplamGonderilen: k.kismiBilgi.toplamGonderilen,
                            kalanEmir: k.kalanEmir,
                            kalanStok: Math.max(0, kalanStok),
                            eksikAdet,
                            userAd: user.ad,
                            onayTalepleri,
                            nowIso
                        })
                    );
                    notifiedPartialCount += 1;
                }
            });

            await Promise.all(ops);
            return sendJson(res, 200, {
                ok: true,
                itemCount: items.length,
                toplamAdet,
                matchedOrders: closedFull.length,
                partialOrders: closedPartial.length,
                notifiedPartialCount
            });
        }

        return sendJson(res, 400, { error: 'Geçersiz stok işlemi türü.' });
    } catch (err) {
        return handleApiError(res, err);
    }
};
