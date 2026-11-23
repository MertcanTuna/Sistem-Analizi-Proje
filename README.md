# GODEER Mobil Depo ve Stok Takip Sistemi (WMS)

**Pamukkale Üniversitesi - Endüstri Mühendisliği Bölümü**  
**CENG 409 - Sistem Analizi ve Tasarımı (2026-2027)**  
**Geliştirme Yolu:** Alternatif Yol 1 (AI Destekli Web Uygulaması / Vibe Coding: Supabase + GitHub + Vercel)

---

## 1. Proje Özeti
**GODEER**, çok şubeli perakende giyim mağazalarının (Kadın, Erkek, Çocuk, Bebek) merkezi deposundaki ürün kabul, konumlandırma, raf transferi, fiziki sayım ve sevkiyat süreçlerini yöneten **mobil uyumlu ve rol tabanlı bir Depo Yönetim Sistemidir (WMS)**.

Ürün kodları uluslararası perakende standardı olan **`CİNSİYET (W/M/K/B) / KATEGORİ / RENK / BEDEN`** formatına göre kurgulanmıştır ve tamamen saf İngilizce/ASCII karakterlerden oluşur (Örn: `W/COAT/BLK/M`, `M/TSH/NAV/M`, `K/COAT/NAV/6-7Y`, `B/RMP/WHT/9-12M`). Depo operasyonunda fiyat ve plaka gibi gereksiz detaylar arındırılmış, tamamen fiziksel stok hareketlerine odaklanılmıştır.

---

## 2. Kullanıcı Giriş Bilgileri (Varsayılan Hesaplar)

Sistem açılışında kimlik doğrulama ekranı karşılar. Her rol sadece kendi yetkili olduğu ekranı görür:

| Rol / Görev | Kullanıcı Adı | Şifre | Yetkili Olduğu Alanlar |
| :--- | :--- | :--- | :--- |
| **Depo Müdürü / Yönetici** | `yonetici` | `1234` | Tüm Sistem, Personel Yönetimi, Onay Masası, Alarmlar |
| **Stok Giriş Personeli** | `giris` | `1234` | Stok Girişi & Mal Kabul (Peron-A), Konumlandırma |
| **Stok Kontrol Personeli** | `kontrol` | `1234` | Raflar Arası Transfer, Sayım & Fark Düzeltme, Raf Haritası |
| **Stok Çıkış Personeli** | `cikis` | `1234` | Stok Çıkış & Sevkiyat Yükleme (Peron-B) |

> **Not:** Yönetici, personel yönetim masasından tüm çalışanların kullanıcı adı ve şifrelerini güncelleyebilir veya yeni yetkilerle özel personel atayabilir.

---

## 3. Personel Yetki Seçenekleri (9 Standart Alan + DİĞER)
Yönetici yeni personel eklerken aşağıdaki alanları çoklu olarak seçebilir:
1. Stok Girişi & Mal Kabul (Peron-A)
2. Raflar Arası Transfer
3. Fiziki Sayım & Raf Fark Düzeltme
4. Raf Sorgulama & Uyuşmazlık Kontrolü
5. Stok Çıkış & Sevkiyat Yükleme (Peron-B)
6. Kritik Stok Görme & Tedarik Talebi Oluşturma
7. Mağaza & Fabrika İade Onay Masası
8. Genel Ürün Kataloğu Görüntüleme
9. Personel Ekleme & Yetki Yönetimi
10. **DİĞER:** İşaretlendiğinde manuel özel iş tanımı veya alan açıklaması girilebilir.

---

## 4. Anlık / Canlı Senkronizasyon (Real-time State)
Sistemde herhangi bir personel (örneğin Peron-A'da mal kabul veya Peron-B'de sevkiyat) bir işlem yaptığında;
* Tarayıcılar ve sekmeler arası reaktif durum yönetimi sayesinde **sayfa yenilenmeden**,
* Özellikle **Yöneticinin Dashboard ekranında** stok sayıları, kritik alarmlar ve hareket logları **anlık olarak güncellenir**.

---

## 5. Canlı Yayın (Vercel)
Vercel yapılandırması `vercel.json` ile sağlanmıştır. GitHub deponuzdaki güncellemeler otomatik olarak canlı Vercel adresinize dağıtılır.
