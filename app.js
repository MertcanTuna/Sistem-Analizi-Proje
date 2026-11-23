/**
- GODEER Depo ve Stok Yönetim Sistemi (WMS)
- CENG 409 - Sistem Analizi ve Tasarımı (2026-2027)
- Supabase Gerçek Zamanlı Bulut Veritabanı Entegrasyonu
 */

// ==========================================
// 1. SUPABASE BULUT BAĞLANTISI YAPILANDIRMASI
// ==========================================
const SUPABASE_URL = 'https://eqoegtyftvuzvmsvjcmb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_KNPIG3Le3PHV2Yb4rhKRTw_i_gvsQXT';

let supabaseClient = null;
if (window.supabase && typeof window.supabase.createClient === 'function') {
    try {
        supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
        console.log('GODEER WMS: Supabase istemcisi başarıyla bağlandı.');
    } catch (err) {
        console.warn('Supabase başlatılırken hata:', err);
    }
}

// Varsayılan / Yedek Başlangıç Verileri
const DEFAULT_STATE = {
    version: '2.4',
    urunler: [
        { id: 1, urun_kodu: 'W/COAT/BLK/M', urun_adi: 'Siyah Deri Şişme Mont', kategori: 'Kadın', alt_kategori: 'Mont', renk: 'Siyah', beden: 'M', raf_konumu: 'A-01-01', mevcut_stok: 35, kritik_stok: 8 },
        { id: 2, urun_kodu: 'W/KNIT/ECR/S', urun_adi: 'Oversize Triko Kazak Ekru', kategori: 'Kadın', alt_kategori: 'Kazak', renk: 'Ekru', beden: 'S', raf_konumu: 'A-01-02', mevcut_stok: 50, kritik_stok: 10 },
        { id: 3, urun_kodu: 'W/JEAN/BLU/38', urun_adi: 'Yüksek Bel Geniş Paça Jean', kategori: 'Kadın', alt_kategori: 'Pantolon', renk: 'Mavi', beden: '38', raf_konumu: 'A-02-01', mevcut_stok: 4, kritik_stok: 10 },
        { id: 4, urun_kodu: 'W/DRS/PRT/M', urun_adi: 'Çiçek Desenli Kruvaze Elbise', kategori: 'Kadın', alt_kategori: 'Elbise', renk: 'Desenli', beden: 'M', raf_konumu: 'A-02-02', mevcut_stok: 18, kritik_stok: 5 },
        { id: 5, urun_kodu: 'M/PRK/KHA/L', urun_adi: 'Su Geçirmez Kapüşonlu Parka', kategori: 'Erkek', alt_kategori: 'Mont', renk: 'Haki', beden: 'L', raf_konumu: 'B-01-01', mevcut_stok: 22, kritik_stok: 6 },
        { id: 6, urun_kodu: 'M/TSH/NAV/M', urun_adi: 'Slim Fit Polo Yaka Tişört', kategori: 'Erkek', alt_kategori: 'Tişört', renk: 'Lacivert', beden: 'M', raf_konumu: 'B-01-02', mevcut_stok: 65, kritik_stok: 15 },
        { id: 7, urun_kodu: 'M/PNT/BEI/32', urun_adi: 'Casual Chino Pantolon Bej', kategori: 'Erkek', alt_kategori: 'Pantolon', renk: 'Bej', beden: '32', raf_konumu: 'B-02-01', mevcut_stok: 3, kritik_stok: 8 },
        { id: 8, urun_kodu: 'M/SWT/GRY/XL', urun_adi: 'Fermuarlı Kapüşonlu Sweatshirt', kategori: 'Erkek', alt_kategori: 'Sweatshirt', renk: 'Gri', beden: 'XL', raf_konumu: 'B-02-02', mevcut_stok: 28, kritik_stok: 5 },
        { id: 9, urun_kodu: 'K/COAT/NAV/6-7Y', urun_adi: 'Dinozor Baskılı Şişme Çocuk Mont', kategori: 'Çocuk', alt_kategori: 'Mont', renk: 'Lacivert', beden: '6-7 Yaş', raf_konumu: 'C-01-01', mevcut_stok: 15, kritik_stok: 5 },
        { id: 10, urun_kodu: 'K/TRK/GRY/8-9Y', urun_adi: '2li Pamuklu Eşofman Takımı', kategori: 'Çocuk', alt_kategori: 'Eşofman', renk: 'Gri', beden: '8-9 Yaş', raf_konumu: 'C-01-02', mevcut_stok: 40, kritik_stok: 10 },
        { id: 11, urun_kodu: 'K/PJM/BLU/5-6Y', urun_adi: 'Baskılı Pamuklu Pijama Takımı', kategori: 'Çocuk', alt_kategori: 'Pijama', renk: 'Mavi', beden: '5-6 Yaş', raf_konumu: 'C-02-01', mevcut_stok: 2, kritik_stok: 8 },
        { id: 12, urun_kodu: 'B/RMP/WHT/9-12M', urun_adi: 'Peluş Kulaklı Bebek Tulum', kategori: 'Bebek', alt_kategori: 'Tulum', renk: 'Beyaz', beden: '9-12 Ay', raf_konumu: 'D-01-01', mevcut_stok: 30, kritik_stok: 6 },
        { id: 13, urun_kodu: 'B/BDY/MLT/6-9M', urun_adi: '3lü Organik Pamuklu Body Set', kategori: 'Bebek', alt_kategori: 'Body', renk: 'Renkli', beden: '6-9 Ay', raf_konumu: 'D-01-02', mevcut_stok: 5, kritik_stok: 10 },
        { id: 101, urun_kodu: 'M/COAT/BLK/L', urun_adi: 'Erkek Kapüşonlu Şişme Mont', kategori: 'Erkek', alt_kategori: 'Mont | Ceket', renk: 'Siyah', beden: 'L', raf_konumu: 'B-01-01', mevcut_stok: 30, kritik_stok: 8 },
        { id: 102, urun_kodu: 'M/TRNC/BEI/L', urun_adi: 'Erkek Su İtici Klasik Trençkot', kategori: 'Erkek', alt_kategori: 'Trençkot | Yağmurluk', renk: 'Bej', beden: 'L', raf_konumu: 'B-01-02', mevcut_stok: 18, kritik_stok: 5 },
        { id: 103, urun_kodu: 'M/KNIT/NAV/M', urun_adi: 'Erkek Bisiklet Yaka Triko Kazak', kategori: 'Erkek', alt_kategori: 'Kazak | Hırka', renk: 'Lacivert', beden: 'M', raf_konumu: 'B-01-03', mevcut_stok: 40, kritik_stok: 10 },
        { id: 104, urun_kodu: 'M/SWT/GRY/XL', urun_adi: 'Erkek Şardonlu Kapüşonlu Sweatshirt', kategori: 'Erkek', alt_kategori: 'Sweatshirt', renk: 'Gri', beden: 'XL', raf_konumu: 'B-02-01', mevcut_stok: 35, kritik_stok: 8 },
        { id: 105, urun_kodu: 'M/TSH/WHT/M', urun_adi: 'Erkek Pamuklu Basic Bisiklet Yaka Tişört', kategori: 'Erkek', alt_kategori: 'Tişört', renk: 'Beyaz', beden: 'M', raf_konumu: 'B-02-02', mevcut_stok: 75, kritik_stok: 15 },
        { id: 106, urun_kodu: 'M/SHRT/BLU/L', urun_adi: 'Erkek Oxford Düğmeli Uzun Kollu Gömlek', kategori: 'Erkek', alt_kategori: 'Gömlek', renk: 'Mavi', beden: 'L', raf_konumu: 'B-02-03', mevcut_stok: 45, kritik_stok: 10 },
        { id: 107, urun_kodu: 'M/JEAN/IND/32', urun_adi: 'Erkek Slim Fit Esnek Jean Pantolon', kategori: 'Erkek', alt_kategori: 'Jean', renk: 'İndigo', beden: '32', raf_konumu: 'B-03-01', mevcut_stok: 50, kritik_stok: 12 },
        { id: 108, urun_kodu: 'M/PNT/KHA/34', urun_adi: 'Erkek Gabardin Slim Fit Chino Pantolon', kategori: 'Erkek', alt_kategori: 'Pantolon', renk: 'Haki', beden: '34', raf_konumu: 'B-03-02', mevcut_stok: 32, kritik_stok: 8 },
        { id: 109, urun_kodu: 'M/JOG/ANT/L', urun_adi: 'Erkek Cepli Rahat Kalıp Eşofman Altı', kategori: 'Erkek', alt_kategori: 'Eşofman Altı', renk: 'Antrasit', beden: 'L', raf_konumu: 'B-03-03', mevcut_stok: 28, kritik_stok: 7 },
        { id: 110, urun_kodu: 'M/SPRT/BLK/M', urun_adi: 'Erkek Nefes Alan Antrenman Üstü', kategori: 'Erkek', alt_kategori: 'Spor Giyim', renk: 'Siyah', beden: 'M', raf_konumu: 'B-04-01', mevcut_stok: 24, kritik_stok: 6 },
        { id: 111, urun_kodu: 'M/SUIT/NAV/50', urun_adi: 'Erkek Slim Fit Klasik Takım Elbise', kategori: 'Erkek', alt_kategori: 'Takım Elbise', renk: 'Lacivert', beden: '50', raf_konumu: 'B-04-02', mevcut_stok: 12, kritik_stok: 4 },
        { id: 112, urun_kodu: 'M/SET/GRY/L', urun_adi: 'Erkek Oversize İkili Uyumlu Set', kategori: 'Erkek', alt_kategori: 'Uyumlu Setler', renk: 'Gri', beden: 'L', raf_konumu: 'B-04-03', mevcut_stok: 20, kritik_stok: 5 },
        { id: 113, urun_kodu: 'M/SHRT/BEI/32', urun_adi: 'Erkek Keten Karışımlı Bermuda Şort', kategori: 'Erkek', alt_kategori: 'Şort | Bermuda', renk: 'Bej', beden: '32', raf_konumu: 'B-05-01', mevcut_stok: 36, kritik_stok: 8 }
    ],
    personeller: [
        { id: 1, ad: 'Mertcan Tuna', username: 'yonetici', sifre: '1234', rol: 'Depo Müdürü / Yönetici', alanlar: ['Tüm Sistem ve Yönetim', 'Personel Ekleme & Yetki Yönetimi', 'Mağaza & Fabrika İade Onay Masası'], rolTipi: 'yonetici' },
        { id: 2, ad: 'Ahmet Yılmaz', username: 'giris', sifre: '1234', rol: 'Stok Giriş Personeli', alanlar: ['Stok Girişi & Mal Kabul (Peron-A)', 'Genel Ürün Kataloğu Görüntüleme'], rolTipi: 'giris' },
        { id: 3, ad: 'Mehmet Demir', username: 'kontrol', sifre: '1234', rol: 'Stok Kontrol Personeli', alanlar: ['Raflar Arası Transfer', 'Fiziki Sayım & Raf Fark Düzeltme', 'Raf Sorgulama & Uyuşmazlık Kontrolü', 'Genel Ürün Kataloğu Görüntüleme'], rolTipi: 'kontrol' },
        { id: 4, ad: 'Selin Kaya', username: 'cikis', sifre: '1234', rol: 'Stok Çıkış Personeli', alanlar: ['Stok Çıkış & Sevkiyat Yükleme (Peron-B)', 'Genel Ürün Kataloğu Görüntüleme'], rolTipi: 'cikis' }
    ],
    girisHareketleri: [
        { saat: '10:15', urunKodu: 'M/PRK/KHA/L', urunAdi: 'Su Geçirmez Kapüşonlu Parka', miktar: 20, raf: 'B-01-01', personel: 'Ahmet Yılmaz' },
        { saat: '11:40', urunKodu: 'W/COAT/BLK/M', urunAdi: 'Siyah Deri Şişme Mont', miktar: 35, raf: 'A-01-01', personel: 'Ahmet Yılmaz' }
    ],
    cikisHareketleri: [
        { saat: '13:10', urunKodu: 'M/TSH/NAV/M', urunAdi: 'Slim Fit Polo Yaka Tişört', miktar: 15, raf: 'B-01-02', magaza: 'GODEER Cevahir AVM Mağazası', personel: 'Selin Kaya' },
        { saat: '14:25', urunKodu: 'K/TRK/GRY/8-9Y', urunAdi: '2li Pamuklu Eşofman Takımı', miktar: 10, raf: 'C-01-02', magaza: 'GODEER Zorlu Center Mağazası', personel: 'Selin Kaya' }
    ],
    sayimHareketleri: [
        { tarih: 'Bugün 09:30', urun: 'Yüksek Bel Geniş Paça Jean', eski: 6, yeni: 4, fark: -2, gerekce: 'Askıda defolu ürün ayrıldı' }
    ],
    onayTalepleri: [
        { id: 101, tip: 'MAGAZA_TALEBI', baslik: 'GODEER Cevahir AVM Mağazası Acil Sevkiyat', urun: 'Siyah Deri Şişme Mont', miktar: 10, tarih: 'Bugün 15:30', durum: 'BEKLEMEDE' },
        { id: 102, tip: 'FABRIKA_IADE', baslik: 'Üretici Fabrika Geri Çağırma (Dikiş Hatası)', urun: 'Casual Chino Pantolon Bej', miktar: 5, tarih: 'Bugün 14:10', durum: 'BEKLEMEDE' },
        { id: 103, tip: 'MEVSIM_DONUSU', baslik: 'Sezon Sonu Yazlık Ürünlerin Depoya İadesi', urun: 'Slim Fit Polo Yaka Tişört', miktar: 30, tarih: 'Bugün 11:00', durum: 'BEKLEMEDE' }
    ]
};

function loadState() {
    const raw = localStorage.getItem('godeer_wms_state');
    if (!raw) {
        saveState(DEFAULT_STATE);
        return DEFAULT_STATE;
    }
    try {
        const parsed = JSON.parse(raw);
        if (!parsed.version || parsed.version !== '2.4') {
            saveState(DEFAULT_STATE);
            return DEFAULT_STATE;
        }
        return parsed;
    } catch {
        saveState(DEFAULT_STATE);
        return DEFAULT_STATE;
    }
}

function saveState(newState) {
    localStorage.setItem('godeer_wms_state', JSON.stringify(newState));
}

let APP_STATE = loadState();
let currentUser = null;
let current
