'use strict';

const { sbSelectAll } = require('./_lib/supabase');
const { sendJson, requireAuth, canManageOnay, handleApiError } = require('./_lib/security');
const {
    getBaseUrunKodu,
    getBaseUrunAdi,
    findUrunFromTalep,
    isLegacyOrOrphanTalep,
    emirinMagazasi,
    parseKismiSevkBilgisi
} = require('./_lib/domain');
const { STYLES, colLetter, buildXlsxBuffer } = require('./_lib/xlsx');

const TR_DATE_FMT = new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
});

function formatTrTarihSaat(val) {
    if (!val) return '-';
    const d = val instanceof Date ? val : new Date(val);
    if (isNaN(d.getTime())) return '-';
    return TR_DATE_FMT.format(d).replace(',', '');
}

function getFileDateStamp(d = new Date()) {
    const parts = new Intl.DateTimeFormat('tr-TR', {
        timeZone: 'Europe/Istanbul',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    }).formatToParts(d);
    const map = {};
    parts.forEach(p => { map[p.type] = p.value; });
    return `${map.year || '2026'}-${map.month || '01'}-${map.day || '01'}_${map.hour || '00'}-${map.minute || '00'}`;
}

function parseDetayliBaslik(rawBaslik) {
    const parcalar = String(rawBaslik || '')
        .split(' | ')
        .map(s => s.trim())
        .filter(Boolean);
    const ana = parcalar[0] || '';
    const m = ana.match(/^(.*?)\s*\(([^)]+)\):\s*(.*)$/);
    const tipOnEk = m ? m[1].trim() : '';
    const acan = m ? m[2].trim() : '';
    const anaAciklama = m ? m[3].trim() : ana;

    const adimlar = [];
    parcalar.slice(1).forEach(p => {
        const idx = p.indexOf(':');
        if (idx > 0) {
            adimlar.push({
                etiket: p.slice(0, idx).trim(),
                kisi: p.slice(idx + 1).trim()
            });
        } else {
            adimlar.push({ etiket: '', kisi: p });
        }
    });

    return { ana, tipOnEk, acan, anaAciklama, adimlar };
}

function parseUrunBilgisiFromTalep(talep, urunler) {
    const u = findUrunFromTalep(talep, urunler);
    if (u) {
        return {
            kod: getBaseUrunKodu(u),
            ad: getBaseUrunAdi(u),
            beden: u.beden || '-',
            raf: u.raf_konumu || '-'
        };
    }
    const raw = String((talep && talep.urun) || '').trim();
    const bedenM = raw.match(/\(([^)]+)\)\s*$/);
    const beden = bedenM ? bedenM[1].trim() : '-';
    const kodParts = raw.split(' - ');
    const kod = kodParts[0] ? kodParts[0].trim() : '-';
    const adRaw = kodParts.slice(1).join(' - ').trim() || raw || '-';
    const ad = bedenM ? adRaw.replace(/\s*\([^)]+\)\s*$/, '').trim() : adRaw;
    return { kod, ad, beden, raf: '-' };
}

function makeMergedBannerRows(colCount, titleText, subtitleText) {
    const titleCells = Array.from({ length: colCount }, (_, i) => ({
        v: i === 0 ? titleText : '',
        s: STYLES.BANNER_TITLE
    }));
    const subCells = Array.from({ length: colCount }, (_, i) => ({
        v: i === 0 ? subtitleText : '',
        s: STYLES.BANNER_SUB
    }));
    const blankCells = Array.from({ length: colCount }, () => ({ v: '', s: STYLES.BLANK }));
    const endCol = colLetter(colCount - 1);
    return {
        rows: [
            { height: 28, cells: titleCells },
            { height: 22, cells: subCells },
            { height: 10, cells: blankCells }
        ],
        merges: [`A1:${endCol}1`, `A2:${endCol}2`]
    };
}

function buildTalepRaporKaydi(t, urunler) {
    const b = parseDetayliBaslik(t.baslik);
    const uBilgi = parseUrunBilgisiFromTalep(t, urunler);
    const kismi = parseKismiSevkBilgisi(t.baslik);
    const miktarNum = Number(t.miktar) || 0;

    let kategori = t.tip;
    let durumText = t.durum;
    let durumStyle = STYLES.CENTER;
    let kaynakBirim = b.acan || '-';
    let aciklama = b.anaAciklama || '-';
    let raporMiktar = miktarNum;

    if (t.tip === 'FABRIKA_TALEBI') {
        kategori = 'Fabrika Tedarik Talebi';
        kaynakBirim = b.acan ? `${b.acan} (Tedarik Talep Eden)` : 'Yönetim / Stok Kontrol';
        if (t.durum === 'TAMAMLANDI') {
            durumText = 'GİRİŞ TAMAMLANDI';
            durumStyle = STYLES.STATUS_GREEN;
        } else if (t.durum === 'REDDEDILDI') {
            durumText = 'GİRİŞ EMRİ İPTAL EDİLDİ';
            durumStyle = STYLES.STATUS_ROSE;
        } else {
            durumText = 'TEDARİK İSTENDİ';
            durumStyle = STYLES.STATUS_INDIGO;
        }
    } else if (t.tip === 'MAGAZA_TALEBI' || t.tip === 'FABRIKA_IADE') {
        kategori = t.tip === 'MAGAZA_TALEBI' ? 'Mağaza Sevkiyat Talebi' : 'Fabrika İade Talebi';
        kaynakBirim = emirinMagazasi(t) || b.ana || (t.tip === 'FABRIKA_IADE' ? 'Fabrika İadesi' : 'Mağaza');
        aciklama = b.ana;
        if (t.durum === 'BEKLEMEDE') {
            durumText = 'ONAY BEKLİYOR';
            durumStyle = STYLES.STATUS_AMBER;
        } else if (t.durum === 'ONAYLANDI') {
            if (kismi && kismi.gonderilen > 0) {
                durumText = `KISMİ SEVK (${kismi.gonderilen} AD.) • KALAN ${miktarNum} AD. BEKLİYOR`;
                durumStyle = STYLES.STATUS_AMBER;
                aciklama = `${b.ana} (İlk Emir: ${kismi.gonderilen + miktarNum} ad. • Gönderilen: ${kismi.gonderilen} ad. • Kalan: ${miktarNum} ad.)`;
            } else {
                durumText = 'ONAYLANDI • SEVK BEKLİYOR';
                durumStyle = STYLES.STATUS_BLUE;
            }
        } else if (t.durum === 'REDDEDILDI') {
            durumText = 'REDDEDİLDİ';
            durumStyle = STYLES.STATUS_ROSE;
        } else if (t.durum === 'TAMAMLANDI') {
            if (kismi && kismi.gonderilen > 0) {
                raporMiktar = kismi.gonderilen + miktarNum;
                durumText = `SEVK EDİLDİ (TOPLAM ${raporMiktar} AD.)`;
                aciklama = `${b.ana} (${kismi.gonderilen} ad. kısmi + ${miktarNum} ad. tamamlama sevkiyatı)`;
            } else {
                durumText = 'SEVK EDİLDİ';
            }
            durumStyle = STYLES.STATUS_GREEN;
        }
    } else if (t.tip === 'GIRIS_UYUSMAZLIK') {
        kategori = 'Sevkiyat Uyuşmazlık Tutanağı';
        kaynakBirim = b.acan ? `${b.acan} (Stok Giriş)` : 'Stok Giriş Personeli';
        aciklama = b.anaAciklama.replace(/\s*•\s*/g, ' | ');
        if (t.durum === 'BEKLEMEDE') {
            durumText = 'UYUŞMAZLIK • YÖNETİCİ KARARI BEKLİYOR';
            durumStyle = STYLES.STATUS_ROSE;
        } else {
            durumText = 'UYUŞMAZLIK TUTANAĞI • KARARA BAĞLANDI';
            durumStyle = STYLES.STATUS_ROSE;
        }
    } else if (t.tip === 'TEDARIK_TALEBI') {
        kategori = 'Eksik / Kısmi Stok Bildirimi';
        kaynakBirim = b.acan ? `${b.acan} (Stok Çıkış)` : 'Stok Çıkış Personeli';
        aciklama = b.anaAciklama;
        if (t.durum === 'BEKLEMEDE') {
            durumText = 'EKSİK STOK • İNCELEME BEKLİYOR';
            durumStyle = STYLES.STATUS_AMBER;
        } else if (t.durum === 'TAMAMLANDI') {
            durumText = 'EKSİK STOK BİLDİRİMİ • SEVKİYAT TAMAMLANDI';
            durumStyle = STYLES.STATUS_GREEN;
        } else {
            durumText = 'EKSİK STOK BİLDİRİMİ • İNCELENDİ';
            durumStyle = STYLES.STATUS_AMBER;
        }
    }

    const islemYapanlar = b.adimlar
        .filter(a => !/^Kısmi Sevk \(/i.test(a.etiket))
        .map(a => (a.etiket ? `${a.kisi} (${a.etiket})` : a.kisi));
    if (islemYapanlar.length === 0 && kismi && kismi.personel) {
        islemYapanlar.push(`${kismi.personel} (Kısmi Sevk)`);
    }
    const islemYapanStr = islemYapanlar.length > 0
        ? islemYapanlar.join(' • ')
        : (t.tip === 'FABRIKA_TALEBI' ? 'Mal Kabul Girişi Bekleniyor' : '-');

    const sortTs = new Date(t.islem_tarihi || t.created_at || 0).getTime() || 0;

    return {
        sortTs,
        sonIslemTarihi: formatTrTarihSaat(t.islem_tarihi || t.created_at),
        kayitTarihi: formatTrTarihSaat(t.created_at),
        referansNo: `Talep #${t.id}`,
        kategori,
        urunKodu: uBilgi.kod,
        urunAdi: uBilgi.ad,
        beden: uBilgi.beden,
        raf: uBilgi.raf,
        miktar: raporMiktar,
        durumText,
        durumStyle,
        kaynakBirim,
        islemYapan: islemYapanStr,
        aciklama
    };
}

module.exports = async function handler(req, res) {
    try {
        if ((req.method || 'GET').toUpperCase() !== 'GET') {
            return sendJson(res, 405, { error: 'Desteklenmeyen HTTP metodu.' });
        }

        const user = await requireAuth(req, res);
        if (!user) return;

        if (!canManageOnay(user)) {
            return sendJson(res, 403, { error: 'Yetki hatası: İşlem geçmişi Excel raporu yalnızca Yönetici yetkisindedir.' });
        }

        const [urunler, onayTalepleri, hareketler] = await Promise.all([
            sbSelectAll('urunler', 'select=*&order=id.asc'),
            sbSelectAll('onay_talepleri', 'select=*&order=created_at.desc'),
            sbSelectAll('stok_hareketleri', 'select=*&order=created_at.desc')
        ]);

        const urunMap = new Map((urunler || []).map(u => [Number(u.id), u]));

        const temizTalepler = (onayTalepleri || []).filter(
            t =>
                t.tip !== 'RAF_TANIMI' &&
                t.tip !== 'RAF_SILINDI' &&
                t.tip !== 'KARANTINA_KAYDI' &&
                t.tip !== 'MAGAZA_DEFOLU_IADE' &&
                !isLegacyOrOrphanTalep(t, urunler || [])
        );

        // =====================================================
        // SAYFA 1: ONAY, TEDARİK VE İŞLEM GEÇMİŞİ (ANA RAPOR)
        // =====================================================
        const gecmisTalepler = temizTalepler
            .filter(t => t.durum !== 'BEKLEMEDE' || t.tip === 'FABRIKA_TALEBI')
            .map(t => buildTalepRaporKaydi(t, urunler || []));

        const fiiliGirisKayitlari = (hareketler || [])
            .filter(h => h.islem_turu === 'GIRIS')
            .map(h => {
                const u = urunMap.get(Number(h.urun_id));
                const kod = u ? getBaseUrunKodu(u) : (h.urun_kodu ? getBaseUrunKodu({ urun_kodu: h.urun_kodu, beden: h.beden }) : `#${h.urun_id || '-'}`);
                const ad = u ? getBaseUrunAdi(u) : (h.urun_adi || 'Ürün');
                const beden = u ? (u.beden || '-') : (h.beden || '-');
                const ts = h.created_at ? new Date(h.created_at).getTime() : 0;
                const stokDetay = (h.onceki_stok != null && h.sonraki_stok != null)
                    ? ` (Stok: ${h.onceki_stok} → ${h.sonraki_stok})`
                    : '';
                return {
                    sortTs: ts,
                    sonIslemTarihi: formatTrTarihSaat(h.created_at),
                    kayitTarihi: formatTrTarihSaat(h.created_at),
                    referansNo: `Giriş #${h.id}`,
                    kategori: 'Fiili Mal Kabul (Stok Girişi)',
                    urunKodu: kod,
                    urunAdi: ad,
                    beden,
                    raf: h.hedef_raf || (u ? u.raf_konumu : '-'),
                    miktar: Number(h.miktar) || 0,
                    durumText: 'STOK GİRİŞİ YAPILDI',
                    durumStyle: STYLES.STATUS_TEAL,
                    kaynakBirim: h.kaynak_tedarikci || '-',
                    islemYapan: h.personel || 'Sistem',
                    aciklama: `Tedarikçi / Kaynak: ${h.kaynak_tedarikci || '-'} • Yerleştirilen Raf: ${h.hedef_raf || '-'}${stokDetay}`
                };
            });

        const birlesikGecmis = [...gecmisTalepler, ...fiiliGirisKayitlari]
            .sort((a, b) => (b.sortTs || 0) - (a.sortTs || 0));

        const now = new Date();
        const raporTarihStr = formatTrTarihSaat(now);
        const s1Headers = [
            'Sıra',
            'Son İşlem Tarihi',
            'Talep / Kayıt Tarihi',
            'Referans No',
            'İşlem Kategorisi',
            'Ürün Kodu',
            'Ürün Adı',
            'Beden',
            'Raf Konumu',
            'Miktar (Adet)',
            'İşlem Sonucu / Durum',
            'Talebi Açan / Kaynak Birim',
            'Onaylayan / İşlemi Yapan',
            'Detaylı Açıklama & Notlar'
        ];
        const s1Widths = [7, 18, 18, 13, 27, 16, 28, 9, 13, 14, 34, 28, 32, 48];
        const s1Banner = makeMergedBannerRows(
            s1Headers.length,
            'GODEER DEPO YÖNETİM SİSTEMİ — ONAY, TEDARİK VE İŞLEM GEÇMİŞİ RAPORU',
            `Rapor Tarihi: ${raporTarihStr}   |   Raporu Alan: ${user.ad} (${user.rol})   |   Toplam İşlem Kaydı: ${birlesikGecmis.length}`
        );

        const s1DataRows = birlesikGecmis.map((r, idx) => ({
            height: 22,
            cells: [
                { v: idx + 1, s: STYLES.CENTER, t: 'n' },
                { v: r.sonIslemTarihi, s: STYLES.CENTER },
                { v: r.kayitTarihi, s: STYLES.CENTER },
                { v: r.referansNo, s: STYLES.CENTER },
                { v: r.kategori, s: STYLES.DEFAULT },
                { v: r.urunKodu, s: STYLES.CENTER },
                { v: r.urunAdi, s: STYLES.DEFAULT },
                { v: r.beden, s: STYLES.CENTER },
                { v: r.raf, s: STYLES.CENTER },
                { v: r.miktar, s: STYLES.NUMBER_BOLD, t: 'n' },
                { v: r.durumText, s: r.durumStyle },
                { v: r.kaynakBirim, s: STYLES.TEXT_WRAP },
                { v: r.islemYapan, s: STYLES.TEXT_WRAP },
                { v: r.aciklama, s: STYLES.TEXT_WRAP }
            ]
        }));

        const s1LastRow = Math.max(4, 4 + s1DataRows.length);
        const sheet1 = {
            name: 'Onay İşlem Geçmişi',
            columns: s1Widths,
            freezeRow: 4,
            autoFilterRef: `A4:${colLetter(s1Headers.length - 1)}${s1LastRow}`,
            merges: s1Banner.merges,
            rows: [
                ...s1Banner.rows,
                { height: 26, cells: s1Headers.map(h => ({ v: h, s: STYLES.TABLE_HEADER })) },
                ...s1DataRows
            ]
        };

        // =====================================================
        // SAYFA 2: YÖNETİCİ ÖZETİ & ONAY BEKLEYEN TALEPLER
        // =====================================================
        const bekleyenTalepler = temizTalepler
            .filter(t => t.durum === 'BEKLEMEDE' && t.tip !== 'FABRIKA_TALEBI')
            .map(t => buildTalepRaporKaydi(t, urunler || []));

        const ozetSayac = [
            {
                ad: 'İstenen Fabrika Tedarikleri (Mal Kabul Bekleyen)',
                liste: temizTalepler.filter(t => t.tip === 'FABRIKA_TALEBI' && (t.durum === 'ONAYLANDI' || t.durum === 'ILETILDI')),
                stil: STYLES.STATUS_INDIGO
            },
            {
                ad: 'Tamamlanan Fabrika Tedarik Emirleri',
                liste: temizTalepler.filter(t => t.tip === 'FABRIKA_TALEBI' && t.durum === 'TAMAMLANDI'),
                stil: STYLES.STATUS_GREEN
            },
            {
                ad: 'İptal Edilen Fabrika Giriş Emirleri',
                liste: temizTalepler.filter(t => t.tip === 'FABRIKA_TALEBI' && t.durum === 'REDDEDILDI'),
                stil: STYLES.STATUS_ROSE
            },
            {
                ad: 'Fiili Mal Kabul (Stok Giriş) Kayıtları',
                liste: fiiliGirisKayitlari,
                stil: STYLES.STATUS_TEAL
            },
            {
                ad: 'Onaylanan & Sevkiyatı Tamamlanan Mağaza / İade Emirleri',
                liste: temizTalepler.filter(t => (t.tip === 'MAGAZA_TALEBI' || t.tip === 'FABRIKA_IADE') && t.durum === 'TAMAMLANDI'),
                stil: STYLES.STATUS_GREEN
            },
            {
                ad: 'Onaylı • Sevkiyat Bekleyen Emirler (Kısmi Sevkler Dahil)',
                liste: temizTalepler.filter(t => (t.tip === 'MAGAZA_TALEBI' || t.tip === 'FABRIKA_IADE') && t.durum === 'ONAYLANDI'),
                stil: STYLES.STATUS_BLUE
            },
            {
                ad: 'Yönetici Tarafından Reddedilen Mağaza / İade Talepleri',
                liste: temizTalepler.filter(t => (t.tip === 'MAGAZA_TALEBI' || t.tip === 'FABRIKA_IADE') && t.durum === 'REDDEDILDI'),
                stil: STYLES.STATUS_ROSE
            },
            {
                ad: 'Sevkiyat Uyuşmazlık Tutanakları (Stok Giriş Bildirimleri)',
                liste: temizTalepler.filter(t => t.tip === 'GIRIS_UYUSMAZLIK'),
                stil: STYLES.STATUS_ROSE
            },
            {
                ad: 'Eksik / Kısmi Stok Bildirimleri (Stok Çıkış Bildirimleri)',
                liste: temizTalepler.filter(t => t.tip === 'TEDARIK_TALEBI'),
                stil: STYLES.STATUS_AMBER
            },
            {
                ad: 'Şu An Yönetici Onayı / İncelemesi Bekleyen Açık Kayıtlar',
                liste: bekleyenTalepler,
                stil: STYLES.STATUS_AMBER
            }
        ];

        const s2Widths = [46, 18, 22, 24, 38];
        const s2Banner = makeMergedBannerRows(
            5,
            'GODEER YÖNETİM PANELİ — İŞLEM ÖZETİ VE BEKLEYEN ONAYLAR',
            `Rapor Tarihi: ${raporTarihStr}   |   Raporu Alan: ${user.ad}   |   Aktif Ürün Varyantı: ${(urunler || []).length}`
        );

        const s2Rows = [
            ...s2Banner.rows,
            {
                height: 25,
                cells: ['İşlem Grubu / Kategori', 'Kayıt Sayısı', 'Toplam Ürün Adedi', 'Kategori Durumu', 'Açıklama'].map(h => ({
                    v: h,
                    s: STYLES.TABLE_HEADER
                }))
            },
            ...ozetSayac.map(o => {
                const toplamMiktar = o.liste.reduce((acc, x) => acc + (Number(x.miktar) || 0), 0);
                return {
                    height: 22,
                    cells: [
                        { v: o.ad, s: STYLES.DEFAULT },
                        { v: o.liste.length, s: STYLES.NUMBER_BOLD, t: 'n' },
                        { v: toplamMiktar, s: STYLES.NUMBER_BOLD, t: 'n' },
                        { v: o.liste.length > 0 ? `${o.liste.length} Kayıt Mevcut` : 'Kayıt Yok', s: o.stil },
                        { v: `Toplam ${o.liste.length} işlemde ${toplamMiktar} adet ürün`, s: STYLES.DEFAULT }
                    ]
                };
            }),
            { height: 12, cells: Array.from({ length: 5 }, () => ({ v: '', s: STYLES.BLANK })) },
            {
                height: 24,
                cells: [
                    { v: `ŞU AN YÖNETİCİ MASASINDA BEKLEYEN AÇIK TALEPLER (${bekleyenTalepler.length} KAYIT)`, s: STYLES.SECTION_HEADER },
                    { v: '', s: STYLES.SECTION_HEADER },
                    { v: '', s: STYLES.SECTION_HEADER },
                    { v: '', s: STYLES.SECTION_HEADER },
                    { v: '', s: STYLES.SECTION_HEADER }
                ]
            },
            {
                height: 24,
                cells: ['Ürün (Kod - Ad - Beden)', 'Referans & Tarih', 'Miktar (Adet)', 'Talep Türü', 'Başlık / Açıklama'].map(h => ({
                    v: h,
                    s: STYLES.TABLE_HEADER
                }))
            },
            ...(bekleyenTalepler.length > 0
                ? bekleyenTalepler.map(b => ({
                    height: 22,
                    cells: [
                        { v: `${b.urunKodu} - ${b.urunAdi} (${b.beden})`, s: STYLES.DEFAULT },
                        { v: `${b.referansNo} • ${b.kayitTarihi}`, s: STYLES.CENTER },
                        { v: b.miktar, s: STYLES.NUMBER_BOLD, t: 'n' },
                        { v: b.kategori, s: b.durumStyle },
                        { v: b.aciklama, s: STYLES.TEXT_WRAP }
                    ]
                }))
                : [
                    {
                        height: 22,
                        cells: [
                            { v: 'Şu an onay bekleyen açık talep bulunmamaktadır.', s: STYLES.DEFAULT },
                            { v: '-', s: STYLES.CENTER },
                            { v: 0, s: STYLES.CENTER, t: 'n' },
                            { v: 'TEMİZ', s: STYLES.STATUS_GREEN },
                            { v: '-', s: STYLES.DEFAULT }
                        ]
                    }
                ])
        ];

        const s2SectionRowNum = 4 + ozetSayac.length + 2;
        const sheet2 = {
            name: 'Özet ve Bekleyenler',
            columns: s2Widths,
            freezeRow: 4,
            merges: [...s2Banner.merges, `A${s2SectionRowNum}:E${s2SectionRowNum}`],
            rows: s2Rows
        };

        // =====================================================
        // SAYFA 3: TÜM DEPO STOK HAREKETLERİ (FİZİKİ DENETİM)
        // =====================================================
        const HAREKET_ETIKET = {
            GIRIS: { ad: 'Mal Kabul (Stok Girişi)', s: STYLES.STATUS_GREEN },
            CIKIS: { ad: 'Sevkiyat (Stok Çıkışı)', s: STYLES.STATUS_BLUE },
            TRANSFER: { ad: 'Raflar Arası Transfer', s: STYLES.STATUS_AMBER },
            SAYIM_DUZELTME: { ad: 'Fiziki Sayım Fark Düzeltme', s: STYLES.STATUS_INDIGO },
            KARANTINA_GIRIS: { ad: 'Karantina Girişi (Defolu)', s: STYLES.STATUS_ROSE },
            KARANTINA_CIKIS: { ad: 'Karantina Çıkışı', s: STYLES.STATUS_TEAL }
        };

        const s3Headers = [
            'Sıra',
            'İşlem Tarihi',
            'Hareket Türü',
            'Ürün Kodu',
            'Ürün Adı',
            'Beden',
            'Miktar / Fark',
            'Önceki Stok',
            'Sonraki Stok',
            'Raf Konumu',
            'Tedarikçi / Hedef Mağaza',
            'İşlemi Yapan Personel',
            'Açıklama / Gerekçe'
        ];
        const s3Widths = [7, 18, 26, 16, 28, 9, 14, 13, 13, 13, 30, 26, 38];
        const s3Banner = makeMergedBannerRows(
            s3Headers.length,
            'GODEER DEPO YÖNETİM SİSTEMİ — TÜM FİZİKİ STOK HAREKETLERİ DENETİM KAYDI',
            `Rapor Tarihi: ${raporTarihStr}   |   Toplam Stok Hareketi: ${(hareketler || []).length}`
        );

        const s3DataRows = (hareketler || []).map((h, idx) => {
            const u = urunMap.get(Number(h.urun_id));
            const kod = u ? getBaseUrunKodu(u) : (h.urun_kodu ? getBaseUrunKodu({ urun_kodu: h.urun_kodu, beden: h.beden }) : `#${h.urun_id || '-'}`);
            const ad = u ? getBaseUrunAdi(u) : (h.urun_adi || 'Ürün');
            const beden = u ? (u.beden || '-') : (h.beden || '-');
            const meta = HAREKET_ETIKET[h.islem_turu] || { ad: h.islem_turu || '-', s: STYLES.CENTER };
            const taraf = h.kaynak_tedarikci && h.hedef_magaza
                ? `${h.kaynak_tedarikci} → ${h.hedef_magaza}`
                : (h.kaynak_tedarikci || h.hedef_magaza || '-');
            return {
                height: 21,
                cells: [
                    { v: idx + 1, s: STYLES.CENTER, t: 'n' },
                    { v: formatTrTarihSaat(h.created_at), s: STYLES.CENTER },
                    { v: meta.ad, s: meta.s },
                    { v: kod, s: STYLES.CENTER },
                    { v: ad, s: STYLES.DEFAULT },
                    { v: beden, s: STYLES.CENTER },
                    { v: Number(h.miktar) || 0, s: STYLES.NUMBER_BOLD, t: 'n' },
                    { v: h.onceki_stok != null ? Number(h.onceki_stok) : '-', s: STYLES.CENTER },
                    { v: h.sonraki_stok != null ? Number(h.sonraki_stok) : '-', s: STYLES.CENTER },
                    { v: h.hedef_raf || (u ? u.raf_konumu : '-'), s: STYLES.CENTER },
                    { v: taraf, s: STYLES.TEXT_WRAP },
                    { v: h.personel || 'Sistem', s: STYLES.DEFAULT },
                    { v: h.aciklama || '-', s: STYLES.TEXT_WRAP }
                ]
            };
        });

        const s3LastRow = Math.max(4, 4 + s3DataRows.length);
        const sheet3 = {
            name: 'Tüm Depo Hareketleri',
            columns: s3Widths,
            freezeRow: 4,
            autoFilterRef: `A4:${colLetter(s3Headers.length - 1)}${s3LastRow}`,
            merges: s3Banner.merges,
            rows: [
                ...s3Banner.rows,
                { height: 25, cells: s3Headers.map(h => ({ v: h, s: STYLES.TABLE_HEADER })) },
                ...s3DataRows
            ]
        };

        const xlsxBuf = buildXlsxBuffer([sheet1, sheet2, sheet3]);
        const filename = `GODEER_Onay_Islem_Gecmisi_Raporu_${getFileDateStamp(now)}.xlsx`;

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-Length', String(xlsxBuf.length));
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        res.end(xlsxBuf);
    } catch (err) {
        return handleApiError(res, err);
    }
};
