'use strict';

const { sbSelectAll, sbInsert, sbUpdate, sbDelete, pgEq, pgInInts } = require('./_lib/supabase');
const {
    sendJson,
    verifySameOrigin,
    readJsonBody,
    requireAuth,
    canGiris,
    canEditMinStok,
    canDeleteUrun,
    handleApiError
} = require('./_lib/security');
const { getBaseUrunKodu, getBaseUrunAdi, findUrunFromTalep, sanitizeText, parsePositiveInt, TEDARIKCI_LISTESI } = require('./_lib/domain');
const { isKarantinaRaf, loadAllShelves, mergeShelvesWithUrunler } = require('./_lib/shelves');

const VALID_KATEGORILER = new Set(['Kadın', 'Erkek', 'Çocuk', 'Bebek']);

async function insertUrunSafe(basePayload) {
    const without = (obj, keys) => Object.fromEntries(Object.entries(obj).filter(([k]) => !keys.includes(k)));
    const variants = [
        basePayload,
        without(basePayload, ['alt_kategori']),
        without(basePayload, ['alt_kategori', 'renk'])
    ];
    let lastError = null;
    for (const payload of variants) {
        try {
            const rows = await sbInsert('urunler', [payload], { returning: true });
            return Array.isArray(rows) && rows[0] ? rows[0] : null;
        } catch (err) {
            lastError = err;
            const txt = `${err.message || ''} ${err.code || ''}`;
            if (!/column|schema cache|PGRST204|42703/i.test(txt)) {
                throw err;
            }
        }
    }
    throw lastError || new Error('Ürün veritabanına kaydedilemedi.');
}

module.exports = async function handler(req, res) {
    try {
        const method = (req.method || 'GET').toUpperCase();
        if (!verifySameOrigin(req, res)) return;

        const user = await requireAuth(req, res);
        if (!user) return;

        // 1. YENİ ÜRÜN / VARYANT TANIMLAMA
        if (method === 'POST') {
            if (!canGiris(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Yeni ürün tanımlama yetkiniz bulunmuyor.' });
            }

            const body = await readJsonBody(req);
            const kategori = sanitizeText(body.kategori, 40);
            const beden = sanitizeText(body.beden, 30).toUpperCase();
            const rawKod = sanitizeText(body.urun_kodu, 80).toUpperCase().replace(/\s+/g, '');
            const baseKod = getBaseUrunKodu({ urun_kodu: rawKod, beden });
            const urunAdi = sanitizeText(body.urun_adi, 160);
            const altKategori = sanitizeText(body.alt_kategori, 80) || 'Diğer';
            const renk = sanitizeText(body.renk, 50);
            const raf = sanitizeText(body.raf_konumu, 40).toUpperCase();
            const kritikStok = parsePositiveInt(body.kritik_stok, { min: 0, max: 100000 });
            const miktar = parsePositiveInt(body.mevcut_stok, { min: 1, max: 100000 });
            const kaynak = sanitizeText(body.kaynak_tedarikci, 160);

            if (!VALID_KATEGORILER.has(kategori)) {
                return sendJson(res, 400, { error: 'Geçersiz kategori seçimi.' });
            }
            if (!baseKod || /^[WMKB]-?$/.test(baseKod)) {
                return sendJson(res, 400, { error: 'Geçerli bir ana ürün kodu giriniz (Örn: W-COAT-BLK).' });
            }
            if (!urunAdi) return sendJson(res, 400, { error: 'Ürün adını giriniz.' });
            if (!renk) return sendJson(res, 400, { error: 'Rengi giriniz.' });
            if (!beden) return sendJson(res, 400, { error: 'Bedeni giriniz.' });
            if (!raf || raf === 'BOŞTA') {
                return sendJson(res, 400, { error: 'Lütfen sistemdeki mevcut raflardan birini seçiniz.' });
            }
            if (isKarantinaRaf(raf)) {
                return sendJson(res, 400, {
                    error: 'K harfi ile başlayan raflar (K-*) yalnızca Karantina Deposu (defolu ürünler) içindir. Sağlam ürünler için normal depo raflarını seçiniz.'
                });
            }
            if (kritikStok === null) {
                return sendJson(res, 400, { error: 'Minimum stok eşiği 0 veya daha büyük tam sayı olmalıdır.' });
            }
            if (miktar === null) {
                return sendJson(res, 400, { error: 'İlk kabul miktarı en az 1 tam sayı olmalıdır.' });
            }
            if (!kaynak || !TEDARIKCI_LISTESI.includes(kaynak)) {
                return sendJson(res, 400, { error: 'Lütfen listeden geçerli bir tedarikçi / kaynak seçiniz.' });
            }

            const [mevcutUrunler, kayitliRaflar] = await Promise.all([
                sbSelectAll('urunler', 'select=id,urun_kodu,urun_adi,beden,raf_konumu'),
                loadAllShelves([])
            ]);
            const tumRaflar = mergeShelvesWithUrunler(kayitliRaflar, mevcutUrunler);
            const rafSet = new Set(tumRaflar);
            if (!rafSet.has(raf)) {
                return sendJson(res, 400, {
                    error: `${raf} rafı sistemde kayıtlı değil. Lütfen halihazırda mevcut raflardan birini seçin veya "+ Raf Ekle" butonuyla yeni raf ekleyin.`
                });
            }

            const norm = s => String(s || '').trim().toLocaleLowerCase('tr');

            const dup = mevcutUrunler.find(
                u =>
                    (getBaseUrunKodu(u) === baseKod && norm(u.beden) === norm(beden)) ||
                    (norm(getBaseUrunAdi(u)) === norm(urunAdi) && norm(u.beden) === norm(beden))
            );
            if (dup) {
                return sendJson(res, 409, {
                    error: `Bu ürün ve beden depoda zaten kayıtlı: ${getBaseUrunKodu(dup)} (${dup.beden}) - ${getBaseUrunAdi(dup)} (Raf: ${dup.raf_konumu}).`
                });
            }

            // Aynı ana ürünün yeni bedeni ise kendi mevcut rafına konabilir; aksi halde raf boş olmalıdır
            const ayniAnaUrunRafta = mevcutUrunler.some(
                u => String(u.raf_konumu || '').trim().toUpperCase() === raf && getBaseUrunKodu(u) === baseKod
            );
            if (!ayniAnaUrunRafta) {
                const rafSahibi = mevcutUrunler.find(u => String(u.raf_konumu || '').trim().toUpperCase() === raf);
                if (rafSahibi) {
                    return sendJson(res, 409, {
                        error: `${raf} rafı şu an dolu (${getBaseUrunKodu(rafSahibi)} - ${getBaseUrunAdi(rafSahibi)}). Lütfen boş bir raf seçin veya "+ Raf Ekle" ile yeni raf ekleyin.`
                    });
                }
            }

            // Benzersiz SKU formatı: ANA_KOD-BEDEN (veritabanı UNIQUE kısıtıyla uyumlu)
            const fullKod = baseKod.endsWith(`-${beden}`) ? baseKod : `${baseKod}-${beden}`;
            const inserted = await insertUrunSafe({
                urun_kodu: fullKod,
                urun_adi: urunAdi,
                kategori,
                alt_kategori: altKategori,
                renk,
                beden,
                raf_konumu: raf,
                mevcut_stok: miktar,
                kritik_stok: kritikStok
            });

            if (inserted && inserted.id) {
                await sbInsert(
                    'stok_hareketleri',
                    [
                        {
                            urun_id: inserted.id,
                            islem_turu: 'GIRIS',
                            miktar,
                            kaynak_tedarikci: kaynak,
                            hedef_raf: raf,
                            personel: `${user.ad} (${user.rol})`
                        }
                    ],
                    { returning: false }
                );
            }

            return sendJson(res, 201, { ok: true, urun: inserted });
        }

        // 2. MİNİMUM STOK EŞİĞİ GÜNCELLEME
        if (method === 'PATCH') {
            if (!canEditMinStok(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Minimum stok seviyesini düzenleme yetkiniz yok.' });
            }

            const body = await readJsonBody(req);
            const id = parsePositiveInt(body.id, { min: 1 });
            const kritikStok = parsePositiveInt(body.kritik_stok, { min: 0, max: 100000 });
            if (id === null) return sendJson(res, 400, { error: 'Geçersiz ürün ID.' });
            if (kritikStok === null) {
                return sendJson(res, 400, { error: 'Minimum stok seviyesi negatif olamaz ve tam sayı olmalıdır.' });
            }

            await sbUpdate('urunler', `id=${pgEq(id)}`, { kritik_stok: kritikStok });
            return sendJson(res, 200, { ok: true, id, kritik_stok: kritikStok });
        }

        // 3. YÖNETİCİ & STOK KONTROL KALICI ÜRÜN SİLME
        if (method === 'DELETE') {
            if (!canDeleteUrun(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Ürün silme işlemini sadece Yönetici veya Stok Kontrol Personeli yapabilir!' });
            }

            const body = await readJsonBody(req);
            const rawIds = Array.isArray(body.ids) ? body.ids : [];
            const ids = [...new Set(rawIds.map(n => parsePositiveInt(n, { min: 1 })).filter(n => n !== null))];
            if (ids.length === 0) {
                return sendJson(res, 400, { error: 'Silinecek en az 1 geçerli ürün bedeni seçiniz.' });
            }

            const idSet = new Set(ids);
            const [tumUrunler, tumTalepler] = await Promise.all([
                sbSelectAll('urunler', 'select=id,urun_kodu,urun_adi,beden'),
                sbSelectAll('onay_talepleri', 'select=id,tip,urun')
            ]);
            const silinenUrunler = tumUrunler.filter(u => idSet.has(Number(u.id)));
            const kalanUrunler = tumUrunler.filter(u => !idSet.has(Number(u.id)));
            const yetimTalepIds = tumTalepler
                .filter(
                    t =>
                        t.tip !== 'RAF_TANIMI' &&
                        t.tip !== 'RAF_SILINDI' &&
                        t.tip !== 'KARANTINA_KAYDI' &&
                        findUrunFromTalep(t, silinenUrunler) &&
                        !findUrunFromTalep(t, kalanUrunler)
                )
                .map(t => Number(t.id))
                .filter(n => Number.isInteger(n) && n > 0);

            if (yetimTalepIds.length > 0) {
                await sbDelete('onay_talepleri', `id=${pgInInts(yetimTalepIds)}`);
            }
            // stok_hareketleri silinmez: geçmiş korunur (urun_id otomatik NULL olur, ürün kodu/adı kayıtta kalır)
            await sbDelete('urunler', `id=${pgInInts(ids)}`);
            return sendJson(res, 200, { ok: true, deletedCount: ids.length });
        }

        return sendJson(res, 405, { error: 'Desteklenmeyen HTTP metodu.' });
    } catch (err) {
        return handleApiError(res, err);
    }
};
