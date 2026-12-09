'use strict';

const { sbSelectAll, sbInsert, sbUpdate, pgEq } = require('./supabase');
const { getBaseUrunKodu, getBaseUrunAdi, findUrunFromTalep } = require('./domain');
const { isMissingTableError, isKarantinaRaf } = require('./shelves');

/**
 * GODEER WMS - Karantina Deposu (Mağazadan Gelen Defolu Ürünler) Altyapısı
 *
 * - Karantinaya alınan ürünler mevcut sağlam stoğa (urunler.mevcut_stok) EKLENMEZ.
 * - Rafları K harfi ile başlar (K-01-01 .. K-05-10+).
 * - Önce public.karantina_kayitlari tablosunu kullanır; tablo henüz kurulmamış ortamlarda
 *   onay_talepleri (tip='KARANTINA_KAYDI') üzerinden sıfır kesintiyle çalışır.
 */

const KARANTINA_MAGAZALAR = [
    'GODEER Cevahir AVM Mağazası',
    'GODEER Zorlu Center Mağazası',
    'GODEER Mall of Istanbul',
    'GODEER Denizli Forum Çamlık'
];

const KARANTINA_CIKIS_HEDEFLERI = [
    'Fabrika İadesi (Kusurlu Ürün Sevki)',
    'Merkez Onarım / Tadilat Atölyesi',
    'Outlet / İkinci Kalite Depo Sevkiyatı',
    'Hurda / İmha Çıkışı (Tutanaklı)'
];

const ORNEK_MAGAZA_KUSURLARI = [
    'Müşteri iadesi: Fermuar dişlisi takılıyor, kapanmıyor',
    'Mağaza askı kontrolü: Sağ omuz dikişinde sökülme tespit edildi',
    'Kabin kontrolü: Ön yüzeyde çıkmayan kumaş lekesi / dokuma hatası var',
    'Paket açılışı: Yaka ve kol arasında belirgin renk ton farkı mevcut',
    'Mağaza kalite kontrol: Düğme/çıtçıt kopuk ve astar yırtığı mevcut'
];

function normalizeTextKey(val) {
    return String(val || '').trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');
}

function normalizeTableRow(row, urunMap) {
    const urunId = row.urun_id != null ? Number(row.urun_id) : null;
    const u = urunId && urunMap ? urunMap.get(urunId) : null;
    const miktar = Math.max(0, Number(row.miktar) || 0);
    return {
        id: Number(row.id),
        _source: 'table',
        urun_id: urunId,
        urun_kodu: getBaseUrunKodu(u || { urun_kodu: row.urun_kodu, beden: row.beden }),
        urun_adi: getBaseUrunAdi(u || { urun_adi: row.urun_adi, beden: row.beden }),
        kategori: String((u && u.kategori) || row.kategori || 'Diğer'),
        renk: String((u && u.renk) || row.renk || ''),
        beden: String((u && u.beden) || row.beden || 'STD').toUpperCase(),
        miktar,
        ilk_miktar: Math.max(miktar, Number(row.ilk_miktar) || miktar || 1),
        karantina_rafi: String(row.karantina_rafi || 'K-01-01').trim().toUpperCase(),
        kaynak_magaza: String(row.kaynak_magaza || 'Mağaza İadesi'),
        kusur_aciklamasi: String(row.kusur_aciklamasi || 'Belirtilmedi'),
        durum: miktar <= 0 || row.durum === 'CIKISI_YAPILDI' ? 'CIKISI_YAPILDI' : 'KARANTINADA',
        teslim_alan_personel: String(row.teslim_alan_personel || 'Sistem'),
        cikis_hedefi: row.cikis_hedefi || null,
        cikis_notu: row.cikis_notu || null,
        cikis_personeli: row.cikis_personeli || null,
        cikis_tarihi: row.cikis_tarihi || null,
        created_at: row.created_at || new Date().toISOString()
    };
}

function normalizeFallbackRow(row, urunMap) {
    let meta = {};
    try {
        meta = JSON.parse(String(row.urun || '{}')) || {};
    } catch {
        meta = {};
    }
    const urunId = meta.urun_id != null ? Number(meta.urun_id) : null;
    const u = urunId && urunMap ? urunMap.get(urunId) : null;
    const miktar = Math.max(0, Number(row.miktar) || 0);
    // Fallback ID'lerin tablo ID'leri ile çakışmaması için fallback tek başına kullanılır;
    // her iki kaynak aynı anda okunursa negatif değil gerçek ID ve _source ile ayırt edilir.
    return {
        id: Number(row.id),
        _source: 'fallback',
        urun_id: urunId,
        urun_kodu: getBaseUrunKodu(u || { urun_kodu: meta.urun_kodu, beden: meta.beden }),
        urun_adi: getBaseUrunAdi(u || { urun_adi: meta.urun_adi, beden: meta.beden }),
        kategori: String((u && u.kategori) || meta.kategori || 'Diğer'),
        renk: String((u && u.renk) || meta.renk || ''),
        beden: String((u && u.beden) || meta.beden || 'STD').toUpperCase(),
        miktar,
        ilk_miktar: Math.max(miktar, Number(meta.ilk_miktar) || miktar || 1),
        karantina_rafi: String(meta.karantina_rafi || 'K-01-01').trim().toUpperCase(),
        kaynak_magaza: String(meta.kaynak_magaza || 'Mağaza İadesi'),
        kusur_aciklamasi: String(meta.kusur_aciklamasi || 'Belirtilmedi'),
        durum: miktar <= 0 || row.durum === 'CIKISI_YAPILDI' ? 'CIKISI_YAPILDI' : 'KARANTINADA',
        teslim_alan_personel: String(meta.teslim_alan_personel || 'Sistem'),
        cikis_hedefi: meta.cikis_hedefi || null,
        cikis_notu: meta.cikis_notu || null,
        cikis_personeli: meta.cikis_personeli || null,
        cikis_tarihi: meta.cikis_tarihi || row.islem_tarihi || null,
        created_at: row.created_at || new Date().toISOString()
    };
}

async function loadKarantinaKayitlari(urunler = []) {
    const urunMap = new Map((urunler || []).map(u => [Number(u.id), u]));

    try {
        const rows = await sbSelectAll('karantina_kayitlari', 'select=*&order=created_at.desc,id.desc');
        return (rows || []).map(r => normalizeTableRow(r, urunMap));
    } catch (err) {
        if (!isMissingTableError(err)) {
            throw err;
        }
    }

    const fallbackRows = await sbSelectAll(
        'onay_talepleri',
        `select=*&tip=${pgEq('KARANTINA_KAYDI')}&order=created_at.desc,id.desc`
    ).catch(() => []);

    return (fallbackRows || []).map(r => normalizeFallbackRow(r, urunMap));
}

function buildFallbackPayload(meta, miktar, durum, islemTarihi) {
    return {
        tip: 'KARANTINA_KAYDI',
        baslik: `KARANTİNA (${meta.karantina_rafi}) | ${meta.kaynak_magaza}`,
        urun: JSON.stringify(meta),
        miktar,
        durum,
        islem_tarihi: islemTarihi || new Date().toISOString()
    };
}

async function insertOrMergeKarantinaKayitlari(entries, mevcutKayitlar = []) {
    // Aynı ürün+beden, aynı K-rafı, aynı mağaza ve aynı mağaza kusur açıklamasına sahip
    // aktif bir karantina kaydı varsa miktarı onun üzerine ekle; farklıysa ayrı kayıt aç.
    const aktifMap = new Map();
    for (const k of mevcutKayitlar || []) {
        if (k.durum !== 'KARANTINADA' || k.miktar <= 0) continue;
        const key = [
            Number(k.urun_id) || 0,
            String(k.beden || '').toUpperCase(),
            String(k.karantina_rafi || '').toUpperCase(),
            normalizeTextKey(k.kaynak_magaza),
            normalizeTextKey(k.kusur_aciklamasi)
        ].join('||');
        if (!aktifMap.has(key)) {
            aktifMap.set(key, k);
        }
    }

    const nowIso = new Date().toISOString();
    for (const entry of entries) {
        const raf = String(entry.karantina_rafi || '').trim().toUpperCase();
        if (!isKarantinaRaf(raf)) {
            const err = new Error('Karantina rafı K harfi ile başlamalıdır (Örn: K-01-01).');
            err.status = 400;
            throw err;
        }

        const key = [
            Number(entry.urun_id) || 0,
            String(entry.beden || '').toUpperCase(),
            raf,
            normalizeTextKey(entry.kaynak_magaza),
            normalizeTextKey(entry.kusur_aciklamasi)
        ].join('||');

        const existing = aktifMap.get(key);
        if (existing) {
            const yeniMiktar = existing.miktar + entry.miktar;
            const yeniIlkMiktar = (existing.ilk_miktar || existing.miktar) + entry.miktar;
            if (existing._source === 'table') {
                await sbUpdate(
                    'karantina_kayitlari',
                    `id=${pgEq(existing.id)}`,
                    {
                        miktar: yeniMiktar,
                        ilk_miktar: yeniIlkMiktar,
                        teslim_alan_personel: entry.teslim_alan_personel
                    }
                );
            } else {
                const meta = {
                    urun_id: existing.urun_id,
                    urun_kodu: existing.urun_kodu,
                    urun_adi: existing.urun_adi,
                    kategori: existing.kategori,
                    renk: existing.renk,
                    beden: existing.beden,
                    ilk_miktar: yeniIlkMiktar,
                    karantina_rafi: raf,
                    kaynak_magaza: existing.kaynak_magaza,
                    kusur_aciklamasi: existing.kusur_aciklamasi,
                    teslim_alan_personel: entry.teslim_alan_personel,
                    cikis_hedefi: existing.cikis_hedefi,
                    cikis_notu: existing.cikis_notu,
                    cikis_personeli: existing.cikis_personeli,
                    cikis_tarihi: existing.cikis_tarihi
                };
                await sbUpdate(
                    'onay_talepleri',
                    `id=${pgEq(existing.id)}&tip=${pgEq('KARANTINA_KAYDI')}`,
                    buildFallbackPayload(meta, yeniMiktar, 'KARANTINADA', nowIso)
                );
            }
            existing.miktar = yeniMiktar;
            existing.ilk_miktar = yeniIlkMiktar;
            continue;
        }

        const tableRow = {
            urun_id: entry.urun_id,
            urun_kodu: entry.urun_kodu,
            urun_adi: entry.urun_adi,
            kategori: entry.kategori || 'Diğer',
            renk: entry.renk || '',
            beden: entry.beden,
            miktar: entry.miktar,
            ilk_miktar: entry.miktar,
            karantina_rafi: raf,
            kaynak_magaza: entry.kaynak_magaza,
            kusur_aciklamasi: entry.kusur_aciklamasi,
            durum: 'KARANTINADA',
            teslim_alan_personel: entry.teslim_alan_personel
        };

        try {
            const inserted = await sbInsert('karantina_kayitlari', [tableRow], { returning: true });
            if (Array.isArray(inserted) && inserted[0]) {
                aktifMap.set(key, normalizeTableRow(inserted[0], null));
            }
            continue;
        } catch (err) {
            if (!isMissingTableError(err)) {
                throw err;
            }
        }

        const fallbackMeta = {
            urun_id: entry.urun_id,
            urun_kodu: entry.urun_kodu,
            urun_adi: entry.urun_adi,
            kategori: entry.kategori || 'Diğer',
            renk: entry.renk || '',
            beden: entry.beden,
            ilk_miktar: entry.miktar,
            karantina_rafi: raf,
            kaynak_magaza: entry.kaynak_magaza,
            kusur_aciklamasi: entry.kusur_aciklamasi,
            teslim_alan_personel: entry.teslim_alan_personel,
            cikis_hedefi: null,
            cikis_notu: null,
            cikis_personeli: null,
            cikis_tarihi: null
        };
        const insertedFb = await sbInsert(
            'onay_talepleri',
            [buildFallbackPayload(fallbackMeta, entry.miktar, 'KARANTINADA', nowIso)],
            { returning: true }
        );
        if (Array.isArray(insertedFb) && insertedFb[0]) {
            aktifMap.set(key, normalizeFallbackRow(insertedFb[0], null));
        }
    }
}

async function decrementKarantinaKaydi(existing, cikisAdedi, { cikisHedefi, cikisNotu, personelAd, nowIso }) {
    const kalan = Math.max(0, Number(existing.miktar) - Number(cikisAdedi));
    const yeniDurum = kalan === 0 ? 'CIKISI_YAPILDI' : 'KARANTINADA';
    const ts = nowIso || new Date().toISOString();

    if (existing._source === 'table') {
        await sbUpdate(
            'karantina_kayitlari',
            `id=${pgEq(existing.id)}`,
            {
                miktar: kalan,
                durum: yeniDurum,
                cikis_hedefi: cikisHedefi,
                cikis_notu: cikisNotu || null,
                cikis_personeli: personelAd,
                cikis_tarihi: ts
            }
        );
        return;
    }

    const meta = {
        urun_id: existing.urun_id,
        urun_kodu: existing.urun_kodu,
        urun_adi: existing.urun_adi,
        kategori: existing.kategori,
        renk: existing.renk,
        beden: existing.beden,
        ilk_miktar: existing.ilk_miktar,
        karantina_rafi: existing.karantina_rafi,
        kaynak_magaza: existing.kaynak_magaza,
        kusur_aciklamasi: existing.kusur_aciklamasi,
        teslim_alan_personel: existing.teslim_alan_personel,
        cikis_hedefi: cikisHedefi,
        cikis_notu: cikisNotu || null,
        cikis_personeli: personelAd,
        cikis_tarihi: ts
    };
    await sbUpdate(
        'onay_talepleri',
        `id=${pgEq(existing.id)}&tip=${pgEq('KARANTINA_KAYDI')}`,
        buildFallbackPayload(meta, kalan, yeniDurum, ts)
    );
}

async function transferKarantinaKayitlariRaf(kayitlar, hedefRaf) {
    const raf = String(hedefRaf || '').trim().toUpperCase();
    if (!isKarantinaRaf(raf)) {
        const err = new Error('Karantina ürünleri yalnızca K-* karantina raflarına transfer edilebilir.');
        err.status = 400;
        throw err;
    }

    const nowIso = new Date().toISOString();
    for (const existing of kayitlar || []) {
        if (!existing || existing.durum !== 'KARANTINADA' || (Number(existing.miktar) || 0) <= 0) continue;
        if (existing._source === 'table') {
            await sbUpdate(
                'karantina_kayitlari',
                `id=${pgEq(existing.id)}`,
                { karantina_rafi: raf }
            );
        } else {
            const meta = {
                urun_id: existing.urun_id,
                urun_kodu: existing.urun_kodu,
                urun_adi: existing.urun_adi,
                kategori: existing.kategori,
                renk: existing.renk,
                beden: existing.beden,
                ilk_miktar: existing.ilk_miktar,
                karantina_rafi: raf,
                kaynak_magaza: existing.kaynak_magaza,
                kusur_aciklamasi: existing.kusur_aciklamasi,
                teslim_alan_personel: existing.teslim_alan_personel,
                cikis_hedefi: existing.cikis_hedefi,
                cikis_notu: existing.cikis_notu,
                cikis_personeli: existing.cikis_personeli,
                cikis_tarihi: existing.cikis_tarihi
            };
            await sbUpdate(
                'onay_talepleri',
                `id=${pgEq(existing.id)}&tip=${pgEq('KARANTINA_KAYDI')}`,
                buildFallbackPayload(meta, Number(existing.miktar) || 0, 'KARANTINADA', nowIso)
            );
        }
    }
}

function formatMagazaDefoluBaslik(magaza, kusurAciklamasi) {
    return `Mağaza Defolu İade (${magaza}) || Kusur: ${kusurAciklamasi}`;
}

function parseMagazaDefoluTalep(t, urunler = []) {
    const rawBaslik = String((t && t.baslik) || '');
    const anaBolum = rawBaslik.split(' | Kabul Eden:')[0];
    let magaza = 'GODEER Mağaza';
    let kusurAciklamasi = '';

    const mMagaza = anaBolum.match(/^Mağaza Defolu İade\s*\(([^)]+)\)/i);
    if (mMagaza) magaza = mMagaza[1].trim();

    const kusurIdx = anaBolum.indexOf('|| Kusur:');
    if (kusurIdx !== -1) {
        kusurAciklamasi = anaBolum.slice(kusurIdx + '|| Kusur:'.length).trim();
    } else {
        kusurAciklamasi = anaBolum;
    }

    let kabulBilgi = '';
    const kabulIdx = rawBaslik.indexOf(' | Kabul Eden:');
    if (kabulIdx !== -1) {
        kabulBilgi = rawBaslik.slice(kabulIdx + 3).trim();
    }

    const eslesenUrun = findUrunFromTalep(t, urunler);
    return {
        id: Number(t.id),
        tip: 'MAGAZA_DEFOLU_IADE',
        magaza,
        kusurAciklamasi: kusurAciklamasi || 'Mağaza tarafından kusurlu olarak bildirildi',
        urun: String(t.urun || ''),
        urunId: eslesenUrun ? Number(eslesenUrun.id) : null,
        anaKod: eslesenUrun ? getBaseUrunKodu(eslesenUrun) : '',
        beden: eslesenUrun ? String(eslesenUrun.beden || '') : '',
        miktar: Math.max(1, Number(t.miktar) || 1),
        durum: String(t.durum || 'BEKLEMEDE'),
        kabulBilgi,
        created_at: t.created_at || null,
        islem_tarihi: t.islem_tarihi || null
    };
}

module.exports = {
    KARANTINA_MAGAZALAR,
    KARANTINA_CIKIS_HEDEFLERI,
    ORNEK_MAGAZA_KUSURLARI,
    loadKarantinaKayitlari,
    insertOrMergeKarantinaKayitlari,
    decrementKarantinaKaydi,
    transferKarantinaKayitlariRaf,
    formatMagazaDefoluBaslik,
    parseMagazaDefoluTalep
};
