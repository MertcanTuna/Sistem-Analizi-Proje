# Geliştirme Günlüğü (CHANGELOG)

GODEER Mobil Depo ve Stok Yönetim Sistemi (WMS) projesinin tarih sıralı geliştirme özeti.

## 25.12.2026
- **İş Emri Çift İşlem Engelleme:** `emirId` / `bildirimId` forma bağlama (form alanlarını otomatik doldurmadan bilgi bandı), `requestId` idempotency, PostgreSQL `FOR UPDATE` RPC fonksiyonları (`supabase_is_emri_atomik.sql`) ve koşullu fallback ile eşzamanlı/gecikmeli çift işlem `409 Conflict` koruması eklendi.
- **Çevrimdışı Kuyruk Çakışma Yönetimi:** Mükerrer kuyruklama engeli ve `conflict` durumu görsel uyarıları eklendi.
- **Arayüz Düzenlemeleri:** Pastel bölümlü zemin teması, bekleyen/tamamlanan 2 sütunlu iş emri listeleri, sabit tedarikçi/kaynak listesi (`Fabrika` dahil), personel şifre maskeleme (`****`), `Raporla` ve `Raf Ekle / Raf Sil` buton konumlandırmaları iyileştirildi.
- **Dokümantasyon ve Depo Temizliği:** `README.md`, `CONTEXT.md`, `depo_sistemi_dfd.svg` ve `CHANGELOG.md` güncel sistemle eşitlendi; eski `urunler_lcw.csv` ve `supabase_migration.sql` dosyaları kaldırıldı.

## 22.12.2026
- İlk veri yükleme durumları (`yukleniyor / hazir / hata`), hata bildirimi ve **"Tekrar Dene"** akışı eklendi.

## 18.12.2026
- **Çevrimdışı İşlem Kuyruğu:** Bağlantı kesintisi ve `503` hatalarında otomatik kuyruğa alma, üst bildirim çubuğu ve kuyruk yönetim penceresi eklendi.
- **Excel (`.xlsx`) Raporlama:** Yönetici paneline 3 sayfalı, renk kodlu ve filtreli Excel rapor indirme eklendi (`api/rapor.js`, `api/_lib/xlsx.js`).
- **Tedarik Yetki Sınırı:** Tedarik isteme yetkisi Yönetici ve Stok Kontrol rolleriyle sınırlandı; `Tedarik İstendi` göstergesi eklendi.
- **Kısmi Sevkiyat:** Yetersiz stokta manuel kısmi çıkış ile iş emri kalan miktarı ve yönetici eksik stok bildirimi otomatik güncellenir hale getirildi.
- **Sevkiyat Uyuşmazlık Tutanağı:** Stok giriş personeli için eksik, fazla, yanlış beden, yanlış ürün/renk ve hasarlı mal tutanağı akışı eklendi.

## 09.12.2026
- **Raf Silme:** Önce ürün transferi → sonra kalıcı raf silme modülü eklendi.
- **Karantina Deposu (`K` Bloğu):** Mağaza defolu ürünleri için 50 `K-*` rafı, izole `karantina_kayitlari` tablosu ve ayrı Karantina Kataloğu eklendi (`supabase_karantina.sql`).

## 02–04.12.2026
- **200 Raf Kapasitesi & Raf Yönetimi:** `supabase_raflar.sql`, mevcut raflardan seçim ve **+ Raf Ekle** modülü eklendi.
- **Denetim Kaydı:** Gün gruplamalı işlem geçmişi, giriş emri iptali ve değiştirilemez `audit_log` / `islem_gecmisi` (`supabase_islem_gecmisi.sql`) eklendi.
- Stok Kontrol ekranına ürün silme yetkisi ve günlük giriş/çıkış sayaç düzeltmesi eklendi.
- Arama özellikli ürün açılır listeleri ve yetersiz stok geri bildirimi eklendi; eski sayısal SKU/yetim talepler filtrelendi.

## 29–30.11.2026
- **Sunucu Taraflı Güvenlik Geçişi:** `api/*` Vercel Serverless mimarisi, `HttpOnly` HMAC oturum çerezi, `scrypt` şifre hashleme, CSRF, rate-limit, RLS kilidi (`supabase_guvenlik_kilidi.sql`) ve personel şifre sıfırlama eklendi.
- Oturum izolasyonu (`resetAllUserSessionUI`), fabrika tedarik → mal kabul iş emri akışı ve raf boşa çıkarma/yerleştirme paneli eklendi.

## 22–27.11.2026
- İlk kurulum, mobil uyumlu WMS ekranları, rol tabanlı erişim (4 rol), ana ürün kodu + çoktan seçmeli beden matrisi, çoklu ürünlü giriş/çıkış sepetleri, yönetici ürün silme, onay masası, kritik stok alarmı ve Supabase bulut veritabanı entegrasyonu tamamlandı.
