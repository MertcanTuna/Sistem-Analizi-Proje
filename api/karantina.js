'use strict';

const { sbSelect, sbSelectAll, sbInsert, sbUpdate, sbRpc, isMissingRpcError, pgEq } = require('./_lib/supabase');
const {
    sendJson,
    verifySameOrigin,
    readJsonBody,
    requireAuth,
    canGiris,
    canCikis,
    canManageOnay,
    handleApiError
} = require('./_lib/security');
const {
    getBaseUrunKodu,
    getBaseUrunAdi,
    formatUrunAdiWithBeden,
    findUrunFromTalep,
    sanitizeText,
    parsePositiveInt,
    normalizeItemsByUrunId,
    formatEmirConflictMessage
} = require('./_lib/domain');
const { isKarantinaRaf, loadKarantinaShelves } = require('./_lib/shelves');
const {
    KARANTINA_MAGAZALAR,
    ORNEK_MAGAZA_KUSURLARI,
    loadKarantinaKayitlari,
    insertOrMergeKarantinaKayitlari,
    decrementKarantinaKaydi,
    formatMagazaDefoluBaslik
} = require('./_lib/quarantine');

async function insertStokHareketleriSafe(rows) {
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
        const method = (req.method || 'GET').toUpperCase();
        if (method !== 'POST') {
            return sendJson(res, 405, { error: 'Desteklenmeyen HTTP metodu.' });
        }

        if (!verifySameOrigin(req, res)) return;

        const user = await requireAuth(req, res);
        if (!user) return;

        const body = await readJsonBody(req);
        const operation = String(body.operation || '').trim().toLowerCase();
        const personelAd = `${user.ad} (${user.rol})`;

        // =========================================================================
        // 1. MAĞAZA DEFOLU ÜRÜN & KUSUR BİLDİRİMİ (MAĞAZANIN KUSURU YAZDIĞI AKIŞ)
        // =========================================================================
        if (operation === 'magaza_bildirim') {
            if (!canGiris(user) && !canManageOnay(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Mağaza defolu ürün bildirimi kaydı oluşturma yetkiniz yok.' });
            }

            const urunler = await sbSelectAll('urunler', 'select=*&order=id.asc');
            if (!urunler.length) {
                return sendJson(res, 400, { error: 'Veritabanında tanımlı ürün bulunamadı.' });
            }

            if (body.simule === true) {
                const rastgeleUrun = urunler[Math.floor(Math.random() * urunler.length)];
                const magaza = KARANTINA_MAGAZALAR[Math.floor(Math.random() * KARANTINA_MAGAZALAR.length)];
                const kusur = ORNEK_MAGAZA_KUSURLARI[Math.floor(Math.random() * ORNEK_MAGAZA_KUSURLARI.length)];
                const miktar = Math.floor(Math.random() * 4) + 1;
                const urunStr = `${getBaseUrunKodu(rastgeleUrun)} - ${formatUrunAdiWithBeden(rastgeleUrun)}`;

                const rows = await sbInsert(
                    'onay_talepleri',
                    [
                        {
                            tip: 'MAGAZA_DEFOLU_IADE',
                            baslik: formatMagazaDefoluBaslik(magaza, kusur),
                            urun: urunStr,
                            miktar,
                            durum: 'BEKLEMEDE'
                        }
                    ],
                    { returning: true }
                );
                return sendJson(res, 201, {
                    ok: true,
                    count: 1,
                    toplamAdet: miktar,
                    bildirim: Array.isArray(rows) && rows[0] ? rows[0] : { magaza, kusur, urun: urunStr, miktar }
                });
            }

            const magaza = sanitizeText(body.magaza, 160);
            const kusurAciklamasi = sanitizeText(body.kusurAciklamasi, 280);
            const rawItems = Array.isArray(body.items) ? body.items : [];

            if (!magaza) return sendJson(res, 400, { error: 'Gönderen mağaza seçimi zorunludur.' });
            if (!kusurAciklamasi) return sendJson(res, 400, { error: 'Mağazanın belirttiği kusur açıklaması boş bırakılamaz.' });
            if (rawItems.length === 0) return sendJson(res, 400, { error: 'En az 1 ürün bedeni ve adet seçiniz.' });

            const urunMap = new Map(urunler.map(u => [Number(u.id), u]));
            const payload = [];
            let toplamAdet = 0;

            for (const it of rawItems) {
                const urunId = parsePositiveInt(it && it.urunId, { min: 1 });
                const adet = parsePositiveInt(it && it.adet, { min: 1, max: 100000 });
                if (urunId === null || adet === null) {
                    return sendJson(res, 400, { error: 'Geçersiz ürün ID veya defolu ürün adedi.' });
                }
                const u = urunMap.get(urunId);
                if (!u) return sendJson(res, 404, { error: `Ürün bulunamadı (#${urunId}).` });
                toplamAdet += adet;
                payload.push({
                    tip: 'MAGAZA_DEFOLU_IADE',
                    baslik: formatMagazaDefoluBaslik(magaza, kusurAciklamasi),
                    urun: `${getBaseUrunKodu(u)} - ${formatUrunAdiWithBeden(u)}`,
                    miktar: adet,
                    durum: 'BEKLEMEDE'
                });
            }

            await sbInsert('onay_talepleri', payload, { returning: false });
            return sendJson(res, 201, { ok: true, count: payload.length, toplamAdet });
        }

        // =========================================================================
        // 2. KARANTİNA GİRİŞİ (STOK GİRİŞ PERSONELİ -> K-* RAFINA GİRİŞ, STOĞA EKLENMEZ)
        // =========================================================================
        if (operation === 'giris') {
            if (!canGiris(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Karantina deposuna ürün girişi yapma yetkiniz yok.' });
            }

            const magaza = sanitizeText(body.magaza, 160);
            const kusurAciklamasi = sanitizeText(body.kusurAciklamasi, 280);
            const hedefRaf = sanitizeText(body.hedefRaf, 40).toUpperCase();
            const requestId = sanitizeText(body.requestId, 100) || null;
            const hasBildirimId = body.bildirimId !== undefined && body.bildirimId !== null && String(body.bildirimId).trim() !== '';
            const bildirimId = hasBildirimId ? parsePositiveInt(body.bildirimId, { min: 1 }) : null;
            const rawItems = Array.isArray(body.items) ? body.items : [];

            if (hasBildirimId && bildirimId === null) {
                return sendJson(res, 400, { error: 'Geçersiz mağaza defolu bildirim ID.' });
            }
            if (!magaza) return sendJson(res, 400, { error: 'Defolu ürünün geldiği mağaza zorunludur.' });
            if (!kusurAciklamasi) {
                return sendJson(res, 400, { error: 'Mağazanın yazdığı kusur açıklaması zorunludur.' });
            }
            if (!hedefRaf || !isKarantinaRaf(hedefRaf)) {
                return sendJson(res, 400, {
                    error: 'Karantina deposu rafı K harfi ile başlamalıdır (Örn: K-01-01).'
                });
            }
            if (rawItems.length === 0) {
                return sendJson(res, 400, { error: 'Karantina girişi için en az 1 ürün bedeni seçiniz.' });
            }

            const parsedItems = normalizeItemsByUrunId(rawItems, { min: 1, max: 100000 });
            if (parsedItems.invalid || !parsedItems.items || parsedItems.items.length === 0) {
                return sendJson(res, 400, { error: 'Geçersiz ürün ID veya karantina kabul adedi (en az 1 olmalı).' });
            }
            const items = parsedItems.items;

            const [urunler, mevcutKarantina, onayTalepleri, hedefBildirimRows] = await Promise.all([
                sbSelectAll('urunler', 'select=*&order=id.asc'),
                loadKarantinaKayitlari([]),
                sbSelectAll('onay_talepleri', `select=*&tip=${pgEq('MAGAZA_DEFOLU_IADE')}&durum=${pgEq('BEKLEMEDE')}`).catch(() => []),
                bildirimId !== null
                    ? sbSelect('onay_talepleri', `select=*&id=${pgEq(bildirimId)}&limit=1`)
                    : Promise.resolve([])
            ]);
            const karantinaRaflari = await loadKarantinaShelves(mevcutKarantina);
            const karantinaRafSet = new Set(karantinaRaflari);
            if (!karantinaRafSet.has(hedefRaf)) {
                return sendJson(res, 400, {
                    error: `${hedefRaf} karantina rafı sistemde kayıtlı değil. Lütfen kayıtlı K-* raflarından birini seçin veya "+ K-Raf Ekle" ile ekleyin.`
                });
            }

            const urunMap = new Map(urunler.map(u => [Number(u.id), u]));
            for (const it of items) {
                if (!urunMap.has(it.urunId)) {
                    return sendJson(res, 404, { error: `Ürün bulunamadı (#${it.urunId}).` });
                }
            }

            // A) MAĞAZA DEFOLU BİLDİRİMİNE BAĞLI ATOMİK KARANTİNA GİRİŞİ (bildirimId verilmişse)
            if (bildirimId !== null) {
                const hedefBildirim = Array.isArray(hedefBildirimRows) && hedefBildirimRows[0] ? hedefBildirimRows[0] : null;
                if (!hedefBildirim || hedefBildirim.tip !== 'MAGAZA_DEFOLU_IADE') {
                    return sendJson(res, 404, { error: `Mağaza defolu bildirimi #${bildirimId} bulunamadı.` });
                }
                if (hedefBildirim.durum !== 'BEKLEMEDE') {
                    return sendJson(res, 409, {
                        error: formatEmirConflictMessage(hedefBildirim, 'Karantina kabul', bildirimId),
                        code: 'ORDER_CONFLICT',
                        conflict: true,
                        bildirimId
                    });
                }

                // Önce PostgreSQL FOR UPDATE atomik RPC'yi dene
                try {
                    const rpcRes = await sbRpc('rpc_emir_karantina_giris', {
                        p_bildirim_id: bildirimId,
                        p_magaza: magaza,
                        p_kusur_aciklamasi: kusurAciklamasi,
                        p_hedef_raf: hedefRaf,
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
                                error: rpcRes.error || formatEmirConflictMessage(rpcRes, 'Karantina kabul', bildirimId),
                                code: rpcRes.code || 'ORDER_CONFLICT',
                                conflict: status === 409,
                                bildirimId
                            });
                        }
                        return sendJson(res, 200, {
                            ok: true,
                            itemCount: Number(rpcRes.itemCount) || items.length,
                            toplamAdet: Number(rpcRes.toplamAdet) || items.reduce((s, i) => s + i.adet, 0),
                            hedefRaf,
                            closedNotifications: 1,
                            bildirimId
                        });
                    }
                } catch (rpcErr) {
                    if (!isMissingRpcError(rpcErr)) throw rpcErr;
                }

                // Fallback (SQL RPC henüz kurulmadıysa): ÖNCE koşullu bildirim kapatma, SONRA karantina kaydı
                const nowIso = new Date().toISOString();
                const claimRows = await sbUpdate(
                    'onay_talepleri',
                    `id=${pgEq(bildirimId)}&tip=${pgEq('MAGAZA_DEFOLU_IADE')}&durum=${pgEq('BEKLEMEDE')}`,
                    {
                        durum: 'TAMAMLANDI',
                        baslik: `${String(hedefBildirim.baslik || '').split(' | Kabul Eden:')[0]} | Kabul Eden: ${user.ad} (${hedefRaf})`,
                        islem_tarihi: nowIso
                    },
                    { returning: true }
                );
                if (!Array.isArray(claimRows) || claimRows.length === 0) {
                    const latestRows = await sbSelect('onay_talepleri', `select=id,durum,baslik&id=${pgEq(bildirimId)}&limit=1`).catch(() => []);
                    const latest = Array.isArray(latestRows) && latestRows[0] ? latestRows[0] : { id: bildirimId, durum: 'TAMAMLANDI' };
                    return sendJson(res, 409, {
                        error: formatEmirConflictMessage(latest, 'Karantina kabul', bildirimId),
                        code: 'ORDER_CONFLICT',
                        conflict: true,
                        bildirimId
                    });
                }

                const entries = [];
                const dbHareketler = [];
                let toplamAdet = 0;

                for (const it of items) {
                    const u = urunMap.get(it.urunId);
                    const mevcutSaglamStok = Number(u.mevcut_stok) || 0;
                    toplamAdet += it.adet;

                    entries.push({
                        urun_id: Number(u.id),
                        urun_kodu: getBaseUrunKodu(u),
                        urun_adi: getBaseUrunAdi(u),
                        kategori: u.kategori || 'Diğer',
                        renk: u.renk || '',
                        beden: String(u.beden || 'STD').toUpperCase(),
                        miktar: it.adet,
                        karantina_rafi: hedefRaf,
                        kaynak_magaza: magaza,
                        kusur_aciklamasi: kusurAciklamasi,
                        teslim_alan_personel: personelAd
                    });

                    dbHareketler.push({
                        urun_id: u.id,
                        islem_turu: 'KARANTINA_GIRIS',
                        miktar: it.adet,
                        kaynak_tedarikci: magaza,
                        onceki_stok: mevcutSaglamStok,
                        sonraki_stok: mevcutSaglamStok,
                        hedef_raf: hedefRaf,
                        aciklama: `Mağaza Kusur Notu: ${kusurAciklamasi}`,
                        personel: personelAd
                    });
                }

                await insertOrMergeKarantinaKayitlari(entries, mevcutKarantina);
                await insertStokHareketleriSafe(dbHareketler);

                return sendJson(res, 200, {
                    ok: true,
                    itemCount: items.length,
                    toplamAdet,
                    hedefRaf,
                    closedNotifications: 1,
                    bildirimId
                });
            }

            // B) BİLDİRİMSİZ MANUEL KARANTİNA GİRİŞİ
            const entries = [];
            const dbHareketler = [];
            let toplamAdet = 0;

            for (const it of items) {
                const u = urunMap.get(it.urunId);
                const mevcutSaglamStok = Number(u.mevcut_stok) || 0;
                toplamAdet += it.adet;

                entries.push({
                    urun_id: Number(u.id),
                    urun_kodu: getBaseUrunKodu(u),
                    urun_adi: getBaseUrunAdi(u),
                    kategori: u.kategori || 'Diğer',
                    renk: u.renk || '',
                    beden: String(u.beden || 'STD').toUpperCase(),
                    miktar: it.adet,
                    karantina_rafi: hedefRaf,
                    kaynak_magaza: magaza,
                    kusur_aciklamasi: kusurAciklamasi,
                    teslim_alan_personel: personelAd
                });

                // ÖNEMLİ: urunler.mevcut_stok GÜNCELLENMEZ! Sağlam stok önceki ve sonraki değerde sabit kalır.
                dbHareketler.push({
                    urun_id: u.id,
                    islem_turu: 'KARANTINA_GIRIS',
                    miktar: it.adet,
                    kaynak_tedarikci: magaza,
                    onceki_stok: mevcutSaglamStok,
                    sonraki_stok: mevcutSaglamStok,
                    hedef_raf: hedefRaf,
                    aciklama: `Mağaza Kusur Notu: ${kusurAciklamasi}`,
                    personel: personelAd
                });
            }

            await insertOrMergeKarantinaKayitlari(entries, mevcutKarantina);
            await insertStokHareketleriSafe(dbHareketler);

            // Eşleşen bekleyen mağaza defolu iade bildirimlerini koşullu tamamla
            const nowIso = new Date().toISOString();
            const kapatilacakBildirimler = [];
            const kullanilan = new Set();
            for (const it of items) {
                const u = urunMap.get(it.urunId);
                for (const t of onayTalepleri || []) {
                    if (kullanilan.has(t.id)) continue;
                    const esUrun = findUrunFromTalep(t, urunler);
                    if (
                        esUrun &&
                        Number(esUrun.id) === Number(u.id) &&
                        String(t.baslik || '').includes(magaza) &&
                        it.adet >= (Number(t.miktar) || 1)
                    ) {
                        kullanilan.add(t.id);
                        kapatilacakBildirimler.push(t);
                        break;
                    }
                }
            }

            let closedNotifications = 0;
            if (kapatilacakBildirimler.length > 0) {
                const closedResults = await Promise.all(
                    kapatilacakBildirimler.map(t =>
                        sbUpdate(
                            'onay_talepleri',
                            `id=${pgEq(t.id)}&tip=${pgEq('MAGAZA_DEFOLU_IADE')}&durum=${pgEq('BEKLEMEDE')}`,
                            {
                                durum: 'TAMAMLANDI',
                                baslik: `${String(t.baslik || '').split(' | Kabul Eden:')[0]} | Kabul Eden: ${user.ad} (${hedefRaf})`,
                                islem_tarihi: nowIso
                            },
                            { returning: true }
                        )
                    )
                );
                closedNotifications = closedResults.filter(r => Array.isArray(r) && r.length > 0).length;
            }

            return sendJson(res, 200, {
                ok: true,
                itemCount: items.length,
                toplamAdet,
                hedefRaf,
                closedNotifications
            });
        }

        // =========================================================================
        // 3. KARANTİNA ÇIKIŞI (STOK ÇIKIŞ PERSONELİ -> K-* RAFINDAN DÜŞER, SAĞLAM STOĞA DOKUNMAZ)
        // =========================================================================
        if (operation === 'cikis') {
            if (!canCikis(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Karantina deposundan çıkış işlemi yapma yetkiniz yok.' });
            }

            const hedef = sanitizeText(body.hedef, 160);
            const not = sanitizeText(body.not, 220);
            const rawItems = Array.isArray(body.items) ? body.items : [];

            if (!hedef) return sendJson(res, 400, { error: 'Karantina çıkış hedefi / işlem nedeni seçiniz.' });
            if (rawItems.length === 0) return sendJson(res, 400, { error: 'Çıkış yapılacak en az 1 karantina kaydı seçiniz.' });

            const items = [];
            const seen = new Set();
            for (const it of rawItems) {
                const karantinaId = parsePositiveInt(it && it.karantinaId, { min: 1 });
                const adet = parsePositiveInt(it && it.adet, { min: 1, max: 100000 });
                if (karantinaId === null || adet === null) {
                    return sendJson(res, 400, { error: 'Geçersiz karantina kayıt ID veya çıkış adedi.' });
                }
                if (seen.has(karantinaId)) {
                    return sendJson(res, 400, { error: 'Aynı karantina kaydı listede mükerrer yer alamaz.' });
                }
                seen.add(karantinaId);
                items.push({ karantinaId, adet });
            }

            const urunler = await sbSelectAll('urunler', 'select=*&order=id.asc');
            const urunMap = new Map(urunler.map(u => [Number(u.id), u]));
            const mevcutKarantina = await loadKarantinaKayitlari(urunler);
            const karantinaMap = new Map(mevcutKarantina.map(k => [Number(k.id), k]));

            for (const it of items) {
                const k = karantinaMap.get(it.karantinaId);
                if (!k || k.durum !== 'KARANTINADA' || k.miktar <= 0) {
                    return sendJson(res, 404, { error: `Aktif karantina kaydı bulunamadı (#${it.karantinaId}).` });
                }
                if (it.adet > k.miktar) {
                    return sendJson(res, 400, {
                        error: `${k.urun_adi} (${k.beden} - ${k.karantina_rafi}) için yetersiz karantina stoğu! Karantinada mevcut: ${k.miktar} ad.`
                    });
                }
            }

            const nowIso = new Date().toISOString();
            const dbHareketler = [];
            let toplamAdet = 0;

            for (const it of items) {
                const k = karantinaMap.get(it.karantinaId);
                const u = k.urun_id ? urunMap.get(Number(k.urun_id)) : null;
                const mevcutSaglamStok = u ? Number(u.mevcut_stok) || 0 : 0;

                toplamAdet += it.adet;
                await decrementKarantinaKaydi(k, it.adet, {
                    cikisHedefi: hedef,
                    cikisNotu: not,
                    personelAd,
                    nowIso
                });

                dbHareketler.push({
                    urun_id: u ? u.id : null,
                    islem_turu: 'KARANTINA_CIKIS',
                    miktar: it.adet,
                    kaynak_tedarikci: k.kaynak_magaza,
                    onceki_stok: mevcutSaglamStok,
                    sonraki_stok: mevcutSaglamStok,
                    hedef_magaza: hedef,
                    hedef_raf: k.karantina_rafi,
                    aciklama: `Kusur: ${k.kusur_aciklamasi}${not ? ' | Not: ' + not : ''}`,
                    personel: personelAd
                });
            }

            await insertStokHareketleriSafe(dbHareketler);

            return sendJson(res, 200, {
                ok: true,
                itemCount: items.length,
                toplamAdet
            });
        }

        return sendJson(res, 400, { error: 'Geçersiz karantina işlemi türü.' });
    } catch (err) {
        return handleApiError(res, err);
    }
};
