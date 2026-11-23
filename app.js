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

// Varsayılan / Yedek Başlangıç Verileri
const DEFAULT_STATE = {
    version: '2.3',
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
        { id: 13, urun_kodu: 'B/BDY/MLT/6-9M', urun_adi: '3lü Organik Pamuklu Body Set', kategori: 'Bebek', alt_kategori: 'Body', renk: 'Renkli', beden: '6-9 Ay', raf_konumu: 'D-01-02', mevcut_stok: 5, kritik_stok: 10 }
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
        if (!parsed.version || parsed.version !== '2.3') {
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
        if (!errUrun && dbUrunler && dbUrunler.length > 0) {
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
        <option value="${u.id}">${u.urun_kodu} - ${u.urun_adi} [Stok: ${u.mevcut_stok}]</option>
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
