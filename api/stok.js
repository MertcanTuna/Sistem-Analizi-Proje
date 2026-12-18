'use strict';

const { sbSelect, sbSelectAll, sbInsert, sbUpdate, pgEq, pgInInts } = require('./_lib/supabase');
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
    eslesenGirisEmirleriniBul,
    eslesenCikisEmirleriniBul,
    emirinMagazasi,
    buildKismiSevkBaslik,
    sanitizeText,
    parsePositiveInt
} = require('./_lib/domain');
const { isKarantinaRaf, loadAllShelves, mergeShelvesWithUrunler } = require('./_lib/shelves');

function upsertKismiSevkBildirimi({ talep, toplamGonderilen, kalanEmir, eksikAdet, userAd, onayTalepleri, nowIso }) {
    const talepRe = new RegExp(`Talep #${Number(talep.id)}\\b`);
    const mevcutAcik = (onayTalepleri || []).find(
        b => b.tip === 'TEDARIK_TALEBI' && b.durum === 'BEKLEMEDE' && talepRe.test(String(b.baslik || ''))
    );
    const baslik = sanitizeText(
        `Kısmi Sevkiyat & Eksik Stok (${userAd}): Talep #${talep.id} için eldeki ${toplamGonderilen} ad. gönderildi, iş emrinde kalan ${kalanEmir} ad. (${eksikAdet} ad. eksik)`,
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
            if (!tedarikci) return sendJson(res, 400, { error: 'Tedarikçi / kaynak alanı zorunludur.' });
            if (rawItems.length === 0) return sendJson(res, 400, { error: 'En az 1 ürün bedeni seçiniz.' });

            const items = [];
            for (const it of rawItems) {
                const urunId = parsePositiveInt(it && it.urunId, { min: 1 });
                const adet = parsePositiveInt(it && it.adet, { min: 1, max: 100000 });
                if (urunId === null || adet === null) {
                    return sendJson(res, 400, { error: 'Geçersiz ürün ID veya kabul adedi (en az 1 olmalı).' });
                }
                items.push({ urunId, adet });
            }

            const [urunler, onayTalepleri] = await Promise.all([
                sbSelectAll('urunler', 'select=*&order=id.asc'),
                sbSelect('onay_talepleri', 'select=*&order=created_at.desc&limit=200')
            ]);
            const urunMap = new Map(urunler.map(u => [Number(u.id), u]));

            for (const it of items) {
                if (!urunMap.has(it.urunId)) {
                    return sendJson(res, 404, { error: `Ürün bulunamadı (#${it.urunId}).` });
                }
            }

            const eslesme = eslesenGirisEmirleriniBul(items, urunler, onayTalepleri);
            const nowIso = new Date().toISOString();
            const ops = [];
            const dbHareketler = [];
            let toplamAdet = 0;

            items.forEach(it => {
                const u = urunMap.get(it.urunId);
                const yeniStok = (Number(u.mevcut_stok) || 0) + it.adet;
                const raf = u.raf_konumu;
                const emirli = eslesme.perUrun.has(it.urunId);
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

            eslesme.hepsi.forEach(t => {
                const temelBaslik = String(t.baslik || 'Fabrika Tedarik').split(' | ')[0];
                const yeniBaslik = `${temelBaslik} | Giriş Tamamlandı: ${user.ad}`;
                ops.push(
                    sbUpdate('onay_talepleri', `id=${pgEq(t.id)}`, {
                        durum: 'TAMAMLANDI',
                        baslik: yeniBaslik,
                        islem_tarihi: nowIso
                    })
                );
            });

            await Promise.all(ops);
            return sendJson(res, 200, {
                ok: true,
                itemCount: items.length,
                toplamAdet,
                matchedOrders: eslesme.hepsi.length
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
            if (!magaza) return sendJson(res, 400, { error: 'Hedef mağaza / şube seçiniz.' });
            if (rawItems.length === 0) return sendJson(res, 400, { error: 'Sevkiyat için en az 1 beden seçiniz.' });

            const items = [];
            for (const it of rawItems) {
                const urunId = parsePositiveInt(it && it.urunId, { min: 1 });
                const adet = parsePositiveInt(it && it.adet, { min: 1, max: 100000 });
                if (urunId === null || adet === null) {
                    return sendJson(res, 400, { error: 'Geçersiz ürün ID veya çıkış adedi.' });
                }
                items.push({ urunId, adet });
            }

            const [urunler, onayTalepleri] = await Promise.all([
                sbSelectAll('urunler', 'select=*&order=id.asc'),
                sbSelect('onay_talepleri', 'select=*&order=created_at.desc&limit=200')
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
            const kismiUrunIds = new Set((eslesme.kismi || []).map(k => Number(k.urun.id)));
            const nowIso = new Date().toISOString();
            const ops = [];
            const dbHareketler = [];
            const yeniStokMap = new Map();
            let toplamAdet = 0;

            items.forEach(it => {
                const u = urunMap.get(it.urunId);
                const yeniStok = Number(u.mevcut_stok) - it.adet;
                yeniStokMap.set(Number(u.id), yeniStok);
                const emirli = eslesme.perUrun.has(it.urunId);
                const kismiMi = kismiUrunIds.has(Number(it.urunId));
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
            eslesme.hepsi.forEach(t => {
                ops.push(
                    sbUpdate('onay_talepleri', `id=${pgEq(t.id)}`, {
                        durum: 'TAMAMLANDI',
                        baslik: `${String(t.baslik || '')} | Sevkiyatı Yapan: ${user.ad}`,
                        islem_tarihi: nowIso
                    })
                );
            });

            let notifiedPartialCount = 0;
            (eslesme.kismi || []).forEach(k => {
                const kismiBilgi = buildKismiSevkBaslik(k.talep.baslik, k.gonderilen, k.kalanEmir, user.ad);
                ops.push(
                    sbUpdate('onay_talepleri', `id=${pgEq(k.talep.id)}&durum=${pgEq('ONAYLANDI')}`, {
                        miktar: k.kalanEmir,
                        baslik: kismiBilgi.baslik,
                        islem_tarihi: nowIso
                    })
                );

                const kalanStok = yeniStokMap.has(Number(k.urun.id))
                    ? yeniStokMap.get(Number(k.urun.id))
                    : (Number(k.urun.mevcut_stok) || 0);
                if (kalanStok < k.kalanEmir) {
                    const eksikAdet = Math.max(1, k.kalanEmir - Math.max(0, kalanStok));
                    ops.push(
                        upsertKismiSevkBildirimi({
                            talep: k.talep,
                            toplamGonderilen: kismiBilgi.toplamGonderilen,
                            kalanEmir: k.kalanEmir,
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
                matchedOrders: eslesme.hepsi.length,
                partialOrders: (eslesme.kismi || []).length,
                notifiedPartialCount
            });
        }

        // ==========================================
        // 6. KISMİ STOK ÇIKIŞI (ELDEKİ MEVCUT STOĞU GÖNDER & KALANI YÖNETİCİYE BİLDİR)
        // ==========================================
        if (operation === 'kismi_cikis') {
            if (!canCikis(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Kısmi sevkiyat çıkış işlemi yapma yetkiniz yok.' });
            }

            const talepId = parsePositiveInt(body.talepId, { min: 1 });
            if (talepId === null) {
                return sendJson(res, 400, { error: 'Geçersiz sevkiyat emri ID.' });
            }

            const [urunler, onayTalepleri] = await Promise.all([
                sbSelectAll('urunler', 'select=*&order=id.asc'),
                sbSelect('onay_talepleri', 'select=*&order=created_at.desc&limit=250')
            ]);

            const talep = (onayTalepleri || []).find(t => Number(t.id) === talepId);
            if (!talep || talep.durum !== 'ONAYLANDI' || (talep.tip !== 'MAGAZA_TALEBI' && talep.tip !== 'FABRIKA_IADE')) {
                return sendJson(res, 404, { error: 'Aktif sevkiyat/çıkış emri bulunamadı.' });
            }

            const u = findUrunFromTalep(talep, urunler);
            if (!u) {
                return sendJson(res, 404, { error: 'Emirdeki ürün depoda bulunamadı.' });
            }

            const mevcutStok = Number(u.mevcut_stok) || 0;
            const istenenMiktar = Number(talep.miktar) || 0;

            if (mevcutStok <= 0) {
                return sendJson(res, 400, {
                    error: 'Depoda bu üründen hiç mevcut stok (0 ad.) bulunmuyor. Elde ürün olmadığı için sadece "Yetersiz Stok Bildir" butonunu kullanabilirsiniz.'
                });
            }
            if (mevcutStok >= istenenMiktar) {
                return sendJson(res, 400, {
                    error: `Mevcut stok (${mevcutStok} ad.) emir miktarını (${istenenMiktar} ad.) karşılamaya yeterlidir. Normal sevkiyat çıkışı yapabilirsiniz.`
                });
            }

            const gonderilenAdet = mevcutStok;
            const kalanEmir = istenenMiktar - gonderilenAdet;
            const hedefMagaza =
                emirinMagazasi(talep) ||
                (talep.tip === 'FABRIKA_IADE'
                    ? 'Fabrika İadesi (Kusurlu/Sezonluk)'
                    : sanitizeText(String(talep.baslik || '').split(' | ')[0], 120) || 'Mağaza Sevkiyatı');
            const magazaYazi = sanitizeText(`${hedefMagaza} (Kısmi Sevkiyat • Emir #${talep.id})`, 160);
            const nowIso = new Date().toISOString();
            const kismiBilgi = buildKismiSevkBaslik(talep.baslik, gonderilenAdet, kalanEmir, user.ad);

            // Eşzamanlı çift tıklamaya karşı emrin miktar ve durumunu koşullu güncelle
            const emirGuncellendi = await sbUpdate(
                'onay_talepleri',
                `id=${pgEq(talep.id)}&durum=${pgEq('ONAYLANDI')}&miktar=${pgEq(istenenMiktar)}`,
                {
                    miktar: kalanEmir,
                    baslik: kismiBilgi.baslik,
                    islem_tarihi: nowIso
                },
                { returning: true }
            );
            if (!Array.isArray(emirGuncellendi) || emirGuncellendi.length === 0) {
                return sendJson(res, 409, { error: 'Bu iş emri az önce güncellenmiş. Lütfen ekranı kontrol ediniz.' });
            }

            await Promise.all([
                sbUpdate('urunler', `id=${pgEq(u.id)}`, { mevcut_stok: 0 }),
                insertStokHareketleri([
                    {
                        urun_id: u.id,
                        islem_turu: 'CIKIS',
                        miktar: gonderilenAdet,
                        onceki_stok: mevcutStok,
                        sonraki_stok: 0,
                        hedef_magaza: magazaYazi,
                        hedef_raf: u.raf_konumu,
                        personel: personelAd
                    }
                ]),
                upsertKismiSevkBildirimi({
                    talep,
                    toplamGonderilen: kismiBilgi.toplamGonderilen,
                    kalanEmir,
                    eksikAdet: kalanEmir,
                    userAd: user.ad,
                    onayTalepleri,
                    nowIso
                })
            ]);

            return sendJson(res, 200, {
                ok: true,
                talepId: talep.id,
                gonderilenAdet,
                kalanEmir,
                toplamGonderilen: kismiBilgi.toplamGonderilen,
                hedefMagaza
            });
        }

        return sendJson(res, 400, { error: 'Geçersiz stok işlemi türü.' });
    } catch (err) {
        return handleApiError(res, err);
    }
};
