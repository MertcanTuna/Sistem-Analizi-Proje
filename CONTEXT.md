# GODEER WMS (Warehouse Management System) - Proje Durum ve Mimari Raporu (CONTEXT.md)
**Ders:** CENG 409 - Sistem Analizi ve Tasarımı (Pamukkale Üniversitesi - 2026-2027)  
**Uygulama Adı:** GODEER Depo ve Stok Yönetim Sistemi  
**Canlı Link:** [sistem-analizi-depo.vercel.app](https://sistem-analizi-depo.vercel.app)  
**Teknoloji Yığını:** Vanilla JS (ES6+), HTML5, Tailwind CSS, Lucide Icons, Supabase (PostgreSQL + RLS + Realtime), Vercel, GitHub.

---

## 1. Mimari ve Senkronizasyon (Supabase Entegrasyonu)
- **Veritabanı Tabloları:**
  - `urunler`: Model, renk, beden varyantları, raf konumu, mevcut stok ve minimum kritik stok (`kritik_stok`).
  - `karantina_kayitlari`: Mağazalardan kusur açıklamasıyla gelen ve `K-*` raflarında izole tutulan defolu ürünler (mevcut sağlam stoğa `urunler.mevcut_stok` kesinlikle eklenmez; tablo henüz kurulmamışsa sıfır kesintiyle yedek katmandan çalışır).
  - `stok_hareketleri`: Tüm mal kabul (`GIRIS`), sevkiyat (`CIKIS`), karantina giriş/çıkış (`KARANTINA_GIRIS`, `KARANTINA_CIKIS`), raf transferi (`TRANSFER`) ve sayım fark düzeltmeleri (`SAYIM_DUZELTME`). `kaynak_tedarikci` ve `created_at` alanlarıyla donatılmıştır.
  - `personeller`: Kullanıcı hesapları, roller (`rol`), sistem yetki seviyeleri (`rol_tipi`) ve sorumlu alanlar (`alanlar`).
  - `onay_talepleri`: Mağaza sevkiyat talepleri (`MAGAZA_TALEBI`), fabrika iadeleri (`FABRIKA_IADE`) ve fabrikaya iletilen doğrudan tedarik talepleri (`FABRIKA_TALEBI`).
- **Çoklu Cihaz / Realtime Senkronizasyonu:**
  - `supabaseClient.channel('schema-db-changes')` üzerinden `urunler`, `stok_hareketleri`, `personeller` ve `onay_talepleri` tablolarındaki değişiklikler tüm bağlı tarayıcılara canlı iletilir.
  - Sekme odağı değiştiğinde (`visibilitychange`, `focus`) ve 4 saniyede bir otomatik polling ile veritabanı sorgulanır.
  - Bir cihazda silinen veya güncellenen personel/talep diğer cihazların ekranından anında düşer.

---

## 2. Rol Tabanlı Erişim ve İş Akışları
1. **Depo Müdürü / Yönetici (`yonetici` / `1234`):**
   - KPI kartları (Toplam Çeşit, Toplam Stok, Kritik Stok, Bekleyen Onaylar).
   - Mağaza ve Fabrika İade onay/red masası.
   - Tedarik & Onay İşlem Geçmişi takibi (Fabrikaya iletilen talepler dahil).
   - **Onay & İşlem Geçmişi Raporlama (`.xlsx`):** Yönetici panelinin üst başlığındaki ve *Tedarik, Fabrika Mal Kabul & Onay İşlem Geçmişi* bölümündeki **"Raporla"** butonlarıyla tüm işlem geçmişi tek tıkla 3 sayfalı, renk kodlu, filtreli ve sabit başlıklı gerçek Excel (`.xlsx`) çalışma kitabı olarak indirilir (*1. Onay İşlem Geçmişi*, *2. Özet ve Bekleyenler*, *3. Tüm Depo Hareketleri*).
   - Personel Yetki Yönetimi (Yeni personel ekleme, silme, şifre/rol/iş tanımı düzenleme).
   - Minimum stok seviyesini belirleme ve anlık kaydetme yetkisi.
2. **Stok Giriş Personeli (`giris` / `1234`):**
   - Mal Kabul (Peron-A): Zorunlu tedarikçi/kaynak girişi, sabit raf ataması, mükerrer kaydı önleyen buton kilidi.
   - Mal Kabul Geçmişi: Anlık arama (ürün, kod, tedarikçi), tarih ve depo/blok filtreleri, `GG.AA.YYYY SS:DD` zaman damgası.
   - **Sevkiyat Uyuşmazlık Tutanağı (Kötü Durum Senaryosu):** Bekleyen her fabrika tedarik / giriş emri kartında **"⚠️ Uyuşmazlık Bildir"** butonu bulunur. Gelen sevkiyat emirle uyuşmuyorsa (Eksik Adet, Fazla Adet, Yanlış Beden, Yanlış Ürün/Renk, Hasarlı/Defolu, Diğer) personel fiilen gelen adet, (gerekirse) gelen beden ve açıklama ile tutanak gönderir. Kayıt `onay_talepleri` tablosuna `tip='GIRIS_UYUSMAZLIK'`, `durum='BEKLEMEDE'`, `miktar=gelen adet` olarak yazılır; aynı emir için ikinci açık tutanak engellenir. Yönetici Onay Masasında tutanağı **Emri Gelen Adede Güncelle**, **Eksik İçin Tedarik İste**, **Emri İptal Et** veya **Bilgi Alındı / Kapat** ile karara bağlar (tutanak `TAMAMLANDI` olur, karar ve kararı veren başlığa işlenir; emir güncellendiğinde personel gelen adedi girince emir otomatik tamamlanır).
3. **Stok Kontrol Personeli (`kontrol` / `1234`):**
   - Raflar Arası Transfer: Çakışma kontrolü (hedef rafta başka ürün varsa kullanıcıya onay sorar), geçmiş transfer logları.
   - Fiziki Sayım & Fark Düzeltme: Sistem stoğu ile sayım farkı tespiti, gerekçe ve personel bilgisiyle zaman damgalı log.
   - Raf Haritası & Sorgulama: Görsel doluluk takibi.
4. **Stok Çıkış Personeli (`cikis` / `1234`):**
   - Bekleyen İşlemler Akışı: Yöneticinin onayladığı mağaza siparişleri aktif bildirim rozetiyle "Bekleyen Çıkış/Sevkiyat İşlemleri" listesinde görünür.
   - Çıkış tamamlandığında ürün doğrudan depodan düşer ve bekleyenlerden kaldırılır.
   - Tamamlanan Sevkiyatlar geçmişinde okunaklı `GG.AA.YYYY SS:DD` zaman damgası.
   - **Yetersiz Stokta Manuel Kısmi Sevkiyat & Otomatik Emir/Bildirim Güncelleme:** Yöneticinin onayladığı sevkiyat emrindeki miktar depodaki mevcut stoktan fazlaysa, personel hatasını önlemek için kart üzerinden tek tuşla çıkış yapılmaz; Stok Çıkış Personeli **Sevkiyat Çıkış Emri** formundan ürünü, bedeni, elindeki gerçek adedi ve hedef şubeyi elle girerek stoktan düşer. Çıkış tamamlandığında sistem eşleşen iş emrindeki `miktar` alanını kalan gönderilmesi gereken adet (`emir - gönderilen`) olarak otomatik günceller (`ONAYLANDI` durumunda açık kalır, yapılan kısmi sevk başlığa işlenir) ve kalan stok hâlâ yetersizse yöneticiye otomatik olarak `TEDARIK_TALEBI` (`Kısmi Sevkiyat & Eksik Stok`) bildirimi oluşturur veya mevcut açık bildirimi yeni kalan miktara göre günceller. Eksik stok tedarik edilip kalan adet de elle çıkış yapıldığında hem iş emri hem de varsa açık eksik stok bildirimi otomatik olarak `TAMAMLANDI` durumuna geçer.

---

## 3. SKU, Raf Kodlama Mimarisi (200+ Raf) ve Varyant Yapısı
- **SKU Formatı:** `MODEL-RENK-BEDEN` (Örnek: `M-COAT-BLK-M`, `W-JEAN-BLU-S`, `K-TRK-GRY-7-8Y`).
- **Raf Kodlama Mantığı (`BLOK-KORİDOR-GÖZ`):**
  - **1. Hane (`BLOK`):** Depo bölümünü belirtir (`A`: Kadın, `B`: Erkek, `C`: Çocuk, `D`: Bebek, `E, F...`: Ek Depo Blokları).
  - **2. Hane (`KORİDOR`):** İlgili bloktaki koridor numarası (`01` - `05`, her blokta 5 koridor).
  - **3. Hane (`GÖZ`):** İlgili koridordaki raf gözü numarası (`01` - `10`, her koridorda 10 raf gözü).
  - **Başlangıç Kapasitesi:** `4 Blok × 5 Koridor × 10 Göz = 200 Sağlam Depo Rafı` (`A-01-01` .. `D-05-10`) + `1 Karantina Bloğu (K) × 5 Koridor × 10 Göz = 50 Karantina Rafı` (`K-01-01` .. `K-05-10`). `K` harfiyle başlayan raflar yalnızca Karantina Deposu için ayrılmıştır; otomatik yeni raf üretiminde sağlam depo `K` bloğunu atlar.
- **Karantina Deposu ve Ayrı Karantina Kataloğu (`K` Bloğu):**
  - Mağazalar gönderdikleri defolu ürünlerin kusur açıklamasını yazar; **Stok Giriş Personeli** bu ürünleri `K-*` raflarına giriş yapar ve mevcut sağlam stoğa (`mevcut_stok`) eklenmez.
  - **Stok Çıkış Personeli** `K-*` raflarındaki karantina ürünlerini çoklu beden/parti seçimiyle çıkış yapabilir.
  - Ürün kataloğuna erişimi olan tüm kullanıcılar defolu ürünleri normal katalogdan tamamen ayrı olan **Karantina Deposu Kataloğu** üzerinden görebilir ve ürün kodu, ad, beden, `K-*` rafı, mağaza veya kusur açıklamasına göre arayabilir.
- Ürün adlarında model bilgisi korunurken her model için birden fazla renk ve sıralı tüm bedenler (XS, S, M, L, XL vb.) tanımlanmıştır.
- Her ürün rafında o ürünün varyantları sıralı olarak yerleştirilmiştir.
- Yalnızca **Yönetici** ve **Stok Kontrol Personeli** katalogdan ve ilgili yönetim ekranlarından **"Tedarik İste"** işlemi yapabilir; Stok Giriş, Stok Çıkış ve diğer personellerin katalog görünümünde tedarik isteme sütunu ve penceresi yer almaz. Tedarik istendiğinde işlem geçmişinde durum **`TEDARİK İSTENDİ`** olarak görünür ve Yönetici Panelindeki **Kritik Stok Seviyesi Alarmları** tablosunda (ve katalogda) ilgili ürünün yanında **`✔ Tedarik İstendi`** ibaresi gösterilir.

---

## 4. Güncel İyileştirmeler (29.11.2026)
- **Oturum İzolasyonu & Arama Geçmişi Sıfırlama (`resetAllUserSessionUI`):** Giriş/çıkış yapıldığında katalog arama çubuğu, kategori/kritik filtreleri, tüm formlar, bellek içi işlem sepetleri (`girisSepeti`, `cikisSepeti`, `transferSecimi`, `sayimSecimi`), Stok Kontrol alt sekmeleri ve açık tüm modallar eksiksiz sıfırlanır. Bir kullanıcının veya yöneticinin yarım bıraktığı işlem başka bir kullanıcıya aktarılmaz.
- **Fabrika Tedarik -> Anında Onay -> Stok Giriş Görevi -> Yönetici Onay Takibi:** Fabrikadan talep edilen ürünler anında `ONAYLANDI` olarak Stok Giriş ekranında bildirim rozetiyle görev emri olarak listelenir. Giriş personeli ürünleri sisteme girdikten sonra **"Giriş Tamamlandı"** onay butonuna tıkladığında (veya tek tıkla stoğa alıp onayladığında) görev `TAMAMLANDI` olur ve Yönetici Panelinde `✓ GİRİŞ TAMAMLANDI` olarak görünür.
- **Raf Düzenlemesinde Boşa Çıkarma & Rafa Yerleştirme Paneli:** Dolu bir rafa farklı bir ürün transfer edildiğinde, raftaki mevcut ürün(ler) `BOŞTA` durumuna geçirilir, tüm ekranlarda `⚠️ BOŞTA` etiketiyle görünür ve **"Boşta Olan Ürünü Rafa Yerleştir"** paneli otomatik açılır (boş raf önerileri ve canlı doluluk kontrolüyle).
- **Personel Yetki / Sorumlu Alan Senkronizasyonu:** Personel ekleme ve düzenleme modallarında görev/rol değiştiğinde sorumlu alanlar otomatik güncellenip Supabase'e kaydedilir.
- **Yapay Sevkiyat Simülasyonu (Günde 4x Rassal + Manuel Kontrol):** Yönetici onay masasında günde 4 kez rassal aralıklarla sevkiyat/iade talebi üreten zamanlayıcı ve anlık test butonu bulunur.
- **Raf Silme (Önce Ürün Transferi -> Sonra Kalıcı Raf Silme):** Yönetici ve Stok Kontrol Personeli yetkisiyle Stok Kontrol ekranında (`Raf Sil` başlık butonu, Raf Yönetimi sekmesi silme paneli ve raf kartları üzerinden) raf silme süreci eklendi. Rafta mevcut ürün varsa doğrudan silme engellenir; önce ürünler seçilen hedef rafa transfer edilip `stok_hareketleri` tablosuna `TRANSFER` kaydı işlenir, ardından raf kalıcı olarak sistemden silinir.
- **İş Emri Çift İşlem Engelleme (`emirId` + `FOR UPDATE` RPC + Çevrimdışı Kuyruk Çakışma Koruması):** Mal kabul (`FABRIKA_TALEBI`), sevkiyat çıkışı (`MAGAZA_TALEBI` / `FABRIKA_IADE`, tam ve kısmi) ve mağaza defolu karantina kabulü (`MAGAZA_DEFOLU_IADE`) işlemleri `emirId` / `bildirimId` ve benzersiz `requestId` ile sunucuya iletilir. İş emri seçildiğinde form alanları otomatik doldurulmadan üstte yalnızca **"Aktif İş Emri #ID"** bilgi bandı gösterilir. `supabase_is_emri_atomik.sql` ile eklenen PostgreSQL `FOR UPDATE` RPC fonksiyonları (`rpc_emir_mal_kabul`, `rpc_emir_cikis`, `rpc_emir_karantina_giris`, `rpc_stok_serbest_islem`) ve `public.islem_istekleri` tablosu (SQL çalıştırılana kadar da koşullu güncelleme yedek katmanı) sayesinde aynı iş emrinin 2 kullanıcı tarafından aynı anda veya çevrimdışı kuyruktan gecikmeli olarak iki kez işlenmesi engellenir (`409 Conflict`). Çevrimdışı kuyruk ekranında çakışan kayıtlar özel **"Çakışma"** rozetiyle durdurulur ve mükerrer kuyruklama engellenir.
