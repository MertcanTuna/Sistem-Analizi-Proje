# GODEER WMS (Warehouse Management System) - Proje Durum ve Mimari Raporu (CONTEXT.md)
**Ders:** CENG 409 - Sistem Analizi ve Tasarımı (Pamukkale Üniversitesi - 2026-2027)  
**Uygulama Adı:** GODEER Depo ve Stok Yönetim Sistemi  
**Canlı Link:** [sistem-analizi-depo.vercel.app](https://sistem-analizi-depo.vercel.app)  
**Teknoloji Yığını:** Vanilla JS (ES6+), HTML5, Tailwind CSS, Lucide Icons, Vercel Serverless Node.js API (`api/*`), Supabase (PostgreSQL + RLS + `FOR UPDATE` RPC), GitHub.

---

## 1. Mimari ve Senkronizasyon (Güvenli Sunucu Taraflı Mimari)
- **Veritabanı Tabloları ve Görünümler:**
  - `urunler`: Model, renk, beden varyantları, raf konumu, mevcut stok ve minimum kritik stok (`kritik_stok`).
  - `raflar`: 200 başlangıç sağlam raf (`A-01-01` .. `D-05-10`), eklenen yeni raflar ve 50 Karantina rafı (`K-01-01` .. `K-05-10`).
  - `karantina_kayitlari`: Mağazalardan kusur açıklamasıyla gelen ve `K-*` raflarında izole tutulan defolu ürünler (mevcut sağlam stoğa `urunler.mevcut_stok` kesinlikle eklenmez; tablo henüz kurulmamışsa sıfır kesintiyle yedek katmandan çalışır).
  - `stok_hareketleri`: Tüm mal kabul (`GIRIS`), sevkiyat (`CIKIS`), karantina giriş/çıkış (`KARANTINA_GIRIS`, `KARANTINA_CIKIS`), raf transferi (`TRANSFER`) ve sayım fark düzeltmeleri (`SAYIM_DUZELTME`). PostgreSQL trigger'ı ile `UPDATE`/`DELETE` korumalıdır.
  - `personeller`: Kullanıcı hesapları, `scrypt` tuzlu şifre hashleri, roller (`rol`), sistem yetki seviyeleri (`rol_tipi`) ve sorumlu alanlar (`alanlar`).
  - `onay_talepleri`: Mağaza sevkiyat talepleri (`MAGAZA_TALEBI`), fabrika iadeleri (`FABRIKA_IADE`), fabrika tedarik emirleri (`FABRIKA_TALEBI`), yetersiz stok bildirimleri (`TEDARIK_TALEBI`), uyuşmazlık tutanakları (`GIRIS_UYUSMAZLIK`) ve mağaza defolu bildirimleri (`MAGAZA_DEFOLU_IADE`).
  - `giris_denemeleri`: Brute-force koruması için IP + kullanıcı adı bazlı deneme ve kilit takibi.
  - `audit_log`: `urunler`, `personeller`, `onay_talepleri` (ve varsa `karantina_kayitlari`) değişikliklerinin değiştirilemez denetim günlüğü.
  - `islem_istekleri`: `requestId` tabanlı idempotency tablosu (ağ tekrarı / çift tıklama koruması).
  - `islem_gecmisi` (VIEW): `stok_hareketleri` kayıtlarının tarih/saat ve ürün anlık görüntüsüyle okunaklı görünümü.
- **Güvenli Senkronizasyon ve Çevrimdışı Kuyruk:**
  - Tarayıcıdan doğrudan Supabase ve Realtime WebSocket erişimi `supabase_guvenlik_kilidi.sql` ile kapatılmıştır; tüm erişim yalnızca Vercel backend API (`SUPABASE_SERVICE_ROLE_KEY`) üzerinden yapılır.
  - Oturum açmış istemciler `/api/sync` uç noktasını 4 saniyede bir yoklar ve sekme odağı (`visibilitychange`, `focus`) değiştiğinde anında tazeler.
  - İnternet veya sunucu erişimi kesildiğinde (`offline`, `502/503/504`) yazma işlemleri **Çevrimdışı İşlem Kuyruğu**'na (`localStorage`) alınır; bağlantı geri geldiğinde çakışma (`409 Conflict`) kontrolüyle otomatik senkronize edilir.

---

## 2. Rol Tabanlı Erişim ve İş Akışları
1. **Depo Müdürü / Yönetici (`yonetici` / `1234`):**
   - KPI kartları (Toplam Çeşit, Toplam Stok, Kritik Stok, Bekleyen Onaylar).
   - Mağaza ve Fabrika İade onay/red masası.
   - Tedarik & Onay İşlem Geçmişi takibi (Fabrikaya iletilen talepler dahil).
   - **Onay & İşlem Geçmişi Raporlama (`.xlsx`):** Yönetici panelindeki **"Raporla"** butonuyla tüm işlem geçmişi tek tıkla 3 sayfalı, renk kodlu, filtreli ve sabit başlıklı gerçek Excel (`.xlsx`) çalışma kitabı olarak indirilir (*1. Onay İşlem Geçmişi*, *2. Özet ve Bekleyenler*, *3. Tüm Depo Hareketleri*).
   - Personel Yetki Yönetimi (Yeni personel ekleme, silme, şifre sıfırlama, rol/iş tanımı düzenleme; şifre sütunu maskeli `****`).
   - Minimum stok seviyesini belirleme ve anlık kaydetme yetkisi.
2. **Stok Giriş Personeli (`giris` / `1234`):**
   - Mal Kabul: Sabit tedarikçi/kaynak listesi (`Fabrika` ve mağazalar), sabit raf ataması, bekleyen/tamamlanan 2 sütunlu iş emri görünümü ve mükerrer kaydı önleyen buton + `emirId` kilidi.
   - Mal Kabul Geçmişi: Anlık arama (ürün, kod, tedarikçi), tarih ve depo/blok filtreleri, `GG.AA.YYYY SS:DD` zaman damgası.
   - **Sevkiyat Uyuşmazlık Tutanağı (Kötü Durum Senaryosu):** Bekleyen her fabrika tedarik / giriş emri kartında **"⚠️ Uyuşmazlık Bildir"** butonu bulunur. Gelen sevkiyat emirle uyuşmuyorsa (Eksik Adet, Fazla Adet, Yanlış Beden, Yanlış Ürün/Renk, Hasarlı/Defolu, Diğer) personel fiilen gelen adet, (gerekirse) gelen beden ve açıklama ile tutanak gönderir. Kayıt `onay_talepleri` tablosuna `tip='GIRIS_UYUSMAZLIK'`, `durum='BEKLEMEDE'`, `miktar=gelen adet` olarak yazılır; aynı emir için ikinci açık tutanak engellenir. Yönetici Onay Masasında tutanağı **Emri Gelen Adede Güncelle**, **Eksik İçin Tedarik İste**, **Emri İptal Et** veya **Bilgi Alındı / Kapat** ile karara bağlar.
3. **Stok Kontrol Personeli (`kontrol` / `1234`):**
   - Raflar Arası Transfer: Çakışma kontrolü (hedef rafta başka ürün varsa kullanıcıya onay sorar), geçmiş transfer logları.
   - Fiziki Sayım & Fark Düzeltme: Sistem stoğu ile sayım farkı tespiti, gerekçe ve personel bilgisiyle zaman damgalı log.
   - Raf Yönetimi & Sorgulama: Görsel doluluk takibi, **Raf Ekle** ve **önce transfer → sonra kalıcı Raf Sil**.
4. **Stok Çıkış Personeli (`cikis` / `1234`):**
   - Bekleyen/Tamamlanan 2 sütunlu İş Emirleri Akışı: Yöneticinin onayladığı mağaza siparişleri aktif bildirim rozetiyle görünür.
   - Çıkış tamamlandığında ürün doğrudan depodan düşer ve bekleyenlerden tamamlananlara taşınır.
   - **Yetersiz Stokta Manuel Kısmi Sevkiyat & Otomatik Emir/Bildirim Güncelleme:** Yöneticinin onayladığı sevkiyat emrindeki miktar depodaki mevcut stoktan fazlaysa, Stok Çıkış Personeli **Sevkiyat Çıkış Emri** formundan ürünü, bedeni, elindeki gerçek adedi ve hedef şubeyi elle girerek stoktan düşer. Çıkış tamamlandığında sistem eşleşen iş emrindeki `miktar` alanını kalan gönderilmesi gereken adet (`emir - gönderilen`) olarak otomatik günceller (`ONAYLANDI` durumunda açık kalır) ve kalan stok hâlâ yetersizse yöneticiye otomatik olarak `TEDARIK_TALEBI` (`Kısmi Sevkiyat & Eksik Stok`) bildirimi oluşturur veya günceller. Eksik stok tedarik edilip kalan adet de elle çıkış yapıldığında hem iş emri hem açık eksik stok bildirimi otomatik olarak `TAMAMLANDI` durumuna geçer.

---

## 3. SKU, Raf Kodlama Mimarisi (200+ Raf) ve Varyant Yapısı
- **SKU Formatı:** `MODEL-RENK-BEDEN` (Örnek: `M-COAT-BLK-M`, `W-JEAN-BLU-S`, `K-TRK-GRY-7-8Y`).
- **Raf Kodlama Mantığı (`BLOK-KORİDOR-GÖZ`):**
  - **1. Hane (`BLOK`):** Depo bölümünü belirtir (`A`: Kadın, `B`: Erkek, `C`: Çocuk, `D`: Bebek, `E, F...`: Ek Depo Blokları).
  - **2. Hane (`KORİDOR`):** İlgili bloktaki koridor numarası (`01` - `05`, her blokta 5 koridor).
  - **3. Hane (`GÖZ`):** İlgili koridordaki raf gözü numarası (`01` - `10`, her koridorda 10 raf gözü).
  - **Başlangıç Kapasitesi:** `4 Blok × 5 Koridor × 10 Göz = 200 Sağlam Depo Rafı` (`A-01-01` .. `D-05-10`) + `1 Karantina Bloğu (K) × 5 Koridor × 10 Göz = 50 Karantina Rafı` (`K-01-01` .. `K-05-10`). `K` harfiyle başlayan raflar yalnızca Karantina Deposu için ayrılmıştır; otomatik yeni raf üretiminde sağlam depo `K` bloğunu atlar.
- **Karantina Deposu ve Ayrı Karantina Kataloğu (`K` Bloğu):**
  - Mağazalar gönderdikleri defolu ürünlerin kusur açıklamalarını yazar; **Stok Giriş Personeli** bu ürünleri `K-*` raflarına giriş yapar ve mevcut sağlam stoğa (`mevcut_stok`) eklenmez.
  - **Stok Çıkış Personeli** `K-*` raflarındaki karantina ürünlerini çoklu beden/parti seçimiyle çıkış yapabilir.
  - Ürün kataloğuna erişimi olan tüm kullanıcılar defolu ürünleri normal katalogdan tamamen ayrı olan **Karantina Deposu Kataloğu** üzerinden görebilir ve ürün kodu, ad, beden, `K-*` rafı, mağaza veya kusur açıklamasına göre arayabilir.
- Yalnızca **Yönetici** ve **Stok Kontrol Personeli** katalogdan ve ilgili yönetim ekranlarından **"Tedarik İste"** işlemi yapabilir. Tedarik istendiğinde işlem geçmişinde durum **`TEDARİK İSTENDİ`** olarak görünür ve Yönetici Panelindeki **Kritik Stok Seviyesi Alarmları** tablosunda ilgili ürünün yanında **`✔ Tedarik İstendi`** ibaresi gösterilir.

---

## 4. Güncel İyileştirmeler (25.12.2026)
- **İş Emri Çift İşlem Engelleme (`emirId` + `FOR UPDATE` RPC + Çevrimdışı Kuyruk Çakışma Koruması):** Mal kabul (`FABRIKA_TALEBI`), sevkiyat çıkışı (`MAGAZA_TALEBI` / `FABRIKA_IADE`, tam ve kısmi) ve mağaza defolu karantina kabulü (`MAGAZA_DEFOLU_IADE`) işlemleri `emirId` / `bildirimId` ve benzersiz `requestId` ile sunucuya iletilir. İş emri seçildiğinde form alanları otomatik doldurulmadan üstte yalnızca **"Aktif İş Emri #ID"** bilgi bandı gösterilir. `supabase_is_emri_atomik.sql` ile eklenen PostgreSQL `FOR UPDATE` RPC fonksiyonları (`rpc_emir_mal_kabul`, `rpc_emir_cikis`, `rpc_emir_karantina_giris`, `rpc_stok_serbest_islem`) ve `public.islem_istekleri` tablosu (SQL çalıştırılana kadar koşullu güncelleme fallback katmanı) sayesinde aynı iş emrinin 2 kullanıcı tarafından eşzamanlı veya çevrimdışı kuyruktan gecikmeli olarak iki kez işlenmesi engellenir (`409 Conflict`).
- **Arayüz ve Kullanılabilirlik Güncellemeleri:** Pastel bölümlü zemin teması, bekleyen/tamamlanan 2 sütunlu iş emri düzeni, sabit tedarikçi/kaynak listesi, maskeli personel şifre sütunu (`****`), başlık altı aksiyon butonları (`Raporla`, `Raf Ekle`, `Raf Sil`) ve `yukleniyor / hazir / hata` ilk yükleme durum yönetimi.
- **Çevrimdışı İşlem Kuyruğu & Otomatik Senkron:** Bağlantı kesintisi ve `502/503/504` hatalarında yazma işlemleri kuyruğa alınır, mükerrer kuyruklama engellenir ve bağlantı geri geldiğinde çakışma kontrolüyle aktarılır.
- **Excel Raporlama (`.xlsx`):** Yönetici panelinden 3 sayfalı renk kodlu Excel raporu indirme.
- **Oturum İzolasyonu & Arama Geçmişi Sıfırlama (`resetAllUserSessionUI`):** Giriş/çıkışta tüm filtre, arama, form, sepet ve açık modallar sıfırlanır.
- **Raf Ekleme / Boşa Çıkarma / Kalıcı Raf Silme:** Önce ürün transferi → sonra kalıcı raf silme iş akışı ve `BOŞTA` ürünler için yerleştirme paneli.
