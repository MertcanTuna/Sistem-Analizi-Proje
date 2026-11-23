/**
 * GODEER Depo ve Stok Yönetim Sistemi (WMS)
 * CENG 409 - Sistem Analizi ve Tasarımı (2026-2027)
 * Supabase Gerçek Zamanlı Bulut Veritabanı Entegrasyonu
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

// ==========================================
// 400 ÜRÜN KATALOĞU OLUŞTURUCU (KADIN, ERKEK, ÇOCUK, BEBEK)
// Kod Formatı: [Cinsiyet(1 Harf)]-[Kategori(1 Sayı)]-[Sıra(3 Sayı)]-[Beden(2 Sayı)]-[Renk(3 Sayı)]
// ==========================================
function generate400Products() {
    const RENK_LISTESI = [
        { kod: '101', ad: 'Beyaz' },
        { kod: '102', ad: 'Siyah' },
        { kod: '103', ad: 'Lacivert' },
        { kod: '104', ad: 'Gri' },
        { kod: '105', ad: 'Bej' },
        { kod: '106', ad: 'Mavi' },
        { kod: '107', ad: 'Haki' },
        { kod: '108', ad: 'Bordo' },
        { kod: '109', ad: 'Pembe' },
        { kod: '110', ad: 'Taba' }
    ];

    const BEDEN_LISTESI = {
        K: [{ kod: '01', ad: 'XS' }, { kod: '02', ad: 'S' }, { kod: '03', ad: 'M' }, { kod: '04', ad: 'L' }, { kod: '05', ad: 'XL' }],
        E: [{ kod: '01', ad: 'XS' }, { kod: '02', ad: 'S' }, { kod: '03', ad: 'M' }, { kod: '04', ad: 'L' }, { kod: '05', ad: 'XL' }],
        C: [{ kod: '11', ad: '3-4 Yaş' }, { kod: '12', ad: '5-6 Yaş' }, { kod: '13', ad: '7-8 Yaş' }, { kod: '14', ad: '9-10 Yaş' }, { kod: '15', ad: '11-12 Yaş' }],
        B: [{ kod: '21', ad: '0-3 Ay' }, { kod: '22', ad: '3-6 Ay' }, { kod: '23', ad: '6-9 Ay' }, { kod: '24', ad: '9-12 Ay' }, { kod: '25', ad: '12-18 Ay' }, { kod: '26', ad: '18-24 Ay' }]
    };

    const HAM_LISTE = {
        Kadın: [
            // 1: Üst Giyim (1-40)
            [1, 'Üst Giyim', 'Oversize %100 Pamuklu Basic Tişört'], [1, 'Üst Giyim', 'V Yaka Modal Karışımlı Kısa Kollu Tişört'],
            [1, 'Üst Giyim', 'Bisiklet Yaka Fitilli Kaşkorse Tişört'], [1, 'Üst Giyim', 'Kayık Yaka Uzun Kollu Pamuklu Penye'],
            [1, 'Üst Giyim', 'Crop Kesim Büzgülü Pamuklu Tişört'], [1, 'Üst Giyim', 'Sırt Dekolteli Bağlamalı Spor Tişört'],
            [1, 'Üst Giyim', 'Çizgili Denizci Temalı Örme Tişört'], [1, 'Üst Giyim', 'Polo Yaka Pike Dokuma Tişört'],
            [1, 'Üst Giyim', 'Kalın Askılı Kare Yaka Fitilli Atlet'], [1, 'Üst Giyim', 'İnce İp Askılı Saten Dokulu İçlik Atlet'],
            [1, 'Üst Giyim', 'Halter Yaka Esnek Viskon Atlet'], [1, 'Üst Giyim', 'Asimetrik Tek Omuzlu Penye Bluz'],
            [1, 'Üst Giyim', 'U Yaka Kısa Kollu Basic Body'], [1, 'Üst Giyim', 'Uzun Kollu Çıtçıtlı Balıkçı Yaka Body'],
            [1, 'Üst Giyim', 'Vücudu Saran Tül Detaylı Uzun Kollu Body'], [1, 'Üst Giyim', 'Önü Düğümlü Keten Karışımlı Crop Top'],
            [1, 'Üst Giyim', 'Minimal Nakış İşlemeli Relaxed Tişört'], [1, 'Üst Giyim', 'Yıkamalı Vintage Efektli Oversize Tişört'],
            [1, 'Üst Giyim', 'Dantel Biyeli V Yaka Viskon Atlet'], [1, 'Üst Giyim', 'Dik Yaka Kısa Kollu Ribanalı Bluz'],
            [1, 'Üst Giyim', 'Poplin Kumaş Klasik Düğmeli Gömlek'], [1, 'Üst Giyim', 'Oversize %100 Keten Dokuma Gömlek'],
            [1, 'Üst Giyim', 'Gizli Patlı Saten Ofis Gömleği'], [1, 'Üst Giyim', 'Çift Cepli Yıkamalı Denim Gömlek'],
            [1, 'Üst Giyim', 'Kareli Yumuşak Dokulu Oduncu Gömlek'], [1, 'Üst Giyim', 'Hakim Yaka Büzgülü Viskon Gömlek'],
            [1, 'Üst Giyim', 'Kısa Kollu Kruvaze Keten Gömlek'], [1, 'Üst Giyim', 'Fırfır Yaka Brode İşlemeli Pamuklu Gömlek'],
            [1, 'Üst Giyim', 'Çizgili Uzun Tunik Boy Poplin Gömlek'], [1, 'Üst Giyim', 'Balon Kollu Şifon Dokuma Bluz'],
            [1, 'Üst Giyim', 'Degaje Yaka Akışkan Saten Bluz'], [1, 'Üst Giyim', 'Volanlı Omuz Açık Bluz'],
            [1, 'Üst Giyim', 'Önü Bağcıklı Krinkıl Kumaş Bluz'], [1, 'Üst Giyim', 'Peplum Kesim Beli Kemerli Şifon Bluz'],
            [1, 'Üst Giyim', 'Puantiyeli Fiyonk Yakalı Krep Bluz'], [1, 'Üst Giyim', 'Dantel Yakalı Uzun Kollu Dökümlü Bluz'],
            [1, 'Üst Giyim', 'Kolu Manşetli Büzgülü Müslin Gömlek'], [1, 'Üst Giyim', 'Safari Tarzı Apoletli Keten Gömlek'],
            [1, 'Üst Giyim', 'Transparan Kol Detaylı Şifon Gömlek'], [1, 'Üst Giyim', 'Arka Plili Rahat Kesim Oxford Gömlek'],
            // 2: Triko & Sweatshirt (41-55)
            [2, 'Triko & Sweatshirt', 'Bisiklet Yaka Fitilli Basic Triko Kazak'], [2, 'Triko & Sweatshirt', 'Balıkçı Yaka İnce Örme Triko Kazak'],
            [2, 'Triko & Sweatshirt', 'Saç Örgüsü Desenli Kalın Kışlık Kazak'], [2, 'Triko & Sweatshirt', 'V Yaka Oversize Kaşmir Tuşeli Kazak'],
            [2, 'Triko & Sweatshirt', 'Kayık Yaka Ajurlu Mevsimlik Triko'], [2, 'Triko & Sweatshirt', 'Polo Yaka Yarım Fermuarlı Triko Kazak'],
            [2, 'Triko & Sweatshirt', 'Düğmeli Kalın Örgü Uzun Hırka'], [2, 'Triko & Sweatshirt', 'Kısa Crop Kesim Gold Düğmeli Triko Hırka'],
            [2, 'Triko & Sweatshirt', 'Baklava Desenli Kolsuz Triko Süveter'], [2, 'Triko & Sweatshirt', 'Kapüşonlu Kanguru Cepli Şardonlu Sweatshirt'],
            [2, 'Triko & Sweatshirt', 'Fermuarlı Dik Yaka Polar Sweatshirt'], [2, 'Triko & Sweatshirt', 'Kolej Yaka Çıtçıtlı Oversize Sweatshirt'],
            [2, 'Triko & Sweatshirt', 'Bisiklet Yaka Minimal Baskılı Penye Sweatshirt'], [2, 'Triko & Sweatshirt', 'Yarım Fermuarlı Ribanalı Spor Sweatshirt'],
            [2, 'Triko & Sweatshirt', 'Yanı Yırtmaçlı Tunik Boy Şardonlu Sweatshirt'],
            // 3: Alt Giyim (56-75)
            [3, 'Alt Giyim', 'Yüksek Bel Straight Fit Düz Paça Jean'], [3, 'Alt Giyim', 'Mom Fit Yüksek Bel Yıkamalı Kot Pantolon'],
            [3, 'Alt Giyim', 'Geniş Paça Palazzo Denim Pantolon'], [3, 'Alt Giyim', 'Skinny Fit Süper Esnek Toparlayıcı Jean'],
            [3, 'Alt Giyim', 'İspanyol Paça Vintage Kot Pantolon'], [3, 'Alt Giyim', 'Kargo Cepli Bol Kesim Paraşüt Pantolon'],
            [3, 'Alt Giyim', 'Pileli Yüksek Bel Havuç Kesim Kumaş Pantolon'], [3, 'Alt Giyim', 'Geniş Paça Kuşaklı Palazzo Kumaş Pantolon'],
            [3, 'Alt Giyim', 'Beli Lastikli Rahat Kesim %100 Keten Pantolon'], [3, 'Alt Giyim', 'Sigaret Kesim Bilek Boy Ofis Pantolonu'],
            [3, 'Alt Giyim', 'Beli Bağcıklı Şardonlu Jogger Eşofman Altı'], [3, 'Alt Giyim', 'Geniş Paça Fitilli Kadife Pantolon'],
            [3, 'Alt Giyim', 'Yüksek Bel Dikişsiz Toparlayıcı Spor Tayt'], [3, 'Alt Giyim', 'İçi Polarlı Termal Kışlık Tayt'],
            [3, 'Alt Giyim', 'Mat Suni Deri Dar Paça Tayt Pantolon'], [3, 'Alt Giyim', 'Pileli Midi Boy Kloş Şifon Etek'],
            [3, 'Alt Giyim', 'Verev Kesim Akışkan Saten Midi Etek'], [3, 'Alt Giyim', 'Önü Yırtmaçlı Uzun Denim Kalem Etek'],
            [3, 'Alt Giyim', 'Ekose Desenli Pileli Mini Okul Eteği'], [3, 'Alt Giyim', 'Yüksek Bel Keten Karışımlı Bermuda Şort'],
            // 4: Elbise & Tulum (76-88)
            [4, 'Elbise & Tulum', 'Çiçek Desenli V Yaka Şifon Midi Elbise'], [4, 'Elbise & Tulum', 'Fitilli Triko Örme Uzun Kalem Elbise'],
            [4, 'Elbise & Tulum', 'Kuşaklı Poplin Kumaş Gömlek Elbise'], [4, 'Elbise & Tulum', 'İnce Askılı Sırt Dekolteli Saten Gece Elbisesi'],
            [4, 'Elbise & Tulum', 'Kare Yaka Fırfır Kollu Keten Yazlık Elbise'], [4, 'Elbise & Tulum', 'Kruvaze Kesim Kemerli Krep Ofis Elbisesi'],
            [4, 'Elbise & Tulum', 'Balon Kollu Kat Kat Volanlı Müslin Elbise'], [4, 'Elbise & Tulum', 'Bisiklet Yaka Pamuklu Penye Günlük Elbise'],
            [4, 'Elbise & Tulum', 'Askılı Yıkamalı Denim Salopet Elbise'], [4, 'Elbise & Tulum', 'Kuşaklı Keten Karışımlı Kısa Kollu Tulum'],
            [4, 'Elbise & Tulum', 'Uzun Kollu Kemerli Krep Gece Tulumu'], [4, 'Elbise & Tulum', 'Kapüşonlu Pamuklu Spor Sweatshirt Elbise'],
            [4, 'Elbise & Tulum', 'Asimetrik Etek Uçlu Şifon Kokteyl Elbisesi'],
            // 5: Dış Giyim (89-100)
            [5, 'Dış Giyim', 'Kruvaze Yaka Kuşaklı Su İtici Trençkot'], [5, 'Dış Giyim', 'Kapitone Dolgulu Dik Yaka Şişme Mont'],
            [5, 'Dış Giyim', 'Suni Deri Kemerli Biker Ceket'], [5, 'Dış Giyim', 'Kruvaze Gold Düğmeli Klasik Blazer Ceket'],
            [5, 'Dış Giyim', 'Oversize Yıkamalı Klasik Kot Ceket'], [5, 'Dış Giyim', 'Kaşe Kumaş Kuşaklı Uzun Kışlık Kaban'],
            [5, 'Dış Giyim', 'Peluş Dokulu Fermuarlı Kışlık Mont'], [5, 'Dış Giyim', 'Kapüşonlu Hafif Kapitone Şişme Yelek'],
            [5, 'Dış Giyim', 'Su Geçirmez Rüzgarlık & Yağmurluk Parka'], [5, 'Dış Giyim', 'Tüvit Dokuma Kısa Chanel Tarzı Ceket'],
            [5, 'Dış Giyim', 'Süet Görünümlü Püsküllü Mevsimlik Ceket'], [5, 'Dış Giyim', 'Kaz Tüyü Dolgulu Uzun Kapüşonlu Parka Mont']
        ],
        Erkek: [
            // 1: Üst Giyim (1-30)
            [1, 'Üst Giyim', 'Regular Fit %100 Pamuklu Basic Tişört'], [1, 'Üst Giyim', 'Oversize Ağır Gramajlı Pamuklu Tişört'],
            [1, 'Üst Giyim', 'V Yaka Modal Karışımlı Kısa Kollu Tişört'], [1, 'Üst Giyim', 'Polo Yaka Pike Dokuma Kısa Kollu Tişört'],
            [1, 'Üst Giyim', 'Uzun Kollu Bisiklet Yaka Pamuklu Penye Tişört'], [1, 'Üst Giyim', 'Fermuarlı Dik Yaka Polo Triko Tişört'],
            [1, 'Üst Giyim', 'Çizgili Denizci Temalı Örme Tişört'], [1, 'Üst Giyim', 'Hakim Yaka Düğmeli Keten Karışımlı Tişört'],
            [1, 'Üst Giyim', 'Kalın Askılı Pamuklu Sporcu Atleti'], [1, 'Üst Giyim', 'Kolsuz Kapüşonlu Antrenman Tişörtü'],
            [1, 'Üst Giyim', 'Slim Fit Süprem Pamuklu İçlik Atlet'], [1, 'Üst Giyim', 'Minimal Nakış Detaylı Relaxed Tişört'],
            [1, 'Üst Giyim', 'Yıkamalı Vintage Efektli Oversize Tişört'], [1, 'Üst Giyim', 'Nefes Alabilen Mikro Delikli Koşu Tişörtü'],
            [1, 'Üst Giyim', 'Kontrast Biyeli Retro Spor Tişört'], [1, 'Üst Giyim', 'Slim Fit Oxford Dokuma Uzun Kollu Gömlek'],
            [1, 'Üst Giyim', 'Regular Fit Poplin Klasik Ofis Gömleği'], [1, 'Üst Giyim', 'Oversize %100 Keten Yazlık Gömlek'],
            [1, 'Üst Giyim', 'Çift Cepli Yıkamalı Denim Kot Gömlek'], [1, 'Üst Giyim', 'Kareli Kalın Dokulu Oduncu Gömleği'],
            [1, 'Üst Giyim', 'Hakim Yaka Kısa Kollu Keten Gömlek'], [1, 'Üst Giyim', 'Gizli Düğmeli Saten Dokulu Davet Gömleği'],
            [1, 'Üst Giyim', 'İnce Çizgili Düğmeli Yaka Pamuklu Gömlek'], [1, 'Üst Giyim', 'Safari Tarzı Apoletli Gabardin Gömlek'],
            [1, 'Üst Giyim', 'Kısa Kollu Tropikal Desenli Viskon Gömlek'], [1, 'Üst Giyim', 'Fitilli Kadife Düğmeli Kışlık Gömlek'],
            [1, 'Üst Giyim', 'Kolu Katlanabilir Apoletli Müslin Gömlek'], [1, 'Üst Giyim', 'Ekose Desenli Yumuşak Flanel Gömlek'],
            [1, 'Üst Giyim', 'Cepsiz Minimalist İtalyan Yaka Gömlek'], [1, 'Üst Giyim', 'Rahat Kesim Kırışmaz Bambu Karışımlı Gömlek'],
            // 2: Triko & Sweatshirt (31-50)
            [2, 'Triko & Sweatshirt', 'Bisiklet Yaka İnce Örme Triko Kazak'], [2, 'Triko & Sweatshirt', 'V Yaka Klasik Merinos Yünü Kazak'],
            [2, 'Triko & Sweatshirt', 'Balıkçı Yaka Fitilli Kışlık Triko Kazak'], [2, 'Triko & Sweatshirt', 'Yarım Fermuarlı Dik Yaka Triko Kazak'],
            [2, 'Triko & Sweatshirt', 'Saç Örgüsü Desenli Kalın Kışlık Kazak'], [2, 'Triko & Sweatshirt', 'Polo Yaka Düğmeli Mevsimlik Triko'],
            [2, 'Triko & Sweatshirt', 'Şal Yaka Kalın Örgü Düğmeli Hırka'], [2, 'Triko & Sweatshirt', 'Fermuarlı Dik Yaka Triko Hırka'],
            [2, 'Triko & Sweatshirt', 'Baklava Desenli Kolsuz Triko Süveter'], [2, 'Triko & Sweatshirt', 'V Yaka İnce Örme Ofis Süveteri'],
            [2, 'Triko & Sweatshirt', 'Kanguru Cepli Kapüşonlu Şardonlu Sweatshirt'], [2, 'Triko & Sweatshirt', 'Bisiklet Yaka Kalın Şardonlu Basic Sweatshirt'],
            [2, 'Triko & Sweatshirt', 'Tam Fermuarlı Kapüşonlu Spor Hırka'], [2, 'Triko & Sweatshirt', 'Yarım Fermuarlı Dik Yaka Polar Sweatshirt'],
            [2, 'Triko & Sweatshirt', 'Kolej Yaka Çıtçıtlı Oversize Sweatshirt'], [2, 'Triko & Sweatshirt', 'Minimal Göğüs Baskılı Penye Sweatshirt'],
            [2, 'Triko & Sweatshirt', 'Yanı Fermuarlı Relaxed Fit Sweatshirt'], [2, 'Triko & Sweatshirt', 'Kapüşonsuz Ribanalı Ağır Kumaş Sweatshirt'],
            [2, 'Triko & Sweatshirt', 'İçi Polarlı Termal Outdoor Sweatshirt'], [2, 'Triko & Sweatshirt', 'Dik Yaka Renk Bloklu Retro Sweatshirt'],
            // 3: Alt Giyim (51-74)
            [3, 'Alt Giyim', 'Slim Fit Esnek Gabardin Chino Pantolon'], [3, 'Alt Giyim', 'Regular Fit Pamuklu Klasik Chino Pantolon'],
            [3, 'Alt Giyim', 'Pileli Havuç Kesim Kumaş Pantolon'], [3, 'Alt Giyim', 'Dar Paça Klasik Takım Elbise Pantolonu'],
            [3, 'Alt Giyim', 'Beli Bağcıklı Keten Karışımlı Yazlık Pantolon'], [3, 'Alt Giyim', 'Kargo Cepli Bol Kesim Gabardin Pantolon'],
            [3, 'Alt Giyim', 'Straight Fit Düz Paça Klasik Kot Pantolon'], [3, 'Alt Giyim', 'Slim Fit Yıkamalı Esnek Jean Pantolon'],
            [3, 'Alt Giyim', 'Tapered Fit Bileğe Daralan Kot Pantolon'], [3, 'Alt Giyim', 'Baggy Fit Geniş Paça Vintage Jean'],
            [3, 'Alt Giyim', 'Skinny Fit Süper Esnek Siyah Jean'], [3, 'Alt Giyim', 'Fitilli Kadife Düz Paça Kışlık Pantolon'],
            [3, 'Alt Giyim', 'Beli Lastikli Paçası Ribanalı Jogger Eşofman Altı'], [3, 'Alt Giyim', 'Düz Paça Kalın Şardonlu Pamuklu Eşofman Altı'],
            [3, 'Alt Giyim', 'Fermuar Cepli Teknik Kumaş Antrenman Eşofmanı'], [3, 'Alt Giyim', 'Su İtici Kumaş Outdoor Trekking Pantolonu'],
            [3, 'Alt Giyim', 'Chino Kesim Pamuklu Diz Üstü Şort'], [3, 'Alt Giyim', 'Kargo Cepli Gabardin Bermuda Şort'],
            [3, 'Alt Giyim', 'Yıkamalı Denim Kot Bermuda Şort'], [3, 'Alt Giyim', 'Beli Bağcıklı Pamuklu Penye Eşofman Şort'],
            [3, 'Alt Giyim', 'Hızlı Kuruyan File Astarlı Deniz Şortu'], [3, 'Alt Giyim', 'Keten Karışımlı Beli Lastikli Yazlık Şort'],
            [3, 'Alt Giyim', 'Çift Taraflı Kullanılabilen Antrenman Şortu'], [3, 'Alt Giyim', 'Esnek Dokuma Koşu ve Fitness Şortu'],
            // 5: Dış Giyim (75-90, 97)
            [5, 'Dış Giyim', 'Kruvaze Yaka Kuşaklı Klasik Trençkot'], [5, 'Dış Giyim', 'Dik Yaka Kapitone Dolgulu Şişme Mont'],
            [5, 'Dış Giyim', 'Kapüşonlu Su Geçirmez Kışlık Parka Mont'], [5, 'Dış Giyim', 'Suni Deri Fermuarlı Biker Ceket'],
            [5, 'Dış Giyim', 'Süet Görünümlü Kolej Yaka Bomber Ceket'], [5, 'Dış Giyim', 'Yıkamalı Klasik Düğmeli Kot Ceket'],
            [5, 'Dış Giyim', 'İçi Peluş Astarlı Sherpa Denim Ceket'], [5, 'Dış Giyim', 'Slim Fit İki Düğmeli Klasik Blazer Ceket'],
            [5, 'Dış Giyim', 'Kareli Yün Karışımlı Spor Ceket'], [5, 'Dış Giyim', 'Kaşe Kumaş Kruvaze Uzun Kışlık Kaban'],
            [5, 'Dış Giyim', 'Hakim Yaka Kısa Kaşe Kaban'], [5, 'Dış Giyim', 'Dik Yaka Hafif Kapitone Şişme Yelek'],
            [5, 'Dış Giyim', 'Çok Cepli Polar Astarlı Outdoor Yelek'], [5, 'Dış Giyim', 'Su İtici Kapüşonlu Rüzgarlık Yağmurluk'],
            [5, 'Dış Giyim', 'Kaz Tüyü Dolgulu Hafif Katlanabilir Mont'], [5, 'Dış Giyim', 'Teknik Kumaş Softshell Fermuarlı Ceket'],
            // 4 & 6: Takım, Pijama & Aksesuar (91-100)
            [4, 'Takım & Pijama', 'Slim Fit Yelekli Klasik Takım Elbise'], [4, 'Takım & Pijama', 'Regular Fit Keten Karışımlı Yazlık Takım Elbise'],
            [4, 'Takım & Pijama', 'Şal Yaka Saten Detaylı Smokin Takım'], [4, 'Takım & Pijama', 'Uzun Kollu Pamuklu Düğmeli Pijama Takımı'],
            [4, 'Takım & Pijama', 'Kısa Kollu Penye Şortlu Ev Pijama Takımı'], [4, 'Takım & Pijama', 'Kareli Flanel Kumaş Alt Pijama Pantolonu'],
            [5, 'Dış Giyim', 'Kapüşonlu Kalın Polar Sabahlık'], [6, 'İç Giyim & Aksesuar', '3lü Paket Pamuklu Likralı Boxer'],
            [6, 'İç Giyim & Aksesuar', '5li Paket Bambu Kısa Soket Çorap'], [6, 'İç Giyim & Aksesuar', 'Hakiki Deri Klasik Tokalı Pantolon Kemeri']
        ],
        Çocuk: [
            // 1: Üst Giyim (1-24)
            [1, 'Üst Giyim', 'Kız Çocuk %100 Pamuklu Basic Bisiklet Yaka Tişört'], [1, 'Üst Giyim', 'Erkek Çocuk Dinozor Baskılı Kısa Kollu Tişört'],
            [1, 'Üst Giyim', 'Kız Çocuk Simli Kelebek Baskılı Penye Tişört'], [1, 'Üst Giyim', 'Erkek Çocuk Çizgili Denizci Temalı Tişört'],
            [1, 'Üst Giyim', 'Kız Çocuk Fırfır Kollu Ribanalı Tişört'], [1, 'Üst Giyim', 'Erkek Çocuk Polo Yaka Pike Dokuma Tişört'],
            [1, 'Üst Giyim', 'Kız Çocuk Önü Düğümlü Crop Penye Tişört'], [1, 'Üst Giyim', 'Erkek Çocuk Uzay ve Gezegen Baskılı Tişört'],
            [1, 'Üst Giyim', 'Kız Çocuk Payetli Çift Taraflı Tasarım Tişört'], [1, 'Üst Giyim', 'Erkek Çocuk Kaykay Desenli Oversize Tişört'],
            [1, 'Üst Giyim', 'Kız Çocuk İnce Askılı Dantel Biyeli Atlet'], [1, 'Üst Giyim', 'Erkek Çocuk Pamuklu Sporcu Baskılı Atlet'],
            [1, 'Üst Giyim', 'Kız Çocuk Uzun Kollu Çizgili Penye Bluz'], [1, 'Üst Giyim', 'Erkek Çocuk Uzun Kollu Reglan Kollu Tişört'],
            [1, 'Üst Giyim', 'Kız Çocuk Yakası Fırfırlı Poplin Gömlek'], [1, 'Üst Giyim', 'Erkek Çocuk Kareli Yumuşak Oduncu Gömleği'],
            [1, 'Üst Giyim', 'Kız Çocuk Çiçek Desenli Şifon Yazlık Bluz'], [1, 'Üst Giyim', 'Erkek Çocuk Hakim Yaka Keten Karışımlı Gömlek'],
            [1, 'Üst Giyim', 'Kız Çocuk Yıkamalı Fırfırlı Denim Gömlek'], [1, 'Üst Giyim', 'Erkek Çocuk Kısa Kollu Tropikal Desenli Gömlek'],
            [1, 'Üst Giyim', 'Kız Çocuk Düğmeli Keten Karışımlı Bluz'], [1, 'Üst Giyim', 'Erkek Çocuk Klasik Oxford Dokuma Okul Gömleği'],
            [1, 'Üst Giyim', 'Kız Çocuk Balon Kollu Brode İşlemeli Bluz'], [1, 'Üst Giyim', 'Erkek Çocuk Çift Cepli Yıkamalı Kot Gömlek'],
            // 2: Triko & Sweatshirt (25-42)
            [2, 'Triko & Sweatshirt', 'Kız Çocuk Saç Örgüsü Desenli Triko Kazak'], [2, 'Triko & Sweatshirt', 'Erkek Çocuk Bisiklet Yaka Çizgili Triko Kazak'],
            [2, 'Triko & Sweatshirt', 'Kız Çocuk Kalp Desenli Yumuşak Dokulu Kazak'], [2, 'Triko & Sweatshirt', 'Erkek Çocuk Yarım Fermuarlı Dik Yaka Triko'],
            [2, 'Triko & Sweatshirt', 'Kız Çocuk Gold Düğmeli Kısa Triko Hırka'], [2, 'Triko & Sweatshirt', 'Erkek Çocuk Baklava Desenli Okul Süveteri'],
            [2, 'Triko & Sweatshirt', 'Kız Çocuk Peluş Astarlı Kapüşonlu Hırka'], [2, 'Triko & Sweatshirt', 'Erkek Çocuk Şal Yaka Düğmeli Örgü Hırka'],
            [2, 'Triko & Sweatshirt', 'Kız Çocuk Balıkçı Yaka Fitilli İnce Triko'], [2, 'Triko & Sweatshirt', 'Erkek Çocuk Renk Bloklu Kalın Kışlık Kazak'],
            [2, 'Triko & Sweatshirt', 'Kız Çocuk Unicorn Baskılı Şardonlu Sweatshirt'], [2, 'Triko & Sweatshirt', 'Erkek Çocuk Kanguru Cepli Kapüşonlu Sweatshirt'],
            [2, 'Triko & Sweatshirt', 'Kız Çocuk Fermuarlı Kulaklı Peluş Sweatshirt'], [2, 'Triko & Sweatshirt', 'Erkek Çocuk Kolej Yaka Çıtçıtlı Sweatshirt Ceket'],
            [2, 'Triko & Sweatshirt', 'Kız Çocuk Volanlı Bisiklet Yaka Penye Sweatshirt'], [2, 'Triko & Sweatshirt', 'Erkek Çocuk Araba Baskılı Kalın Şardonlu Sweatshirt'],
            [2, 'Triko & Sweatshirt', 'Kız Çocuk Crop Kesim Renk Bloklu Sweatshirt'], [2, 'Triko & Sweatshirt', 'Erkek Çocuk Yarım Fermuarlı Polar Sweatshirt'],
            // 3: Alt Giyim (43-60)
            [3, 'Alt Giyim', 'Kız Çocuk Beli Lastikli Esnek Penye Tayt'], [3, 'Alt Giyim', 'Erkek Çocuk Kargo Cepli Gabardin Jogger Pantolon'],
            [3, 'Alt Giyim', 'Kız Çocuk İspanyol Paça Fitilli Kadife Pantolon'], [3, 'Alt Giyim', 'Erkek Çocuk Beli Bağcıklı Yıkamalı Kot Pantolon'],
            [3, 'Alt Giyim', 'Kız Çocuk Mom Fit Yüksek Bel Denim Pantolon'], [3, 'Alt Giyim', 'Erkek Çocuk Regular Fit Esnek Chino Pantolon'],
            [3, 'Alt Giyim', 'Kız Çocuk İçi Polarlı Termal Kışlık Tayt'], [3, 'Alt Giyim', 'Erkek Çocuk Düz Paça Şardonlu Eşofman Altı'],
            [3, 'Alt Giyim', 'Kız Çocuk Geniş Paça Keten Karışımlı Pantolon'], [3, 'Alt Giyim', 'Erkek Çocuk Paçası Ribanalı Spor Eşofman Altı'],
            [3, 'Alt Giyim', 'Kız Çocuk Pileli Ekose Desenli Okul Eteği'], [3, 'Alt Giyim', 'Kız Çocuk Tül Katmanlı Simli Tütü Etek'],
            [3, 'Alt Giyim', 'Kız Çocuk Önü Düğmeli Yıkamalı Kot Etek'], [3, 'Alt Giyim', 'Kız Çocuk Çiçek Desenli Viskon Yazlık Etek'],
            [3, 'Alt Giyim', 'Kız Çocuk Beli Lastikli Kot Bermuda Şort'], [3, 'Alt Giyim', 'Erkek Çocuk Kargo Cepli Pamuklu Bermuda Şort'],
            [3, 'Alt Giyim', 'Kız Çocuk Fırfırlı Keten Karışımlı Yazlık Şort'], [3, 'Alt Giyim', 'Erkek Çocuk Beli Bağcıklı Penye Eşofman Şort'],
            // 4: Elbise & Tulum (61-70, 83-86)
            [4, 'Elbise & Tulum', 'Kız Çocuk Tül Detaylı Prenses Parti Elbisesi'], [4, 'Elbise & Tulum', 'Kız Çocuk Çiçek Desenli Askılı Pamuklu Elbise'],
            [4, 'Elbise & Tulum', 'Kız Çocuk Uzun Kollu Fitilli Triko Elbise'], [4, 'Elbise & Tulum', 'Kız Çocuk Fırfırlı Yıkamalı Kot Salopet Elbise'],
            [4, 'Elbise & Tulum', 'Kız Çocuk Kareli Yakalı Kadife Kışlık Elbise'], [4, 'Elbise & Tulum', 'Kız Çocuk Kapüşonlu Pamuklu Spor Elbise'],
            [4, 'Elbise & Tulum', 'Kız Çocuk Kuşaklı Poplin Gömlek Elbise'], [4, 'Elbise & Tulum', 'Kız Çocuk Keten Karışımlı Düğmeli Salopet Tulum'],
            [4, 'Elbise & Tulum', 'Erkek Çocuk Askılı Yıkamalı Kot Bahçıvan Tulum'], [4, 'Elbise & Tulum', 'Kız Çocuk Çiçekli Şifon Mezuniyet ve Bayram Elbisesi'],
            // 5: Dış Giyim (71-82, 87-88)
            [5, 'Dış Giyim', 'Kız Çocuk Kapitone Dolgulu Şişme Kışlık Mont'], [5, 'Dış Giyim', 'Erkek Çocuk Su Geçirmez Reflektörlü Kayak Montu'],
            [5, 'Dış Giyim', 'Kız Çocuk Suni Kürk Yakalı Kaşe Kaban'], [5, 'Dış Giyim', 'Erkek Çocuk Kapüşonlu İçi Polarlı Parka Mont'],
            [5, 'Dış Giyim', 'Kız Çocuk Yıkamalı İşlemeli Klasik Kot Ceket'], [5, 'Dış Giyim', 'Erkek Çocuk Suni Deri Fermuarlı Biker Ceket'],
            [5, 'Dış Giyim', 'Kız Çocuk Su İtici Kapüşonlu Rüzgarlık Yağmurluk'], [5, 'Dış Giyim', 'Erkek Çocuk Hafif Kapitone Şişme Yelek'],
            [5, 'Dış Giyim', 'Kız Çocuk Peluş Dokulu Fermuarlı Kışlık Ceket'], [5, 'Dış Giyim', 'Erkek Çocuk Su Geçirmez Softshell Outdoor Ceket'],
            [5, 'Dış Giyim', 'Kız Çocuk Kruvaze Yaka Kuşaklı Trençkot'], [5, 'Dış Giyim', 'Erkek Çocuk Kapüşonlu Yağmurluk Panço'],
            [4, 'Pijama & Ev Giyim', 'Kız Çocuk Prenses Baskılı 2li Pamuklu Pijama Takımı'], [4, 'Pijama & Ev Giyim', 'Erkek Çocuk Süper Kahraman Temalı Pijama Takımı'],
            [4, 'Pijama & Ev Giyim', 'Kız Çocuk Kısa Kollu Şortlu Yazlık Pijama Takımı'], [4, 'Pijama & Ev Giyim', 'Erkek Çocuk Kareli Flanel Kışlık Pijama Takımı'],
            [5, 'Dış Giyim', 'Kız Çocuk Kapüşonlu Yumuşak Polar Sabahlık'], [5, 'Dış Giyim', 'Erkek Çocuk Kapüşonlu Pamuklu Havlu Bornoz'],
            // 6: Mayo, Ayakkabı & Aksesuar (89-100)
            [6, 'Plaj & Aksesuar', 'Kız Çocuk Fırfırlı UV Korumalı Yüzücü Mayo'], [6, 'Plaj & Aksesuar', 'Erkek Çocuk Hızlı Kuruyan Desenli Deniz Şortu'],
            [6, 'Plaj & Aksesuar', 'Kız Çocuk 2 Parça Çiçekli Çocuk Bikini Takımı'], [6, 'Plaj & Aksesuar', 'Erkek Çocuk UV Korumalı Uzun Kollu Deniz Tişörtü'],
            [6, 'Ayakkabı & Aksesuar', 'Kız Çocuk Kaydırmaz Tabanlı Işıklı Spor Ayakkabı'], [6, 'Ayakkabı & Aksesuar', 'Erkek Çocuk Cırt Cırtlı Günlük Yürüyüş Ayakkabısı'],
            [6, 'Ayakkabı & Aksesuar', 'Kız Çocuk İçi Kürklü Su Geçirmez Kışlık Bot'], [6, 'Ayakkabı & Aksesuar', 'Erkek Çocuk Su Geçirmez Outdoor Trekking Botu'],
            [6, 'Ayakkabı & Aksesuar', 'Kız Çocuk Fiyonklu Rugan Bayramlık Babet'], [6, 'Ayakkabı & Aksesuar', 'Erkek Çocuk Ortopedik Yazlık Deri Sandalet'],
            [6, 'Ayakkabı & Aksesuar', 'Kız Çocuk 5li Renkli Pamuklu Soket Çorap Seti'], [6, 'Ayakkabı & Aksesuar', 'Erkek Çocuk Desenli Su Geçirmez Okul Sırt Çantası']
        ],
        Bebek: [
            // 1: Body, Zıbın & Üst Giyim (1-5, 15-22)
            [1, 'Üst Giyim', 'Kız Bebek %100 Organik Pamuklu Çıtçıtlı Kısa Kollu Body'], [1, 'Üst Giyim', 'Erkek Bebek Ayıcık Nakışlı Çıtçıtlı Uzun Kollu Body'],
            [1, 'Üst Giyim', 'Kız Bebek Fırfırlı Yakalı Pamuklu Kruvaze Zıbın'], [1, 'Üst Giyim', 'Erkek Bebek Çizgili Denizci Temalı Çıtçıtlı Zıbın'],
            [1, 'Üst Giyim', 'Kız Bebek 3lü Paket Fiyonklu İp Askılı Pamuklu Atlet Body'], [4, 'Tulum & Takım', 'Kız Bebek Çiçek Desenli Uzun Kollu Patikli Tulum'],
            [4, 'Tulum & Takım', 'Erkek Bebek Yıldız Baskılı Fermuarlı Uyku Tulumu'], [4, 'Tulum & Takım', 'Kız Bebek Fırfırlı Fitilli Kadife Salopet Tulum'],
            [4, 'Tulum & Takım', 'Erkek Bebek Ayıcık Cepli Yıkamalı Kot Salopet Tulum'], [4, 'Tulum & Takım', 'Erkek Bebek İçi Polarlı Peluş Kulaklı Astronot Tulum'],
            [4, 'Tulum & Takım', 'Kız Bebek Müslin Kumaş Fırfırlı Askılı Yazlık Tulum'], [4, 'Tulum & Takım', 'Erkek Bebek Papyonlu Kısa Kollu Şortlu Tulum'],
            [4, 'Tulum & Takım', 'Kız Bebek 5li Pamuklu Yeni Doğan Hastane Çıkışı Seti'], [4, 'Tulum & Takım', 'Erkek Bebek 10lu Organik Pamuklu Hastane Çıkışı Seti'],
            [1, 'Üst Giyim', 'Kız Bebek Tavşan Baskılı Kısa Kollu Penye Tişört'], [1, 'Üst Giyim', 'Erkek Bebek Fil Baskılı Bisiklet Yaka Pamuklu Tişört'],
            [1, 'Üst Giyim', 'Kız Bebek Volanlı Keten Karışımlı Yazlık Bluz'], [1, 'Üst Giyim', 'Erkek Bebek Hakim Yaka Müslin Kumaş Bebek Gömleği'],
            [1, 'Üst Giyim', 'Kız Bebek Brode Yakalı Poplin Bebek Gömleği'], [1, 'Üst Giyim', 'Erkek Bebek Kareli Yumuşak Pamuklu Oduncu Gömleği'],
            [1, 'Üst Giyim', 'Kız Bebek Uzun Kollu Fırfır Omuzlu Penye Bluz'], [1, 'Üst Giyim', 'Erkek Bebek Çizgili Reglan Kollu Pamuklu Tişört'],
            // 2: Triko & Sweatshirt (23-34)
            [2, 'Triko & Sweatshirt', 'Kız Bebek Kalp Desenli Yumuşak Triko Kazak'], [2, 'Triko & Sweatshirt', 'Erkek Bebek Saç Örgüsü Desenli Triko Kazak'],
            [2, 'Triko & Sweatshirt', 'Kız Bebek Ahşap Düğmeli Örgü Triko Hırka'], [2, 'Triko & Sweatshirt', 'Erkek Bebek Şal Yaka Düğmeli Bebek Hırkası'],
            [2, 'Triko & Sweatshirt', 'Kız Bebek Ponponlu Kapüşonlu Kalın Örgü Hırka'], [2, 'Triko & Sweatshirt', 'Erkek Bebek Baklava Desenli Triko Bebek Süveteri'],
            [2, 'Triko & Sweatshirt', 'Kız Bebek Peluş Astarlı Kulaklı Kapüşonlu Hırka'], [2, 'Triko & Sweatshirt', 'Erkek Bebek Fermuarlı Dik Yaka Polar Sweatshirt'],
            [2, 'Triko & Sweatshirt', 'Kız Bebek Kedi Baskılı İçi Şardonlu Sweatshirt'], [2, 'Triko & Sweatshirt', 'Erkek Bebek Dinozor Sırt Detaylı Kapüşonlu Sweatshirt'],
            [2, 'Triko & Sweatshirt', 'Kız Bebek Volanlı Bisiklet Yaka Penye Sweatshirt'], [2, 'Triko & Sweatshirt', 'Erkek Bebek Kolej Yaka Çıtçıtlı Bebek Ceketi'],
            // 3: Alt Giyim (35-46)
            [3, 'Alt Giyim', 'Kız Bebek Beli Lastikli Fırfırlı Penye Tayt'], [3, 'Alt Giyim', 'Erkek Bebek Geniş Bel Lastikli Pamuklu Penye Alt'],
            [3, 'Alt Giyim', 'Kız Bebek 2li Paket Çiçekli Pamuklu Patikli Pantolon'], [3, 'Alt Giyim', 'Erkek Bebek Kargo Cepli Yumuşak Gabardin Jogger Pantolon'],
            [3, 'Alt Giyim', 'Kız Bebek Fitilli Kadife Rahat Kesim Bebek Pantolonu'], [3, 'Alt Giyim', 'Erkek Bebek Beli Bağcıklı Yıkamalı Yumuşak Kot Pantolon'],
            [3, 'Alt Giyim', 'Kız Bebek İçi Polarlı Kışlık Bebek Taytı'], [3, 'Alt Giyim', 'Erkek Bebek Paçası Ribanalı Şardonlu Eşofman Altı'],
            [3, 'Alt Giyim', 'Kız Bebek Müslin Kumaş Beli Lastikli Bloomer Şort'], [3, 'Alt Giyim', 'Erkek Bebek Keten Karışımlı Beli Bağcıklı Yazlık Şort'],
            [3, 'Alt Giyim', 'Kız Bebek Tül Detaylı Fırfırlı Bebek Eteği'], [3, 'Alt Giyim', 'Kız Bebek Kot Görünümlü Askılı Etekli Salopet'],
            // 4: Elbise & Takım (47-58, 66-71)
            [4, 'Elbise & Takım', 'Kız Bebek Çiçek Desenli Külotlu Pamuklu Elbise'], [4, 'Elbise & Takım', 'Kız Bebek Tül Etekli Fiyonklu Doğum Günü Elbisesi'],
            [4, 'Elbise & Takım', 'Kız Bebek Fitilli Triko Örme Uzun Kollu Elbise'], [4, 'Elbise & Takım', 'Kız Bebek Müslin Kumaş Fırfırlı Yazlık Bebek Elbisesi'],
            [4, 'Elbise & Takım', 'Kız Bebek Kadife Yakalı Kışlık Bebek Elbisesi'], [4, 'Elbise & Takım', 'Kız Bebek Kot Kumaş Fırfırlı Salopet Elbise'],
            [4, 'Elbise & Takım', 'Erkek Bebek Papyonlu Yelekli Bayramlık Takım'], [4, 'Elbise & Takım', 'Kız Bebek Bandanalı Çiçekli 2li Elbise Takımı'],
            [4, 'Elbise & Takım', 'Erkek Bebek Kapüşonlu Sweatshirt ve Eşofman Altı Takımı'], [4, 'Elbise & Takım', 'Kız Bebek Fırfırlı Bluz ve Tayt 2li Bebek Takımı'],
            [4, 'Elbise & Takım', 'Erkek Bebek Askılı Şort ve Gömlek 2li Yazlık Takım'], [4, 'Elbise & Takım', 'Kız Bebek Triko Kazak ve Pantolon 2li Kışlık Takım'],
            // 5: Dış Giyim (59-65, 72)
            [5, 'Dış Giyim', 'Kız Bebek Kapitone Dolgulu Kapüşonlu Şişme Mont'], [5, 'Dış Giyim', 'Erkek Bebek Su İtici İçi Polarlı Bebek Parkası'],
            [5, 'Dış Giyim', 'Kız Bebek Peluş Dokulu Kulaklı Bebek Montu'], [5, 'Dış Giyim', 'Erkek Bebek Kapitone Hafif Şişme Bebek Yeleği'],
            [5, 'Dış Giyim', 'Kız Bebek Yumuşak Dokulu Yıkamalı Bebek Kot Ceketi'], [5, 'Dış Giyim', 'Erkek Bebek Su Geçirmez Kapüşonlu Bebek Yağmurluğu'],
            [5, 'Dış Giyim', 'Kız Bebek Kruvaze Yaka Kuşaklı Bebek Trençkotu'], [4, 'Uyku & Pijama', 'Kız Bebek 2.5 Tog Çiçekli Elyaf Dolgulu Uyku Tulumu'],
            [4, 'Uyku & Pijama', 'Erkek Bebek 1.0 Tog Araba Desenli Müslin Uyku Tulumu'], [4, 'Uyku & Pijama', 'Kız Bebek Ayıcık Baskılı 2li Pamuklu Pijama Takımı'],
            [4, 'Uyku & Pijama', 'Erkek Bebek Yıldız Desenli Patiksiz Pijama Takımı'], [4, 'Uyku & Pijama', 'Kız Bebek Kısa Kollu Şortlu Yazlık Pijama Takımı'],
            [4, 'Uyku & Pijama', 'Erkek Bebek Fermuarlı Tulum Pijama'], [5, 'Dış Giyim', 'Kız Bebek Tavşan Kulaklı Kapüşonlu %100 Pamuklu Bornoz'],
            // 6: Bebek Bakım, Patik & Aksesuar (73-100)
            [6, 'Aksesuar & Bakım', 'Kız Bebek Fırfırlı UV Korumalı Bebek Mayosu'], [6, 'Aksesuar & Bakım', 'Erkek Bebek Hızlı Kuruyan Desenli Bebek Deniz Şortu'],
            [6, 'Aksesuar & Bakım', 'Erkek Bebek Köpekbalığı Baskılı Yıkanabilir Mayo Bezi'], [6, 'Aksesuar & Bakım', 'Kız Bebek Fiyonklu Pamuklu Penye Bebek Şapkası'],
            [6, 'Aksesuar & Bakım', 'Erkek Bebek Kulaklı Örgü Triko Kışlık Bere'], [6, 'Aksesuar & Bakım', 'Kız Bebek Geniş Siperlikli Müslin Güneş Şapkası'],
            [6, 'Aksesuar & Bakım', 'Erkek Bebek İpli Bağlamalı Pamuklu Yeni Doğan Bonesi'], [6, 'Aksesuar & Bakım', 'Kız Bebek Parmaksız İpli Yumuşak Triko Bebek Eldiveni'],
            [6, 'Aksesuar & Bakım', 'Erkek Bebek Tırmalamayı Önleyici Yeni Doğan Penye Eldiveni'], [6, 'Aksesuar & Bakım', 'Kız Bebek Çıtçıtlı 3lü Fırfırlı Salya Önlüğü'],
            [6, 'Aksesuar & Bakım', 'Erkek Bebek Kollu Su Geçirmez Baskılı Mama Önlüğü'], [6, 'Aksesuar & Bakım', 'Kız Bebek Çift Katlı %100 Pamuklu Çiçekli Ağız Mendili'],
            [6, 'Aksesuar & Bakım', 'Erkek Bebek Triko Örgü Yumuşak Bebek Battaniyesi'], [6, 'Aksesuar & Bakım', 'Kız Bebek Çift Katlı Organik Müslin Kundak Battaniyesi'],
            [6, 'Aksesuar & Bakım', 'Erkek Bebek İçi Peluşlu Puset ve Ana Kucağı Battaniyesi'], [6, 'Ayakkabı & Patik', 'Kız Bebek Kaydırmaz Tabanlı Peluş İlk Adım Pandufu'],
            [6, 'Ayakkabı & Patik', 'Erkek Bebek Cırt Cırtlı Yumuşak Tabanlı İlk Adım Ayakkabısı'], [6, 'Ayakkabı & Patik', 'Kız Bebek Fiyonklu Rugan Yumuşak Bebek Patiği'],
            [6, 'Ayakkabı & Patik', 'Erkek Bebek Örgü Triko Bağcıklı Bebek Patiği'], [6, 'Ayakkabı & Patik', 'Kız Bebek İçi Kürklü Cırt Cırtlı Bebek Kışlık Botu'],
            [6, 'Ayakkabı & Patik', 'Erkek Bebek Hava Alan Fileli İlk Adım Spor Ayakkabısı'], [6, 'Ayakkabı & Patik', 'Kız Bebek Çiçekli Yumuşak Tabanlı Yazlık Sandalet'],
            [6, 'Ayakkabı & Patik', 'Erkek Bebek Kaydırmaz Tabanlı Havuz ve Deniz Patiği'], [6, 'Aksesuar & Bakım', 'Erkek Bebek 5li Paket Altı Kaydırmaz Bebek Soket Çorabı'],
            [6, 'Aksesuar & Bakım', 'Kız Bebek Fiyonklu Diz Altı Pamuklu Bebek Çorabı'], [6, 'Aksesuar & Bakım', 'Kız Bebek Pamuklu Esnek Bebek Külotlu Çorabı'],
            [6, 'Aksesuar & Bakım', 'Kız Bebek Yumuşak Lastikli Fiyonklu Bebek Saç Bandı'], [6, 'Aksesuar & Bakım', 'Kız Bebek Kapitone Çiçek Desenli Anne Bebek Bakım Çantası']
        ]
    };

    const RAF_HARFI = { Kadın: 'A', Erkek: 'B', Çocuk: 'C', Bebek: 'D' };
    const CINSIYET_HARFI = { Kadın: 'K', Erkek: 'E', Çocuk: 'C', Bebek: 'B' };

    const sonuc = [];
    let globalId = 1;

    Object.entries(HAM_LISTE).forEach(([kategori, modeller]) => {
        const cinsHarf = CINSIYET_HARFI[kategori];
        const rafHarf = RAF_HARFI[kategori];
        const bedenHavuzu = BEDEN_LISTESI[cinsHarf];

        modeller.forEach((item, index) => {
            const [grupNo, altKat, ad] = item;
            const siraNo = String(index + 1).padStart(3, '0');
            const seciliBeden = bedenHavuzu[index % bedenHavuzu.length];
            const seciliRenk = RENK_LISTESI[(index + grupNo) % RENK_LISTESI.length];

            const urunKodu = `${cinsHarf}-${grupNo}-${siraNo}-${seciliBeden.kod}-${seciliRenk.kod}`;
            const rafKoridor = String(Math.floor(index / 10) + 1).padStart(2, '0');
            const rafGoz = String((index % 10) + 1).padStart(2, '0');
            const rafKonumu = `${rafHarf}-${rafKoridor}-${rafGoz}`;

            // Bazı ürünlerde gerçekçi kritik stok uyarıları oluşması için dağılım
            const kritikStok = 8;
            const mevcutStok = (index % 17 === 3) ? 4 : ((index % 7 + 2) * 5);

            sonuc.push({
                id: globalId++,
                urun_kodu: urunKodu,
                urun_adi: `${ad} (${seciliRenk.ad})`,
                kategori: kategori,
                alt_kategori: altKat,
                renk: seciliRenk.ad,
                beden: seciliBeden.ad,
                raf_konumu: rafKonumu,
                mevcut_stok: mevcutStok,
                kritik_stok: kritikStok
            });
        });
    });

    return sonuc;
}

// Varsayılan / Yedek Başlangıç Verileri (400 Ürün Yüklü)
const DEFAULT_STATE = {
    version: '2.4',
    urunler: generate400Products(),
    personeller: [
        { id: 1, ad: 'Mertcan Tuna', username: 'yonetici', sifre: '1234', rol: 'Depo Müdürü / Yönetici', alanlar: ['Tüm Sistem ve Yönetim', 'Personel Ekleme & Yetki Yönetimi', 'Mağaza & Fabrika İade Onay Masası'], rolTipi: 'yonetici' },
        { id: 2, ad: 'Ahmet Yılmaz', username: 'giris', sifre: '1234', rol: 'Stok Giriş Personeli', alanlar: ['Stok Girişi & Mal Kabul (Peron-A)', 'Genel Ürün Kataloğu Görüntüleme'], rolTipi: 'giris' },
        { id: 3, ad: 'Mehmet Demir', username: 'kontrol', sifre: '1234', rol: 'Stok Kontrol Personeli', alanlar: ['Raflar Arası Transfer', 'Fiziki Sayım & Raf Fark Düzeltme', 'Raf Sorgulama & Uyuşmazlık Kontrolü', 'Genel Ürün Kataloğu Görüntüleme'], rolTipi: 'kontrol' },
        { id: 4, ad: 'Selin Kaya', username: 'cikis', sifre: '1234', rol: 'Stok Çıkış Personeli', alanlar: ['Stok Çıkış & Sevkiyat Yükleme (Peron-B)', 'Genel Ürün Kataloğu Görüntüleme'], rolTipi: 'cikis' }
    ],
    girisHareketleri: [
        { saat: '10:15', urunKodu: 'E-1-001-01-102', urunAdi: 'Regular Fit %100 Pamuklu Basic Tişört (Siyah)', miktar: 20, raf: 'B-01-01', personel: 'Ahmet Yılmaz' },
        { saat: '11:40', urunKodu: 'K-1-001-01-102', urunAdi: 'Oversize %100 Pamuklu Basic Tişört (Siyah)', miktar: 35, raf: 'A-01-01', personel: 'Ahmet Yılmaz' }
    ],
    cikisHareketleri: [
        { saat: '13:10', urunKodu: 'E-1-004-04-105', urunAdi: 'Polo Yaka Pike Dokuma Kısa Kollu Tişört (Bej)', miktar: 15, raf: 'B-01-04', magaza: 'GODEER Cevahir AVM Mağazası', personel: 'Selin Kaya' },
        { saat: '14:25', urunKodu: 'C-1-002-12-103', urunAdi: 'Erkek Çocuk Dinozor Baskılı Kısa Kollu Tişört (Lacivert)', miktar: 10, raf: 'C-01-02', magaza: 'GODEER Zorlu Center Mağazası', personel: 'Selin Kaya' }
    ],
    sayimHareketleri: [
        { tarih: 'Bugün 09:30', urun: 'Kayık Yaka Uzun Kollu Pamuklu Penye (Bej)', eski: 6, yeni: 4, fark: -2, gerekce: 'Askıda defolu ürün ayrıldı' }
    ],
    onayTalepleri: [
        { id: 101, tip: 'MAGAZA_TALEBI', baslik: 'GODEER Cevahir AVM Mağazası Acil Sevkiyat', urun: 'Oversize %100 Pamuklu Basic Tişört (Siyah)', miktar: 10, tarih: 'Bugün 15:30', durum: 'BEKLEMEDE' },
        { id: 102, tip: 'FABRIKA_IADE', baslik: 'Üretici Fabrika Geri Çağırma (Dikiş Hatası)', urun: 'Slim Fit Esnek Gabardin Chino Pantolon (Bordo)', miktar: 5, tarih: 'Bugün 14:10', durum: 'BEKLEMEDE' },
        { id: 103, tip: 'MEVSIM_DONUSU', baslik: 'Sezon Sonu Yazlık Ürünlerin Depoya İadesi', urun: 'Polo Yaka Pike Dokuma Kısa Kollu Tişört (Bej)', miktar: 30, tarih: 'Bugün 11:00', durum: 'BEKLEMEDE' }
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
let currentActiveView = null;
let aktifKategoriFiltre = 'hepsi';

// ==========================================
// 2. SUPABASE SENKRONİZASYON VE CANLI DİNLEME
// ==========================================
async function syncFromSupabase() {
    if (!supabaseClient) return;

    try {
        // Ürünleri Çek
        const { data: dbUrunler, error: errUrun } = await supabaseClient.from('urunler').select('*').order('id');
        if (!errUrun && dbUrunler && dbUrunler.length >= 400) {
            APP_STATE.urunler = dbUrunler;
        }

        // Personelleri Çek
        const { data: dbPersoneller, error: errPer } = await supabaseClient.from('personeller').select('*').order('id');
        if (!errPer && dbPersoneller && dbPersoneller.length > 0) {
            APP_STATE.personeller = dbPersoneller.map(p => ({
                ...p,
                rolTipi: p.rol_tipi || p.rolTipi || 'ozel'
            }));
        }

        // Onay Taleplerini Çek
        const { data: dbOnaylar, error: errOnay } = await supabaseClient.from('onay_talepleri').select('*').order('id', { ascending: false });
        if (!errOnay && dbOnaylar && dbOnaylar.length > 0) {
            APP_STATE.onayTalepleri = dbOnaylar;
        }

        saveState(APP_STATE);
        refreshAllUI();
        console.log('Supabase: Veriler başarıyla senkronize edildi.');
    } catch (e) {
        console.warn('Supabase veri çekme hatası (yerel önbellek devrede):', e);
    }
}

// Supabase Realtime Kanalı (PostgreSQL Değişikliklerini Canlı Dinleme)
function setupSupabaseRealtime() {
    if (!supabaseClient) return;
    try {
        supabaseClient.channel('schema-db-changes')
            .on('postgres_changes', { event: '*', schema: 'public' }, () => {
                syncFromSupabase();
                showToast('Canlı Supabase: Veritabanı bulutta güncellendi!', 'info');
            })
            .subscribe();
    } catch (e) {
        console.warn('Realtime abonelik hatası:', e);
    }
}

// Sekmeler Arası Yerel Senkron
window.addEventListener('storage', (event) => {
    if (event.key === 'godeer_wms_state') {
        APP_STATE = loadState();
        if (currentUser) {
            refreshAllUI();
        }
    }
});

// ==========================================
// 3. SAYFA YÜKLENİNCE VE GİRİŞ / ÇIKIŞ (AUTH)
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {
    lucide.createIcons();

    // Supabase'den en güncel verileri çek ve canlı dinleyiciyi kur
    await syncFromSupabase();
    setupSupabaseRealtime();

    const savedUser = sessionStorage.getItem('godeer_active_user');
    if (savedUser) {
        try {
            currentUser = JSON.parse(savedUser);
            const freshUser = APP_STATE.personeller.find(p => p.username === currentUser.username);
            if (freshUser) currentUser = freshUser;
            startAppWithUser(currentUser);
        } catch {
            showLoginScreen();
        }
    } else {
        showLoginScreen();
    }
});

function showLoginScreen() {
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('app-shell').classList.add('hidden');
    lucide.createIcons();
}

function quickFillLogin(username, pass) {
    document.getElementById('login-username').value = username;
    document.getElementById('login-password').value = pass;
    handleLogin(new Event('submit'));
}

async function handleLogin(event) {
    if (event) event.preventDefault();
    const uInput = document.getElementById('login-username').value.trim();
    const pInput = document.getElementById('login-password').value.trim();

    APP_STATE = loadState();
    const user = APP_STATE.personeller.find(p => p.username === uInput && p.sifre === pInput);

    if (!user) {
        showToast('HATA: Kullanıcı adı veya şifre hatalı!', 'error');
        return;
    }

    currentUser = user;
    sessionStorage.setItem('godeer_active_user', JSON.stringify(user));
    startAppWithUser(user);
    showToast(`Giriş Yapıldı: ${user.ad} (${user.rol})`, 'success');
}

function handleLogout() {
    currentUser = null;
    sessionStorage.removeItem('godeer_active_user');
    document.getElementById('login-username').value = '';
    document.getElementById('login-password').value = '';
    showLoginScreen();
    showToast('Oturum kapatıldı.', 'info');
}

function startAppWithUser(user) {
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');

    document.getElementById('header-user-name').textContent = user.ad;
    document.getElementById('header-user-role').textContent = user.rol;
    document.getElementById('header-user-avatar').textContent = user.ad.charAt(0);

    buildNavigation(user);
    refreshAllUI();
    lucide.createIcons();
}

function buildNavigation(user) {
    const nav = document.getElementById('nav-role-switcher');
    let navItems = [];

    if (user.rolTipi === 'yonetici') {
        navItems = [
            { id: 'yonetici', label: 'Yönetim Paneli', icon: 'shield-check' },
            { id: 'giris', label: 'Stok Giriş', icon: 'package-plus' },
            { id: 'kontrol', label: 'Stok Kontrol', icon: 'clipboard-check' },
            { id: 'cikis', label: 'Stok Çıkış', icon: 'truck' }
        ];
    } else if (user.rolTipi === 'giris' || user.alanlar.some(a => a.includes('Stok Girişi'))) {
        navItems = [{ id: 'giris', label: 'Stok Girişi & Mal Kabul', icon: 'package-plus' }];
    } else if (user.rolTipi === 'kontrol' || user.alanlar.some(a => a.includes('Transfer') || a.includes('Sayım'))) {
        navItems = [{ id: 'kontrol', label: 'Stok Kontrol & Sayım', icon: 'clipboard-check' }];
    } else if (user.rolTipi === 'cikis' || user.alanlar.some(a => a.includes('Stok Çıkış'))) {
        navItems = [{ id: 'cikis', label: 'Stok Çıkış & Sevkiyat', icon: 'truck' }];
    } else {
        if (user.alanlar.some(a => a.includes('Stok Girişi'))) navItems.push({ id: 'giris', label: 'Stok Giriş', icon: 'package-plus' });
        if (user.alanlar.some(a => a.includes('Transfer') || a.includes('Sayım'))) navItems.push({ id: 'kontrol', label: 'Stok Kontrol', icon: 'clipboard-check' });
        if (user.alanlar.some(a => a.includes('Stok Çıkış'))) navItems.push({ id: 'cikis', label: 'Stok Çıkış', icon: 'truck' });
        if (user.alanlar.some(a => a.includes('Yönetim') || a.includes('Onay'))) navItems.push({ id: 'yonetici', label: 'Yönetim', icon: 'shield-check' });
    }

    if (navItems.length === 0) {
        navItems.push({ id: 'giris', label: 'Depo Görünümü', icon: 'package' });
    }

    nav.innerHTML = navItems.map(item => `
        <button onclick="setActiveView('${item.id}')" id="nav-btn-${item.id}" class="nav-view-btn px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition text-blue-200 hover:bg-white/10">
            <i data-lucide="${item.icon}" class="w-3.5 h-3.5"></i>
            <span>${item.label}</span>
        </button>
    `).join('');

    setActiveView(navItems[0].id);
}

function setActiveView(viewId) {
    currentActiveView = viewId;
    document.querySelectorAll('.role-view').forEach(v => v.classList.add('hidden'));

    const target = document.getElementById(`view-${viewId}`);
    if (target) target.classList.remove('hidden');

    document.querySelectorAll('.nav-view-btn').forEach(btn => {
        btn.classList.remove('bg-orange-500', 'text-white', 'shadow');
        btn.classList.add('text-blue-200');
    });

    const activeBtn = document.getElementById(`nav-btn-${viewId}`);
    if (activeBtn) {
        activeBtn.classList.remove('text-blue-200');
        activeBtn.classList.add('bg-orange-500', 'text-white', 'shadow');
    }

    lucide.createIcons();
}

function refreshAllUI() {
    renderDropdowns();
    renderKatalog();
    renderGirisHareketleri();
    renderCikisHareketleri();
    renderSayimHareketleri();
    renderRafHaritasi();
    renderOnayTalepleri();
    renderPersoneller();
    updateYoneticiKPI();
    lucide.createIcons();
}

// ==========================================
// 4. ROL 1: STOK GİRİŞİ (MAL KABUL & BULUT)
// ==========================================
function updateGirisOneriRaf() {
    const select = document.getElementById('giris-urun-select');
    const oneriEl = document.getElementById('giris-oneri-raf');
    const hedefEl = document.getElementById('giris-hedef-raf');
    const urun = APP_STATE.urunler.find(u => u.id == select.value);

    if (urun) {
        oneriEl.textContent = urun.raf_konumu;
        hedefEl.value = urun.raf_konumu;
    } else {
        oneriEl.textContent = '--';
        hedefEl.value = '';
    }
}

async function handleMalKabul(event) {
    event.preventDefault();
    const urunId = parseInt(document.getElementById('giris-urun-select').value);
    const miktar = parseInt(document.getElementById('giris-miktar').value);
    const hedefRaf = document.getElementById('giris-hedef-raf').value.trim().toUpperCase();

    if (isNaN(miktar) || miktar <= 0) {
        showToast('HATA: Giriş miktarı 1 veya daha büyük olmalıdır!', 'error');
        return;
    }

    const urun = APP_STATE.urunler.find(u => u.id === urunId);
    if (!urun) {
        showToast('HATA: Lütfen geçerli bir ürün seçiniz!', 'error');
        return;
    }

    urun.mevcut_stok += miktar;
    urun.raf_konumu = hedefRaf;

    const timeStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    APP_STATE.girisHareketleri.unshift({
        saat: timeStr,
        urunKodu: urun.urun_kodu,
        urunAdi: urun.urun_adi,
        miktar: miktar,
        raf: hedefRaf,
        personel: currentUser ? currentUser.ad : 'Mal Kabul'
    });

    saveState(APP_STATE);
    refreshAllUI();

    // Supabase Buluta Gönder
    if (supabaseClient) {
        try {
            await supabaseClient.from('urunler').update({ mevcut_stok: urun.mevcut_stok, raf_konumu: hedefRaf }).eq('id', urunId);
            await supabaseClient.from('stok_hareketleri').insert([{
                urun_id: urunId,
                islem_turu: 'GIRIS',
                miktar: miktar,
                hedef_raf: hedefRaf,
                personel: currentUser ? currentUser.ad : 'Mal Kabul'
            }]);
        } catch (e) {
            console.warn('Supabase kayıt hatası:', e);
        }
    }

    showToast(`BULUTA İŞLENDİ: +${miktar} adet ${urun.urun_adi} [${urun.urun_kodu}] -> ${hedefRaf} rafına yerleştirildi.`, 'success');
    document.getElementById('form-mal-kabul').reset();
    document.getElementById('giris-oneri-raf').textContent = '--';
}

function renderGirisHareketleri() {
    const tbody = document.getElementById('giris-hareket-tablo');
    let toplam = 0;
    tbody.innerHTML = APP_STATE.girisHareketleri.map(h => {
        toplam += h.miktar;
        return `
            <tr class="hover:bg-slate-50">
                <td class="p-2.5 font-mono text-slate-500">${h.saat}</td>
                <td class="p-2.5">
                    <span class="font-mono font-bold text-slate-700 block">${h.urunKodu}</span>
                    <span class="text-slate-600">${h.urunAdi}</span>
                </td>
                <td class="p-2.5 text-emerald-700 font-bold">+${h.miktar}</td>
                <td class="p-2.5 font-mono font-bold text-godeer-blue">${h.raf}</td>
                <td class="p-2.5 text-slate-600">${h.personel}</td>
            </tr>
        `;
    }).join('');
    document.getElementById('bugun-giris-toplam').textContent = `${toplam} adet`;
}

// ==========================================
// 5. ROL 2: STOK KONTROL (TRANSFER, SAYIM, SORGULAMA)
// ==========================================
function switchKontrolTab(tabId) {
    document.querySelectorAll('.kontrol-tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.kontrol-tab-btn').forEach(btn => {
        btn.classList.remove('bg-amber-600', 'text-white');
        btn.classList.add('bg-slate-200', 'text-slate-700');
    });

    const content = document.getElementById(`kontrol-tab-${tabId}`);
    if (content) content.classList.remove('hidden');

    const btn = document.getElementById(`kontrol-tab-btn-${tabId}`);
    if (btn) {
        btn.classList.remove('bg-slate-200', 'text-slate-700');
        btn.classList.add('bg-amber-600', 'text-white');
    }
    lucide.createIcons();
}

function updateTransferMevcutRaf() {
    const select = document.getElementById('transfer-urun-select');
    const urun = APP_STATE.urunler.find(u => u.id == select.value);
    document.getElementById('transfer-kaynak-raf').value = urun ? `${urun.raf_konumu} (${urun.mevcut_stok} ad.)` : '';
}

async function handleRafTransfer(event) {
    event.preventDefault();
    const urunId = parseInt(document.getElementById('transfer-urun-select').value);
    const adet = parseInt(document.getElementById('transfer-adet').value);
    const hedefRaf = document.getElementById('transfer-hedef-raf').value.trim().toUpperCase();
    const urun = APP_STATE.urunler.find(u => u.id === urunId);

    if (!urun) return;

    if (urun.raf_konumu === hedefRaf) {
        showToast('HATA (Kötü Durum Engellendi): Hedef raf mevcut kaynak raf ile aynı olamaz!', 'error');
        return;
    }
    if (adet > urun.mevcut_stok) {
        showToast(`HATA: Rafta sadece ${urun.mevcut_stok} adet var, ${adet} adet transfer edilemez!`, 'error');
        return;
    }

    const eskiRaf = urun.raf_konumu;
    urun.raf_konumu = hedefRaf;

    saveState(APP_STATE);
    refreshAllUI();
    updateTransferMevcutRaf();

    // Supabase Güncelleme
    if (supabaseClient) {
        try {
            await supabaseClient.from('urunler').update({ raf_konumu: hedefRaf }).eq('id', urunId);
            await supabaseClient.from('stok_hareketleri').insert([{
                urun_id: urunId,
                islem_turu: 'TRANSFER',
                miktar: adet,
                hedef_raf: hedefRaf,
                aciklama: `Eski Raf: ${eskiRaf}`,
                personel: currentUser ? currentUser.ad : 'Stok Kontrol'
            }]);
        } catch (e) {
            console.warn('Supabase transfer hatası:', e);
        }
    }

    showToast(`TRANSFER BAŞARILI: ${adet} adet ${urun.urun_adi}, ${eskiRaf} &rarr; ${hedefRaf} rafına aktarıldı.`, 'success');
    document.getElementById('form-raf-transfer').reset();
}

function updateSayimMevcut() {
    const select = document.getElementById('sayim-urun-select');
    const urun = APP_STATE.urunler.find(u => u.id == select.value);
    document.getElementById('sayim-sistem-stok').value = urun ? `${urun.mevcut_stok} adet` : '';
    calculateSayimFarki();
}

function calculateSayimFarki() {
    const select = document.getElementById('sayim-urun-select');
    const fizikiInput = document.getElementById('sayim-fiziki-adet').value;
    const badge = document.getElementById('sayim-fark-badge');
    const urun = APP_STATE.urunler.find(u => u.id == select.value);

    if (!urun || fizikiInput === '') {
        badge.textContent = '0 adet';
        badge.className = 'font-bold px-2 py-0.5 rounded text-slate-700 bg-slate-100';
        return;
    }

    const fiziki = parseInt(fizikiInput);
    const fark = fiziki - urun.mevcut_stok;

    if (fark === 0) {
        badge.textContent = 'Fark Yok (Tam Uyumlu)';
        badge.className = 'font-bold px-2 py-0.5 rounded text-emerald-700 bg-emerald-100';
    } else if (fark > 0) {
        badge.textContent = `+${fark} Adet Fazla Bulundu`;
        badge.className = 'font-bold px-2 py-0.5 rounded text-blue-700 bg-blue-100';
    } else {
        badge.textContent = `${fark} Adet Eksik (Kayıp/Fire)`;
        badge.className = 'font-bold px-2 py-0.5 rounded text-rose-700 bg-rose-100';
    }
}

async function handleSayimDuzeltme(event) {
    event.preventDefault();
    const urunId = parseInt(document.getElementById('sayim-urun-select').value);
    const fiziki = parseInt(document.getElementById('sayim-fiziki-adet').value);
    const aciklama = document.getElementById('sayim-aciklama').value.trim();
    const urun = APP_STATE.urunler.find(u => u.id === urunId);

    if (!urun || isNaN(fiziki)) return;

    const eski = urun.mevcut_stok;
    const fark = fiziki - eski;
    urun.mevcut_stok = fiziki;

    APP_STATE.sayimHareketleri.unshift({
        tarih: new Date().toLocaleDateString('tr-TR') + ' ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
        urun: urun.urun_adi,
        eski: eski,
        yeni: fiziki,
        fark: fark,
        gerekce: aciklama
    });

    saveState(APP_STATE);
    refreshAllUI();

    // Supabase Güncelleme
    if (supabaseClient) {
        try {
            await supabaseClient.from('urunler').update({ mevcut_stok: fiziki }).eq('id', urunId);
            await supabaseClient.from('stok_hareketleri').insert([{
                urun_id: urunId,
                islem_turu: 'SAYIM_DUZELTME',
                miktar: fark,
                aciklama: aciklama,
                personel: currentUser ? currentUser.ad : 'Sayım Personeli'
            }]);
        } catch (e) {
            console.warn('Supabase sayım hatası:', e);
        }
    }

    showToast(`SAYIM BULUTA İŞLENDİ: Stok ${eski} -> ${fiziki} olarak düzeltildi (Fark: ${fark}).`, 'info');
    document.getElementById('form-sayim').reset();
    document.getElementById('sayim-sistem-stok').value = '';
    calculateSayimFarki();
}

function renderSayimHareketleri() {
    const tbody = document.getElementById('sayim-log-tablo');
    tbody.innerHTML = APP_STATE.sayimHareketleri.map(s => `
        <tr class="hover:bg-slate-50">
            <td class="p-2 text-slate-500">${s.tarih}</td>
            <td class="p-2 font-semibold text-slate-800">${s.urun}</td>
            <td class="p-2">${s.eski} &rarr; <strong class="text-indigo-600">${s.yeni}</strong></td>
            <td class="p-2 font-bold ${s.fark < 0 ? 'text-rose-600' : (s.fark > 0 ? 'text-blue-600' : 'text-slate-500')}">${s.fark > 0 ? '+' : ''}${s.fark}</td>
            <td class="p-2 text-slate-500 italic">${s.gerekce}</td>
        </tr>
    `).join('');
}

function renderRafHaritasi(filtre = '') {
    const grid = document.getElementById('raf-kartlari-grid');
    const filtered = APP_STATE.urunler.filter(u => u.raf_konumu.toLowerCase().includes(filtre.toLowerCase()) || u.urun_adi.toLowerCase().includes(filtre.toLowerCase()) || u.urun_kodu.toLowerCase().includes(filtre.toLowerCase()));

    grid.innerHTML = filtered.map(u => `
        <div class="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white hover:shadow-md transition">
            <div class="flex items-center justify-between text-xs mb-1">
                <span class="font-mono font-bold text-godeer-blue px-2 py-0.5 rounded bg-blue-100">${u.raf_konumu}</span>
                <span class="text-slate-500 font-semibold">${u.beden}</span>
            </div>
            <p class="font-mono text-[10px] text-slate-500">${u.urun_kodu}</p>
            <h5 class="font-bold text-xs text-slate-800 line-clamp-1">${u.urun_adi}</h5>
            <div class="mt-2 flex items-center justify-between text-xs pt-1 border-t border-slate-200">
                <span class="text-slate-500">Stok:</span>
                <span class="font-bold ${u.mevcut_stok <= u.kritik_stok ? 'text-rose-600' : 'text-emerald-700'}">${u.mevcut_stok} adet</span>
            </div>
        </div>
    `).join('');
}

function filterRafListesi() {
    const txt = document.getElementById('raf-filtre-input').value;
    renderRafHaritasi(txt);
}

// ==========================================
// 6. ROL 3: STOK ÇIKIŞI (SEVKİYAT & BULUT)
// ==========================================
function updateCikisDetay() {
    const select = document.getElementById('cikis-urun-select');
    const urun = APP_STATE.urunler.find(u => u.id == select.value);
    document.getElementById('cikis-raf-gosterge').textContent = urun ? urun.raf_konumu : '--';
    document.getElementById('cikis-mevcut-stok').textContent = urun ? `${urun.mevcut_stok} adet` : '--';
}

async function handleStokCikis(event) {
    event.preventDefault();
    const urunId = parseInt(document.getElementById('cikis-urun-select').value);
    const adet = parseInt(document.getElementById('cikis-adet').value);
    const magaza = document.getElementById('cikis-hedef-magaza').value;
    const urun = APP_STATE.urunler.find(u => u.id === urunId);

    if (!urun) return;

    if (adet > urun.mevcut_stok) {
        showToast(`HATA (Kötü Durum Engellendi): Çıkış miktarı (${adet} ad.) mevcut stoktan (${urun.mevcut_stok} ad.) büyük olamaz!`, 'error');
        return;
    }
    if (adet <= 0 || isNaN(adet)) {
        showToast('HATA: Geçerli bir adet giriniz!', 'error');
        return;
    }

    urun.mevcut_stok -= adet;

    const timeStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    APP_STATE.cikisHareketleri.unshift({
        saat: timeStr,
        urunKodu: urun.urun_kodu,
        urunAdi: urun.urun_adi,
        miktar: adet,
        raf: urun.raf_konumu,
        magaza: magaza,
        personel: currentUser ? currentUser.ad : 'Sevkiyat'
    });

    saveState(APP_STATE);
    refreshAllUI();
    updateCikisDetay();

    // Supabase Güncelleme
    if (supabaseClient) {
        try {
            await supabaseClient.from('urunler').update({ mevcut_stok: urun.mevcut_stok }).eq('id', urunId);
            await supabaseClient.from('stok_hareketleri').insert([{
                urun_id: urunId,
                islem_turu: 'CIKIS',
                miktar: adet,
                hedef_raf: urun.raf_konumu,
                hedef_magaza: magaza,
                personel: currentUser ? currentUser.ad : 'Sevkiyat'
            }]);
        } catch (e) {
            console.warn('Supabase çıkış hatası:', e);
        }
    }

    if (urun.mevcut_stok <= urun.kritik_stok) {
        showToast(`DİKKAT: ${urun.urun_adi} kritik stok seviyesine düştü! (Kalan: ${urun.mevcut_stok})`, 'warning');
    } else {
        showToast(`SEVKİYAT TAMAMLANDI: ${adet} adet ürün ${magaza} için sevk edildi.`, 'success');
    }

    document.getElementById('form-stok-cikis').reset();
    updateCikisDetay();
}

function renderCikisHareketleri() {
    const tbody = document.getElementById('cikis-hareket-tablo');
    let toplam = 0;
    tbody.innerHTML = APP_STATE.cikisHareketleri.map(c => {
        toplam += c.miktar;
        return `
            <tr class="hover:bg-slate-50">
                <td class="p-2.5 font-mono text-slate-500">${c.saat}</td>
                <td class="p-2.5">
                    <span class="font-mono font-bold text-slate-700 block">${c.urunKodu}</span>
                    <span class="text-slate-600">${c.urunAdi}</span>
                </td>
                <td class="p-2.5 text-rose-600 font-bold">-${c.miktar}</td>
                <td class="p-2.5 font-mono text-godeer-blue">${c.raf}</td>
                <td class="p-2.5 text-slate-700 font-medium">${c.magaza}</td>
                <td class="p-2.5 text-slate-500">${c.personel}</td>
            </tr>
        `;
    }).join('');
    document.getElementById('bugun-cikis-toplam').textContent = `${toplam} adet`;
}

// ==========================================
// 7. ROL 4: YÖNETİCİ EKRANI (DASHBOARD & ONAY)
// ==========================================
function updateYoneticiKPI() {
    const toplamCesit = APP_STATE.urunler.length;
    const toplamStok = APP_STATE.urunler.reduce((acc, u) => acc + u.mevcut_stok, 0);
    const kritikUrunler = APP_STATE.urunler.filter(u => u.mevcut_stok <= u.kritik_stok);

    document.getElementById('kpi-toplam-cesit').textContent = toplamCesit;
    document.getElementById('kpi-toplam-stok').textContent = toplamStok.toLocaleString('tr-TR');
    document.getElementById('kpi-kritik-stok').textContent = kritikUrunler.length;
    document.getElementById('kpi-bekleyen-onay').textContent = APP_STATE.onayTalepleri.filter(t => t.durum === 'BEKLEMEDE').length;

    const kritikTable = document.getElementById('kritik-stok-tablo');
    kritikTable.innerHTML = kritikUrunler.map(u => `
        <tr class="hover:bg-rose-50/50">
            <td class="p-2 font-mono font-bold text-slate-700">${u.urun_kodu}</td>
            <td class="p-2 font-semibold text-slate-800">${u.urun_adi}</td>
            <td class="p-2 font-black text-rose-600">${u.mevcut_stok} ad.</td>
            <td class="p-2 font-mono text-blue-700">${u.raf_konumu}</td>
            <td class="p-2">
                <button onclick="tetikleSiparis('${u.urun_kodu}')" class="bg-rose-600 hover:bg-rose-700 text-white px-2 py-1 rounded text-[10px] font-semibold">Tedarik İste</button>
            </td>
        </tr>
    `).join('');
}

function renderOnayTalepleri() {
    const container = document.getElementById('onay-talepleri-listesi');
    const bekleyenler = APP_STATE.onayTalepleri.filter(t => t.durum === 'BEKLEMEDE');

    if (bekleyenler.length === 0) {
        container.innerHTML = '<p class="text-xs text-slate-400 italic py-3 text-center">Bekleyen onay talebi bulunmuyor.</p>';
        return;
    }

    container.innerHTML = bekleyenler.map(t => `
        <div class="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white flex flex-col md:flex-row md:items-center justify-between gap-2 transition">
            <div>
                <span class="text-[10px] font-bold px-2 py-0.5 rounded ${t.tip === 'MAGAZA_TALEBI' ? 'bg-blue-100 text-blue-800' : (t.tip === 'FABRIKA_IADE' ? 'bg-amber-100 text-amber-800' : 'bg-purple-100 text-purple-800')}">
                    ${t.tip === 'MAGAZA_TALEBI' ? 'Mağaza Talebi' : (t.tip === 'FABRIKA_IADE' ? 'Fabrika İadesi' : 'Sezon Dönüşü')}
                </span>
                <h5 class="font-bold text-xs text-slate-800 mt-1">${t.baslik}</h5>
                <p class="text-[11px] text-slate-600">${t.urun} &bull; <strong class="text-slate-800">${t.miktar} Adet</strong> &bull; <span class="text-slate-400">${t.tarih}</span></p>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
                <button onclick="onaylaTalep(${t.id})" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1">
                    <i data-lucide="check" class="w-3.5 h-3.5"></i> Onayla
                </button>
                <button onclick="reddetTalep(${t.id})" class="bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1">
                    <i data-lucide="x" class="w-3.5 h-3.5"></i> Reddet
                </button>
            </div>
        </div>
    `).join('');
    lucide.createIcons();
}

async function onaylaTalep(id) {
    const talep = APP_STATE.onayTalepleri.find(t => t.id === id);
    if (talep) {
        talep.durum = 'ONAYLANDI';
        saveState(APP_STATE);
        refreshAllUI();
        if (supabaseClient) {
            try { await supabaseClient.from('onay_talepleri').update({ durum: 'ONAYLANDI' }).eq('id', id); } catch (e) {}
        }
        showToast(`ONAYLANDI: "${talep.baslik}" talebi için onay verildi, sevkiyata aktarıldı.`, 'success');
    }
}

async function reddetTalep(id) {
    const talep = APP_STATE.onayTalepleri.find(t => t.id === id);
    if (talep) {
        talep.durum = 'REDDEDILDI';
        saveState(APP_STATE);
        refreshAllUI();
        if (supabaseClient) {
            try { await supabaseClient.from('onay_talepleri').update({ durum: 'REDDEDILDI' }).eq('id', id); } catch (e) {}
        }
        showToast(`REDDEDİLDİ: "${talep.baslik}" talebi iptal edildi.`, 'info');
    }
}

function tetikleSiparis(kod) {
    showToast(`Merkez Tedarik Sistemine sipariş talebi iletildi: [${kod}]`, 'info');
}

function renderPersoneller() {
    const tbody = document.getElementById('personel-tablo');
    tbody.innerHTML = APP_STATE.personeller.map(p => `
        <tr class="hover:bg-slate-50">
            <td class="p-2.5 font-bold text-slate-800">
                <div class="flex items-center gap-2">
                    <div class="w-6 h-6 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-bold">${p.ad.charAt(0)}</div>
                    ${p.ad}
                </div>
            </td>
            <td class="p-2.5 font-mono font-bold text-godeer-blue">${p.username}</td>
            <td class="p-2.5 font-mono text-slate-600 bg-slate-50 px-2 py-1 rounded inline-block my-1.5">
                ${p.sifre}
            </td>
            <td class="p-2.5 font-semibold text-slate-700">${p.rol}</td>
            <td class="p-2.5 text-slate-500 max-w-xs truncate" title="${p.alanlar.join(', ')}">
                ${p.alanlar.join(', ')}
            </td>
            <td class="p-2.5 text-right space-x-2">
                <button onclick="openEditUserModal(${p.id})" class="text-indigo-600 hover:text-indigo-800 font-bold text-xs">Düzenle</button>
                ${p.username !== 'yonetici' ? `<button onclick="silPersonel(${p.id})" class="text-rose-500 hover:text-rose-700 font-bold text-xs">Sil</button>` : ''}
            </td>
        </tr>
    `).join('');
}

function openYeniPersonelModal() { document.getElementById('modal-personel').classList.remove('hidden'); }
function closeYeniPersonelModal() {
    document.getElementById('modal-personel').classList.add('hidden');
    document.getElementById('chk-diger').checked = false;
    document.getElementById('diger-alan-input-wrap').classList.add('hidden');
    document.getElementById('yeni-per-diger-alan').value = '';
}

function toggleDigerAlan() {
    const chk = document.getElementById('chk-diger');
    const wrap = document.getElementById('diger-alan-input-wrap');
    if (chk.checked) wrap.classList.remove('hidden');
    else wrap.classList.add('hidden');
}

async function handleYeniPersonel(event) {
    event.preventDefault();
    const ad = document.getElementById('yeni-per-ad').value.trim();
    const username = document.getElementById('yeni-per-username').value.trim().toLowerCase();
    const sifre = document.getElementById('yeni-per-sifre').value.trim();
    const rol = document.getElementById('yeni-per-rol').value.trim();

    const alanlar = [];
    document.querySelectorAll('input[name="alan-chk"]:checked').forEach(cb => {
        alanlar.push(cb.value);
    });

    if (document.getElementById('chk-diger').checked) {
        const digerMetin = document.getElementById('yeni-per-diger-alan').value.trim();
        if (digerMetin) alanlar.push(`Özel Alan: ${digerMetin}`);
    }

    if (alanlar.length === 0) {
        showToast('HATA: Lütfen personelin sorumlu olduğu en az 1 alan seçiniz!', 'error');
        return;
    }

    if (APP_STATE.personeller.some(p => p.username === username)) {
        showToast('HATA: Bu kullanıcı adı zaten kullanılıyor!', 'error');
        return;
    }

    let rolTipi = 'ozel';
    if (rol.toLowerCase().includes('giriş') || alanlar.some(a => a.includes('Stok Girişi'))) rolTipi = 'giris';
    else if (rol.toLowerCase().includes('kontrol') || rol.toLowerCase().includes('sayım')) rolTipi = 'kontrol';
    else if (rol.toLowerCase().includes('çıkış') || rol.toLowerCase().includes('sevkiyat')) rolTipi = 'cikis';

    const yeniPersonel = { id: Date.now(), ad, username, sifre, rol, alanlar, rolTipi };
    APP_STATE.personeller.push(yeniPersonel);
    saveState(APP_STATE);
    refreshAllUI();
    closeYeniPersonelModal();

    if (supabaseClient) {
        try {
            await supabaseClient.from('personeller').insert([{ ad, username, sifre, rol, alanlar, rol_tipi: rolTipi }]);
        } catch (e) {
            console.warn('Supabase personel ekleme hatası:', e);
        }
    }

    showToast(`Personel Tanımlandı: ${ad} (Kullanıcı: ${username})`, 'success');
}

async function silPersonel(id) {
    APP_STATE.personeller = APP_STATE.personeller.filter(p => p.id !== id);
    saveState(APP_STATE);
    refreshAllUI();

    if (supabaseClient) {
        try { await supabaseClient.from('personeller').delete().eq('id', id); } catch (e) {}
    }
    showToast('Personel kaydı silindi.', 'info');
}

function openEditUserModal(id) {
    const user = APP_STATE.personeller.find(p => p.id === id);
    if (!user) return;
    document.getElementById('edit-user-id').value = user.id;
    document.getElementById('edit-user-ad').value = user.ad;
    document.getElementById('edit-user-username').value = user.username;
    document.getElementById('edit-user-sifre').value = user.sifre;
    document.getElementById('modal-edit-user').classList.remove('hidden');
}

function closeEditUserModal() {
    document.getElementById('modal-edit-user').classList.add('hidden');
}

async function handleSaveEditUser(event) {
    event.preventDefault();
    const id = parseInt(document.getElementById('edit-user-id').value);
    const newUsername = document.getElementById('edit-user-username').value.trim().toLowerCase();
    const newSifre = document.getElementById('edit-user-sifre').value.trim();

    const user = APP_STATE.personeller.find(p => p.id === id);
    if (!user) return;

    user.username = newUsername;
    user.sifre = newSifre;

    saveState(APP_STATE);
    refreshAllUI();
    closeEditUserModal();

    if (supabaseClient) {
        try {
            await supabaseClient.from('personeller').update({ username: newUsername, sifre: newSifre }).eq('id', id);
        } catch (e) {
            console.warn('Supabase personel güncelleme hatası:', e);
        }
    }

    showToast(`${user.ad} için giriş bilgileri güncellendi!`, 'success');
}

// ==========================================
// 8. GENEL ÜRÜN KATALOĞU (TÜM ROLLER İÇİN)
// ==========================================
function renderDropdowns() {
    const girisSelect = document.getElementById('giris-urun-select');
    const transferSelect = document.getElementById('transfer-urun-select');
    const sayimSelect = document.getElementById('sayim-urun-select');
    const cikisSelect = document.getElementById('cikis-urun-select');

    const options = '<option value="">-- Ürün Seçiniz --</option>' + APP_STATE.urunler.map(u => `
        <option value="${u.id}">${u.urun_kodu} - ${u.urun_adi} [${u.beden}] [Stok: ${u.mevcut_stok}]</option>
    `).join('');

    if (girisSelect) girisSelect.innerHTML = options;
    if (transferSelect) transferSelect.innerHTML = options;
    if (sayimSelect) sayimSelect.innerHTML = options;
    if (cikisSelect) cikisSelect.innerHTML = options;
}

function renderKatalog(list = APP_STATE.urunler) {
    const tbody = document.getElementById('katalog-tablo-body');
    let filtered = list;
    if (aktifKategoriFiltre !== 'hepsi') {
        filtered = filtered.filter(u => u.kategori === aktifKategoriFiltre);
    }

    tbody.innerHTML = filtered.map(u => {
        let durumBadge = '<span class="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">Yeterli</span>';
        if (u.mevcut_stok === 0) {
            durumBadge = '<span class="bg-rose-600 text-white px-2 py-0.5 rounded font-bold">Tükendi</span>';
        } else if (u.mevcut_stok <= u.kritik_stok) {
            durumBadge = '<span class="bg-rose-100 text-rose-700 px-2 py-0.5 rounded font-bold animate-pulse">Kritik Stok</span>';
        } else if (u.mevcut_stok <= u.kritik_stok * 1.5) {
            durumBadge = '<span class="bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-bold">Azalıyor</span>';
        }

        return `
            <tr class="hover:bg-slate-50 border-b border-slate-100">
                <td class="p-3 font-mono font-bold text-godeer-blue">${u.urun_kodu}</td>
                <td class="p-3 font-semibold text-slate-600">${u.kategori}</td>
                <td class="p-3 font-bold text-slate-800">${u.urun_adi}</td>
                <td class="p-3 text-slate-600">${u.beden}</td>
                <td class="p-3 font-mono font-bold text-orange-600">${u.raf_konumu}</td>
                <td class="p-3 font-black text-sm text-slate-900">${u.mevcut_stok}</td>
                <td class="p-3">${durumBadge}</td>
            </tr>
        `;
    }).join('');
}

function filterKatalog(kategori) {
    aktifKategoriFiltre = kategori;
    document.querySelectorAll('.kat-btn').forEach(b => {
        b.classList.remove('bg-white', 'shadow-sm', 'text-slate-800');
        b.classList.add('text-slate-600');
    });
    event.target.classList.add('bg-white', 'shadow-sm', 'text-slate-800');
    event.target.classList.remove('text-slate-600');
    renderKatalog();
}

function searchKatalog() {
    const q = document.getElementById('katalog-arama-input').value.toLowerCase();
    const filtered = APP_STATE.urunler.filter(u =>
        u.urun_adi.toLowerCase().includes(q) ||
        u.urun_kodu.toLowerCase().includes(q) ||
        u.raf_konumu.toLowerCase().includes(q) ||
        u.kategori.toLowerCase().includes(q)
    );
    renderKatalog(filtered);
}

// ==========================================
// 9. BİLDİRİM / TOAST MESAJLARI
// ==========================================
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');

    let bg = 'bg-slate-900 text-white border border-slate-700';
    let icon = 'info';
    if (type === 'error') {
        bg = 'bg-rose-600 text-white font-bold shadow-lg';
        icon = 'alert-triangle';
    } else if (type === 'success') {
        bg = 'bg-emerald-600 text-white font-semibold shadow-lg';
        icon = 'check-circle';
    } else if (type === 'warning') {
        bg = 'bg-amber-600 text-white font-semibold shadow-lg';
        icon = 'alert-octagon';
    }

    toast.className = `${bg} p-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs transition-all duration-300 transform translate-y-2 pointer-events-auto`;
    toast.innerHTML = `<i data-lucide="${icon}" class="w-4 h-4 shrink-0"></i> <span>${message}</span>`;

    container.appendChild(toast);
    lucide.createIcons();

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}
