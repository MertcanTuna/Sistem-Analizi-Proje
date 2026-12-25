'use strict';

/**
 * Ortak sunucu tarafı depo/SKU iş kuralları.
 */

const MAGAZA_LISTESI = [
    'GODEER Cevahir AVM Mağazası',
    'GODEER Zorlu Center Mağazası',
    'GODEER Mall of Istanbul',
    'GODEER Denizli Forum Çamlık',
    'Fabrika İadesi (Kusurlu/Sezonluk)'
];

const TEDARIKCI_LISTESI = [
    'GODEER Cevahir AVM Mağazası',
    'GODEER Zorlu Center Mağazası',
    'GODEER Mall of Istanbul',
    'GODEER Denizli Forum Çamlık',
    'Fabrika'
];

const EMIR_GENEL_KELIMELER = new Set([
    'godeer', 'mağazası', 'mağaza', 'şube', 'acil',
    'sevkiyat', 'sevk', 'talebi', 'talep', 'sipariş', 'siparişi'
]);

function escapeRegex(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getBaseUrunKodu(u) {
    if (!u) return '';
    const raw = String(typeof u === 'string' ? u : (u.urun_kodu || '')).trim().toUpperCase();
    const beden = typeof u === 'object' ? String(u.beden || '').trim().toUpperCase() : '';
    if (!beden) return raw;
    const re = new RegExp(`[-/]${escapeRegex(beden)}$`, 'i');
    return raw.replace(re, '');
}

function getBaseUrunAdi(u) {
    if (!u) return '';
    const ad = String(u.urun_adi || '').trim();
    const beden = String(u.beden || '').trim();
    if (!beden) return ad;
    const re = new RegExp(`\\s*\\(${escapeRegex(beden)}\\)\\s*$`, 'i');
    return ad.replace(re, '').trim();
}

function formatUrunAdiWithBeden(u) {
    if (!u) return '';
    const ad = String(u.urun_adi || '').trim();
    const beden = String(u.beden || '').trim();
    if (!beden) return ad;
    const re = new RegExp(`\\(${escapeRegex(beden)}\\)`, 'i');
    return re.test(ad) ? ad : `${ad} (${beden})`;
}

function findUrunFromTalep(talep, urunler) {
    if (!talep || !talep.urun || !Array.isArray(urunler)) return null;
    const raw = String(talep.urun);
    const bedenMatch = raw.match(/\(([^)]+)\)\s*$/);
    const bedenStr = bedenMatch ? bedenMatch[1].trim().toUpperCase() : '';
    const kodPart = raw.split(' - ')[0].trim().toUpperCase();

    if (bedenStr) {
        const sameBeden = urunler.find(
            u => String(u.beden || '').toUpperCase() === bedenStr && u.urun_kodu && raw.toUpperCase().includes(getBaseUrunKodu(u).toUpperCase())
        );
        if (sameBeden) return sameBeden;
    }
    const exactCode = urunler.find(u => u.urun_kodu && raw.includes(u.urun_kodu));
    if (exactCode && !bedenStr) return exactCode;

    if (kodPart && bedenStr) {
        const byKodAndBeden = urunler.find(
            u => getBaseUrunKodu(u).toUpperCase() === kodPart && String(u.beden || '').toUpperCase() === bedenStr
        );
        if (byKodAndBeden) return byKodAndBeden;
    }
    return urunler.find(u => raw.includes(getBaseUrunKodu(u)) || raw.includes(getBaseUrunAdi(u))) || null;
}

const LEGACY_NUMERIC_SKU_RE = /^[WMKBE]-\d+-\d+/i;
const LEGACY_SERI_NAME_RE = /\bSeri-\d+\b/i;

function isLegacyOrOrphanTalep(talep, urunler) {
    const raw = String(talep && talep.urun ? talep.urun : '').trim();
    if (!raw) return true;
    if (LEGACY_NUMERIC_SKU_RE.test(raw) || LEGACY_SERI_NAME_RE.test(raw)) return true;
    if (Array.isArray(urunler) && urunler.length > 0 && !findUrunFromTalep(talep, urunler)) {
        return true;
    }
    return false;
}

function eslesenGirisEmirleriniBul(items, urunler, onayTalepleri) {
    const adaylar = (onayTalepleri || [])
        .filter(t => t.tip === 'FABRIKA_TALEBI' && (t.durum === 'ONAYLANDI' || t.durum === 'ILETILDI'))
        .slice()
        .reverse();

    const kullanilan = new Set();
    const perUrun = new Map();
    const hepsi = [];

    items.forEach(it => {
        const u = urunler.find(x => Number(x.id) === Number(it.urunId));
        if (!u) return;

        const urunAdaylari = adaylar.filter(t => {
            if (kullanilan.has(t.id)) return false;
            const eslesenUrun = findUrunFromTalep(t, urunler);
            return eslesenUrun && Number(eslesenUrun.id) === Number(u.id);
        });

        let kalan = Number(it.adet) || 0;
        const eslesen = [];
        urunAdaylari.forEach(t => {
            const gereken = Number(t.miktar) || 0;
            if (gereken > 0 && kalan >= gereken) {
                kalan -= gereken;
                kullanilan.add(t.id);
                eslesen.push(t);
                hepsi.push(t);
            }
        });
        if (eslesen.length) perUrun.set(Number(it.urunId), eslesen);
    });

    return { perUrun, hepsi };
}

function emirKelimeleri(s) {
    return String(s || '')
        .toLocaleLowerCase('tr')
        .split(/[^a-z0-9çğıöşüâîû]+/)
        .filter(w => w.length > 2 && !EMIR_GENEL_KELIMELER.has(w));
}

function ortakKelimeSayisi(a, b) {
    const kb = new Set(emirKelimeleri(b));
    return emirKelimeleri(a).filter(w => kb.has(w)).length;
}

function emirinMagazasi(talep) {
    let en = null;
    let enSkor = 0;
    const anaBaslik = String((talep && talep.baslik) || '').split(' | ')[0];
    MAGAZA_LISTESI.forEach(m => {
        const skor = ortakKelimeSayisi(anaBaslik, m);
        if (skor > enSkor) {
            en = m;
            enSkor = skor;
        }
    });
    return en;
}

function parseKismiSevkBilgisi(baslik) {
    const m = String(baslik || '').match(/Kısmi Sevk \((\d+) ad\. gönderildi(?:,\s*(\d+) ad\. kaldı)?\)(?::\s*([^|]+))?/i);
    if (!m) return null;
    return {
        gonderilen: Number(m[1]) || 0,
        kalan: m[2] != null ? Number(m[2]) : null,
        personel: (m[3] || '').trim()
    };
}

function buildKismiSevkBaslik(mevcutBaslik, buSevkAdet, yeniKalanAdet, personelAd) {
    const onceki = parseKismiSevkBilgisi(mevcutBaslik);
    const toplamGonderilen = (onceki ? onceki.gonderilen : 0) + (Number(buSevkAdet) || 0);
    const temizParcalar = String(mevcutBaslik || '')
        .split(' | ')
        .map(p => p.trim())
        .filter(p => p && !/^Kısmi Sevk \(/i.test(p));
    temizParcalar.push(`Kısmi Sevk (${toplamGonderilen} ad. gönderildi, ${Number(yeniKalanAdet)} ad. kaldı): ${personelAd}`);
    return {
        baslik: sanitizeText(temizParcalar.join(' | '), 500),
        toplamGonderilen
    };
}

function eslesenCikisEmirleriniBul(items, magaza, urunler, onayTalepleri) {
    const adaylar = (onayTalepleri || [])
        .filter(t => t.durum === 'ONAYLANDI' && (t.tip === 'MAGAZA_TALEBI' || t.tip === 'FABRIKA_IADE'))
        .map(t => ({ t, m: emirinMagazasi(t) }))
        .filter(x => !x.m || x.m === magaza);

    const kullanilan = new Set();
    const perUrun = new Map();
    const hepsi = [];
    const kismi = [];

    items.forEach(it => {
        const u = urunler.find(x => Number(x.id) === Number(it.urunId));
        if (!u) return;
        const urunAdaylari = adaylar
            .filter(x => {
                if (kullanilan.has(x.t.id)) return false;
                const eslesenUrun = findUrunFromTalep(x.t, urunler);
                return eslesenUrun && Number(eslesenUrun.id) === Number(u.id);
            })
            .sort((a, b) => ((b.m === magaza ? 1 : 0) - (a.m === magaza ? 1 : 0)) || (Number(a.t.id) - Number(b.t.id)));

        let kalan = Number(it.adet) || 0;
        const eslesen = [];
        urunAdaylari.forEach(x => {
            const emirMiktar = Number(x.t.miktar) || 0;
            if (emirMiktar > 0 && kalan >= emirMiktar) {
                kalan -= emirMiktar;
                kullanilan.add(x.t.id);
                eslesen.push(x.t);
                hepsi.push(x.t);
            }
        });

        // Tam eşleşmeden sonra kalan çıkış adedi varsa ve açık emirden azsa kısmi sevkiyat olarak emirden düş
        if (kalan > 0) {
            const kismiAday = urunAdaylari.find(x => !kullanilan.has(x.t.id) && (Number(x.t.miktar) || 0) > kalan);
            if (kismiAday) {
                const gonderilen = kalan;
                const kalanEmir = (Number(kismiAday.t.miktar) || 0) - gonderilen;
                kalan = 0;
                kullanilan.add(kismiAday.t.id);
                eslesen.push(kismiAday.t);
                kismi.push({
                    talep: kismiAday.t,
                    urun: u,
                    gonderilen,
                    kalanEmir
                });
            }
        }

        if (eslesen.length) perUrun.set(Number(it.urunId), eslesen);
    });

    return { perUrun, hepsi, kismi };
}

function sanitizeText(val, maxLen = 200) {
    return String(val == null ? '' : val).trim().slice(0, maxLen);
}

function parsePositiveInt(val, { min = 1, max = 1000000 } = {}) {
    const n = Number(val);
    if (!Number.isInteger(n) || n < min || n > max) return null;
    return n;
}

function normalizeItemsByUrunId(rawItems, { min = 1, max = 100000 } = {}) {
    const map = new Map();
    for (const it of Array.isArray(rawItems) ? rawItems : []) {
        const urunId = parsePositiveInt(it && it.urunId, { min: 1 });
        const adet = parsePositiveInt(it && it.adet, { min, max });
        if (urunId === null || adet === null) {
            return { items: null, invalid: true };
        }
        map.set(urunId, (map.get(urunId) || 0) + adet);
    }
    const items = Array.from(map.entries()).map(([urunId, adet]) => ({ urunId, adet }));
    return { items, invalid: false };
}

function formatEmirConflictMessage(emir, contextLabel = 'İşlem', fallbackId = null) {
    const id = emir && emir.id != null ? Number(emir.id) : (fallbackId != null ? Number(fallbackId) : null);
    const idLabel = id ? `İş Emri #${id}` : 'İş emri';
    const durum = String((emir && emir.durum) || '').toUpperCase();
    const baslik = String((emir && emir.baslik) || '');

    if (durum === 'TAMAMLANDI') {
        const m = baslik.match(/\|\s*(?:Giriş Tamamlandı|Sevkiyatı Yapan|Kabul Eden|Tamamlayan):\s*([^|]+)/i);
        const kisi = m && m[1] ? m[1].trim() : '';
        if (kisi) {
            return `${contextLabel} çakışması: ${idLabel} daha önce ${kisi} tarafından tamamlandı. Mükerrer stok işlemi engellendi.`;
        }
        return `${contextLabel} çakışması: ${idLabel} daha önce başka bir personel tarafından tamamlandı. Mükerrer stok işlemi engellendi.`;
    }
    if (durum === 'REDDEDILDI') {
        return `${contextLabel} çakışması: ${idLabel} daha önce iptal edildi veya reddedildi. İşlem engellendi.`;
    }
    return `${contextLabel} çakışması: ${idLabel} artık aktif değil${durum ? ` (Durum: ${durum})` : ''}. İşlem engellendi.`;
}

module.exports = {
    TEDARIKCI_LISTESI,
    getBaseUrunKodu,
    getBaseUrunAdi,
    formatUrunAdiWithBeden,
    findUrunFromTalep,
    isLegacyOrOrphanTalep,
    eslesenGirisEmirleriniBul,
    eslesenCikisEmirleriniBul,
    emirinMagazasi,
    parseKismiSevkBilgisi,
    buildKismiSevkBaslik,
    sanitizeText,
    parsePositiveInt,
    normalizeItemsByUrunId,
    formatEmirConflictMessage
};
