# GODEER Mobil Depo ve Stok Yönetim Sistemi (WMS)

**Pamukkale Üniversitesi - Endüstri Mühendisliği Bölümü**  
**CENG 409 - Sistem Analizi ve Tasarımı (2026-2027)**  
**Geliştirme Yolu:** Alternatif Yol A — AI Destekli Web Uygulaması (Vercel Serverless API + Supabase PostgreSQL + GitHub)

---

## Canlı Uygulama ve Kaynak Kodu

- **Canlı Uygulama:** [https://sistem-analizi-depo.vercel.app](https://sistem-analizi-depo.vercel.app)
- **GitHub Deposu:** [https://github.com/MertcanTuna/Sistem-Analizi-Proje](https://github.com/MertcanTuna/Sistem-Analizi-Proje)

---

## Test Hesapları (Hızlı Giriş)

Giriş ekranındaki **"Hızlı Test Girişleri"** butonları ile şifre girmeden tek tıkla oturum açılabilir. Demo girişleri sunucu tarafında `ENABLE_DEMO_LOGIN=false` ortam değişkeni ile tek ayarla kapatılabilir.

| Rol | Kullanıcı Adı | Şifre | Erişim Kapsamı |
|-----|---------------|-------|----------------|
| **Yönetici** | `yonetici` | `1234` | Tüm sistem, KPI, Onay Masası, Excel (`.xlsx`) raporlama, personel yönetimi |
| **Stok Giriş** | `giris` | `1234` | Mal kabul, iş emri bağlama, uyuşmazlık tutanağı, karantina (`K-*`) girişi |
| **Stok Kontrol** | `kontrol` | `1234` | Raflar arası transfer, fiziki sayım, raf ekle/sil, min. stok ve tedarik talebi |
| **Stok Çıkış** | `cikis` | `1234` | Sevkiyat çıkışı, kısmi sevkiyat, yetersiz stok bildirimi, karantina çıkışı |

> **Güvenlik Notu:** Şifreler `public/index.html` içinde tutulmaz; ilk başarılı girişte sunucu tarafında otomatik olarak tuzlu `scrypt` hash formatına yükseltilir.

---

## Proje Özeti ve Kodlama Standartları

**GODEER WMS**, çok şubeli perakende giyim mağazalarının (Kadın, Erkek, Çocuk, Bebek) merkezi dağıtım deposundaki mal kabul, karantina yönetimi, konumlandırma, raf transferi, fiziki sayım, onay ve sevkiyat süreçlerini yöneten **rol tabanlı ve sunucu taraflı güvenli** bir Depo Yönetim Sistemidir.

- **SKU Formatı:** `CİNSİYET-KATEGORİ-RENK-BEDEN` (Örn: `W-COAT-BLK-M`, `M-TSH-NAV-L`, `K-TRK-GRY-7-8Y`, `B-BDY-PST-6-9M`)
- **Raf Kodlama Mimarisi (`BLOK-KORİDOR-GÖZ`):**
  - **Sağlam Depo:** Başlangıçta `4 Blok (A: Kadın, B: Erkek, C: Çocuk, D: Bebek) × 5 Koridor (01-05) × 10 Göz (01-10) = 200 Raf` (`A-01-01` .. `D-05-10`)
  - **Karantina Deposu (`K` Bloğu):** Defolu ürünlere özel `5 Koridor × 10 Göz = 50 Raf` (`K-01-01` .. `K-05-10`). `K-*` rafları sağlam stoğa karışmaz; otomatik yeni raf üretiminde `K` bloğu atlanır.
  - Uygulama içinden **+ Raf Ekle** ve **önce transfer → sonra kalıcı silme** akışı desteklenir.

---

## Sistem Bağlam Diyagramı (DFD Seviye 0)

![GODEER WMS Bağlam Diyagramı (DFD Seviye 0)](./depo_sistemi_dfd.svg)

---

## Kullanılan Teknolojiler ve Güvenlik Mimarisi

| Katman | Teknoloji / Mekanizma |
|--------|------------------------|
| **Arayüz** | HTML5, Vanilla JS (ES6+), Tailwind CSS (CDN), Lucide Icons |
| **Sunucu (Backend)** | Vercel Serverless Functions (Node.js `>=18`, sıfır harici bağımlılık) |
| **Veritabanı** | Supabase PostgreSQL (`service_role` + RLS + `FOR UPDATE` atomik RPC) |
| **Barındırma & CI/CD** | Vercel + GitHub entegrasyonu (her `main` push ile otomatik yayın) |
| **Raporlama** | Sunucu taraflı saf JS `.xlsx` (Excel) çalışma kitabı üretici (`api/_lib/xlsx.js`) |

### Sunucu Taraflı Güvenlik Katmanı
- **Veritabanı Erişim Kilidi (RLS):** Tarayıcıdan (`anon` / `authenticated`) doğrudan Supabase tablo ve Realtime erişimi `supabase_guvenlik_kilidi.sql` ile kapatılmıştır; tüm okuma/yazma yalnızca backend API (`SUPABASE_SERVICE_ROLE_KEY`) üzerinden yapılır.
- **Oturum ve Kimlik Doğrulama:** `HttpOnly`, `SameSite=Lax` (prod'da `Secure`) `HMAC-SHA256` imzalı oturum çerezi (8 saat TTL), `scrypt` tuzlu şifre hashleme ve `timingSafeEqual` doğrulama.
- **Brute-Force ve CSRF Koruması:** `giris_denemeleri` tablosuyla 5 hatalı denemede 15 dk kilit (`HTTP 429`); yazma isteklerinde `X-Requested-With: GODEER-WMS` ve `Origin` doğrulaması.
- **HTTP Güvenlik Başlıkları:** `vercel.json` üzerinde `CSP`, `HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` ve API/HTML `no-store` önbellek politikaları.
- **Değiştirilemez Denetim Kayıtları:** `stok_hareketleri` ve `audit_log` tabloları PostgreSQL trigger'ları ile `UPDATE`/`DELETE` işlemlerine karşı korumalıdır; ürün silinse bile geçmiş korunur (`ON DELETE SET NULL`).
- **Çoklu Kullanıcı Senkronizasyonu:** Yetkili `/api/sync` uç noktası üzerinden 4 saniyede bir otomatik yoklama + sekme odağı (`visibilitychange`, `focus`) yenilemesi + **Çevrimdışı İşlem Kuyruğu**.

---

## Rol Tabanlı Özellikler ve İş Akışları

1. **Depo Müdürü / Yönetici**
   - KPI kartları (Toplam Çeşit, Toplam Stok, Kritik Stok, Bekleyen Onaylar).
   - **Onay Masası:** Mağaza sevkiyat talepleri, fabrika iadeleri, yetersiz stok / kısmi sevkiyat bildirimleri ve sevkiyat uyuşmazlık tutanakları.
   - **Excel Raporlama (`.xlsx`):** Tek tıkla 3 sayfalı rapor (*1. Onay İşlem Geçmişi*, *2. Özet ve Bekleyenler*, *3. Tüm Depo Hareketleri*).
   - **Personel ve Yetki Yönetimi:** Yeni personel ekleme, silme, rol/sorumlu alan güncelleme ve şifre sıfırlama.
   - **Tedarik ve Simülasyon:** Çoklu beden fabrika tedarik talebi oluşturma, minimum stok eşiği belirleme ve günde 4x rassal / manuel yapay talep simülasyonu.

2. **Stok Giriş Personeli**
   - Bekleyen ve Tamamlanan olarak 2 sütuna ayrılmış Fabrika Mal Kabul iş emirleri (`emirId` bağlama — form alanlarını otomatik doldurmadan üstte *"Aktif İş Emri #ID"* bilgi bandı).
   - Sabit tedarikçi/kaynak listesiyle çoklu beden mal kabul, bağımsız **+ Yeni Ürün Tanımla** penceresi ve arama/tarih/blok filtreli giriş geçmişi.
   - **Sevkiyat Uyuşmazlık Tutanağı:** Eksik, fazla, yanlış beden, yanlış ürün/renk veya hasarlı mal için yöneticiye tutanak gönderme.
   - **Karantina Girişi (`K-*`):** Mağazadan kusur açıklamasıyla gelen defolu ürünleri sağlam stoğa eklemeden `K-*` raflarına alma.

3. **Stok Kontrol Personeli**
   - **Raflar Arası Transfer:** Dolu hedef rafta çakışma kontrolü, boşa çıkarma ve **"Boşta Olan Ürünü Rafa Yerleştir"** paneli.
   - **Fiziki Sayım & Fark Düzeltme:** Sistem stoğu ile fiziki sayım arasındaki farkı gerekçeli olarak işleme.
   - **Raf Yönetimi & Sorgulama:** Görsel doluluk haritası, **+ Raf Ekle** ve **önce transfer → sonra kalıcı raf silme**.
   - **Minimum Stok, Tedarik İste & Ürün/Varyant Silme** yetkisi.

4. **Stok Çıkış Personeli**
   - Bekleyen ve Tamamlanan olarak 2 sütuna ayrılmış Sevkiyat iş emirleri (`emirId` ve `expectedEmirMiktar` bağlama).
   - Çoklu beden sevkiyat çıkışı ve stoktan otomatik düşüm.
   - **Yetersiz Stok & Manuel Kısmi Sevkiyat:** Stok yetersizse yöneticiye bildirim; eldeki adet elle sevk edilince iş emri kalan miktara güncellenir ve eksik stok bildirimi otomatik açılır/güncellenir.
   - **Karantina Çıkışı (`K-*`):** Defolu ürünlerin `K-*` raflarından toplu çıkışı (sağlam stoğa dokunmaz).

5. **Kataloglar**
   - **Ürün Kataloğu** (arama, kategori ve kritik stok filtreleri, tedarik durumu rozeti)
   - **Karantina Deposu Kataloğu** (sağlam katalogdan tamamen ayrı; mağaza, kusur açıklaması ve `K-*` rafı araması)

---

## Ele Alınan Kötü / Alternatif Durumlar (12 Senaryo)

| # | Senaryo | Sistem Davranışı |
|---|---------|------------------|
| 1 | Yanlış kullanıcı adı/şifre ve tekrarlı deneme | Hata mesajı + 5 başarısız denemede 15 dk brute-force kilidi (`HTTP 429`) |
| 2 | Çıkış miktarı mevcut stoktan büyükse | Sunucu ve istemci doğrulamasıyla negatif stok kesin engellenir |
| 3 | İki kullanıcının aynı iş emrini yapmaya çalışması | `emirId` + `requestId` + PostgreSQL `FOR UPDATE` RPC (ve koşullu fallback) ile ilki `200`, ikincisi `409 Conflict` alır; stok iki kez değişmez |
| 4 | Kısmi sevkiyat / yetersiz stokta iş emri | Kısmi çıkışta kalan miktar iş emrinde güncellenir, eksik stok bildirimi otomatik oluşturulur; eşzamanlı ikinci kısmi sevk `ORDER_MODIFIED (409)` ile engellenir |
| 5 | İnternet kesintisi / Çevrimdışı işlem | Yazma işlemleri **Çevrimdışı İşlem Kuyruğu**'na alınır; mükerrer kuyruklama engellenir, bağlantı gelince çakışma (`conflict`) kontrolüyle aktarılır |
| 6 | Gelen sevkiyat emirle uyuşmuyor (eksik/fazla/yanlış beden) | **Uyuşmazlık Tutanağı** açılır; yönetici emri günceller, iptal eder veya bilgi alındı olarak kapatır |
| 7 | Transfer'de kaynak ve hedef raf aynıysa veya raf kayıtlı değilse | İşlem sunucuda engellenir |
| 8 | Dolu rafa farklı ürün transferi | Kullanıcı onayı istenir; onaylanırsa mevcut ürün `BOŞTA` durumuna alınıp yerleştirme paneli açılır |
| 9 | İçinde ürün bulunan rafı silme denemesi | Doğrudan silme engellenir; önce hedef rafa transfer, ardından kalıcı silme yapılır |
| 10 | Defolu ürünün sağlam stoğa karışması riski | Karantina kayıtları yalnızca `K-*` raflarına ve ayrı `karantina_kayitlari` tablosuna işlenir; `urunler.mevcut_stok` değişmez |
| 11 | Ürün kritik stok eşiği altına düştüğünde | Yönetici panelinde ve katalogda otomatik alarm / `Tedarik İstendi` göstergesi |
| 12 | İlk veri yükleme hatası ve ortak cihaz kullanımı | `Yükleniyor / Hazır / Hata` ekran durumları + **"Tekrar Dene"**; çıkış/girişte tüm form ve sepetlerin sıfırlanması (`resetAllUserSessionUI`) |

---

## Klasör Yapısı ve API Uç Noktaları

```text
├── api/
│   ├── _lib/
│   │   ├── domain.js        # SKU, beden, eşleştirme ve çakışma mesajı kuralları
│   │   ├── quarantine.js    # Karantina deposu veri katmanı
│   │   ├── security.js      # scrypt, HMAC oturum, RBAC, CSRF, rate-limit
│   │   ├── shelves.js       # 200 sağlam + 50 karantina raf yönetimi
│   │   ├── supabase.js      # PostgREST ve RPC istemcisi (service_role)
│   │   ├── templates.js     # Role göre sunucu taraflı HTML şablonları
│   │   └── xlsx.js          # Saf JS Excel (.xlsx) oluşturucu
│   ├── auth.js              # GET/POST oturum, login, demo-login, logout
│   ├── shell.js             # Korumalı uygulama kabuğu HTML endpoint'i
│   ├── sync.js              # Yetkili canlı veri senkronizasyonu
│   ├── stok.js              # Mal kabul, transfer, boşa yerleştirme, sayım, çıkış
│   ├── talepler.js          # Tedarik, onay/red, uyuşmazlık tutanağı, kısmi sevk
│   ├── karantina.js         # Mağaza defolu bildirimi, karantina giriş/çıkış
│   ├── raflar.js            # Raf ekleme, boşaltma/transfer ve kalıcı silme
│   ├── urunler.js           # Yeni ürün, min. stok güncelleme ve ürün/varyant silme
│   ├── personeller.js       # Personel CRUD ve şifre sıfırlama
│   └── rapor.js             # 3 sayfalı Excel (.xlsx) rapor indirme
├── public/
│   ├── index.html           # Giriş ekranı ve korumalı kök konteyner
│   └── app.js               # İstemci mantığı, formlar ve çevrimdışı kuyruk
├── dev-server.js            # Sıfır bağımlılıklı yerel geliştirme sunucusu
├── yerel_baslat.bat         # Windows tek tık yerel başlatıcı
├── otomatik_push.bat        # Windows Git commit & push yardımcısı
├── depo_sistemi_dfd.svg     # Bağlam diyagramı (DFD Seviye 0)
├── vercel.json              # Vercel güvenlik ve önbellek başlıkları
└── supabase_*.sql           # Veritabanı kurulum ve migration betikleri
```

---

## Veri Modeli ve SQL Kurulum Sırası

Supabase Dashboard → **SQL Editor** üzerinde yeni kurulumda şu sırayla çalıştırılmalıdır:

1. `supabase_kurulum.sql` — Temel tablolar (`urunler`, `personeller`, `stok_hareketleri`, `onay_talepleri`) ve başlangıç verileri
2. `supabase_guvenlik_kilidi.sql` — `giris_denemeleri` tablosu, tüm tablolarda RLS kilidi (`service_role` only) ve Realtime kapatma
3. `supabase_islem_gecmisi.sql` — `audit_log` tablosu, değiştirilemez hareket trigger'ları ve `islem_gecmisi` görünümü
4. `supabase_raflar.sql` — `raflar` tablosu ve başlangıç 200 sağlam raf (`A`–`D` blokları)
5. `supabase_karantina.sql` — `karantina_kayitlari` tablosu ve 50 `K-*` karantina rafı
6. `supabase_is_emri_atomik.sql` — `islem_istekleri` tablosu ve 4 atomik `FOR UPDATE` RPC fonksiyonu (`rpc_emir_mal_kabul`, `rpc_emir_cikis`, `rpc_emir_karantina_giris`, `rpc_stok_serbest_islem`)

---

## Yerel Kurulum ve Çalıştırma

Sunucu taraflı güvenli mimari nedeniyle `public/index.html` doğrudan çift tıklanarak çalıştırılamaz; **Node.js `>= 18`** gerektirir.

```bash
# 1. Depoyu klonlayın
git clone https://github.com/MertcanTuna/Sistem-Analizi-Proje.git
cd Sistem-Analizi-Proje

# 2. Ortam değişkenlerini oluşturun (.env.local GitHub'a yüklenmez)
cp .env.example .env.local
# .env.local içine SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY ve SESSION_SECRET girin

# 3. Yerel sunucuyu başlatın (Windows'ta yerel_baslat.bat dosyasını da kullanabilirsiniz)
npm run dev
```

Uygulama `http://localhost:3000` adresinde çalışacaktır.

### Vercel Ortam Değişkenleri (Canlı Yayın)
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SESSION_SECRET` *(en az 32 karakter rastgele anahtar)*
- `ENABLE_DEMO_LOGIN` *(`true` / `false`)*

---

## Ek Dokümanlar
- [CONTEXT.md](./CONTEXT.md) — Teknik durum ve mimari özet
- [CHANGELOG.md](./CHANGELOG.md) — Tarih sıralı geliştirme günlüğü
