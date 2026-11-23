/**
 * LC Waikiki Mobil Depo & Stok Yönetim Sistemi (WMS)
 * CENG 409 - Sistem Analizi ve Tasarımı
 */

// ==========================================
// 1. BAŞLANGIÇ VERİTABANI (LCW Sentetik Verisi)
// ==========================================
let urunler = [
    { id: 1, urun_kodu: 'LCW-KDN-001', urun_adi: 'Siyah Deri Şişme Mont', kategori: 'Kadın', alt_kategori: 'Mont', beden: 'M', raf_konumu: 'A-01-01', fiyat: 1899.90, mevcut_stok: 35, kritik_stok: 8 },
    { id: 2, urun_kodu: 'LCW-KDN-002', urun_adi: 'Oversize Triko Kazak Ekru', kategori: 'Kadın', alt_kategori: 'Kazak', beden: 'S', raf_konumu: 'A-01-02', fiyat: 799.90, mevcut_stok: 50, kritik_stok: 10 },
    { id: 3, urun_kodu: 'LCW-KDN-003', urun_adi: 'Yüksek Bel Geniş Paça Jean', kategori: 'Kadın', alt_kategori: 'Pantolon', beden: '38', raf_konumu: 'A-02-01', fiyat: 899.90, mevcut_stok: 4, kritik_stok: 10 },
    { id: 4, urun_kodu: 'LCW-KDN-004', urun_adi: 'Çiçek Desenli Kruvaze Elbise', kategori: 'Kadın', alt_kategori: 'Elbise', beden: 'M', raf_konumu: 'A-02-02', fiyat: 1199.90, mevcut_stok: 18, kritik_stok: 5 },
    { id: 5, urun_kodu: 'LCW-ERK-001', urun_adi: 'Su Geçirmez Kapüşonlu Parka', kategori: 'Erkek', alt_kategori: 'Mont', beden: 'L', raf_konumu: 'B-01-01', fiyat: 2299.90, mevcut_stok: 22, kritik_stok: 6 },
    { id: 6, urun_kodu: 'LCW-ERK-002', urun_adi: 'Slim Fit Polo Yaka Tişört Lacivert', kategori: 'Erkek', alt_kategori: 'Tişört', beden: 'M', raf_konumu: 'B-01-02', fiyat: 449.90, mevcut_stok: 65, kritik_stok: 15 },
    { id: 7, urun_kodu: 'LCW-ERK-003', urun_adi: 'Casual Chino Pantolon Bej', kategori: 'Erkek', alt_kategori: 'Pantolon', beden: '32-32', raf_konumu: 'B-02-01', fiyat: 749.90, mevcut_stok: 3, kritik_stok: 8 },
    { id: 8, urun_kodu: 'LCW-ERK-004', urun_adi: 'Fermuarlı Kapüşonlu Sweatshirt', kategori: 'Erkek', alt_kategori: 'Sweatshirt', beden: 'XL', raf_konumu: 'B-02-02', fiyat: 849.90, mevcut_stok: 28, kritik_stok: 5 },
    { id: 9, urun_kodu: 'LCW-COK-001', urun_adi: 'Dinozor Baskılı Şişme Çocuk Mont', kategori: 'Çocuk', alt_kategori: 'Mont', beden: '6-7 Yaş', raf_konumu: 'C-01-01', fiyat: 1149.90, mevcut_stok: 15, kritik_stok: 5 },
    { id: 10, urun_kodu: 'LCW-COK-002', urun_adi: '2li Pamuklu Eşofman Takımı', kategori: 'Çocuk', alt_kategori: 'Eşofman', beden: '8-9 Yaş', raf_konumu: 'C-01-02', fiyat: 599.90, mevcut_stok: 40, kritik_stok: 10 },
    { id: 11, urun_kodu: 'LCW-COK-003', urun_adi: 'Baskılı Pamuklu Pijama Takımı', kategori: 'Çocuk', alt_kategori: 'Pijama', beden: '5-6 Yaş', raf_konumu: 'C-02-01', fiyat: 399.90, mevcut_stok: 2, kritik_stok: 8 },
    { id: 12, urun_kodu: 'LCW-BBK-001', urun_adi: 'Peluş Kulaklı Bebek Tulum', kategori: 'Bebek', alt_kategori: 'Tulum', beden: '9-12 Ay', raf_konumu: 'D-01-01', fiyat: 649.90, mevcut_stok: 30, kritik_stok: 6 },
    { id: 13, urun_kodu: 'LCW-BBK-002', urun_adi: '3lü Organik Pamuklu Body Set', kategori: 'Bebek', alt_kategori: 'Body', beden: '6-9 Ay', raf_konumu: 'D-01-02', fiyat: 349.90, mevcut_stok: 5, kritik_stok: 10 }
];

// Stok Giriş Geçmişi
let girisHareketleri = [
    { saat: '10:15', urun: 'Su Geçirmez Kapüşonlu Parka', miktar: 20, raf: 'B-01-01', irsaliye: 'IRS-2026-001', personel: 'Ahmet Y. (Giriş)' },
    { saat: '11:40', urun: 'Siyah Deri Şişme Mont', miktar: 35, raf: 'A-01-01', irsaliye: 'IRS-2026-002', personel: 'Ahmet Y. (Giriş)' }
];

// Stok Çıkış Geçmişi
let cikisHareketleri = [
    { saat: '13:10', urun: 'Slim Fit Polo Yaka Tişört Lacivert', miktar: 15, raf: 'B-01-02', magaza: 'LCW Cevahir AVM', arac: '34 LCW 101' },
    { saat: '14:25', urun: '2li Pamuklu Eşofman Takımı', miktar: 10, raf: 'C-01-02', magaza: 'LCW Zorlu Center', arac: '34 LCW 204' }
];

// Sayım Düzeltme Geçmişi
let sayimHareketleri = [
    { tarih: 'Bugün 09:30', urun: 'Yüksek Bel Geniş Paça Jean', eski: 6, yeni: 4, fark: -2, gerekce: 'Defolu ürün ayrıldı' }
];

// Yönetici Onay Bekleyen Talepler
let onayTalepleri = [
    { id: 101, tip: 'MAGAZA_TALEBI', baslik: 'LCW Cevahir AVM Mağazası Acil Sevkiyat', urun: 'Siyah Deri Şişme Mont', miktar: 10, tarih: 'Bugün 15:30', durum: 'BEKLEMEDE' },
    { id: 102, tip: 'FABRIKA_IADE', baslik: 'Üretici Fabrika Geri Çağırma (Dikiş Hatası)', urun: 'Casual Chino Pantolon Bej', miktar: 5, tarih: 'Bugün 14:10', durum: 'BEKLEMEDE' },
    { id: 103, tip: 'MEVSIM_DONUSU', baslik: 'Sezon Sonu Yazlık Ürünlerin Depoya İadesi', urun: 'Slim Fit Polo Yaka Tişört Lacivert', miktar: 30, tarih: 'Bugün 11:00', durum: 'BEKLEMEDE' }
];

// Personel Listesi
let personeller = [
    { id: 1, ad: 'Ahmet Yılmaz', rol: 'Stok Giriş Personeli', alan: 'Mal Kabul Peronu-A', aktif: true },
    { id: 2, ad: 'Mehmet Demir', rol: 'Stok Kontrol Personeli', alan: 'A & B Koridorları Sayım', aktif: true },
    { id: 3, ad: 'Selin Kaya', rol: 'Stok Çıkış Personeli', alan: 'Çıkış Peronu-B & Sevkiyat', aktif: true },
    { id: 4, ad: 'Mertcan Tuna', rol: 'Depo Müdürü / Yönetici', alan: 'Tüm Depo Operasyonu', aktif: true }
];

// Aktif Rol State
let currentRole = 'giris';
let aktifKategoriFiltre = 'hepsi';

// ==========================================
// 2. SAYFA YÜKLENİNCE VE ROL DEĞİŞTİRME
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

function initApp() {
    renderDropdowns();
    renderKatalog();
    renderGirisHareketleri();
    renderCikisHareketleri();
    renderSayimHareketleri();
    renderRafHaritasi();
    renderOnayTalepleri();
    renderPersoneller();
    updateYoneticiKPI();
    setRole('giris');
    lucide.createIcons();
}

function setRole(role) {
    currentRole = role;

    // View görünürlüğü
    document.querySelectorAll('.role-view').forEach(el => el.classList.add('hidden'));
    const targetView = document.getElementById(`view-${role}`);
    if (targetView) targetView.classList.remove('hidden');

    // Role buton stilleri
    document.querySelectorAll('.role-btn').forEach(btn => {
        btn.classList.remove('bg-lcw-orange', 'text-white', 'shadow');
        btn.classList.add('text-blue-100', 'hover:bg-white/10');
    });

    const activeBtn = document.getElementById(`role-btn-${role}`);
    if (activeBtn) {
        activeBtn.classList.remove('text-blue-100', 'hover:bg-white/10');
        activeBtn.classList.add('bg-lcw-orange', 'text-white', 'shadow');
    }

    // Header badge güncelleme
    const badgeText = document.getElementById('current-user-title');
    if (role === 'giris') badgeText.textContent = 'Ahmet Y. (Mal Kabul)';
    else if (role === 'kontrol') badgeText.textContent = 'Mehmet D. (Stok Kontrol)';
    else if (role === 'cikis') badgeText.textContent = 'Selin K. (Sevkiyat & Çıkış)';
    else if (role === 'yonetici') badgeText.textContent = 'Mertcan T. (Depo Yöneticisi)';

    showToast(`Rol Değiştirildi: ${badgeText.textContent}`, 'info');
    lucide.createIcons();
}

// ==========================================
// 3. ROL 1: STOK GİRİŞİ (MAL KABUL) İŞLEMLERİ
// ==========================================
function updateGirisOneriRaf() {
    const select = document.getElementById('giris-urun-select');
    const oneriEl = document.getElementById('giris-oneri-raf');
    const hedefEl = document.getElementById('giris-hedef-raf');
    const urun = urunler.find(u => u.id == select.value);

    if (urun) {
        oneriEl.textContent = urun.raf_konumu;
        hedefEl.value = urun.raf_konumu;
    } else {
        oneriEl.textContent = '--';
        hedefEl.value = '';
    }
}

function handleMalKabul(event) {
    event.preventDefault();
    const urunId = parseInt(document.getElementById('giris-urun-select').value);
    const miktar = parseInt(document.getElementById('giris-miktar').value);
    const irsaliye = document.getElementById('giris-irsaliye').value.trim();
    const hedefRaf = document.getElementById('giris-hedef-raf').value.trim().toUpperCase();

    // Kötü Durum 1: Geçersiz Miktar Kontrolü
    if (isNaN(miktar) || miktar <= 0) {
        showToast('HATA: Giriş miktarı 1 veya daha büyük pozitif bir sayı olmalıdır!', 'error');
        return;
    }

    const urun = urunler.find(u => u.id === urunId);
    if (!urun) {
        showToast('HATA: Lütfen geçerli bir ürün seçiniz!', 'error');
        return;
    }

    // İşlem: Stoğu artır ve rafı güncelle
    urun.mevcut_stok += miktar;
    urun.raf_konumu = hedefRaf;

    const timeStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    girisHareketleri.unshift({
        saat: timeStr,
        urun: urun.urun_adi,
        miktar: miktar,
        raf: hedefRaf,
        irsaliye: irsaliye,
        personel: 'Ahmet Y. (Giriş)'
    });

    renderGirisHareketleri();
    renderKatalog();
    renderRafHaritasi();
    updateYoneticiKPI();

    showToast(`BAŞARILI: ${miktar} adet ${urun.urun_adi} kabul edilip ${hedefRaf} rafına işlendi.`, 'success');
    document.getElementById('form-mal-kabul').reset();
    document.getElementById('giris-oneri-raf').textContent = '--';
}

function renderGirisHareketleri() {
    const tbody = document.getElementById('giris-hareket-tablo');
    let toplam = 0;
    tbody.innerHTML = girisHareketleri.map(h => {
        toplam += h.miktar;
        return `
            <tr class="hover:bg-slate-50">
                <td class="py-2 px-3 text-slate-500 font-mono">${h.saat}</td>
                <td class="py-2 px-3 font-semibold text-slate-800">${h.urun}</td>
                <td class="py-2 px-3 text-emerald-600 font-bold">+${h.miktar}</td>
                <td class="py-2 px-3 font-mono font-bold text-lcw-blue">${h.raf}</td>
                <td class="py-2 px-3 text-slate-500">${h.irsaliye}</td>
                <td class="py-2 px-3 text-slate-600">${h.personel}</td>
            </tr>
        `;
    }).join('');
    document.getElementById('bugun-giris-toplam').textContent = `${toplam} adet`;
}

// ==========================================
// 4. ROL 2: STOK KONTROL (SAYIM & TRANSFER)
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
    const urun = urunler.find(u => u.id == select.value);
    document.getElementById('transfer-kaynak-raf').value = urun ? `${urun.raf_konumu} (${urun.mevcut_stok} ad.)` : '';
}

function handleRafTransfer(event) {
    event.preventDefault();
    const urunId = parseInt(document.getElementById('transfer-urun-select').value);
    const adet = parseInt(document.getElementById('transfer-adet').value);
    const hedefRaf = document.getElementById('transfer-hedef-raf').value.trim().toUpperCase();
    const urun = urunler.find(u => u.id === urunId);

    if (!urun) return;

    // Kötü Durum 2: Kaynak Raf ile Hedef Raf Aynı Olamaz
    if (urun.raf_konumu === hedefRaf) {
        showToast('HATA (Kötü Durum Engellendi): Hedef raf mevcut raf ile aynı olamaz!', 'error');
        return;
    }

    // Kötü Durum 3: Mevcut Stoktan Fazla Transfer Edilemez
    if (adet > urun.mevcut_stok) {
        showToast(`HATA: Rafta yalnızca ${urun.mevcut_stok} adet var, ${adet} adet transfer edilemez!`, 'error');
        return;
    }

    const eskiRaf = urun.raf_konumu;
    urun.raf_konumu = hedefRaf;

    renderKatalog();
    renderRafHaritasi();
    updateTransferMevcutRaf();
    showToast(`BAŞARILI: ${adet} adet ${urun.urun_adi}, ${eskiRaf} rafından ${hedefRaf} rafına aktarıldı.`, 'success');
    document.getElementById('form-raf-transfer').reset();
}

function updateSayimMevcut() {
    const select = document.getElementById('sayim-urun-select');
    const urun = urunler.find(u => u.id == select.value);
    document.getElementById('sayim-sistem-stok').value = urun ? `${urun.mevcut_stok} adet` : '';
    calculateSayimFarki();
}

function calculateSayimFarki() {
    const select = document.getElementById('sayim-urun-select');
    const fizikiInput = document.getElementById('sayim-fiziki-adet').value;
    const badge = document.getElementById('sayim-fark-badge');
    const urun = urunler.find(u => u.id == select.value);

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

function handleSayimDuzeltme(event) {
    event.preventDefault();
    const urunId = parseInt(document.getElementById('sayim-urun-select').value);
    const fiziki = parseInt(document.getElementById('sayim-fiziki-adet').value);
    const aciklama = document.getElementById('sayim-aciklama').value.trim();
    const urun = urunler.find(u => u.id === urunId);

    if (!urun || isNaN(fiziki)) return;

    const eski = urun.mevcut_stok;
    const fark = fiziki - eski;
    urun.mevcut_stok = fiziki;

    sayimHareketleri.unshift({
        tarih: new Date().toLocaleDateString('tr-TR') + ' ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
        urun: urun.urun_adi,
        eski: eski,
        yeni: fiziki,
        fark: fark,
        gerekce: aciklama
    });

    renderSayimHareketleri();
    renderKatalog();
    updateYoneticiKPI();
    showToast(`SAYIM GÜNCELLENDİ: Stok ${eski} -> ${fiziki} olarak düzeltildi (Fark: ${fark}).`, 'info');
    document.getElementById('form-sayim').reset();
    document.getElementById('sayim-sistem-stok').value = '';
    calculateSayimFarki();
}

function renderSayimHareketleri() {
    const tbody = document.getElementById('sayim-log-tablo');
    tbody.innerHTML = sayimHareketleri.map(s => `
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
    const filtered = urunler.filter(u => u.raf_konumu.toLowerCase().includes(filtre.toLowerCase()) || u.urun_adi.toLowerCase().includes(filtre.toLowerCase()));

    grid.innerHTML = filtered.map(u => `
        <div class="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white hover:shadow-md transition">
            <div class="flex items-center justify-between text-xs mb-1">
                <span class="font-mono font-bold text-lcw-blue px-2 py-0.5 rounded bg-blue-100">${u.raf_konumu}</span>
                <span class="text-slate-500 font-semibold">${u.beden}</span>
            </div>
            <h5 class="font-bold text-xs text-slate-800 line-clamp-1">${u.urun_adi}</h5>
            <p class="text-[11px] text-slate-500">${u.kategori} &bull; ${u.alt_kategori}</p>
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
// 5. ROL 3: STOK ÇIKIŞI (SEVKİYAT & TOPLAMA)
// ==========================================
function updateCikisDetay() {
    const select = document.getElementById('cikis-urun-select');
    const urun = urunler.find(u => u.id == select.value);
    document.getElementById('cikis-raf-gosterge').textContent = urun ? urun.raf_konumu : '--';
    document.getElementById('cikis-mevcut-stok').textContent = urun ? `${urun.mevcut_stok} adet` : '--';
}

function handleStokCikis(event) {
    event.preventDefault();
    const urunId = parseInt(document.getElementById('cikis-urun-select').value);
    const adet = parseInt(document.getElementById('cikis-adet').value);
    const magaza = document.getElementById('cikis-hedef-magaza').value;
    const plaka = document.getElementById('cikis-arac-plaka').value.trim();
    const urun = urunler.find(u => u.id === urunId);

    if (!urun) return;

    // Kötü Durum 4: Girilen Çıkış Miktarı Mevcut Stoktan Büyük Olamaz (Hocanın Şartı!)
    if (adet > urun.mevcut_stok) {
        showToast(`HATA (Kötü Durum Engellendi): Çıkış miktarı (${adet} ad.) mevcut stoktan (${urun.mevcut_stok} ad.) büyük olamaz!`, 'error');
        return;
    }

    if (adet <= 0 || isNaN(adet)) {
        showToast('HATA: Lütfen geçerli bir adet giriniz!', 'error');
        return;
    }

    urun.mevcut_stok -= adet;

    const timeStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    cikisHareketleri.unshift({
        saat: timeStr,
        urun: urun.urun_adi,
        miktar: adet,
        raf: urun.raf_konumu,
        magaza: magaza,
        arac: plaka
    });

    renderCikisHareketleri();
    renderKatalog();
    updateYoneticiKPI();
    updateCikisDetay();

    // Kritik Stok Kontrolü
    if (urun.mevcut_stok <= urun.kritik_stok) {
        showToast(`DİKKAT: ${urun.urun_adi} kritik seviyeye düştü! (Kalan: ${urun.mevcut_stok} adet)`, 'warning');
    } else {
        showToast(`BAŞARILI: ${adet} adet ürün ${magaza} için araca yüklendi.`, 'success');
    }

    document.getElementById('form-stok-cikis').reset();
    updateCikisDetay();
}

function renderCikisHareketleri() {
    const tbody = document.getElementById('cikis-hareket-tablo');
    let toplam = 0;
    tbody.innerHTML = cikisHareketleri.map(c => {
        toplam += c.miktar;
        return `
            <tr class="hover:bg-slate-50">
                <td class="py-2 px-3 text-slate-500 font-mono">${c.saat}</td>
                <td class="py-2 px-3 font-semibold text-slate-800">${c.urun}</td>
                <td class="py-2 px-3 text-rose-600 font-bold">-${c.miktar}</td>
                <td class="py-2 px-3 font-mono text-lcw-blue">${c.raf}</td>
                <td class="py-2 px-3 text-slate-700 font-medium">${c.magaza}</td>
                <td class="py-2 px-3 text-slate-500">${c.arac}</td>
            </tr>
        `;
    }).join('');
    document.getElementById('bugun-cikis-toplam').textContent = `${toplam} adet`;
}

// ==========================================
// 6. ROL 4: YÖNETİCİ EKRANI (DASHBOARD & ONAY)
// ==========================================
function updateYoneticiKPI() {
    const toplamCesit = urunler.length;
    const toplamStok = urunler.reduce((acc, u) => acc + u.mevcut_stok, 0);
    const kritikUrunler = urunler.filter(u => u.mevcut_stok <= u.kritik_stok);

    document.getElementById('kpi-toplam-cesit').textContent = toplamCesit;
    document.getElementById('kpi-toplam-stok').textContent = toplamStok.toLocaleString('tr-TR');
    document.getElementById('kpi-kritik-stok').textContent = kritikUrunler.length;
    document.getElementById('kpi-bekleyen-onay').textContent = onayTalepleri.filter(t => t.durum === 'BEKLEMEDE').length;

    // Kritik Stok Tablosu
    const kritikTable = document.getElementById('kritik-stok-tablo');
    kritikTable.innerHTML = kritikUrunler.map(u => `
        <tr class="hover:bg-rose-50/50">
            <td class="p-2 font-mono font-bold text-slate-700">${u.urun_kodu}</td>
            <td class="p-2 font-semibold text-slate-800">${u.urun_adi}</td>
            <td class="p-2 font-black text-rose-600">${u.mevcut_stok} ad.</td>
            <td class="p-2 text-slate-500">${u.kritik_stok}</td>
            <td class="p-2 font-mono text-blue-700">${u.raf_konumu}</td>
            <td class="p-2">
                <button onclick="tetikleSiparis('${u.urun_kodu}')" class="bg-rose-600 hover:bg-rose-700 text-white px-2 py-1 rounded text-[11px] font-semibold">Tedarik İste</button>
            </td>
        </tr>
    `).join('');
}

function renderOnayTalepleri() {
    const container = document.getElementById('onay-talepleri-listesi');
    const bekleyenler = onayTalepleri.filter(t => t.durum === 'BEKLEMEDE');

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

function onaylaTalep(id) {
    const talep = onayTalepleri.find(t => t.id === id);
    if (talep) {
        talep.durum = 'ONAYLANDI';
        renderOnayTalepleri();
        updateYoneticiKPI();
        showToast(`ONAYLANDI: "${talep.baslik}" talebi için onay verildi, sevkiyata aktarıldı.`, 'success');
    }
}

function reddetTalep(id) {
    const talep = onayTalepleri.find(t => t.id === id);
    if (talep) {
        talep.durum = 'REDDEDILDI';
        renderOnayTalepleri();
        updateYoneticiKPI();
        showToast(`REDDEDİLDİ: "${talep.baslik}" talebi yönetici tarafından iptal edildi.`, 'info');
    }
}

function tetikleSiparis(kod) {
    showToast(`Merkez Tedarik Sistemine sipariş talebi iletildi: [${kod}]`, 'info');
}

// Personel Yönetimi
function renderPersoneller() {
    const tbody = document.getElementById('personel-tablo');
    tbody.innerHTML = personeller.map(p => `
        <tr class="hover:bg-slate-50">
            <td class="p-2.5 font-bold text-slate-800 flex items-center gap-2">
                <div class="w-6 h-6 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px]">${p.ad.charAt(0)}</div>
                ${p.ad}
            </td>
            <td class="p-2.5 font-semibold text-lcw-blue">${p.rol}</td>
            <td class="p-2.5 text-slate-600">${p.alan}</td>
            <td class="p-2.5"><span class="bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded text-[10px]">Aktif Görevde</span></td>
            <td class="p-2.5 text-right">
                <button onclick="silPersonel(${p.id})" class="text-rose-500 hover:text-rose-700 text-xs font-semibold">Sil</button>
            </td>
        </tr>
    `).join('');
}

function openYeniPersonelModal() { document.getElementById('modal-personel').classList.remove('hidden'); }
function closeYeniPersonelModal() { document.getElementById('modal-personel').classList.add('hidden'); }

function handleYeniPersonel(event) {
    event.preventDefault();
    const ad = document.getElementById('yeni-per-ad').value.trim();
    const rol = document.getElementById('yeni-per-rol').value;
    const alan = document.getElementById('yeni-per-alan').value.trim();

    personeller.push({ id: Date.now(), ad, rol, alan, aktif: true });
    renderPersoneller();
    closeYeniPersonelModal();
    showToast(`Personel Eklendi: ${ad} (${rol})`, 'success');
}

function silPersonel(id) {
    personeller = personeller.filter(p => p.id !== id);
    renderPersoneller();
    showToast('Personel kaydı silindi.', 'info');
}

// ==========================================
// 7. GENEL ÜRÜN KATALOĞU (TÜM ROLLER İÇİN)
// ==========================================
function renderDropdowns() {
    const girisSelect = document.getElementById('giris-urun-select');
    const transferSelect = document.getElementById('transfer-urun-select');
    const sayimSelect = document.getElementById('sayim-urun-select');
    const cikisSelect = document.getElementById('cikis-urun-select');

    const options = '<option value="">-- Ürün Seçiniz --</option>' + urunler.map(u => `
        <option value="${u.id}">${u.urun_kodu} - ${u.urun_adi} (${u.beden}) [Stok: ${u.mevcut_stok}]</option>
    `).join('');

    girisSelect.innerHTML = options;
    transferSelect.innerHTML = options;
    sayimSelect.innerHTML = options;
    cikisSelect.innerHTML = options;
}

function renderKatalog(list = urunler) {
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
                <td class="p-3 font-mono font-bold text-slate-700">${u.urun_kodu}</td>
                <td class="p-3 font-semibold text-slate-600">${u.kategori}</td>
                <td class="p-3 font-bold text-slate-800">${u.urun_adi}</td>
                <td class="p-3 text-slate-600">${u.beden}</td>
                <td class="p-3 font-mono font-bold text-lcw-blue">${u.raf_konumu}</td>
                <td class="p-3 text-slate-700">${u.fiyat.toFixed(2)} TL</td>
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
    const filtered = urunler.filter(u =>
        u.urun_adi.toLowerCase().includes(q) ||
        u.urun_kodu.toLowerCase().includes(q) ||
        u.raf_konumu.toLowerCase().includes(q) ||
        u.kategori.toLowerCase().includes(q)
    );
    renderKatalog(filtered);
}

// ==========================================
// 8. BİLDİRİM / TOAST MESAJLARI (Kullanıcı Bildirim Sistemi)
// ==========================================
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    
    let bg = 'bg-slate-800 text-white';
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

    toast.className = `${bg} p-3 rounded-xl shadow-xl flex items-center gap-2.5 text-xs transition-all duration-300 transform translate-y-2 pointer-events-auto`;
    toast.innerHTML = `<i data-lucide="${icon}" class="w-4 h-4 shrink-0"></i> <span>${message}</span>`;
    
    container.appendChild(toast);
    lucide.createIcons();

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// ==========================================
// 9. SUPABASE BULUT ENTEGRASYONU (Opsiyonel)
// ==========================================
function toggleDbModal() {
    const modal = document.getElementById('modal-db');
    modal.classList.toggle('hidden');
    document.getElementById('cfg-supabase-url').value = localStorage.getItem('lcw_supabase_url') || '';
    document.getElementById('cfg-supabase-key').value = localStorage.getItem('lcw_supabase_key') || '';
}

function saveSupabaseConfig() {
    const url = document.getElementById('cfg-supabase-url').value.trim();
    const key = document.getElementById('cfg-supabase-key').value.trim();
    if (url && key) {
        localStorage.setItem('lcw_supabase_url', url);
        localStorage.setItem('lcw_supabase_key', key);
        showToast('Supabase bağlantı bilgileri kaydedildi!', 'success');
        toggleDbModal();
    } else {
        showToast('Lütfen URL ve Key alanlarını doldurunuz.', 'warning');
    }
}
