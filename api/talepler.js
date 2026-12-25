'use strict';

const { sbSelect, sbSelectAll, sbInsert, sbUpdate, pgEq, pgInInts } = require('./_lib/supabase');
const {
    sendJson,
    verifySameOrigin,
    readJsonBody,
    requireAuth,
    canCikis,
    canGiris,
    canManageOnay,
    canRequestTedarik,
    handleApiError
} = require('./_lib/security');

const UYUSMAZLIK_TURLERI = {
    EKSIK: 'Eksik Adet',
    FAZLA: 'Fazla Adet',
    YANLIS_BEDEN: 'Yanlış Beden',
    YANLIS_URUN: 'Yanlış Ürün / Renk',
    HASARLI: 'Hasarlı / Defolu Ürün',
    DIGER: 'Diğer Uyuşmazlık'
};
const {
    getBaseUrunKodu,
    formatUrunAdiWithBeden,
    findUrunFromTalep,
    sanitizeText,
    parsePositiveInt
} = require('./_lib/domain');

module.exports = async function handler(req, res) {
    try {
        const method = (req.method || 'GET').toUpperCase();
        if (!verifySameOrigin(req, res)) return;

        const user = await requireAuth(req, res);
        if (!user) return;

        const body = await readJsonBody(req);

        // 1. YENİ TEDARİK TALEBİ VEYA YAPAY SEVKİYAT SİMÜLASYONU
        if (method === 'POST') {
            const action = String(body.action || '').trim().toLowerCase();

            if (action === 'tedarik') {
                if (!canRequestTedarik(user)) {
                    return sendJson(res, 403, {
                        error: 'Yetki hatası: Tedarik talebi oluşturma yetkisi yalnızca Yönetici ve Stok Kontrol Personeline aittir.'
                    });
                }
                const not = sanitizeText(body.not, 200) || 'Fabrika Tedarik Talebi';
                const rawItems = Array.isArray(body.items) ? body.items : [];
                if (rawItems.length === 0) {
                    return sendJson(res, 400, { error: 'Tedarik istenecek en az 1 beden seçiniz.' });
                }

                const items = [];
                for (const it of rawItems) {
                    const urunId = parsePositiveInt(it && it.urunId, { min: 1 });
                    const miktar = parsePositiveInt(it && it.miktar, { min: 1, max: 100000 });
                    if (urunId === null || miktar === null) {
                        return sendJson(res, 400, { error: 'Geçersiz ürün ID veya tedarik adedi.' });
                    }
                    items.push({ urunId, miktar });
                }

                const ids = items.map(i => i.urunId);
                const urunler = await sbSelect('urunler', `select=id,urun_kodu,urun_adi,beden&id=${pgInInts(ids)}`);
                const urunMap = new Map(urunler.map(u => [Number(u.id), u]));

                const nowIso = new Date().toISOString();
                const payload = [];
                let toplamAdet = 0;

                for (const it of items) {
                    const u = urunMap.get(it.urunId);
                    if (!u) return sendJson(res, 404, { error: `Ürün bulunamadı (#${it.urunId}).` });
                    toplamAdet += it.miktar;
                    payload.push({
                        tip: 'FABRIKA_TALEBI',
                        baslik: `Fabrika Tedarik (${user.ad}): ${not}`,
                        urun: `${getBaseUrunKodu(u)} - ${formatUrunAdiWithBeden(u)}`,
                        miktar: it.miktar,
                        durum: 'ONAYLANDI',
                        islem_tarihi: nowIso
                    });
                }

                await sbInsert('onay_talepleri', payload, { returning: false });
                return sendJson(res, 201, { ok: true, count: payload.length, toplamAdet });
            }

            if (action === 'yapay_talep') {
                if (!canManageOnay(user)) {
                    return sendJson(res, 403, { error: 'Yetki hatası: Yapay talep oluşturma yetkiniz yok.' });
                }

                const urunler = await sbSelectAll('urunler', 'select=id,urun_kodu,urun_adi,beden');
                if (!urunler.length) {
                    return sendJson(res, 400, { error: 'Simülasyon için veritabanında ürün bulunamadı.' });
                }

                const rastgeleUrun = urunler[Math.floor(Math.random() * urunler.length)];
                const magazaTalebiMi = Math.random() < 0.72;
                const magazalar = [
                    'GODEER Cevahir AVM Acil Mağaza Sevkiyatı',
                    'GODEER Zorlu Center Hafta Sonu Takviyesi',
                    'GODEER Mall of Istanbul Vitrin Yenileme',
                    'GODEER Denizli Forum Çamlık Ek Sevkiyatı'
                ];
                const iadeler = [
                    'Fabrika Geri Çağırma (Dikiş Kontrolü)',
                    'Fabrika İade Talebi (Renk Ton Farkı)'
                ];

                const tip = magazaTalebiMi ? 'MAGAZA_TALEBI' : 'FABRIKA_IADE';
                const baslik = magazaTalebiMi
                    ? magazalar[Math.floor(Math.random() * magazalar.length)]
                    : iadeler[Math.floor(Math.random() * iadeler.length)];
                const miktar = Math.floor(Math.random() * 16) + 5;
                const urunStr = `${getBaseUrunKodu(rastgeleUrun)} - ${formatUrunAdiWithBeden(rastgeleUrun)}`;

                const rows = await sbInsert(
                    'onay_talepleri',
                    [{ tip, baslik, urun: urunStr, miktar, durum: 'BEKLEMEDE' }],
                    { returning: true }
                );
                return sendJson(res, 201, {
                    ok: true,
                    talep: Array.isArray(rows) && rows[0] ? rows[0] : { tip, baslik, urun: urunStr, miktar }
                });
            }

            if (action === 'yetersiz_stok_bildir') {
                if (!canCikis(user)) {
                    return sendJson(res, 403, { error: 'Yetki hatası: Yetersiz stok bildirimi gönderme yetkiniz yok.' });
                }

                const talepId = parsePositiveInt(body.talepId, { min: 1 });
                if (talepId === null) {
                    return sendJson(res, 400, { error: 'Geçersiz emir ID.' });
                }

                const [talepler, urunler] = await Promise.all([
                    sbSelect('onay_talepleri', `select=*&id=${pgEq(talepId)}`),
                    sbSelectAll('urunler', 'select=id,urun_kodu,urun_adi,beden,mevcut_stok')
                ]);

                const talep = Array.isArray(talepler) && talepler[0] ? talepler[0] : null;
                if (!talep || talep.durum !== 'ONAYLANDI' || (talep.tip !== 'MAGAZA_TALEBI' && talep.tip !== 'FABRIKA_IADE')) {
                    return sendJson(res, 404, { error: 'Aktif sevkiyat/çıkış emri bulunamadı.' });
                }

                const u = findUrunFromTalep(talep, urunler);
                if (!u) {
                    return sendJson(res, 404, { error: 'Emirdeki ürün depoda bulunamadı.' });
                }

                const mevcutStok = Number(u.mevcut_stok) || 0;
                const istenenMiktar = Number(talep.miktar) || 0;
                if (mevcutStok >= istenenMiktar) {
                    return sendJson(res, 400, { error: `Bu ürün için mevcut stok (${mevcutStok} ad.) yeterlidir.` });
                }

                const mevcutBildirimler = await sbSelect(
                    'onay_talepleri',
                    `select=id,baslik,durum&tip=${pgEq('TEDARIK_TALEBI')}&order=created_at.desc&limit=50`
                );
                const talepRe = new RegExp(`Talep #${talepId}\\b`);
                const zatenBildirildi = (mevcutBildirimler || []).some(
                    b => (b.durum === 'BEKLEMEDE' || b.durum === 'ONAYLANDI') && talepRe.test(String(b.baslik || ''))
                );
                if (zatenBildirildi) {
                    return sendJson(res, 409, { error: 'Bu emir için yöneticiye zaten yetersiz stok bildirimi gönderilmiş.' });
                }

                const eksikAdet = Math.max(1, istenenMiktar - mevcutStok);
                const baslik = sanitizeText(
                    `Yetersiz Stok Bildirimi (${user.ad}): Talep #${talepId} için ${mevcutStok} ad. mevcut, ${istenenMiktar} ad. gerekli`,
                    200
                );
                const rows = await sbInsert(
                    'onay_talepleri',
                    [
                        {
                            tip: 'TEDARIK_TALEBI',
                            baslik,
                            urun: talep.urun,
                            miktar: eksikAdet,
                            durum: 'BEKLEMEDE'
                        }
                    ],
                    { returning: true }
                );
                return sendJson(res, 201, {
                    ok: true,
                    bildirim: Array.isArray(rows) && rows[0] ? rows[0] : { tip: 'TEDARIK_TALEBI', baslik, urun: talep.urun, miktar: eksikAdet }
                });
            }

            // STOK GİRİŞ: SEVKİYAT UYUŞMAZLIK TUTANAĞI (Gelen mal, yöneticinin giriş emriyle uyuşmuyor)
            if (action === 'giris_uyusmazlik_bildir') {
                if (!canGiris(user)) {
                    return sendJson(res, 403, { error: 'Yetki hatası: Sevkiyat uyuşmazlık tutanağı gönderme yetkiniz yok.' });
                }

                const emirId = parsePositiveInt(body.emirId, { min: 1 });
                if (emirId === null) return sendJson(res, 400, { error: 'Geçersiz giriş emri ID.' });

                const tur = String(body.tur || '').trim().toUpperCase();
                const turEtiket = UYUSMAZLIK_TURLERI[tur];
                if (!turEtiket) return sendJson(res, 400, { error: 'Geçersiz uyuşmazlık türü.' });

                const gelenAdet = parsePositiveInt(body.gelenAdet, { min: 0, max: 100000 });
                if (gelenAdet === null) {
                    return sendJson(res, 400, { error: 'Gelen adet 0 veya daha büyük bir tam sayı olmalıdır.' });
                }

                const aciklama = sanitizeText(body.aciklama, 300).replace(/\|/g, '/').replace(/\s+/g, ' ');
                if (aciklama.length < 3) {
                    return sendJson(res, 400, { error: 'Tutanak açıklaması zorunludur (en az 3 karakter).' });
                }

                const [emirler, urunler] = await Promise.all([
                    sbSelect('onay_talepleri', `select=*&id=${pgEq(emirId)}&tip=${pgEq('FABRIKA_TALEBI')}`),
                    sbSelectAll('urunler', 'select=id,urun_kodu,urun_adi,beden')
                ]);
                const emir = Array.isArray(emirler) && emirler[0] ? emirler[0] : null;
                if (!emir || (emir.durum !== 'ONAYLANDI' && emir.durum !== 'ILETILDI')) {
                    return sendJson(res, 404, { error: 'Bekleyen (aktif) giriş emri bulunamadı.' });
                }

                const beklenenAdet = Number(emir.miktar) || 0;
                const emirUrunu = findUrunFromTalep(emir, urunler);
                const beklenenBeden = emirUrunu ? String(emirUrunu.beden || '').trim() : '';

                if (tur === 'EKSIK' && gelenAdet >= beklenenAdet) {
                    return sendJson(res, 400, { error: `Eksik adet bildirimi için gelen adet, emirdeki ${beklenenAdet} adetten az olmalıdır.` });
                }
                if (tur === 'FAZLA' && gelenAdet <= beklenenAdet) {
                    return sendJson(res, 400, { error: `Fazla adet bildirimi için gelen adet, emirdeki ${beklenenAdet} adetten fazla olmalıdır.` });
                }

                let gelenBeden = sanitizeText(body.gelenBeden, 20).replace(/[|()]/g, '').toUpperCase();
                if (tur === 'YANLIS_BEDEN') {
                    if (!gelenBeden) return sendJson(res, 400, { error: 'Yanlış beden bildirimi için gelen bedeni seçiniz.' });
                    if (beklenenBeden && gelenBeden === beklenenBeden.toUpperCase()) {
                        return sendJson(res, 400, { error: 'Gelen beden, emirdeki bedenle aynı olamaz.' });
                    }
                } else if (gelenBeden && beklenenBeden && gelenBeden === beklenenBeden.toUpperCase()) {
                    gelenBeden = '';
                }

                const acikTutanaklar = await sbSelect(
                    'onay_talepleri',
                    `select=id,baslik&tip=${pgEq('GIRIS_UYUSMAZLIK')}&durum=${pgEq('BEKLEMEDE')}&order=created_at.desc&limit=100`
                );
                if ((acikTutanaklar || []).some(t => String(t.baslik || '').includes(`Emir #${emirId} •`))) {
                    return sendJson(res, 409, { error: 'Bu giriş emri için yöneticide bekleyen bir uyuşmazlık tutanağı zaten var.' });
                }

                const baslik = sanitizeText(
                    `Sevkiyat Uyuşmazlık Tutanağı (${user.ad}): Emir #${emirId} • ${turEtiket} • ` +
                    `Beklenen: ${beklenenAdet} ad.${beklenenBeden ? ` (${beklenenBeden})` : ''} • ` +
                    `Gelen: ${gelenAdet} ad.${gelenBeden ? ` (${gelenBeden})` : ''} • Not: ${aciklama}`,
                    600
                );

                const rows = await sbInsert(
                    'onay_talepleri',
                    [{ tip: 'GIRIS_UYUSMAZLIK', baslik, urun: emir.urun, miktar: gelenAdet, durum: 'BEKLEMEDE' }],
                    { returning: true }
                );
                return sendJson(res, 201, {
                    ok: true,
                    tutanak: Array.isArray(rows) && rows[0] ? rows[0] : { tip: 'GIRIS_UYUSMAZLIK', baslik, urun: emir.urun, miktar: gelenAdet }
                });
            }

            return sendJson(res, 400, { error: 'Geçersiz talep işlemi.' });
        }

        // 2. YÖNETİCİ TALEP ONAY / RED
        if (method === 'PATCH') {
            if (!canManageOnay(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Talep onaylama/reddetme sadece yönetici yetkisindedir.' });
            }

            const id = parsePositiveInt(body.id, { min: 1 });
            const action = String(body.action || '').trim().toLowerCase();
            if (id === null) return sendJson(res, 400, { error: 'Geçersiz talep ID.' });
            if (action === 'iptal_giris_emri') {
                // Yanlışlıkla açılmış / fazla fabrika tedarik emrini iptal et (silmez, durum REDDEDILDI olur)
                const emir = await sbSelect(
                    'onay_talepleri',
                    `select=id,baslik,durum&id=${pgEq(id)}&tip=${pgEq('FABRIKA_TALEBI')}`
                );
                const e = Array.isArray(emir) ? emir[0] : null;
                if (!e || (e.durum !== 'ONAYLANDI' && e.durum !== 'ILETILDI')) {
                    return sendJson(res, 404, { error: 'Bekleyen giriş emri bulunamadı veya zaten işleme alınmış.' });
                }
                const iptalBaslik = sanitizeText(`${String(e.baslik || '')} | İptal Eden: ${user.ad}`, 400);
                const iptal = await sbUpdate(
                    'onay_talepleri',
                    `id=${pgEq(id)}&durum=in.(ONAYLANDI,ILETILDI)`,
                    { durum: 'REDDEDILDI', baslik: iptalBaslik, islem_tarihi: new Date().toISOString() },
                    { returning: true }
                );
                if (!Array.isArray(iptal) || iptal.length === 0) {
                    return sendJson(res, 404, { error: 'Giriş emri zaten işleme alınmış.' });
                }
                return sendJson(res, 200, { ok: true, talep: iptal[0] });
            }
            if (action === 'uyusmazlik_coz') {
                // Yönetici, stok giriş personelinin gönderdiği sevkiyat uyuşmazlık tutanağını karara bağlar
                const cozum = String(body.cozum || '').trim().toLowerCase();
                if (!['emri_guncelle', 'emri_iptal', 'kapat'].includes(cozum)) {
                    return sendJson(res, 400, { error: 'Geçersiz tutanak çözüm türü.' });
                }

                const tutanaklar = await sbSelect(
                    'onay_talepleri',
                    `select=*&id=${pgEq(id)}&tip=${pgEq('GIRIS_UYUSMAZLIK')}&durum=${pgEq('BEKLEMEDE')}`
                );
                const tutanak = Array.isArray(tutanaklar) ? tutanaklar[0] : null;
                if (!tutanak) return sendJson(res, 404, { error: 'Bekleyen uyuşmazlık tutanağı bulunamadı veya zaten karara bağlanmış.' });

                const m = String(tutanak.baslik || '').match(/Emir #(\d+) •/);
                const emirId = m ? Number(m[1]) : null;
                const nowIso = new Date().toISOString();
                let kararEki = '';

                if (cozum === 'emri_guncelle' || cozum === 'emri_iptal') {
                    const emirler = emirId
                        ? await sbSelect('onay_talepleri', `select=*&id=${pgEq(emirId)}&tip=${pgEq('FABRIKA_TALEBI')}`)
                        : [];
                    const emir = Array.isArray(emirler) ? emirler[0] : null;
                    if (!emir || (emir.durum !== 'ONAYLANDI' && emir.durum !== 'ILETILDI')) {
                        return sendJson(res, 409, { error: 'Tutanağın bağlı olduğu giriş emri artık aktif değil. Tutanağı "Bilgi Alındı" ile kapatabilirsiniz.' });
                    }

                    if (cozum === 'emri_guncelle') {
                        const yeniMiktar = Number(tutanak.miktar) || 0;
                        if (yeniMiktar < 1) {
                            return sendJson(res, 400, { error: 'Gelen adet 0 olduğu için emir güncellenemez; emri iptal edebilirsiniz.' });
                        }
                        const eskiMiktar = Number(emir.miktar) || 0;
                        kararEki = `Emir ${eskiMiktar}→${yeniMiktar} Ad. Güncelledi: ${user.ad}`;

                        // ÖNCE tutanağı koşullu kapat (iki yöneticinin aynı tutanağı eşzamanlı çözmesini engeller)
                        const kapandi = await sbUpdate(
                            'onay_talepleri',
                            `id=${pgEq(id)}&tip=${pgEq('GIRIS_UYUSMAZLIK')}&durum=${pgEq('BEKLEMEDE')}`,
                            { durum: 'TAMAMLANDI', baslik: sanitizeText(`${String(tutanak.baslik || '')} | ${kararEki}`, 700), islem_tarihi: nowIso },
                            { returning: true }
                        );
                        if (!Array.isArray(kapandi) || kapandi.length === 0) {
                            return sendJson(res, 409, { error: 'Bu uyuşmazlık tutanağı az önce başka bir yönetici tarafından karara bağlandı.', code: 'ORDER_CONFLICT', conflict: true });
                        }

                        const upd = await sbUpdate(
                            'onay_talepleri',
                            `id=${pgEq(emir.id)}&durum=in.(ONAYLANDI,ILETILDI)`,
                            { miktar: yeniMiktar },
                            { returning: true }
                        );
                        if (!Array.isArray(upd) || upd.length === 0) {
                            await sbUpdate('onay_talepleri', `id=${pgEq(id)}`, {
                                durum: 'BEKLEMEDE',
                                baslik: tutanak.baslik,
                                islem_tarihi: tutanak.islem_tarihi || null
                            }).catch(() => {});
                            return sendJson(res, 409, { error: 'Giriş emri bu sırada işleme alınmış.', code: 'ORDER_CONFLICT', conflict: true });
                        }
                        return sendJson(res, 200, { ok: true, cozum, tutanak: kapandi[0] });
                    } else {
                        kararEki = `Emri İptal Etti: ${user.ad}`;

                        const kapandi = await sbUpdate(
                            'onay_talepleri',
                            `id=${pgEq(id)}&tip=${pgEq('GIRIS_UYUSMAZLIK')}&durum=${pgEq('BEKLEMEDE')}`,
                            { durum: 'TAMAMLANDI', baslik: sanitizeText(`${String(tutanak.baslik || '')} | ${kararEki}`, 700), islem_tarihi: nowIso },
                            { returning: true }
                        );
                        if (!Array.isArray(kapandi) || kapandi.length === 0) {
                            return sendJson(res, 409, { error: 'Bu uyuşmazlık tutanağı az önce başka bir yönetici tarafından karara bağlandı.', code: 'ORDER_CONFLICT', conflict: true });
                        }

                        const iptalBaslik = sanitizeText(`${String(emir.baslik || '')} | İptal Eden (Tutanak #${id}): ${user.ad}`, 400);
                        const upd = await sbUpdate(
                            'onay_talepleri',
                            `id=${pgEq(emir.id)}&durum=in.(ONAYLANDI,ILETILDI)`,
                            { durum: 'REDDEDILDI', baslik: iptalBaslik, islem_tarihi: nowIso },
                            { returning: true }
                        );
                        if (!Array.isArray(upd) || upd.length === 0) {
                            await sbUpdate('onay_talepleri', `id=${pgEq(id)}`, {
                                durum: 'BEKLEMEDE',
                                baslik: tutanak.baslik,
                                islem_tarihi: tutanak.islem_tarihi || null
                            }).catch(() => {});
                            return sendJson(res, 409, { error: 'Giriş emri bu sırada işleme alınmış.', code: 'ORDER_CONFLICT', conflict: true });
                        }
                        return sendJson(res, 200, { ok: true, cozum, tutanak: kapandi[0] });
                    }
                } else {
                    kararEki = `Bilgi Alındı / Kapatan: ${user.ad}`;
                }

                const kapandi = await sbUpdate(
                    'onay_talepleri',
                    `id=${pgEq(id)}&tip=${pgEq('GIRIS_UYUSMAZLIK')}&durum=${pgEq('BEKLEMEDE')}`,
                    { durum: 'TAMAMLANDI', baslik: sanitizeText(`${String(tutanak.baslik || '')} | ${kararEki}`, 700), islem_tarihi: nowIso },
                    { returning: true }
                );
                if (!Array.isArray(kapandi) || kapandi.length === 0) {
                    return sendJson(res, 409, { error: 'Bu uyuşmazlık tutanağı az önce başka bir yönetici tarafından karara bağlandı.', code: 'ORDER_CONFLICT', conflict: true });
                }
                return sendJson(res, 200, { ok: true, cozum, tutanak: kapandi[0] });
            }
            if (action !== 'onayla' && action !== 'reddet') {
                return sendJson(res, 400, { error: 'Geçersiz onay işlemi.' });
            }

            const yeniDurum = action === 'onayla' ? 'ONAYLANDI' : 'REDDEDILDI';
            const mevcut = await sbSelect('onay_talepleri', `select=baslik&id=${pgEq(id)}&durum=${pgEq('BEKLEMEDE')}`);
            const temelBaslik = Array.isArray(mevcut) && mevcut[0] ? String(mevcut[0].baslik || '') : '';
            const yeniBaslik = `${temelBaslik} | ${action === 'onayla' ? 'Onaylayan' : 'Reddeden'}: ${user.ad}`;
            const updated = await sbUpdate(
                'onay_talepleri',
                `id=${pgEq(id)}&durum=${pgEq('BEKLEMEDE')}`,
                { durum: yeniDurum, baslik: yeniBaslik, islem_tarihi: new Date().toISOString() },
                { returning: true }
            );
            if (!Array.isArray(updated) || updated.length === 0) {
                return sendJson(res, 404, { error: 'Talep bulunamadı veya zaten işleme alınmış.' });
            }
            return sendJson(res, 200, { ok: true, talep: updated[0] });
        }

        return sendJson(res, 405, { error: 'Desteklenmeyen HTTP metodu.' });
    } catch (err) {
        return handleApiError(res, err);
    }
};
