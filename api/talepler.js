'use strict';

const { sbSelect, sbSelectAll, sbInsert, sbUpdate, pgEq, pgInInts } = require('./_lib/supabase');
const {
    sendJson,
    verifySameOrigin,
    readJsonBody,
    requireAuth,
    canCikis,
    canManageOnay,
    handleApiError
} = require('./_lib/security');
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
                const zatenBildirildi = (mevcutBildirimler || []).some(
                    b => (b.durum === 'BEKLEMEDE' || b.durum === 'ONAYLANDI') && String(b.baslik || '').includes(`Talep #${talepId}`)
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
