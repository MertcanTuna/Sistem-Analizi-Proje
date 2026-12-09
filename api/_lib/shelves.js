'use strict';

const { sbSelectAll, sbInsert, pgEq } = require('./supabase');

/**
 * GODEER WMS - Raf Kodlama ve Yönetim Altyapısı
 *
 * Raf Kodu Formatı: [BLOK]-[KORİDOR]-[GÖZ]  (Örn: A-01-01, K-01-01)
 * - Normal Depo Blokları: A (Kadın), B (Erkek), C (Çocuk), D (Bebek), E..Z (K hariç Ek Depo Blokları)
 * - Karantina Deposu Bloğu: K (Mağazadan gelen defolu ürünler - mevcut sağlam stoğa eklenmez)
 * - KORİDOR: Her blokta varsayılan 5 koridor (01 - 05)
 * - GÖZ: Her koridorda varsayılan 10 raf gözü (01 - 10)
 *
 * Başlangıç Kapasitesi:
 * - Sağlam Depo: 4 Blok (A, B, C, D) × 5 Koridor × 10 Göz = 200 Raf.
 * - Karantina Deposu: 1 Blok (K) × 5 Koridor × 10 Göz = 50 Karantina Rafı (K-01-01 .. K-05-10).
 */

const VARSAYILAN_BLOKLAR = ['A', 'B', 'C', 'D'];
const KARANTINA_BLOK = 'K';
const KORIDOR_PER_BLOK = 5;
const GOZ_PER_KORIDOR = 10;

const BLOK_ETIKETLERI = {
    A: 'A Blok (Kadın)',
    B: 'B Blok (Erkek)',
    C: 'C Blok (Çocuk)',
    D: 'D Blok (Bebek)',
    K: 'K Blok (Karantina Deposu)'
};

const RAF_KODU_RE = /^([A-Z]{1,2})-(\d{2,3})-(\d{2,3})$/;

function getBlokEtiketi(blok) {
    const b = String(blok || '').trim().toUpperCase();
    if (!b) return 'Depo Bloğu';
    return BLOK_ETIKETLERI[b] || `${b} Blok (Ek Depo)`;
}

function formatRafKodu(blok, koridor, goz) {
    const b = String(blok || '').trim().toUpperCase();
    const k = String(Number(koridor)).padStart(2, '0');
    const g = String(Number(goz)).padStart(2, '0');
    return `${b}-${k}-${g}`;
}

function parseRafKodu(kod) {
    const clean = String(kod || '').trim().toUpperCase();
    const m = clean.match(RAF_KODU_RE);
    if (!m) return null;
    return {
        kod: clean,
        blok: m[1],
        koridor: parseInt(m[2], 10),
        goz: parseInt(m[3], 10)
    };
}

function isKarantinaRaf(kod) {
    const parsed = parseRafKodu(kod);
    if (parsed) return parsed.blok === KARANTINA_BLOK;
    return /^K-/i.test(String(kod || '').trim());
}

function compareBlok(a, b) {
    if (a.length !== b.length) return a.length - b.length;
    return a.localeCompare(b, 'en');
}

function compareRafKodu(a, b) {
    const pa = parseRafKodu(a);
    const pb = parseRafKodu(b);
    if (pa && pb) {
        const blkCmp = compareBlok(pa.blok, pb.blok);
        if (blkCmp !== 0) return blkCmp;
        if (pa.koridor !== pb.koridor) return pa.koridor - pb.koridor;
        return pa.goz - pb.goz;
    }
    if (pa) return -1;
    if (pb) return 1;
    return String(a || '').localeCompare(String(b || ''), 'tr', { numeric: true });
}

function indexToBlokHarfi(idx) {
    // 0 -> A, 25 -> Z, 26 -> AA, 27 -> AB ...
    let n = idx;
    let out = '';
    while (n >= 0) {
        out = String.fromCharCode(65 + (n % 26)) + out;
        n = Math.floor(n / 26) - 1;
    }
    return out;
}

function getDefault200Shelves() {
    const list = [];
    for (const blok of VARSAYILAN_BLOKLAR) {
        for (let koridor = 1; koridor <= KORIDOR_PER_BLOK; koridor++) {
            for (let goz = 1; goz <= GOZ_PER_KORIDOR; goz++) {
                list.push(formatRafKodu(blok, koridor, goz));
            }
        }
    }
    return list;
}

function getDefaultKarantinaShelves() {
    const list = [];
    for (let koridor = 1; koridor <= KORIDOR_PER_BLOK; koridor++) {
        for (let goz = 1; goz <= GOZ_PER_KORIDOR; goz++) {
            list.push(formatRafKodu(KARANTINA_BLOK, koridor, goz));
        }
    }
    return list;
}

const DEFAULT_200_SHELVES = Object.freeze(getDefault200Shelves());
const DEFAULT_KARANTINA_SHELVES = Object.freeze(getDefaultKarantinaShelves());

/**
 * Mevcut raf kodlama mantığına (BLOK-KORİDOR-GÖZ, 5 koridor × 10 göz) sadık kalarak
 * sıradaki yeni raf kodlarını üretir.
 *
 * - blok === 'AUTO' (varsayılan): K (Karantina) bloğunu atlayarak A, B, C, D, E, F... sırasıyla
 *   her blokta 5×10=50 raf olacak şekilde sıradaki ilk tanımsız normal depo raf(lar)ını üretir.
 * - blok === 'K': Karantina deposuna K harfi ile başlayan sıradaki yeni rafları üretir (Örn: K-06-01..).
 * - blok === 'A' / 'B' / vb.: Seçilen blokta 10'ar gözlü koridor düzenini koruyarak üretir.
 */
function generateNextShelfCodes(existingIterable, { blok = 'AUTO', adet = 1 } = {}) {
    const count = Math.max(1, Math.min(100, Number(adet) || 1));
    const existing = new Set(
        [...(existingIterable || [])].map(s => String(s || '').trim().toUpperCase()).filter(Boolean)
    );
    const added = [];
    const targetBlok = String(blok || 'AUTO').trim().toUpperCase();

    if (targetBlok && targetBlok !== 'AUTO' && /^[A-Z]{1,2}$/.test(targetBlok)) {
        for (let koridor = 1; koridor <= 999 && added.length < count; koridor++) {
            for (let goz = 1; goz <= GOZ_PER_KORIDOR && added.length < count; goz++) {
                const kod = formatRafKodu(targetBlok, koridor, goz);
                if (!existing.has(kod)) {
                    existing.add(kod);
                    added.push(kod);
                }
            }
        }
        return added;
    }

    for (let bIdx = 0; bIdx < 702 && added.length < count; bIdx++) {
        const blk = indexToBlokHarfi(bIdx);
        if (blk === KARANTINA_BLOK) continue; // K harfi yalnızca Karantina Deposu için ayrılmıştır
        for (let koridor = 1; koridor <= KORIDOR_PER_BLOK && added.length < count; koridor++) {
            for (let goz = 1; goz <= GOZ_PER_KORIDOR && added.length < count; goz++) {
                const kod = formatRafKodu(blk, koridor, goz);
                if (!existing.has(kod)) {
                    existing.add(kod);
                    added.push(kod);
                }
            }
        }
    }
    return added;
}

function isMissingTableError(err) {
    const txt = `${(err && err.message) || ''} ${(err && err.details) || ''} ${(err && err.code) || ''}`;
    return /42P01|PGRST205|does not exist|Could not find the table|schema cache/i.test(txt);
}

async function fetchStoredShelfCodesFromDb() {
    const [raflarRows, fallbackRows] = await Promise.all([
        sbSelectAll('raflar', 'select=raf_kodu&order=id.asc').catch(err => {
            if (isMissingTableError(err)) return [];
            throw err;
        }),
        sbSelectAll('onay_talepleri', `select=urun&tip=${pgEq('RAF_TANIMI')}&order=id.asc`).catch(() => [])
    ]);

    const codes = [];
    for (const r of raflarRows || []) {
        const kod = String(r && r.raf_kodu ? r.raf_kodu : '').trim().toUpperCase();
        if (kod && kod !== 'BOŞTA') codes.push(kod);
    }
    for (const f of fallbackRows || []) {
        const raw = String(f && f.urun ? f.urun : '').trim().toUpperCase();
        const kod = raw.startsWith('RAF:') ? raw.slice(4).trim() : raw;
        if (kod && kod !== 'BOŞTA') codes.push(kod);
    }
    return codes;
}

/**
 * Sistemdeki tüm tanımlı SAĞLAM DEPO raflarını (K-* karantina rafları hariç)
 * sıralı dizi olarak döndürür.
 */
async function loadAllShelves(urunler = []) {
    const set = new Set(DEFAULT_200_SHELVES);
    const dbCodes = await fetchStoredShelfCodesFromDb();

    for (const kod of dbCodes) {
        if (!isKarantinaRaf(kod)) set.add(kod);
    }

    for (const u of urunler || []) {
        const kod = String(u && u.raf_konumu ? u.raf_konumu : '').trim().toUpperCase();
        if (kod && kod !== 'BOŞTA' && !isKarantinaRaf(kod)) set.add(kod);
    }

    return [...set].sort(compareRafKodu);
}

/**
 * Karantina Deposuna ait tüm tanımlı K-* raflarını (varsayılan 50 adet K-01-01..K-05-10 + sonradan eklenen K-* raflar)
 * sıralı dizi olarak döndürür.
 */
async function loadKarantinaShelves(karantinaKayitlari = []) {
    const set = new Set(DEFAULT_KARANTINA_SHELVES);
    const dbCodes = await fetchStoredShelfCodesFromDb();

    for (const kod of dbCodes) {
        if (isKarantinaRaf(kod)) set.add(kod);
    }

    for (const k of karantinaKayitlari || []) {
        const kod = String(k && k.karantina_rafi ? k.karantina_rafi : '').trim().toUpperCase();
        if (kod && isKarantinaRaf(kod)) set.add(kod);
    }

    return [...set].sort(compareRafKodu);
}

/**
 * Yeni üretilen raf kodlarını kalıcı olarak veritabanına kaydeder.
 */
async function addShelvesToDb(shelfCodes, user) {
    const cleanCodes = [...new Set((shelfCodes || []).map(c => String(c || '').trim().toUpperCase()).filter(Boolean))];
    if (cleanCodes.length === 0) return;

    const ekleyen = user ? `${user.ad} (${user.rol})` : 'Sistem';

    try {
        const rows = cleanCodes.map(kod => {
            const parsed = parseRafKodu(kod);
            return {
                raf_kodu: kod,
                blok: parsed ? parsed.blok : kod.charAt(0),
                koridor: parsed ? parsed.koridor : 1,
                goz: parsed ? parsed.goz : 1,
                aciklama: parsed ? getBlokEtiketi(parsed.blok) : 'Ek Raf',
                ekleyen
            };
        });
        await sbInsert('raflar', rows, { returning: false });
        return;
    } catch (err) {
        if (!isMissingTableError(err)) {
            throw err;
        }
    }

    const nowIso = new Date().toISOString();
    const fallbackPayload = cleanCodes.map(kod => ({
        tip: 'RAF_TANIMI',
        baslik: `Sistem Raf Tanımı | Ekleyen: ${ekleyen}`,
        urun: `RAF:${kod}`,
        miktar: 1,
        durum: 'AKTIF',
        islem_tarihi: nowIso
    }));
    await sbInsert('onay_talepleri', fallbackPayload, { returning: false });
}

function mergeShelvesWithUrunler(shelves = [], urunler = []) {
    const set = new Set(
        (shelves || [])
            .map(s => String(s || '').trim().toUpperCase())
            .filter(s => s && s !== 'BOŞTA' && !isKarantinaRaf(s))
    );
    for (const u of urunler || []) {
        const kod = String(u && u.raf_konumu ? u.raf_konumu : '').trim().toUpperCase();
        if (kod && kod !== 'BOŞTA' && !isKarantinaRaf(kod)) set.add(kod);
    }
    return [...set].sort(compareRafKodu);
}

function mergeKarantinaShelves(shelves = [], karantinaKayitlari = []) {
    const set = new Set([
        ...DEFAULT_KARANTINA_SHELVES,
        ...(shelves || []).map(s => String(s || '').trim().toUpperCase()).filter(s => s && isKarantinaRaf(s))
    ]);
    for (const k of karantinaKayitlari || []) {
        const kod = String(k && k.karantina_rafi ? k.karantina_rafi : '').trim().toUpperCase();
        if (kod && isKarantinaRaf(kod)) set.add(kod);
    }
    return [...set].sort(compareRafKodu);
}

module.exports = {
    VARSAYILAN_BLOKLAR,
    KARANTINA_BLOK,
    KORIDOR_PER_BLOK,
    GOZ_PER_KORIDOR,
    DEFAULT_200_SHELVES,
    DEFAULT_KARANTINA_SHELVES,
    getBlokEtiketi,
    formatRafKodu,
    parseRafKodu,
    isKarantinaRaf,
    compareRafKodu,
    generateNextShelfCodes,
    isMissingTableError,
    loadAllShelves,
    loadKarantinaShelves,
    mergeShelvesWithUrunler,
    mergeKarantinaShelves,
    addShelvesToDb
};
