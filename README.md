# GODEER Mobil Depo ve Stok Takip Sistemi (WMS)

**Pamukkale Üniversitesi - Endüstri Mühendisliği Bölümü**  
**CENG 409 - Sistem Analizi ve Tasarımı (2026-2027)**  
**Geliştirme Yolu:** Alternatif Yol A — AI Destekli Web Uygulaması (Supabase + GitHub + Vercel)

---

## Canlı Uygulama Adresi

🔗 **[https://sistem-analizi-proje.vercel.app](https://sistem-analizi-proje.vercel.app)**

> Kaynak kodu: [github.com/MertcanTuna/Sistem-Analizi-Proje](https://github.com/MertcanTuna/Sistem-Analizi-Proje)

---

## Test Hesapları (Hızlı Giriş)

Uygulama giriş ekranında "Hızlı Test Girişleri" butonlarından tek tıkla oturum açılabilir.

| Rol | Kullanıcı Adı | Şifre | Erişim |
|-----|---------------|-------|--------|
| **Yönetici** | `yonetici` | `1234` | Tüm sistem, dashboard, personel yönetimi |
| **Stok Giriş** | `giris` | `1234` | Mal kabul & raf konumlandırma |
| **Stok Kontrol** | `kontrol` | `1234` | Raflar arası transfer, fiziki sayım |
| **Stok Çıkış** | `cikis` | `1234` | Sevkiyat & stok düşme |

---

## Kullanılan Teknolojiler

| Katman | Teknoloji |
|--------|-----------|
| **Arayüz** | HTML5 + Vanilla JavaScript |
| **Stil** | Tailwind CSS (CDN) |
| **İkonlar** | Lucide Icons |
| **Veritabanı** | Supabase (PostgreSQL — gerçek zamanlı bulut) |
| **Hosting** | Vercel (GitHub entegrasyonu ile otomatik deploy) |
| **Kaynak Kodu** | GitHub |

---

## Proje Özeti

**GODEER**, çok şubeli perakende giyim mağazalarının (Kadın, Erkek, Çocuk, Bebek) merkezi deposundaki ürün kabul, konumlandırma, raf transferi, fiziki sayım ve sevkiyat süreçlerini yöneten **mobil uyumlu ve rol tabanlı bir Depo Yönetim Sistemidir (WMS)**.

Ürün kodları uluslararası perakende standardı olan **`CİNSİYET/KATEGORİ/RENK/BEDEN`** formatına göre kurgulanmıştır (Örn: `W/COAT/BLK/M`, `M/TSH/NAV/M`).

---

## Temel Özellikler

### Kullanıcı Rolleri ve Yetkilendirme
- 4 farklı rol: Yönetici, Stok Giriş, Stok Kontrol, Stok Çıkış
- Her rol yalnızca kendi yetkili ekranını görür
- Yönetici panelinden yeni personel eklenebilir, yetkiler düzenlenebilir

### Çalışan İş Akışları (Uçtan Uca)
1. **Stok Girişi & Mal Kabul (Peron-A):** Depoya gelen ürünlerin sisteme işlenmesi ve akıllı raf önerisiyle konumlandırılması
2. **Raflar Arası Transfer:** Ürünlerin depodaki konumunun değiştirilmesi
3. **Fiziki Sayım & Fark Düzeltme:** Sistemdeki stok ile fiziki sayım farkının bulut veritabanına işlenmesi
4. **Stok Çıkışı & Sevkiyat (Peron-B):** Mağazalara sevk işlemlerinin kaydedilmesi ve stoktan düşülmesi

### Ele Alınan Kötü/Alternatif Durumlar (4+)
1. ❌ Yanlış kullanıcı adı/şifre → Hata mesajı, giriş engeli
2. ❌ Çıkış miktarı mevcut stoktan büyükse → Otomatik engel
3. ❌ Transfer'de kaynak ve hedef raf aynıysa → Otomatik engel
4. ❌ Stok giriş miktarı 0 veya negatifse → Hata mesajı
5. ⚠️ Kritik stok eşiği altına düşünce → Yönetici panelinde otomatik alarm

### Gerçek Zamanlı Senkronizasyon
- **Supabase Realtime** ile farklı sekme ve cihazlardaki değişiklikler anlık yansır
- Yönetici dashboard'ı stok, alarm ve hareketleri canlı izler

---

## Kurulum / Yerel Çalıştırma

Projenin ek kuruluma ihtiyacı yoktur. `index.html` dosyasını tarayıcıda açmak yeterlidir.

Ancak gerçek zamanlı Supabase senkronizasyonu için internet bağlantısı gerekir.

```
# Yerel test için:
index.html dosyasını doğrudan tarayıcıda açın.

# Canlı sürüm için:
https://sistem-analizi-proje.vercel.app
```

---

## Veri Modeli

Supabase'deki tablolar `supabase_kurulum.sql` dosyasında tanımlanmıştır:

- `urunler` — Ürün kodu, stok miktarı, raf konumu, kritik eşik
- `personeller` — Kullanıcı adı, şifre, rol ve yetki alanları  
- `stok_hareketleri` — Giriş, çıkış, transfer ve sayım logları
- `onay_talepleri` — Mağaza ve fabrika iade talepleri
