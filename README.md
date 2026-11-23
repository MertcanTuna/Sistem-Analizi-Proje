# LC Waikiki Mobil Depo ve Stok Takip Sistemi (WMS)

**Pamukkale Üniversitesi - Endüstri Mühendisliği Bölümü**  
**CENG 409 - Sistem Analizi ve Tasarımı (2026-2027)**  
**Geliştirme Yolu:** Alternatif Yol 1 (AI Destekli Web Uygulaması / Vibe Coding: Supabase + GitHub + Vercel)

---

## 1. Proje Özeti ve Senaryo
Bu proje, **LC Waikiki (LCW)** mağazalar zincirinin merkezi perakende dağıtım deposundaki ürün giriş, çıkış, raf transferi, fiziki sayım ve onay mekanizmalarını yönetmek üzere geliştirilmiş **mobil uyumlu bir Depo Yönetim Sistemidir (Warehouse Management System - WMS)**.

Sistem; Kadın, Erkek, Çocuk ve Bebek reyonlarındaki giyim ürünlerinin (mont, ceket, elbise, pantolon vb.) raf konumlarını (`A-01-01`, `B-02-01` vb.) ve stok miktarlarını anlık olarak takip eder.

---

## 2. Kullanıcı Rolleri ve Görev Dağılımı (4 Ayrı Rol)

Sistemde sahada çalışan 4 farklı personel tipi modellenmiş ve her biri için özel arayüz tasarlanmıştır:

1. **Stok Giriş Personeli (Mal Kabul & Konumlandırma):**
   * Tedarikçiden / fabrikadan gelen ürünlerin fiziki kabulünü (irsaliye no ile) sisteme girmek.
   * Ürünün depoda hangi rafa yerleştirileceğini görmek (Akıllı Raf Önerisi) ve yerleştirme kaydını oluşturmak.
2. **Stok Kontrol Personeli (Sayım & Raf Yönetimi):**
   * Depodaki mevcut stokların fiziki sayımını yapmak ve sistemle uyuşmazlık varsa gerekçeli **Sayım Farkı Düzeltmesi** girmek (+/- fark kaydı).
   * Raflar arası transfer (Örn: A-01 rafından B-02 rafına ürün taşıma).
   * Raf sorgulama (Hangi rafta hangi ürünün olduğunu inceleme ve yanlış raf uyuşmazlık kontrolü).
3. **Stok Çıkış Personeli (Sevkiyat & Toplama):**
   * Mağazalara (LCW Cevahir, LCW Zorlu Center vb.) sevk edilecek ürünleri raflardan toplamak.
   * Çıkış adedini girerek transfer aracına (kamyon/kargo plakasıyla) yükleme kaydı oluşturmak.
4. **Depo Yöneticisi / Müdür (Dashboard & Karar Destek):**
   * Günlük toplam stok adedi, ürün çeşidi ve giriş/çıkış hareketlerini gösterge panelinden izlemek.
   * **Kritik Stok Seviyesi Alarmları:** Eşiğin (<= 5) altına düşen ürünleri görüp acil tedarik tetiklemek.
   * **Onay ve Red Masası:**
     - Mağaza acil sevkiyat taleplerini onaylama/reddetme.
     - Fabrikanın geri çağırdığı (kusurlu/defolu) ürünlerin iadesini onaylama.
     - Sezon sonu mevsimlik ürün dönüşlerini takip etme.
   * **Personel Yönetimi:** Depo personeli ekleme, silme ve alan yetkilendirmesi.

---

## 3. Ele Alınan Kötü Durum (İstisna) Senaryoları (Hocanın Şartı)
Sistem analizi standartlarına uygun olarak aşağıdaki 4 kritik kötü durum kuralı kod düzeyinde engellenmiştir:
1. **Mevcut Stoktan Fazla Çıkış Engeli:** Çıkış personeli depoda olan adetten fazla ürün çıkmaya çalıştığında işlem sistem tarafından durdurulur ve kırmızı uyarı verilir.
2. **Aynı Rafa Transfer Engeli:** Kontrol personeli kaynak raf ile aynı olan hedef rafa transfer yapamaz.
3. **Negatif / Hatalı Sayı Giriş Doğrulaması:** Kabul ve çıkış formlarına 0, negatif sayı veya metin girilmesi engellenmiştir.
4. **Kritik Stok Otomatik Bildirimi:** Çıkış yapıldıktan sonra ürünün depodaki stoğu kritik eşiğin altına indiğinde sistem otomatik uyarı fırlatır.

---

## 4. Kullanılan Teknolojiler
* **Frontend:** HTML5, Modern CSS (TailwindCSS - Mobil Uyumlu Responsive), JavaScript (ES6+), Lucide Icons.
* **Veritabanı:** Supabase (Bulut PostgreSQL) & RLS (Row Level Security) Politika Yönetimi.
* **Sürüm Kontrolü:** Git & GitHub (`https://github.com/MertcanTuna/Sistem-Analizi-Proje`).
* **Canlı Yayın (Deployment):** Vercel.

---

## 5. Kurulum ve Çalıştırma
Projeyi yerel bilgisayarınızda çalıştırmak için:
1. `index.html` dosyasını herhangi bir web tarayıcısında (Chrome, Edge vb.) çift tıklayarak açın.
2. Üst bardaki butonlardan (`Stok Giriş`, `Stok Kontrol`, `Stok Çıkış`, `Yönetici`) dilediğiniz personele geçiş yaparak tüm modülleri deneyimleyebilirsiniz.
