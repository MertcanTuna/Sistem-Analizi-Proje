/**
- GODEER Depo ve Stok Yönetim Sistemi (WMS) - CENG 409
- Çoklu Cihaz / Çoklu Bilgisayar Canlı Senkronizasyon (Supabase Entegre)
- Ana Ürün Kodu + Çoktan Seçmeli Beden Matrisi + Yönetici Ürün Silme
 */
const SUPABASE_URL = 'https://eqoegtyftvuzvmsvjcmb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_KNPIG3Le3PHV2Yb4rhKRTw_i_gvsQXT';
const supabaseClient = window.supabase?.createClient ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

const DEFAULT_USERS = [
    { id: 1, ad: 'Mertcan Tuna', username: 'yonetici', sifre: '1234', rol: 'Depo Müdürü / Yönetici', alanlar: ['Tüm Sistem ve Yönetim', 'Personel Ekleme & Yetki Yönetimi', 'Mağaza & Fabrika İade Onay Masası'], rolTipi: 'yonetici' },
    { id: 2, ad: 'Ahmet Yılmaz', username: 'giris', sifre: '1234', rol: 'Stok Giriş Personeli', alanlar: ['Stok Girişi & Mal Kabul (Peron-A)', 'Genel Ürün Kataloğu Görüntüleme'], rolTipi: 'giris' },
    { id: 3, ad: 'Mehmet Demir', username: 'kontrol', sifre: '1234', rol: 'Stok Kontrol Personeli', alanlar: ['Raflar Arası Transfer', 'Fiziki Sayım & Raf Fark Düzeltme', 'Raf Sorgulama & Uyuşmazlık Kontrolü', 'Genel Ürün Kataloğu Görüntüleme'], rolTipi: 'kontrol' },
    { id: 4, ad: 'Selin Kaya', username: 'cikis', sifre: '1234', rol: 'Stok Çıkış Personeli', alanlar: ['Stok Çıkış & Sevkiyat Yükleme (Peron-B)', 'Genel Ürün Kataloğu Görüntüleme'], rolTipi: 'cikis' }
];

// ==========================================
// ÜRÜN KODU & BEDEN YARDIMCILARI
// ==========================================
const BEDEN_SIRASI = [
    'XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', '4XL',
    '0-3M', '3-6M', '6-9M', '9-12M', '12-18M', '18-24M',
    '2-3Y', '3-4Y', '4-5Y', '5-6Y', '7-8Y', '8-9Y', '9-10Y', '11-12Y', '13-14Y',
    '34', '36', '38', '40', '42', '44', '46', '48', 'STD', 'TEK BEDEN'
];

function escapeRegex(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getBaseUrunKodu(u) {
    if (!u) return '';
    const raw = String(typeof u === 'string' ? u : (u.urun_kodu || '')).trim().toUpperCase();
    const beden = typeof u === 'object' ? String(u.beden || '').trim().toUpperCase() : '';
    if (!beden) return raw;
    const re = new RegExp(`[-/]${escapeRegex(beden)}$`, 'i');
    return raw.replace(re, '');
}

function getBaseUrunAdi(u) {
    if (!u) return '';
    const ad = String(u.urun_adi || '').trim();
    const beden = String(u.beden || '').trim();
    if (!beden) return ad;
    const re = new RegExp(`\\s*\\(${escapeRegex(beden)}\\)\\s*$`, 'i');
    return ad.replace(re, '').trim();
}

function formatUrunAdiWithBeden(u) {
    if (!u) return '';
    const ad = String(u.urun_adi || '').trim();
    const beden = String(u.beden || '').trim();
    if (!beden) return ad;
    const re = new RegExp(`\\(${escapeRegex(beden)}\\)`, 'i');
    return re.test(ad) ? ad : `${ad} (${beden})`;
}

function normalizeUrunListesi(list) {
    if (!Array.isArray(list)) return [];
    return list.map(u => ({
        ...u,
        urun_kodu: getBaseUrunKodu(u)
    }));
}

function compareBeden(a, b) {
    const ba = String(a?.beden || '').trim().toUpperCase();
    const bb = String(b?.beden || '').trim().toUpperCase();
    const ia = BEDEN_SIRASI.indexOf(ba);
    const ib = BEDEN_SIRASI.indexOf(bb);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return ba.localeCompare(bb, 'tr', { numeric: true });
}

function getVaryantlarByAnaKod(anaKod) {
    const clean = String(anaKod || '').trim().toUpperCase();
    return APP_STATE.urunler
        .filter(u => getBaseUrunKodu(u) === clean)
        .sort(compareBeden);
}

function getAnaUrunGruplari() {
    const map = new Map();
    APP_STATE.urunler.forEach(u => {
        const kod = getBaseUrunKodu(u);
        if (!kod) return;
        if (!map.has(kod)) {
            map.set(kod, {
                anaKod: kod,
                urunAdi: getBaseUrunAdi(u),
                kategori: u.kategori || '',
                toplamStok: 0,
                bedenSayisi: 0
            });
        }
        const g = map.get(kod);
        g.toplamStok += Number(u.mevcut_stok) || 0;
        g.bedenSayisi += 1;
    });
    return [...map.values()].sort((a, b) => a.anaKod.localeCompare(b.anaKod, 'tr'));
}

const DEFAULT_STATE = {
    version: '6.0',
    urunler: typeof INITIAL_PRODUCTS !== 'undefined' ? normalizeUrunListesi(INITIAL_PRODUCTS) : [],
    personeller: [...DEFAULT_USERS],
    girisHareketleri: [],
    cikisHareketleri: [],
    sayimHareketleri: [],
    transferHareketleri: [],
    onayTalepleri: [
        { id: 101, tip: 'MAGAZA_TALEBI', baslik: 'GODEER Cevahir AVM Acil Sevkiyat', urun: 'M-COAT-BLK - Şişme Mont - Siyah (M)', miktar: 10, tarih: 'Bugün 15:30', durum: 'BEKLEMEDE' },
        { id: 102, tip: 'FABRIKA_IADE', baslik: 'Fabrika Geri Çağırma (Dikiş Hatası)', urun: 'M-PNT-BEI - Chino Pantolon - Bej (L)', miktar: 5, tarih: 'Bugün 14:10', durum: 'BEKLEMEDE' }
    ]
};

function loadState() {
    try {
        const parsed = JSON.parse(localStorage.getItem('godeer_wms_state'));
        if (parsed?.version === '6.0') {
            if (!Array.isArray(parsed.personeller) || parsed.personeller.length === 0) parsed.personeller = [...DEFAULT_USERS];
            parsed.urunler = normalizeUrunListesi(parsed.urunler);
            return parsed;
        }
    } catch {}
    localStorage.setItem('godeer_wms_state', JSON.stringify(DEFAULT_STATE));
    return DEFAULT_STATE;
}
const saveState = (s) => localStorage.setItem('godeer_wms_state', JSON.stringify(s));

let APP_STATE = loadState(), currentUser = null, currentActiveView = null, aktifKategoriFiltre = 'hepsi';
let isSyncing = false;

let girisSepeti = [];
let cikisSepeti = [];
let transferSecimi = [];
let sayimSecimi = [];
let girisYapilanEmirIds = new Set();

function formatTarihSaat(dateObj = new Date()) {
    const d = new Date(dateObj);
    const gun = String(d.getDate()).padStart(2, '0');
    const ay = String(d.getMonth() + 1).padStart(2, '0');
    const yil = d.getFullYear();
    const saat = String(d.getHours()).padStart(2, '0');
    const dakika = String(d.getMinutes()).padStart(2, '0');
    return `${gun}.${ay}.${yil} ${saat}:${dakika}`;
}

// ==========================================
// 2. ÇOKLU BİLGİSAYAR CANLI BULUT SENKRONİZASYONU
// ==========================================
async function syncFromSupabase(forceRender = false) {
    if (!supabaseClient || isSyncing) return;
    isSyncing = true;
    try {
        const { data: dbUrunler, error: uErr } = await supabaseClient.from('urunler').select('*');
        if (!uErr && Array.isArray(dbUrunler)) {
            APP_STATE.urunler = normalizeUrunListesi(dbUrunler);
        }

        const { data: dbPersoneller, error: pErr } = await supabaseClient.from('personeller').select('*');
        if (!pErr && Array.isArray(dbPersoneller) && dbPersoneller.length > 0) {
            APP_STATE.personeller = dbPersoneller.map(x => ({
                id: x.id,
                ad: x.ad,
                username: x.username,
                sifre: x.sifre,
                rol: x.rol,
                alanlar: Array.isArray(x.alanlar) ? x.alanlar : [],
                rolTipi: x.rol_tipi || 'ozel'
            }));
        }

        const { data: dbHareketler, error: hErr } = await supabaseClient
            .from('stok_hareketleri')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100);

        if (!hErr && Array.isArray(dbHareketler)) {
            const urunMap = new Map(APP_STATE.urunler.map(u => [u.id, u]));
            const girisler = [];
            const cikislar = [];
            const sayimlar = [];
            const transferler = [];

            dbHareketler.forEach(h => {
                const u = urunMap.get(h.urun_id);
                const kod = u ? getBaseUrunKodu(u) : `#${h.urun_id}`;
                const ad = u ? formatUrunAdiWithBeden(u) : 'Ürün';
                const zaman = formatTarihSaat(h.created_at || new Date());

                if (h.islem_turu === 'GIRIS') {
                    girisler.push({
                        saat: zaman,
                        urunKodu: kod,
                        urunAdi: ad,
                        miktar: h.miktar,
                        raf: h.hedef_raf || '-',
                        tedarikci: h.kaynak_tedarikci || '-',
                        personel: h.personel || 'Sistem'
                    });
                } else if (h.islem_turu === 'CIKIS') {
                    cikislar.push({
                        saat: zaman,
                        urunKodu: kod,
                        urunAdi: ad,
                        miktar: h.miktar,
                        raf: h.hedef_raf || '-',
                        magaza: h.hedef_magaza || '-',
                        personel: h.personel || 'Sistem'
                    });
                } else if (h.islem_turu === 'SAYIM_DUZELTME') {
                    sayimlar.push({
                        tarih: zaman,
                        urun: ad,
                        eski: '-',
                        yeni: u ? u.mevcut_stok : '-',
                        fark: h.miktar,
                        gerekce: h.aciklama || 'Sayım Düzeltme',
                        personel: h.personel || 'Sistem'
                    });
                } else if (h.islem_turu === 'TRANSFER') {
                    transferler.push({
                        saat: zaman,
                        urun: ad,
                        kaynak: h.aciklama || '-',
                        hedef: h.hedef_raf || '-',
                        adet: h.miktar,
                        personel: h.personel || 'Sistem'
                    });
                }
            });

            if (girisler.length > 0) APP_STATE.girisHareketleri = girisler;
            if (cikislar.length > 0) APP_STATE.cikisHareketleri = cikislar;
            if (sayimlar.length > 0) APP_STATE.sayimHareketleri = sayimlar;
            if (transferler.length > 0) APP_STATE.transferHareketleri = transferler;
        }

        const { data: dbTalepler, error: tErr } = await supabaseClient
            .from('onay_talepleri')
            .select('*')
            .order('created_at', { ascending: false });

        if (!tErr && Array.isArray(dbTalepler)) {
            APP_STATE.onayTalepleri = dbTalepler.map(t => ({
                id: t.id,
                tip: t.tip,
                baslik: t.baslik,
                urun: t.urun,
                miktar: t.miktar,
                durum: t.durum,
                tarih: formatTarihSaat(t.created_at || new Date()),
                islemTarihi: t.islem_tarihi ? formatTarihSaat(t.islem_tarihi) : null
            }));
        }

        if (currentUser) {
            const freshUser = APP_STATE.personeller.find(p => p.username === currentUser.username);
            if (freshUser) {
                currentUser = freshUser;
                sessionStorage.setItem('godeer_active_user', JSON.stringify(freshUser));
            }
        }

        saveState(APP_STATE);
        if (currentUser) refreshAllUI(true);
    } catch (e) {
        console.warn('Canlı senkronizasyon hatası:', e);
    } finally {
        isSyncing = false;
    }
}

function setupRealtimeListeners() {
    if (!supabaseClient) return;
    try {
        supabaseClient.channel('schema-db-changes')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'personeller' }, () => syncFromSupabase(true))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'onay_talepleri' }, () => syncFromSupabase(true))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'urunler' }, () => syncFromSupabase(true))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'stok_hareketleri' }, () => syncFromSupabase(true))
            .subscribe();
    } catch (e) {
        console.warn('Realtime abonelik hatası:', e);
    }

    window.addEventListener('focus', () => syncFromSupabase(true));
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) syncFromSupabase(true);
    });
}

// ==========================================
// 3. GİRİŞ / ÇIKIŞ VE NAVİGASYON
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    window.lucide?.createIcons();
    const saved = sessionStorage.getItem('godeer_active_user');
    if (saved) {
        try {
            const u = JSON.parse(saved);
            currentUser = APP_STATE.personeller.find(p => p.username === u.username) || u;
            startAppWithUser(currentUser);
        } catch { showLoginScreen(); }
    } else {
        showLoginScreen();
    }

    syncFromSupabase(true);
    setupRealtimeListeners();
    initYapayTalepSimulasyonu();
    setInterval(() => {
        if (!document.hidden) syncFromSupabase(false);
    }, 4000);
});

function showLoginScreen() {
    document.getElementById('login-screen')?.classList.remove('hidden');
    document.getElementById('app-shell')?.classList.add('hidden');
    window.lucide?.createIcons();
}

function quickFillLogin(username, pass) {
    document.getElementById('login-username').value = username;
    document.getElementById('login-password').value = pass;
    handleLogin();
}

async function handleLogin(event) {
    if (event) event.preventDefault();
    const uInput = (document.getElementById('login-username')?.value || '').trim().toLowerCase();
    const pInput = (document.getElementById('login-password')?.value || '').trim();
    let user = APP_STATE.personeller.find(p => p.username.toLowerCase() === uInput && String(p.sifre) === pInput);

    if (!user && supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from('personeller')
                .select('*')
                .ilike('username', uInput)
                .eq('sifre', pInput)
                .limit(1);
            if (!error && data && data.length > 0) {
                const x = data[0];
                user = {
                    id: x.id,
                    ad: x.ad,
                    username: x.username,
                    sifre: x.sifre,
                    rol: x.rol,
                    alanlar: Array.isArray(x.alanlar) ? x.alanlar : [],
                    rolTipi: x.rol_tipi || 'ozel'
                };
                APP_STATE.personeller.push(user);
                saveState(APP_STATE);
            }
        } catch (e) {
            console.warn('Supabase login sorgu hatası:', e);
        }
    }

    if (!user) {
        showToast('HATA: Kullanıcı adı veya şifre hatalı!', 'error');
        return;
    }
    currentUser = user;
    sessionStorage.setItem('godeer_active_user', JSON.stringify(user));
    const uEl = document.getElementById('login-username');
    const pEl = document.getElementById('login-password');
    if (uEl) uEl.value = '';
    if (pEl) pEl.value = '';
    startAppWithUser(user);
    syncFromSupabase(true);
    showToast(`Giriş Yapıldı: ${user.ad}`, 'success');
}

// Kullanıcı giriş/çıkışında TÜM arama geçmişi, filtreler, yarım kalan sepet/formlar, sekmeler ve modalları sıfırlar
function resetAllUserSessionUI() {
    window.clearUrunSelectGuard?.();

    // 1. Bellek içi işlem sepetlerini ve modal durumlarını tamamen temizle
    girisSepeti = [];
    cikisSepeti = [];
    transferSecimi = [];
    sayimSecimi = [];
    girisYapilanEmirIds.clear();
    if (typeof aktifBedenModalMode !== 'undefined') aktifBedenModalMode = null;
    if (typeof aktifBedenModalAnaKod !== 'undefined') aktifBedenModalAnaKod = '';

    // 2. Tüm formları sıfırla
    document.querySelectorAll('#app-shell form').forEach(f => {
        try { f.reset(); } catch {}
    });

    // 3. Katalog arama, kategori ve kritik stok filtrelerini sıfırla
    aktifKategoriFiltre = 'hepsi';
    const katArama = document.getElementById('katalog-arama-input');
    if (katArama) katArama.value = '';
    const katKritik = document.getElementById('katalog-kritik-filtre');
    if (katKritik) katKritik.checked = false;
    document.querySelectorAll('.kat-btn').forEach(b => {
        if (b.dataset.kat === 'hepsi') {
            b.classList.add('bg-white', 'shadow-sm', 'text-slate-800');
            b.classList.remove('text-slate-600');
        } else {
            b.classList.remove('bg-white', 'shadow-sm', 'text-slate-800');
            b.classList.add('text-slate-600');
        }
    });

    // 4. Diğer tüm arama/filtre kutularını ve selectleri sıfırla
    ['giris-log-arama', 'giris-log-tarih', 'giris-log-depo', 'raf-filtre-input', 'min-stok-arama-input',
     'giris-kaynak-tedarikci', 'transfer-hedef-raf', 'sayim-aciklama',
     'giris-urun-select', 'transfer-urun-select', 'sayim-urun-select', 'cikis-urun-select', 'tedarik-ana-urun-select'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    ['raf-sadece-bosta-filtre', 'min-stok-kritik-filtre'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.checked = false;
    });

    // 5. Stok Kontrol alt sekmesini varsayılan Transfer sekmesine döndür
    switchKontrolTab('transfer');

    // 6. Açık olabilecek tüm modalları kapat
    ['modal-beden-secim', 'modal-urun-sil', 'modal-personel', 'modal-edit-user', 'modal-tedarik', 'modal-raf-yerlestir'].forEach(id => {
        document.getElementById(id)?.classList.add('hidden');
    });
    document.getElementById('yu-modal')?.classList.remove('yu-open');

    // 7. Sepet özetlerini görsel olarak hemen temizle
    renderGirisSepeti();
    renderCikisSepeti();
    renderTransferSecimOzeti();
    renderSayimSecimOzeti();
    window.scrollTo(0, 0);
}

function handleLogout() {
    currentUser = null;
    currentActiveView = null;
    sessionStorage.removeItem('godeer_active_user');
    resetAllUserSessionUI();
    showLoginScreen();
}

function startAppWithUser(user) {
    resetAllUserSessionUI();
    document.getElementById('login-screen')?.classList.add('hidden');
    document.getElementById('app-shell')?.classList.remove('hidden');
    document.getElementById('header-user-name').textContent = user.ad;
    document.getElementById('header-user-role').textContent = user.rol;
    document.getElementById('header-user-avatar').textContent = user.ad.charAt(0);
    buildNavigation(user);
    refreshAllUI(false);
}

function buildNavigation(user) {
    const nav = document.getElementById('nav-role-switcher');
    let items = [];
    if (user.rolTipi === 'yonetici') {
        items = [
            { id: 'yonetici', label: 'Yönetim Paneli', icon: 'shield-check' },
            { id: 'giris', label: 'Stok Giriş', icon: 'package-plus' },
            { id: 'kontrol', label: 'Stok Kontrol', icon: 'clipboard-check' },
            { id: 'cikis', label: 'Stok Çıkış', icon: 'truck' }
        ];
    } else {
        if (user.rolTipi === 'giris' || user.alanlar.some(a => a.includes('Giriş'))) items.push({ id: 'giris', label: 'Stok Giriş', icon: 'package-plus' });
        if (user.rolTipi === 'kontrol' || user.alanlar.some(a => a.includes('Transfer') || a.includes('Sayım'))) items.push({ id: 'kontrol', label: 'Stok Kontrol', icon: 'clipboard-check' });
        if (user.rolTipi === 'cikis' || user.alanlar.some(a => a.includes('Çıkış'))) items.push({ id: 'cikis', label: 'Stok Çıkış', icon: 'truck' });
        if (user.alanlar.some(a => a.includes('Yönetim') || a.includes('Onay'))) items.push({ id: 'yonetici', label: 'Yönetim', icon: 'shield-check' });
        if (!items.length) items.push({ id: 'giris', label: 'Depo Görünümü', icon: 'package' });
    }
    nav.innerHTML = items.map(i => `<button onclick="setActiveView('${i.id}')" id="nav-btn-${i.id}" class="nav-view-btn px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition text-blue-200 hover:bg-white/10"><i data-lucide="${i.icon}" class="w-3.5 h-3.5"></i><span>${i.label}</span><span id="nav-badge-${i.id}" class="ml-0.5 bg-rose-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full hidden">0</span></button>`).join('');
    setActiveView(items[0].id);
    updateNavBadges();
}

function updateNavBadges() {
    const girisBekleyen = APP_STATE.onayTalepleri.filter(t => t.tip === 'FABRIKA_TALEBI' && (t.durum === 'ONAYLANDI' || t.durum === 'ILETILDI')).length;
    const cikisBekleyen = APP_STATE.onayTalepleri.filter(t => t.durum === 'ONAYLANDI' && (t.tip === 'MAGAZA_TALEBI' || t.tip === 'FABRIKA_IADE')).length;
    const bostaSayisi = APP_STATE.urunler.filter(u => u.raf_konumu === 'BOŞTA').length;
    const onayBekleyen = APP_STATE.onayTalepleri.filter(t => t.durum === 'BEKLEMEDE' && t.tip !== 'FABRIKA_TALEBI').length;

    const map = {
        'nav-badge-giris': girisBekleyen,
        'nav-badge-cikis': cikisBekleyen,
        'nav-badge-kontrol': bostaSayisi,
        'nav-badge-yonetici': onayBekleyen
    };
    Object.entries(map).forEach(([id, count]) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (count > 0) {
            el.textContent = count;
            el.classList.remove('hidden');
        } else {
            el.classList.add('hidden');
        }
    });
}

function setActiveView(viewId) {
    currentActiveView = viewId;
    document.querySelectorAll('.role-view').forEach(v => v.classList.add('hidden'));
    document.getElementById(`view-${viewId}`)?.classList.remove('hidden');
    document.querySelectorAll('.nav-view-btn').forEach(b => {
        b.classList.remove('bg-orange-500', 'text-white', 'shadow');
        b.classList.add('text-blue-200');
    });
    const btn = document.getElementById(`nav-btn-${viewId}`);
    if (btn) { btn.classList.remove('text-blue-200'); btn.classList.add('bg-orange-500', 'text-white', 'shadow'); }
    if (viewId === 'yonetici') { renderPersoneller(); updateSimulasyonUI(); }
    if (viewId === 'giris') renderBekleyenGirisler();
    if (viewId === 'cikis') renderBekleyenCikislar();
    if (viewId === 'kontrol') { renderBostaUrunler(); renderMinStokYonetimi(); }
    window.lucide?.createIcons();
}

function refreshAllUI(preserveSelections = false) {
    renderDropdowns(preserveSelections);
    const aramaVal = document.getElementById('katalog-arama-input')?.value || '';
    if (aramaVal.trim()) searchKatalog();
    else renderKatalog();
    renderGirisSepeti();
    renderBekleyenGirisler();
    renderCikisSepeti();
    renderTransferSecimOzeti();
    renderSayimSecimOzeti();
    renderBostaUrunler();
    renderGirisHareketleri();
    renderCikisHareketleri();
    renderSayimHareketleri();
    renderTransferHareketleri();
    renderRafHaritasi(document.getElementById('raf-filtre-input')?.value || '');
    renderMinStokYonetimi();
    renderOnayTalepleri();
    renderPersoneller();
    renderBekleyenCikislar();
    updateYoneticiKPI();
    updateNavBadges();
    updateSimulasyonUI();
    window.lucide?.createIcons();
}

// ==========================================
// 4. YÖNETİCİ ÜRÜN SİLME MODALI (ÜRÜN KODUYLA SORGULAMA)
// ==========================================
function openUrunSilModal(prefillKod = '') {
    if (currentUser?.rolTipi !== 'yonetici') {
        return showToast('YETKİ HATASI: Ürün silme işlemini sadece Depo Müdürü / Yönetici yapabilir!', 'error');
    }

    const datalist = document.getElementById('sil-urun-kodu-list');
    if (datalist) {
        const gruplar = getAnaUrunGruplari();
        datalist.innerHTML = gruplar.map(g =>
            `<option value="${g.anaKod}">${g.urunAdi} (${g.bedenSayisi} Beden - Toplam ${g.toplamStok} ad.)</option>`
        ).join('');
    }

    const input = document.getElementById('sil-urun-kodu-input');
    if (input) {
        input.value = prefillKod ? getBaseUrunKodu(prefillKod) : '';
    }

    onSilUrunKoduInput();
    document.getElementById('modal-urun-sil')?.classList.remove('hidden');
    window.lucide?.createIcons();
    setTimeout(() => input?.focus(), 50);
}

function closeUrunSilModal() {
    document.getElementById('modal-urun-sil')?.classList.add('hidden');
}

function onSilUrunKoduInput() {
    const input = document.getElementById('sil-urun-kodu-input');
    const preview = document.getElementById('sil-urun-onizleme');
    const btn = document.getElementById('btn-urun-sil-onayla');
    if (!input || !preview || !btn) return;

    const raw = input.value.trim().toUpperCase().replace(/\s+/g, '');
    if (!raw) {
        preview.innerHTML = '<p class="text-xs text-slate-400 italic text-center py-4">Silinecek ürünün kodunu yukarıya yazın veya listeden seçin.</p>';
        btn.disabled = true;
        return;
    }

    let varyantlar = getVaryantlarByAnaKod(raw);
    if (varyantlar.length === 0) {
        const tamEslesen = APP_STATE.urunler.find(u => String(u.urun_kodu || '').trim().toUpperCase() === raw);
        if (tamEslesen) varyantlar = getVaryantlarByAnaKod(getBaseUrunKodu(tamEslesen));
    }

    if (varyantlar.length === 0) {
        preview.innerHTML = `
            <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs text-center">
                <strong>"${raw}"</strong> ürün koduna ait kayıt bulunamadı. Listeden geçerli bir ürün kodu seçiniz.
            </div>
        `;
        btn.disabled = true;
        return;
    }

    const anaKod = getBaseUrunKodu(varyantlar[0]);
    const urunAdi = getBaseUrunAdi(varyantlar[0]);
    const kategori = varyantlar[0].kategori || '-';
    const toplamStok = varyantlar.reduce((a, v) => a + (Number(v.mevcut_stok) || 0), 0);

    preview.innerHTML = `
        <div class="space-y-2.5">
            <div class="p-3 rounded-xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                    <div class="flex items-center gap-2">
                        <span class="font-mono font-black text-rose-700 text-sm">${anaKod}</span>
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-white text-slate-700 border">${kategori}</span>
                    </div>
                    <p class="font-bold text-slate-800 text-xs mt-0.5">${urunAdi}</p>
                </div>
                <div class="text-right">
                    <span class="text-[11px] text-slate-500 block">Toplam Kayıtlı Stok</span>
                    <strong class="text-sm font-black text-rose-700">${toplamStok} adet</strong>
                </div>
            </div>

            <div class="flex items-center justify-between px-1">
                <span class="text-[11px] font-bold text-slate-600">Silinecek Bedenleri Seçin (Varsayılan: Tümü):</span>
                <div class="flex gap-2">
                    <button type="button" onclick="toggleSilTumBedenler(true)" class="text-[11px] font-bold text-rose-600 hover:underline">Tümünü Seç</button>
                    <button type="button" onclick="toggleSilTumBedenler(false)" class="text-[11px] font-semibold text-slate-500 hover:underline">Temizle</button>
                </div>
            </div>

            <div class="border border-slate-200 rounded-xl overflow-hidden bg-white">
                <table class="w-full text-left text-xs">
                    <thead class="bg-slate-100 text-slate-600 border-b">
                        <tr>
                            <th class="p-2 w-10 text-center">Sil</th>
                            <th class="p-2">Beden</th>
                            <th class="p-2">Raf Konumu</th>
                            <th class="p-2">Mevcut Stok</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                        ${varyantlar.map(v => `
                            <tr class="hover:bg-rose-50/40">
                                <td class="p-2 text-center">
                                    <input type="checkbox" class="sil-urun-beden-chk rounded text-rose-600 w-4 h-4 cursor-pointer" data-urun-id="${v.id}" checked onchange="updateUrunSilBtnState()">
                                </td>
                                <td class="p-2 font-black text-slate-800">${v.beden}</td>
                                <td class="p-2 font-mono font-bold text-godeer-blue">${v.raf_konumu}</td>
                                <td class="p-2 font-bold text-slate-700">${v.mevcut_stok} ad.</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;

    updateUrunSilBtnState();
}

function toggleSilTumBedenler(secili) {
    document.querySelectorAll('.sil-urun-beden-chk').forEach(chk => {
        chk.checked = secili;
    });
    updateUrunSilBtnState();
}

function updateUrunSilBtnState() {
    const btn = document.getElementById('btn-urun-sil-onayla');
    if (!btn) return;
    const seciliSayisi = document.querySelectorAll('.sil-urun-beden-chk:checked').length;
    btn.disabled = seciliSayisi === 0;
    btn.innerHTML = `<i data-lucide="trash-2" class="w-4 h-4"></i><span>${seciliSayisi > 0 ? `Seçili ${seciliSayisi} Bedeni Kalıcı Olarak Sil` : 'Ürünü Kalıcı Olarak Sil'}</span>`;
    window.lucide?.createIcons();
}

async function handleUrunSil(event) {
    event.preventDefault();
    if (currentUser?.rolTipi !== 'yonetici') {
        return showToast('YETKİ HATASI: Sadece Yönetici ürün silebilir!', 'error');
    }

    const seciliChks = [...document.querySelectorAll('.sil-urun-beden-chk:checked')];
    if (seciliChks.length === 0) {
        return showToast('HATA: Silinecek en az 1 beden seçiniz!', 'error');
    }

    const silinecekIds = seciliChks.map(chk => parseInt(chk.dataset.urunId, 10));
    const silinecekUrunler = APP_STATE.urunler.filter(u => silinecekIds.includes(u.id));
    if (silinecekUrunler.length === 0) return;

    const anaKod = getBaseUrunKodu(silinecekUrunler[0]);
    const urunAdi = getBaseUrunAdi(silinecekUrunler[0]);
    const bedenListesi = silinecekUrunler.map(u => u.beden).join(', ');
    const toplamStok = silinecekUrunler.reduce((a, u) => a + (Number(u.mevcut_stok) || 0), 0);

    const onay = window.confirm(
        `KALICI SİLME ONAYI:\n\n` +
        `Ürün Kodu: ${anaKod}\n` +
        `Ürün Adı: ${urunAdi}\n` +
        `Silinecek Bedenler: ${bedenListesi}\n` +
        `Silinecek Toplam Stok: ${toplamStok} adet\n\n` +
        `Bu işlem geri alınamaz. Devam etmek istiyor musunuz?`
    );
    if (!onay) return;

    const btn = document.getElementById('btn-urun-sil-onayla');
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Siliniyor...';
    }

    try {
        if (supabaseClient) {
            // Önce varsa bağlı stok hareketlerini temizle (Foreign Key engeline takılmamak için)
            await supabaseClient.from('stok_hareketleri').delete().in('urun_id', silinecekIds);

            const { error } = await supabaseClient.from('urunler').delete().in('id', silinecekIds);
            if (error) {
                showToast(`Bulut Silme Hatası: ${error.message}`, 'error');
                updateUrunSilBtnState();
                return;
            }
        }

        const silSet = new Set(silinecekIds);
        APP_STATE.urunler = APP_STATE.urunler.filter(u => !silSet.has(u.id));
        girisSepeti = girisSepeti.filter(i => !silSet.has(i.urunId));
        cikisSepeti = cikisSepeti.filter(i => !silSet.has(i.urunId));
        transferSecimi = transferSecimi.filter(i => !silSet.has(i.urunId));
        sayimSecimi = sayimSecimi.filter(i => !silSet.has(i.urunId));

        saveState(APP_STATE);
        closeUrunSilModal();
        refreshAllUI(false);

        showToast(`ÜRÜN SİLİNDİ: ${anaKod} (${bedenListesi}) sistemden kalıcı olarak kaldırıldı.`, 'success');
    } catch (err) {
        showToast(`Silme İşlem Hatası: ${err.message || err}`, 'error');
        updateUrunSilBtnState();
    }
}

// ==========================================
// 5. ÇOKTAN SEÇMELİ BEDEN & ADET PENCERESİ (MODAL)
// ==========================================
let aktifBedenModalMode = null;
let aktifBedenModalAnaKod = '';

const BEDEN_MODAL_CONFIG = {
    giris: {
        selectId: 'giris-urun-select',
        badge: 'Stok Girişi / Mal Kabul',
        badgeClass: 'bg-blue-100 text-blue-800',
        kolonBaslik: 'Kabul Adedi',
        butonYazi: 'Seçilen Bedenleri Mal Kabul Listesine Ekle',
        butonClass: 'bg-godeer-blue hover:bg-blue-900'
    },
    cikis: {
        selectId: 'cikis-urun-select',
        badge: 'Stok Çıkışı / Sevkiyat',
        badgeClass: 'bg-emerald-100 text-emerald-800',
        kolonBaslik: 'Çıkış Adedi',
        butonYazi: 'Seçilen Bedenleri Sevkiyat Listesine Ekle',
        butonClass: 'bg-emerald-700 hover:bg-emerald-800'
    },
    transfer: {
        selectId: 'transfer-urun-select',
        badge: 'Raflar Arası Transfer',
        badgeClass: 'bg-amber-100 text-amber-800',
        kolonBaslik: 'Taşınacak Adet',
        butonYazi: 'Seçilen Bedenleri Transfer Listesine Al',
        butonClass: 'bg-amber-600 hover:bg-amber-700'
    },
    sayim: {
        selectId: 'sayim-urun-select',
        badge: 'Fiziki Sayım & Fark Düzeltme',
        badgeClass: 'bg-indigo-100 text-indigo-800',
        kolonBaslik: 'Fiziki Sayılan Adet',
        butonYazi: 'Seçilen Beden Sayımlarını Aktar',
        butonClass: 'bg-indigo-600 hover:bg-indigo-700'
    }
};

function onAnaUrunSecildi(mode) {
    const cfg = BEDEN_MODAL_CONFIG[mode];
    if (!cfg) return;
    const sel = document.getElementById(cfg.selectId);
    if (!sel || !sel.value) return;
    openBedenModal(mode);
}

function openBedenModal(mode) {
    const cfg = BEDEN_MODAL_CONFIG[mode];
    if (!cfg) return;
    const sel = document.getElementById(cfg.selectId);
    const anaKod = (sel?.value || '').trim().toUpperCase();
    if (!anaKod) {
        return showToast('Lütfen önce açılır listeden bir ana ürün seçiniz!', 'warning');
    }

    const varyantlar = getVaryantlarByAnaKod(anaKod);
    if (varyantlar.length === 0) {
        return showToast('Bu ürüne ait beden kaydı bulunamadı.', 'error');
    }

    aktifBedenModalMode = mode;
    aktifBedenModalAnaKod = anaKod;

    const badgeEl = document.getElementById('beden-modal-badge');
    badgeEl.textContent = cfg.badge;
    badgeEl.className = `text-[10px] font-bold px-2 py-0.5 rounded uppercase ${cfg.badgeClass}`;

    const toplamStok = varyantlar.reduce((a, v) => a + (Number(v.mevcut_stok) || 0), 0);
    document.getElementById('beden-modal-baslik').textContent = `${anaKod} - ${getBaseUrunAdi(varyantlar[0])}`;
    document.getElementById('beden-modal-alt-bilgi').textContent = `Kategori: ${varyantlar[0].kategori} • Toplam ${varyantlar.length} Beden • Depodaki Toplam Stok: ${toplamStok} adet`;
    document.getElementById('beden-modal-input-kolon-baslik').textContent = cfg.kolonBaslik;

    const btnOnay = document.getElementById('btn-beden-modal-onayla');
    btnOnay.className = `px-5 py-2 rounded-xl text-white font-bold text-xs shadow flex items-center gap-1.5 ${cfg.butonClass}`;
    btnOnay.innerHTML = `<i data-lucide="check-circle" class="w-4 h-4"></i><span>${cfg.butonYazi}</span>`;

    const topluInput = document.getElementById('beden-modal-toplu-adet');
    if (topluInput) topluInput.value = '';

    const tbody = document.getElementById('beden-modal-tablo-body');
    tbody.innerHTML = varyantlar.map(u => {
        let checked = false;
        let val = '';

        if (mode === 'giris') {
            const ex = girisSepeti.find(i => i.urunId === u.id);
            if (ex) { checked = true; val = ex.adet; }
        } else if (mode === 'cikis') {
            const ex = cikisSepeti.find(i => i.urunId === u.id);
            if (ex) { checked = true; val = ex.adet; }
        } else if (mode === 'transfer') {
            const ex = transferSecimi.find(i => i.urunId === u.id);
            if (ex) { checked = true; val = ex.adet; }
        } else if (mode === 'sayim') {
            const ex = sayimSecimi.find(i => i.urunId === u.id);
            if (ex) { checked = true; val = ex.fizikiAdet; }
        }

        const stokYetersiz = (mode === 'cikis' || mode === 'transfer') && u.mevcut_stok <= 0;
        const maxAttr = (mode === 'cikis' || mode === 'transfer') ? `max="${u.mevcut_stok}"` : '';
        const minAttr = mode === 'sayim' ? 'min="0"' : 'min="1"';
        const placeholder = mode === 'sayim' ? `Sistem: ${u.mevcut_stok}` : (stokYetersiz ? 'Stok Yok' : 'Adet');

        return `
            <tr class="hover:bg-slate-50 ${stokYetersiz ? 'opacity-50 bg-slate-50' : ''}" data-urun-id="${u.id}">
                <td class="p-2.5 text-center">
                    <input type="checkbox" class="beden-modal-chk rounded text-blue-600 w-4 h-4 cursor-pointer"
                        data-urun-id="${u.id}" ${checked ? 'checked' : ''} ${stokYetersiz ? 'disabled' : ''}
                        onchange="onBedenModalSatirDegisti(${u.id})">
                </td>
                <td class="p-2.5">
                    <span class="font-black text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200">${u.beden}</span>
                </td>
                <td class="p-2.5 font-mono font-bold text-godeer-blue">${u.raf_konumu}</td>
                <td class="p-2.5 font-bold ${u.mevcut_stok <= (u.kritik_stok ?? 0) ? 'text-rose-600' : 'text-emerald-700'}">
                    ${u.mevcut_stok} ad.
                </td>
                <td class="p-2.5">
                    <div class="flex items-center gap-1.5">
                        <input type="number" class="beden-modal-qty w-24 text-xs font-bold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white outline-none focus:ring-2 focus:ring-blue-500"
                            data-urun-id="${u.id}" data-sistem-stok="${u.mevcut_stok}" ${minAttr} ${maxAttr}
                            value="${val}" placeholder="${placeholder}" ${stokYetersiz ? 'disabled' : ''}
                            oninput="onBedenModalInput(${u.id})">
                        ${mode === 'sayim' ? `<span id="beden-modal-fark-${u.id}" class="text-[10px] font-bold text-slate-400"></span>` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');

    varyantlar.forEach(u => {
        if (mode === 'sayim') updateBedenModalSayimFark(u.id);
    });
    updateBedenModalOzet();
    document.getElementById('modal-beden-secim')?.classList.remove('hidden');
    window.lucide?.createIcons();
}

function closeBedenModal() {
    document.getElementById('modal-beden-secim')?.classList.add('hidden');
    aktifBedenModalMode = null;
    aktifBedenModalAnaKod = '';
}

function onBedenModalSatirDegisti(urunId) {
    const chk = document.querySelector(`.beden-modal-chk[data-urun-id="${urunId}"]`);
    const qty = document.querySelector(`.beden-modal-qty[data-urun-id="${urunId}"]`);
    if (!chk || !qty) return;

    if (chk.checked && qty.value === '') {
        const sistemStok = parseInt(qty.dataset.sistemStok || '0', 10);
        if (aktifBedenModalMode === 'transfer') qty.value = sistemStok;
        else if (aktifBedenModalMode === 'sayim') qty.value = sistemStok;
        else qty.value = 1;
    } else if (!chk.checked) {
        qty.value = '';
    }
    if (aktifBedenModalMode === 'sayim') updateBedenModalSayimFark(urunId);
    updateBedenModalOzet();
}

function onBedenModalInput(urunId) {
    const chk = document.querySelector(`.beden-modal-chk[data-urun-id="${urunId}"]`);
    const qty = document.querySelector(`.beden-modal-qty[data-urun-id="${urunId}"]`);
    if (!chk || !qty) return;
    chk.checked = qty.value !== '';
    if (aktifBedenModalMode === 'sayim') updateBedenModalSayimFark(urunId);
    updateBedenModalOzet();
}

function updateBedenModalSayimFark(urunId) {
    const badge = document.getElementById(`beden-modal-fark-${urunId}`);
    const qty = document.querySelector(`.beden-modal-qty[data-urun-id="${urunId}"]`);
    if (!badge || !qty || qty.value === '') {
        if (badge) badge.textContent = '';
        return;
    }
    const sistem = parseInt(qty.dataset.sistemStok || '0', 10);
    const fiziki = parseInt(qty.value, 10);
    if (isNaN(fiziki)) { badge.textContent = ''; return; }
    const fark = fiziki - sistem;
    if (fark === 0) {
        badge.className = 'text-[10px] font-bold text-emerald-600';
        badge.textContent = 'Tam';
    } else if (fark > 0) {
        badge.className = 'text-[10px] font-bold text-blue-600';
        badge.textContent = `+${fark}`;
    } else {
        badge.className = 'text-[10px] font-bold text-rose-600';
        badge.textContent = `${fark}`;
    }
}

function toggleTumBedenlerModal(secili) {
    document.querySelectorAll('.beden-modal-chk:not(:disabled)').forEach(chk => {
        chk.checked = secili;
        onBedenModalSatirDegisti(parseInt(chk.dataset.urunId, 10));
    });
}

function uygulaTopluAdetModal() {
    const val = parseInt(document.getElementById('beden-modal-toplu-adet')?.value || '', 10);
    if (isNaN(val) || val < 0) return showToast('Geçerli bir toplu adet giriniz!', 'warning');

    document.querySelectorAll('.beden-modal-chk:checked').forEach(chk => {
        const id = parseInt(chk.dataset.urunId, 10);
        const qty = document.querySelector(`.beden-modal-qty[data-urun-id="${id}"]`);
        if (!qty) return;
        const max = qty.max ? parseInt(qty.max, 10) : Infinity;
        qty.value = Math.min(val, max);
        if (aktifBedenModalMode === 'sayim') updateBedenModalSayimFark(id);
    });
    updateBedenModalOzet();
}

function updateBedenModalOzet() {
    const ozetEl = document.getElementById('beden-modal-ozet');
    if (!ozetEl) return;
    let seciliSayisi = 0;
    let toplamAdet = 0;
    document.querySelectorAll('.beden-modal-chk:checked').forEach(chk => {
        const id = parseInt(chk.dataset.urunId, 10);
        const qty = document.querySelector(`.beden-modal-qty[data-urun-id="${id}"]`);
        const val = parseInt(qty?.value || '0', 10);
        seciliSayisi += 1;
        if (!isNaN(val)) toplamAdet += val;
    });
    ozetEl.textContent = `Seçili: ${seciliSayisi} Beden • Toplam: ${toplamAdet} Adet`;
}

function confirmBedenModal() {
    const mode = aktifBedenModalMode;
    if (!mode) return;

    const secilenler = [];
    let hataMesaji = null;

    document.querySelectorAll('.beden-modal-chk:checked').forEach(chk => {
        if (hataMesaji) return;
        const urunId = parseInt(chk.dataset.urunId, 10);
        const u = APP_STATE.urunler.find(x => x.id === urunId);
        const qty = document.querySelector(`.beden-modal-qty[data-urun-id="${urunId}"]`);
        const val = parseInt(qty?.value || '', 10);

        if (!u) return;
        if (mode === 'sayim') {
            if (isNaN(val) || val < 0) {
                hataMesaji = `${u.beden} bedeni için geçerli fiziki sayım adedi giriniz (0 veya daha büyük)!`;
                return;
            }
            secilenler.push({ urunId, fizikiAdet: val });
        } else {
            if (isNaN(val) || val <= 0) {
                hataMesaji = `${u.beden} bedeni için 0'dan büyük adet giriniz!`;
                return;
            }
            if ((mode === 'cikis' || mode === 'transfer') && val > u.mevcut_stok) {
                hataMesaji = `${u.beden} bedeni için mevcut stok (${u.mevcut_stok} ad.) aşılamaz!`;
                return;
            }
            secilenler.push({ urunId, adet: val });
        }
    });

    if (hataMesaji) return showToast(`HATA: ${hataMesaji}`, 'error');
    if (secilenler.length === 0) return showToast('Lütfen en az 1 beden seçip adet giriniz!', 'warning');

    if (mode === 'giris') {
        const ayniAnaKodIds = new Set(getVaryantlarByAnaKod(aktifBedenModalAnaKod).map(v => v.id));
        girisSepeti = girisSepeti.filter(i => !ayniAnaKodIds.has(i.urunId));
        secilenler.forEach(s => {
            const u = APP_STATE.urunler.find(x => x.id === s.urunId);
            if (u) girisSepeti.push({ urunId: u.id, adet: s.adet, raf: u.raf_konumu });
        });
        renderGirisSepeti();
        showToast(`${secilenler.length} beden Mal Kabul listesine eklendi.`, 'success');
    } else if (mode === 'cikis') {
        const ayniAnaKodIds = new Set(getVaryantlarByAnaKod(aktifBedenModalAnaKod).map(v => v.id));
        cikisSepeti = cikisSepeti.filter(i => !ayniAnaKodIds.has(i.urunId));
        secilenler.forEach(s => cikisSepeti.push({ urunId: s.urunId, adet: s.adet }));
        renderCikisSepeti();
        showToast(`${secilenler.length} beden Sevkiyat listesine eklendi.`, 'success');
    } else if (mode === 'transfer') {
        transferSecimi = secilenler;
        renderTransferSecimOzeti();
        showToast(`${secilenler.length} beden transfer için seçildi.`, 'info');
    } else if (mode === 'sayim') {
        sayimSecimi = secilenler;
        renderSayimSecimOzeti();
        showToast(`${secilenler.length} beden sayım girişi için aktarıldı.`, 'info');
    }

    closeBedenModal();
}

// ==========================================
// 6. DEPO OPERASYONLARI (GİRİŞ / TRANSFER / SAYIM / ÇIKIŞ)
// ==========================================
function findUrunFromTalep(talep) {
    if (!talep || !talep.urun) return null;
    const raw = String(talep.urun);
    // Önce tam ürün kodu eşleşmesi veya (anaKod + beden) eşleşmesi ara
    const exactCode = APP_STATE.urunler.find(u => raw.includes(u.urun_kodu));
    if (exactCode) return exactCode;

    const bedenMatch = raw.match(/\(([^)]+)\)\s*$/);
    const bedenStr = bedenMatch ? bedenMatch[1].trim().toUpperCase() : '';
    const kodPart = raw.split(' - ')[0].trim().toUpperCase();

    if (kodPart && bedenStr) {
        const byKodAndBeden = APP_STATE.urunler.find(
            u => getBaseUrunKodu(u).toUpperCase() === kodPart && (u.beden || '').toUpperCase() === bedenStr
        );
        if (byKodAndBeden) return byKodAndBeden;
    }
    return APP_STATE.urunler.find(u => raw.includes(getBaseUrunKodu(u)) || raw.includes(getBaseUrunAdi(u))) || null;
}

// Stok Giriş Ekranı: Anında Onaylanan Fabrika Tedarik Görev Emirleri
function renderBekleyenGirisler() {
    const listEl = document.getElementById('giris-bekleyen-listesi');
    const rozetEl = document.getElementById('giris-bekleyen-rozet');
    if (!listEl) return;

    const tumEmirler = APP_STATE.onayTalepleri.filter(t => t.tip === 'FABRIKA_TALEBI');
    const bekleyen = tumEmirler.filter(t => t.durum === 'ONAYLANDI' || t.durum === 'ILETILDI');
    const biten = tumEmirler.filter(t => t.durum === 'TAMAMLANDI').slice(0, 4);

    if (rozetEl) {
        if (bekleyen.length > 0) {
            rozetEl.textContent = `${bekleyen.length} Bekleyen Görev`;
            rozetEl.classList.remove('hidden');
        } else {
            rozetEl.classList.add('hidden');
        }
    }

    if (bekleyen.length + biten.length === 0) {
        listEl.innerHTML = '<div class="col-span-full p-3 text-center text-xs text-indigo-800 italic bg-white/70 rounded-xl border border-indigo-200/60">Şu an fabrikadan gelen onaylı mal kabul görevi bulunmuyor.</div>';
        return;
    }

    const kart = (t, bitti) => {
        const u = findUrunFromTalep(t);
        const hedefRaf = u ? u.raf_konumu : 'Belirlenecek';
        const girisYapildi = girisYapilanEmirIds.has(t.id);
        return `
        <div class="p-3 bg-white rounded-xl border-2 ${bitti ? 'border-emerald-300 bg-emerald-50/30' : (girisYapildi ? 'border-emerald-400 ring-2 ring-emerald-200' : 'border-indigo-300')} shadow-sm flex flex-col justify-between gap-2 text-xs">
            <div>
                <div class="flex items-center justify-between gap-1 text-[10px] font-bold mb-1">
                    <span class="px-1.5 py-0.5 rounded ${bitti ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-100 text-indigo-800'}">
                        ${bitti ? '✔ GİRİŞ TAMAMLANDI' : 'ANINDA ONAYLANDI • GÖREV'}
                    </span>
                    <span class="text-slate-500 font-mono">${t.islemTarihi || t.tarih}</span>
                </div>
                <h5 class="font-bold text-slate-800">${t.urun}</h5>
                <p class="text-[11px] text-slate-500 mt-0.5 line-clamp-1" title="${t.baslik}">${t.baslik}</p>
                <div class="flex items-center justify-between mt-1.5 pt-1.5 border-t border-slate-100">
                    <span>Gelecek Miktar: <strong class="text-emerald-700 font-black">+${t.miktar} Adet</strong></span>
                    <span class="font-mono font-bold text-godeer-blue bg-blue-50 px-1.5 py-0.5 rounded">Raf: ${hedefRaf}</span>
                </div>
                ${!bitti && girisYapildi ? '<div class="mt-1.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg">✔ Ürün stoğa girildi! Şimdi "Giriş Tamamlandı" butonuna tıklayın.</div>' : ''}
            </div>
            ${!bitti ? `
            <div class="space-y-1.5 pt-1">
                <div class="flex items-center gap-1.5">
                    <button type="button" onclick="ekleTedarikEmriSepete(${t.id})" class="flex-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold py-1.5 px-2 rounded-lg text-[11px] border border-indigo-200 transition">
                        Sepete Aktar
                    </button>
                    <button type="button" onclick="onaylaFabrikaGirisTamamlandi(${t.id}, false)" class="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 px-2 rounded-lg text-[11px] shadow flex items-center justify-center gap-1 transition">
                        <i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i> Giriş Tamamlandı
                    </button>
                </div>
                ${!girisYapildi ? `
                <button type="button" onclick="onaylaFabrikaGirisTamamlandi(${t.id}, true)" class="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-1 px-2 rounded-lg text-[10px] border border-slate-200 transition">
                    ⚡ Tek Tıkla Stoğa Ekle & Girişi Tamamla
                </button>` : ''}
            </div>` : `
            <div class="text-[10px] font-bold text-emerald-700 text-right pt-1">Yönetici paneline bildirildi ✓</div>`}
        </div>`;
    };

    listEl.innerHTML = bekleyen.map(t => kart(t, false)).join('') + biten.map(t => kart(t, true)).join('');
    window.lucide?.createIcons();
}

function ekleTedarikEmriSepete(talepId) {
    const t = APP_STATE.onayTalepleri.find(x => x.id === talepId);
    if (!t) return;
    const u = findUrunFromTalep(t);
    if (!u) {
        showToast('Bu görevle eşleşen ürün katalogda bulunamadı, manuel seçim yapabilirsiniz.', 'warning');
        return;
    }
    const existing = girisSepeti.find(i => i.urunId === u.id);
    if (existing) {
        existing.adet = Number(t.miktar);
        existing.raf = u.raf_konumu;
    } else {
        girisSepeti.push({ urunId: u.id, adet: Number(t.miktar), raf: u.raf_konumu });
    }
    const tedInput = document.getElementById('giris-kaynak-tedarikci');
    if (tedInput && !tedInput.value.trim()) tedInput.value = 'Fabrika Merkez Tedarik';
    renderGirisSepeti();
    showToast(`${getBaseUrunKodu(u)} (${u.beden}) +${t.miktar} ad. Mal Kabul sepetine aktarıldı. Onayladıktan sonra "Giriş Tamamlandı"ya tıklayın.`, 'info');
}

async function onaylaFabrikaGirisTamamlandi(talepId, hizliStogaEkle = false) {
    const t = APP_STATE.onayTalepleri.find(x => x.id === talepId);
    if (!t) return;

    const u = findUrunFromTalep(t);
    const zaman = formatTarihSaat();
    const personelKisa = currentUser ? currentUser.ad : 'Stok Giriş Personeli';
    const personelAd = currentUser ? `${currentUser.ad} (${currentUser.rol})` : 'Stok Giriş Personeli';

    if (hizliStogaEkle && u && !girisYapilanEmirIds.has(talepId)) {
        u.mevcut_stok += Number(t.miktar);
        APP_STATE.girisHareketleri.unshift({
            saat: zaman,
            urunKodu: getBaseUrunKodu(u),
            urunAdi: formatUrunAdiWithBeden(u),
            miktar: Number(t.miktar),
            raf: u.raf_konumu,
            tedarikci: 'Fabrika Merkez Tedarik',
            personel: personelAd
        });
        if (supabaseClient) {
            await supabaseClient.from('urunler').update({ mevcut_stok: u.mevcut_stok }).eq('id', u.id);
            await supabaseClient.from('stok_hareketleri').insert([{
                urun_id: u.id,
                islem_turu: 'GIRIS',
                miktar: Number(t.miktar),
                kaynak_tedarikci: 'Fabrika Merkez Tedarik',
                hedef_raf: u.raf_konumu,
                personel: personelAd
            }]);
        }
    }

    t.durum = 'TAMAMLANDI';
    const temelBaslik = (t.baslik || 'Fabrika Tedarik').split(' | ')[0];
    t.baslik = `${temelBaslik} | Giriş Tamamlandı: ${personelKisa}`;
    t.islemTarihi = `${zaman} (Giriş Tamamlandı)`;
    girisYapilanEmirIds.delete(talepId);

    saveState(APP_STATE);
    refreshAllUI(true);

    if (supabaseClient) {
        await supabaseClient.from('onay_talepleri').update({
            durum: 'TAMAMLANDI',
            baslik: t.baslik,
            islem_tarihi: new Date().toISOString()
        }).eq('id', talepId);
    }

    showToast(
        hizliStogaEkle
            ? `Stoğa +${t.miktar} adet eklendi ve "Giriş Tamamlandı" onayı Yönetici Paneline iletildi!`
            : `"Giriş Tamamlandı" onaylandı ve Yönetici Paneline iletildi!`,
        'success'
    );
}

function girisSepettenSil(urunId) {
    girisSepeti = girisSepeti.filter(i => i.urunId !== urunId);
    renderGirisSepeti();
}

function renderGirisSepeti() {
    const el = document.getElementById('giris-sepet-liste');
    if (!el) return;
    if (girisSepeti.length === 0) {
        el.innerHTML = '<p class="text-[11px] text-slate-400 italic">Liste boş. Yukarıdan ana ürün seçip açılan pencereden beden ve adetleri işaretleyin.</p>';
        return;
    }
    const toplam = girisSepeti.reduce((a, i) => a + i.adet, 0);
    el.innerHTML = girisSepeti.map(i => {
        const u = APP_STATE.urunler.find(x => x.id === i.urunId);
        return `<div class="flex items-center justify-between gap-2 p-2 bg-white rounded-lg border border-slate-200 text-xs">
            <div class="min-w-0">
                <span class="font-mono font-bold text-godeer-blue">${u ? getBaseUrunKodu(u) : '#' + i.urunId}</span>
                <span class="ml-1 px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 font-black text-[10px]">${u ? u.beden : ''}</span>
                <span class="text-slate-700 ml-1">${u ? getBaseUrunAdi(u) : ''}</span>
                <span class="text-slate-400 ml-1">(Raf: ${i.raf || '-'} &bull; Mevcut: ${u ? u.mevcut_stok : '-'})</span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <span class="font-black text-emerald-600">+${i.adet}</span>
                <button type="button" onclick="girisSepettenSil(${i.urunId})" class="text-rose-500 hover:text-rose-700 font-bold">Sil</button>
            </div>
        </div>`;
    }).join('') + `<div class="text-[11px] font-bold text-slate-600 text-right pt-1">Toplam: ${girisSepeti.length} beden / ${toplam} adet</div>`;
}

async function handleMalKabul(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-mal-kabul-submit');
    if (btn && btn.disabled) return;

    const tedarikci = (document.getElementById('giris-kaynak-tedarikci')?.value || '').trim();
    if (girisSepeti.length === 0) return showToast('HATA: Mal kabul için en az bir beden ve miktar seçin!', 'error');
    if (!tedarikci) return showToast('HATA: Malın nereden geldiği (Tedarikçi / Kaynak) boş bırakılamaz!', 'error');

    if (btn) btn.disabled = true;

    try {
        const items = girisSepeti.map(i => ({ ...i }));
        const tarihSaat = formatTarihSaat();
        const personelAd = currentUser ? `${currentUser.ad} (${currentUser.rol})` : 'Mal Kabul Personeli';
        const stokGuncellemeleri = [];
        const dbHareketler = [];

        items.forEach(it => {
            const u = APP_STATE.urunler.find(x => x.id === it.urunId);
            if (!u) return;
            const raf = it.raf || u.raf_konumu;
            u.mevcut_stok += it.adet;
            u.raf_konumu = raf;
            APP_STATE.girisHareketleri.unshift({
                saat: tarihSaat,
                urunKodu: getBaseUrunKodu(u),
                urunAdi: formatUrunAdiWithBeden(u),
                miktar: it.adet,
                raf,
                tedarikci,
                personel: personelAd
            });
            dbHareketler.push({
                urun_id: u.id,
                islem_turu: 'GIRIS',
                miktar: it.adet,
                kaynak_tedarikci: tedarikci,
                hedef_raf: raf,
                personel: personelAd
            });
            stokGuncellemeleri.push({ id: u.id, mevcut_stok: u.mevcut_stok, raf_konumu: raf });

            // Eşleşen bekleyen fabrika tedarik görevini "sisteme girildi" olarak işaretle
            APP_STATE.onayTalepleri
                .filter(t => t.tip === 'FABRIKA_TALEBI' && (t.durum === 'ONAYLANDI' || t.durum === 'ILETILDI'))
                .forEach(t => {
                    const eslesen = findUrunFromTalep(t);
                    if (eslesen && eslesen.id === u.id) girisYapilanEmirIds.add(t.id);
                });
        });

        girisSepeti = [];
        saveState(APP_STATE);
        refreshAllUI(false);

        if (supabaseClient && dbHareketler.length > 0) {
            const sonuclar = await Promise.all([
                ...stokGuncellemeleri.map(s => supabaseClient.from('urunler')
                    .update({ mevcut_stok: s.mevcut_stok, raf_konumu: s.raf_konumu }).eq('id', s.id)),
                supabaseClient.from('stok_hareketleri').insert(dbHareketler)
            ]);
            const hatali = sonuclar.find(r => r && r.error);
            if (hatali) showToast(`Bulut Kayıt Uyarısı: ${hatali.error.message}`, 'warning');
        }

        const toplam = items.reduce((a, i) => a + i.adet, 0);
        showToast(`MAL KABUL: ${items.length} beden, toplam ${toplam} adet (${tedarikci}) rafına eklendi.`, 'success');
        e.target.reset();
    } catch (err) {
        showToast(`İşlem Hatası: ${err.message}`, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

function renderGirisHareketleri() {
    let toplam = 0;
    const el = document.getElementById('giris-hareket-tablo');
    if (!el) return;

    const arama = (document.getElementById('giris-log-arama')?.value || '').trim().toLowerCase();
    const tarihF = (document.getElementById('giris-log-tarih')?.value || '').trim().toLowerCase();
    const depoF = (document.getElementById('giris-log-depo')?.value || '').trim().toUpperCase();

    const filtered = APP_STATE.girisHareketleri.filter(h => {
        toplam += Number(h.miktar) || 0;
        const matchArama = !arama ||
            (h.urunAdi || '').toLowerCase().includes(arama) ||
            (h.urunKodu || '').toLowerCase().includes(arama) ||
            (h.tedarikci || '').toLowerCase().includes(arama);
        const matchTarih = !tarihF || (h.saat || '').toLowerCase().includes(tarihF);
        const matchDepo = !depoF || (h.raf || '').toUpperCase().startsWith(depoF);
        return matchArama && matchTarih && matchDepo;
    });

    const topEl = document.getElementById('bugun-giris-toplam');
    if (topEl) topEl.textContent = `${toplam} adet`;

    if (filtered.length === 0) {
        el.innerHTML = '<div class="p-4 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-100">Filtreye uygun mal kabul kaydı bulunamadı.</div>';
        return;
    }

    el.innerHTML = filtered.map(h => `
        <div class="p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white transition flex flex-col gap-1.5 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                    <span class="font-mono font-bold text-godeer-blue bg-blue-100 px-2 py-0.5 rounded shrink-0">${h.raf}</span>
                    <span class="font-mono font-bold text-slate-700 truncate">${h.urunKodu}</span>
                </div>
                <span class="font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded shrink-0">+${h.miktar} ad.</span>
            </div>
            <div class="font-semibold text-slate-800">${h.urunAdi}</div>
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-500 pt-1 border-t border-slate-200/70">
                <span><strong>Kaynak:</strong> ${h.tedarikci || 'Belirtilmedi'}</span>
                <span><strong>Personel:</strong> ${h.personel} &bull; <span class="font-mono">${h.saat}</span></span>
            </div>
        </div>
    `).join('');
}

function switchKontrolTab(tabId) {
    document.querySelectorAll('.kontrol-tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.kontrol-tab-btn').forEach(b => b.className = 'kontrol-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-200 text-slate-700');
    document.getElementById(`kontrol-tab-${tabId}`)?.classList.remove('hidden');
    const btn = document.getElementById(`kontrol-tab-btn-${tabId}`);
    if (btn) btn.className = 'kontrol-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 text-white';
    if (tabId === 'min-stok') renderMinStokYonetimi();
}

function transferSecimSil(urunId) {
    transferSecimi = transferSecimi.filter(i => i.urunId !== urunId);
    renderTransferSecimOzeti();
}

function renderTransferSecimOzeti() {
    const el = document.getElementById('transfer-secili-bedenler-ozet');
    if (!el) return;
    if (transferSecimi.length === 0) {
        el.innerHTML = '<p class="text-[11px] text-slate-400 italic">Henüz beden seçilmedi. Ana ürün seçerek açılan pencereden bedenleri işaretleyin.</p>';
        return;
    }
    el.innerHTML = transferSecimi.map(i => {
        const u = APP_STATE.urunler.find(x => x.id === i.urunId);
        if (!u) return '';
        return `<div class="flex items-center justify-between gap-2 p-2 bg-white rounded-lg border border-amber-200 text-xs">
            <div class="min-w-0">
                <span class="font-mono font-bold text-slate-800">${getBaseUrunKodu(u)}</span>
                <span class="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-black text-[10px]">${u.beden}</span>
                <span class="text-slate-500 ml-1">Kaynak Raf: <strong class="font-mono">${u.raf_konumu}</strong></span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <span class="font-bold text-amber-700">${i.adet} ad.</span>
                <button type="button" onclick="transferSecimSil(${u.id})" class="text-rose-500 hover:text-rose-700 font-bold">Sil</button>
            </div>
        </div>`;
    }).join('');
}

async function handleRafTransfer(e) {
    e.preventDefault();
    if (transferSecimi.length === 0) return showToast('HATA: Transfer edilecek en az 1 beden seçiniz!', 'error');

    const hedefRaf = document.getElementById('transfer-hedef-raf').value.trim().toUpperCase();
    if (!hedefRaf || hedefRaf === 'BOŞTA') return showToast('HATA: Geçerli bir hedef raf konumunu giriniz!', 'error');

    const seciliAnaKodlar = new Set();
    for (const item of transferSecimi) {
        const u = APP_STATE.urunler.find(x => x.id === item.urunId);
        if (!u) continue;
        seciliAnaKodlar.add(getBaseUrunKodu(u));
        if (u.raf_konumu === hedefRaf) {
            return showToast(`HATA: ${u.beden} bedeni zaten ${hedefRaf} rafında bulunuyor!`, 'error');
        }
        if (item.adet > u.mevcut_stok) {
            return showToast(`HATA: ${u.beden} bedeni için mevcut stoktan fazla transfer edilemez!`, 'error');
        }
    }

    const seciliIdSet = new Set(transferSecimi.map(i => i.urunId));
    // Hedef rafta halihazırda bulunan FARKLI ürün(ler)i tespit et
    const raftakiBaskaUrunler = APP_STATE.urunler.filter(
        x => !seciliIdSet.has(x.id) && x.raf_konumu === hedefRaf && !seciliAnaKodlar.has(getBaseUrunKodu(x))
    );
    if (raftakiBaskaUrunler.length > 0) {
        const mevcutUrun = raftakiBaskaUrunler[0];
        const ozet = raftakiBaskaUrunler.length === 1
            ? `[${getBaseUrunKodu(mevcutUrun)} (${mevcutUrun.beden}) - ${getBaseUrunAdi(mevcutUrun)}]`
            : `${raftakiBaskaUrunler.length} beden ürün (Örn: ${getBaseUrunKodu(mevcutUrun)} - ${getBaseUrunAdi(mevcutUrun)})`;
        const onay = window.confirm(
            `DİKKAT: ${hedefRaf} rafında şu an ${ozet} bulunuyor.\n\n` +
            `Devam ederseniz seçtiğiniz ürün bu rafa yerleştirilecek ve raftaki mevcut ürün(ler) "BOŞTA" durumuna çıkarılacaktır.\n\n` +
            `Onaylıyor musunuz?`
        );
        if (!onay) return;
    }

    const personelAd = currentUser ? `${currentUser.ad} (${currentUser.rol})` : 'Stok Kontrol';
    const zaman = formatTarihSaat();
    const items = transferSecimi.map(i => ({ ...i }));
    const dbHareketler = [];

    // Hedef raftaki mevcut farklı ürünleri BOŞTA durumuna çıkar
    const bosaCikanIds = [];
    raftakiBaskaUrunler.forEach(d => {
        d.raf_konumu = 'BOŞTA';
        bosaCikanIds.push(d.id);
    });

    items.forEach(item => {
        const u = APP_STATE.urunler.find(x => x.id === item.urunId);
        if (!u) return;
        const eski = u.raf_konumu;
        u.raf_konumu = hedefRaf;

        APP_STATE.transferHareketleri.unshift({
            saat: zaman,
            urun: formatUrunAdiWithBeden(u),
            kaynak: eski,
            hedef: hedefRaf,
            adet: item.adet,
            personel: personelAd
        });

        dbHareketler.push({
            urun_id: u.id,
            islem_turu: 'TRANSFER',
            miktar: item.adet,
            aciklama: eski,
            hedef_raf: hedefRaf,
            personel: personelAd
        });
    });

    transferSecimi = [];
    saveState(APP_STATE);

    if (supabaseClient) {
        const ops = [
            ...items.map(it => supabaseClient.from('urunler').update({ raf_konumu: hedefRaf }).eq('id', it.urunId)),
            supabaseClient.from('stok_hareketleri').insert(dbHareketler)
        ];
        if (bosaCikanIds.length > 0) {
            ops.push(supabaseClient.from('urunler').update({ raf_konumu: 'BOŞTA' }).in('id', bosaCikanIds));
        }
        await Promise.all(ops);
    }

    e.target.reset();
    refreshAllUI(false);

    if (bosaCikanIds.length > 0) {
        showToast(`TRANSFER TAMAMLANDI! ${hedefRaf} rafındaki ${bosaCikanIds.length} ürün BOŞTA durumuna çıkarıldı. Yerleştirme paneli açılıyor...`, 'warning');
        openRafYerlestirModal(getBaseUrunKodu(raftakiBaskaUrunler[0]));
    } else {
        showToast(`TRANSFER: ${items.length} beden -> ${hedefRaf} rafına taşındı.`, 'success');
    }
}

// ==========================================
// BOŞTA OLAN ÜRÜNLER VE RAFA YERLEŞTİRME PANELİ
// ==========================================
function getBostaUrunGruplari() {
    const bosta = APP_STATE.urunler.filter(u => u.raf_konumu === 'BOŞTA');
    const map = new Map();
    bosta.forEach(u => {
        const anaKod = getBaseUrunKodu(u);
        if (!map.has(anaKod)) {
            map.set(anaKod, {
                anaKod,
                urunAdi: getBaseUrunAdi(u),
                kategori: u.kategori,
                varyantlar: [],
                toplamStok: 0
            });
        }
        const g = map.get(anaKod);
        g.varyantlar.push(u);
        g.toplamStok += Number(u.mevcut_stok) || 0;
    });
    return [...map.values()].map(g => {
        g.varyantlar.sort((a, b) => compareBeden(a.beden, b.beden));
        return g;
    });
}

function renderBostaUrunler() {
    const panel = document.getElementById('bosta-urunler-panel');
    const listEl = document.getElementById('bosta-urunler-listesi');
    const rozetEl = document.getElementById('bosta-urun-rozet');
    const tabRozet = document.getElementById('kontrol-bosta-tab-rozet');

    const bosta = APP_STATE.urunler.filter(u => u.raf_konumu === 'BOŞTA');
    const gruplar = getBostaUrunGruplari();

    if (tabRozet) {
        if (bosta.length > 0) {
            tabRozet.textContent = bosta.length;
            tabRozet.classList.remove('hidden');
        } else {
            tabRozet.classList.add('hidden');
        }
    }

    if (!panel || !listEl) return;

    if (bosta.length === 0) {
        panel.classList.add('hidden');
        listEl.innerHTML = '';
        return;
    }

    panel.classList.remove('hidden');
    if (rozetEl) rozetEl.textContent = `${gruplar.length} Ürün / ${bosta.length} Beden Boşta`;

    listEl.innerHTML = gruplar.map(g => {
        const bedenler = g.varyantlar.map(v => v.beden).join(', ');
        return `
        <div class="p-2.5 bg-white rounded-xl border border-orange-300 shadow-sm flex items-center justify-between gap-2 text-xs">
            <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                    <span class="bg-orange-600 text-white font-black text-[10px] px-1.5 py-0.5 rounded uppercase animate-pulse">ŞU AN BOŞTA</span>
                    <span class="font-mono font-bold text-slate-700 text-[11px] truncate">${g.anaKod}</span>
                </div>
                <p class="font-bold text-slate-800 truncate mt-0.5" title="${g.urunAdi}">${g.urunAdi}</p>
                <span class="text-[11px] text-slate-500">Bedenler: <strong class="text-slate-700">${bedenler}</strong> &bull; Toplam: <strong>${g.toplamStok} ad.</strong></span>
            </div>
            <button type="button" onclick="openRafYerlestirModal('${g.anaKod}')" class="shrink-0 bg-orange-600 hover:bg-orange-700 text-white font-bold px-2.5 py-1.5 rounded-lg text-[11px] shadow-sm transition">
                Rafa Yerleştir
            </button>
        </div>`;
    }).join('');
    window.lucide?.createIcons();
}

function getOnerilenBosRaflar(adet = 8) {
    const doluRaflar = new Set(APP_STATE.urunler.map(u => (u.raf_konumu || '').toUpperCase()));
    const adaylar = [];
    const bloklar = ['A', 'B', 'C', 'D', 'E', 'F'];
    for (const blk of bloklar) {
        for (let koridor = 1; koridor <= 5; koridor++) {
            for (let goz = 1; goz <= 6; goz++) {
                const kod = `${blk}-${String(koridor).padStart(2, '0')}-${String(goz).padStart(2, '0')}`;
                if (!doluRaflar.has(kod)) {
                    adaylar.push(kod);
                    if (adaylar.length >= adet) return adaylar;
                }
            }
        }
    }
    return adaylar;
}

function openRafYerlestirModal(selectedTarget = null) {
    const bosta = APP_STATE.urunler.filter(u => u.raf_konumu === 'BOŞTA');
    const gruplar = getBostaUrunGruplari();
    if (bosta.length === 0) {
        showToast('Şu an boşta bekleyen herhangi bir ürün bulunmuyor.', 'info');
        return;
    }

    const sel = document.getElementById('yerlestir-urun-select');
    if (sel) {
        const grupOpts = gruplar.map(g => {
            const bedenler = g.varyantlar.map(v => v.beden).join(', ');
            return `<option value="GROUP:${g.anaKod}">[TÜM BEDENLER] ${g.anaKod} - ${g.urunAdi} (${bedenler} | ${g.toplamStok} ad.)</option>`;
        }).join('');
        const tekilOpts = bosta.map(u =>
            `<option value="ID:${u.id}">[Tek Beden: ${u.beden}] ${getBaseUrunKodu(u)} - ${getBaseUrunAdi(u)} (${u.mevcut_stok} ad.)</option>`
        ).join('');
        sel.innerHTML = `<optgroup label="Ürün Grupları (Tüm Boşta Bedenleri Birlikte)">${grupOpts}</optgroup><optgroup label="Tekil Beden Bazlı Yerleştirme">${tekilOpts}</optgroup>`;

        if (selectedTarget) {
            if (typeof selectedTarget === 'number') {
                const v = `ID:${selectedTarget}`;
                if ([...sel.options].some(o => o.value === v)) sel.value = v;
            } else {
                const v = `GROUP:${selectedTarget}`;
                if ([...sel.options].some(o => o.value === v)) sel.value = v;
            }
        }
    }

    const topluWrap = document.getElementById('yerlestir-toplu-wrap');
    const topluChk = document.getElementById('yerlestir-hepsini-tasi');
    const topluLabel = document.getElementById('yerlestir-toplu-label');
    if (topluWrap && topluChk) {
        topluChk.checked = false;
        if (gruplar.length > 1) {
            topluWrap.classList.remove('hidden');
            if (topluLabel) topluLabel.textContent = `Boşta olan tüm ${gruplar.length} ürün grubunu (${bosta.length} beden) aynı rafa birlikte yerleştir`;
        } else {
            topluWrap.classList.add('hidden');
        }
    }

    const rafInput = document.getElementById('yerlestir-hedef-raf');
    if (rafInput) rafInput.value = '';
    const durumEl = document.getElementById('yerlestir-raf-durum');
    if (durumEl) durumEl.innerHTML = '';

    const bosRaflarEl = document.getElementById('yerlestir-bos-raflar');
    if (bosRaflarEl) {
        const boslar = getOnerilenBosRaflar(8);
        bosRaflarEl.innerHTML = boslar.map(r => `
            <button type="button" onclick="selectOneriBosRaf('${r}')" class="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-mono font-bold text-[11px] transition">
                ${r}
            </button>
        `).join('');
    }

    document.getElementById('modal-raf-yerlestir')?.classList.remove('hidden');
    window.lucide?.createIcons();
}

function closeRafYerlestirModal() {
    document.getElementById('modal-raf-yerlestir')?.classList.add('hidden');
}

function selectOneriBosRaf(rafKodu) {
    const input = document.getElementById('yerlestir-hedef-raf');
    if (input) {
        input.value = rafKodu;
        checkYerlestirRafDurumu();
    }
}

function checkYerlestirRafDurumu() {
    const raf = (document.getElementById('yerlestir-hedef-raf')?.value || '').trim().toUpperCase();
    const durumEl = document.getElementById('yerlestir-raf-durum');
    if (!durumEl) return;
    if (!raf) { durumEl.innerHTML = ''; return; }
    if (raf === 'BOŞTA') {
        durumEl.innerHTML = '<span class="text-rose-600">❌ "BOŞTA" geçerli bir raf adı değildir.</span>';
        return;
    }
    const mevcutlar = APP_STATE.urunler.filter(u => u.raf_konumu === raf);
    if (mevcutlar.length === 0) {
        durumEl.innerHTML = `<span class="text-emerald-700">✅ ${raf} rafı şu an tamamen BOŞ, güvenle yerleştirebilirsiniz.</span>`;
    } else {
        durumEl.innerHTML = `<span class="text-amber-700">⚠️ ${raf} rafında şu an ${mevcutlar.length} beden ürün var (${getBaseUrunKodu(mevcutlar[0])} - ${getBaseUrunAdi(mevcutlar[0])}). Yerleştirirseniz onlar BOŞTA durumuna geçer.</span>`;
    }
}

async function handleBostaUrunYerlestir(event) {
    event.preventDefault();
    const selVal = document.getElementById('yerlestir-urun-select')?.value || '';
    const hepsiniTasi = document.getElementById('yerlestir-hepsini-tasi')?.checked;
    const yeniRaf = (document.getElementById('yerlestir-hedef-raf')?.value || '').trim().toUpperCase();

    if (!yeniRaf || yeniRaf === 'BOŞTA') {
        return showToast('HATA: Geçerli bir hedef raf kodu giriniz!', 'error');
    }

    let yerlestirilecekler = [];
    if (hepsiniTasi) {
        yerlestirilecekler = APP_STATE.urunler.filter(u => u.raf_konumu === 'BOŞTA');
    } else if (selVal.startsWith('GROUP:')) {
        const anaKod = selVal.slice('GROUP:'.length);
        yerlestirilecekler = APP_STATE.urunler.filter(u => u.raf_konumu === 'BOŞTA' && getBaseUrunKodu(u) === anaKod);
    } else if (selVal.startsWith('ID:')) {
        const uid = parseInt(selVal.slice('ID:'.length), 10);
        yerlestirilecekler = APP_STATE.urunler.filter(u => u.id === uid);
    }

    if (yerlestirilecekler.length === 0) return;

    const yerlestirilenIds = new Set(yerlestirilecekler.map(x => x.id));
    const yerlestirilenAnaKodlar = new Set(yerlestirilecekler.map(x => getBaseUrunKodu(x)));
    const raftakiBaskaUrunler = APP_STATE.urunler.filter(
        x => !yerlestirilenIds.has(x.id) && x.raf_konumu === yeniRaf && !yerlestirilenAnaKodlar.has(getBaseUrunKodu(x))
    );
    if (raftakiBaskaUrunler.length > 0) {
        const onay = window.confirm(
            `DİKKAT: ${yeniRaf} rafında şu an ${raftakiBaskaUrunler.length} beden ürün bulunuyor (${getBaseUrunKodu(raftakiBaskaUrunler[0])} - ${getBaseUrunAdi(raftakiBaskaUrunler[0])}).\n` +
            `Devam ederseniz onlar BOŞTA durumuna çıkarılacaktır. Onaylıyor musunuz?`
        );
        if (!onay) return;
    }

    const personelAd = currentUser ? `${currentUser.ad} (${currentUser.rol})` : 'Stok Kontrol';
    const zaman = formatTarihSaat();
    const bosaCikanIds = [];
    const dbHareketler = [];

    raftakiBaskaUrunler.forEach(d => {
        d.raf_konumu = 'BOŞTA';
        bosaCikanIds.push(d.id);
    });

    yerlestirilecekler.forEach(u => {
        u.raf_konumu = yeniRaf;
        APP_STATE.transferHareketleri.unshift({
            saat: zaman,
            urun: formatUrunAdiWithBeden(u),
            kaynak: 'BOŞTA',
            hedef: yeniRaf,
            adet: u.mevcut_stok,
            personel: personelAd
        });
        dbHareketler.push({
            urun_id: u.id,
            islem_turu: 'TRANSFER',
            miktar: u.mevcut_stok,
            aciklama: 'BOŞTA',
            hedef_raf: yeniRaf,
            personel: personelAd
        });
    });

    saveState(APP_STATE);

    if (supabaseClient) {
        const ops = [
            supabaseClient.from('urunler').update({ raf_konumu: yeniRaf }).in('id', yerlestirilecekler.map(u => u.id)),
            supabaseClient.from('stok_hareketleri').insert(dbHareketler)
        ];
        if (bosaCikanIds.length > 0) {
            ops.push(supabaseClient.from('urunler').update({ raf_konumu: 'BOŞTA' }).in('id', bosaCikanIds));
        }
        await Promise.all(ops);
    }

    refreshAllUI(true);

    const kalanBosta = APP_STATE.urunler.filter(u => u.raf_konumu === 'BOŞTA');
    if (kalanBosta.length > 0) {
        showToast(`${yerlestirilecekler.length} beden ${yeniRaf} rafına yerleştirildi! Kalan ${kalanBosta.length} boşta beden listede.`, 'success');
        openRafYerlestirModal(getBaseUrunKodu(kalanBosta[0]));
    } else {
        closeRafYerlestirModal();
        showToast(`Boşta olan tüm ürünler ${yeniRaf} rafına başarıyla yerleştirildi!`, 'success');
    }
}

function sayimSecimSil(urunId) {
    sayimSecimi = sayimSecimi.filter(i => i.urunId !== urunId);
    renderSayimSecimOzeti();
}

function renderSayimSecimOzeti() {
    const el = document.getElementById('sayim-secili-bedenler-ozet');
    if (!el) return;
    if (sayimSecimi.length === 0) {
        el.innerHTML = '<p class="text-[11px] text-slate-400 italic">Henüz sayım bedeni seçilmedi. Ana ürün seçerek açılan pencereden fiziki adetleri girin.</p>';
        return;
    }
    el.innerHTML = sayimSecimi.map(i => {
        const u = APP_STATE.urunler.find(x => x.id === i.urunId);
        if (!u) return '';
        const fark = i.fizikiAdet - u.mevcut_stok;
        const farkText = fark === 0 ? 'Tam Uyumlu' : (fark > 0 ? `+${fark} Fazla` : `${fark} Eksik`);
        const farkColor = fark === 0 ? 'text-emerald-700' : (fark > 0 ? 'text-blue-700' : 'text-rose-600');
        return `<div class="flex items-center justify-between gap-2 p-2 bg-white rounded-lg border border-indigo-200 text-xs">
            <div class="min-w-0">
                <span class="font-mono font-bold text-slate-800">${getBaseUrunKodu(u)}</span>
                <span class="ml-1 px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 font-black text-[10px]">${u.beden}</span>
                <span class="text-slate-500 ml-1">Sistem: <strong>${u.mevcut_stok}</strong> &rarr; Fiziki: <strong>${i.fizikiAdet}</strong></span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <span class="font-bold ${farkColor}">${farkText}</span>
                <button type="button" onclick="sayimSecimSil(${u.id})" class="text-rose-500 hover:text-rose-700 font-bold">Sil</button>
            </div>
        </div>`;
    }).join('');
}

async function handleSayimDuzeltme(e) {
    e.preventDefault();
    if (sayimSecimi.length === 0) return showToast('HATA: Sayımı işlenecek en az 1 beden seçiniz!', 'error');
    const gerekce = document.getElementById('sayim-aciklama').value.trim();
    if (!gerekce) return showToast('HATA: Gerekçe / sayım notu giriniz!', 'error');

    const personelAd = currentUser ? `${currentUser.ad} (${currentUser.rol})` : 'Sayım Personeli';
    const zaman = formatTarihSaat();
    const items = sayimSecimi.map(i => ({ ...i }));
    const dbHareketler = [];

    items.forEach(item => {
        const u = APP_STATE.urunler.find(x => x.id === item.urunId);
        if (!u) return;
        const eski = u.mevcut_stok;
        const fark = item.fizikiAdet - eski;
        u.mevcut_stok = item.fizikiAdet;

        APP_STATE.sayimHareketleri.unshift({
            tarih: zaman,
            urun: formatUrunAdiWithBeden(u),
            eski,
            yeni: item.fizikiAdet,
            fark,
            gerekce,
            personel: personelAd
        });

        dbHareketler.push({
            urun_id: u.id,
            islem_turu: 'SAYIM_DUZELTME',
            miktar: fark,
            aciklama: gerekce,
            personel: personelAd
        });
    });

    sayimSecimi = [];
    saveState(APP_STATE);
    refreshAllUI(false);

    if (supabaseClient) {
        await Promise.all([
            ...items.map(it => supabaseClient.from('urunler').update({ mevcut_stok: it.fizikiAdet }).eq('id', it.urunId)),
            supabaseClient.from('stok_hareketleri').insert(dbHareketler)
        ]);
    }

    showToast(`SAYIM GÜNCELLENDİ: ${items.length} beden için fiziki stoklar işlendi.`, 'info');
    e.target.reset();
}

function renderTransferHareketleri() {
    const el = document.getElementById('transfer-log-tablo');
    if (!el) return;
    const list = APP_STATE.transferHareketleri || [];
    if (list.length === 0) {
        el.innerHTML = '<tr><td colspan="5" class="p-3 text-center text-slate-400">Henüz transfer hareketi yok</td></tr>';
        return;
    }
    el.innerHTML = list.map(t => `<tr class="hover:bg-slate-50"><td class="p-2 font-mono text-[11px] text-slate-500">${t.saat}</td><td class="p-2 font-semibold">${t.urun}</td><td class="p-2 font-mono text-[11px]"><span class="text-slate-500">${t.kaynak}</span> &rarr; <strong class="text-amber-700">${t.hedef}</strong></td><td class="p-2 font-bold">${t.adet} ad.</td><td class="p-2 text-slate-600">${t.personel || '-'}</td></tr>`).join('');
}

function renderSayimHareketleri() {
    const el = document.getElementById('sayim-log-tablo');
    if (!el) return;
    el.innerHTML = APP_STATE.sayimHareketleri.map(s => `<tr class="hover:bg-slate-50"><td class="p-2 font-mono text-[11px] text-slate-500">${s.tarih}</td><td class="p-2 font-semibold">${s.urun}</td><td class="p-2">${s.eski} &rarr; <strong>${s.yeni}</strong></td><td class="p-2 font-bold ${s.fark < 0 ? 'text-rose-600' : 'text-blue-600'}">${s.fark > 0 ? '+' : ''}${s.fark}</td><td class="p-2 italic text-slate-500">${s.gerekce}</td><td class="p-2 text-slate-600">${s.personel || '-'}</td></tr>`).join('');
}

function renderRafHaritasi(filtre = '') {
    const el = document.getElementById('raf-kartlari-grid');
    if (!el) return;
    const sadeceBosta = document.getElementById('raf-sadece-bosta-filtre')?.checked;
    const q = (filtre || '').trim().toLowerCase();
    let list = APP_STATE.urunler.filter(u => {
        if (sadeceBosta && u.raf_konumu !== 'BOŞTA') return false;
        if (!q) return true;
        return u.raf_konumu.toLowerCase().includes(q) ||
            u.urun_adi.toLowerCase().includes(q) ||
            getBaseUrunKodu(u).toLowerCase().includes(q) ||
            (u.beden || '').toLowerCase().includes(q);
    });
    list.sort((a, b) => (a.raf_konumu === 'BOŞTA' ? -1 : 1) - (b.raf_konumu === 'BOŞTA' ? -1 : 1));
    list = list.slice(0, 80);

    if (list.length === 0) {
        el.innerHTML = '<div class="col-span-full p-6 text-center text-xs text-slate-400">Filtreye uygun raf/ürün kaydı bulunamadı.</div>';
        return;
    }

    el.innerHTML = list.map(u => {
        const isBosta = u.raf_konumu === 'BOŞTA';
        return `
        <div class="p-3 rounded-xl border ${isBosta ? 'border-orange-300 bg-orange-50/70' : 'bg-slate-50'}">
            <div class="flex justify-between items-center text-xs mb-1">
                <span class="font-mono font-bold px-2 py-0.5 rounded ${isBosta ? 'bg-orange-600 text-white animate-pulse' : 'text-godeer-blue bg-blue-100'}">${isBosta ? '⚠️ BOŞTA' : u.raf_konumu}</span>
                <span class="font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-800">${u.beden}</span>
            </div>
            <p class="font-mono text-[10px] text-slate-500">${getBaseUrunKodu(u)}</p>
            <h5 class="font-bold text-xs line-clamp-1">${getBaseUrunAdi(u)}</h5>
            <div class="mt-2 flex justify-between items-center text-xs pt-1 border-t">
                <span>Stok: <strong class="${u.mevcut_stok <= u.kritik_stok ? 'text-rose-600' : 'text-emerald-700'}">${u.mevcut_stok} ad.</strong></span>
                ${isBosta ? `<button type="button" onclick="openRafYerlestirModal(${u.id})" class="bg-orange-600 hover:bg-orange-700 text-white text-[10px] font-bold px-2 py-0.5 rounded">Rafa Yerleştir</button>` : ''}
            </div>
        </div>`;
    }).join('');
}
const filterRafListesi = () => renderRafHaritasi(document.getElementById('raf-filtre-input')?.value || '');

function renderMinStokYonetimi() {
    const tbody = document.getElementById('min-stok-tablo-body');
    if (!tbody) return;
    if (document.activeElement && document.activeElement.id?.startsWith('kontrol-min-stok-')) return;
    const q = (document.getElementById('min-stok-arama-input')?.value || '').trim().toLowerCase();
    const sadeceKritik = document.getElementById('min-stok-kritik-filtre')?.checked;

    let list = [...APP_STATE.urunler].sort((a, b) => a.id - b.id);
    if (q) {
        list = list.filter(u =>
            getBaseUrunKodu(u).toLowerCase().includes(q) ||
            u.urun_adi.toLowerCase().includes(q) ||
            u.raf_konumu.toLowerCase().includes(q) ||
            (u.beden || '').toLowerCase().includes(q)
        );
    }
    if (sadeceKritik) {
        list = list.filter(u => u.mevcut_stok <= (u.kritik_stok ?? 0));
    }

    tbody.innerHTML = list.map(u => {
        const minStok = u.kritik_stok ?? 0;
        const kritikMi = u.mevcut_stok <= minStok;
        return `
            <tr class="hover:bg-slate-50 ${kritikMi ? 'bg-rose-50/40' : ''}">
                <td class="p-2.5 font-mono font-bold text-godeer-blue">${getBaseUrunKodu(u)}</td>
                <td class="p-2.5 font-semibold text-slate-800">${getBaseUrunAdi(u)}</td>
                <td class="p-2.5 font-bold text-slate-700">${u.beden}</td>
                <td class="p-2.5 font-mono text-orange-600 font-bold">${u.raf_konumu}</td>
                <td class="p-2.5 font-black text-slate-900">${u.mevcut_stok}</td>
                <td class="p-2.5">
                    <input type="number" id="kontrol-min-input-${u.id}" min="0" value="${minStok}" class="w-16 text-xs font-bold text-center border border-slate-300 rounded-lg px-2 py-1 bg-white outline-none focus:ring-2 focus:ring-amber-500">
                </td>
                <td class="p-2.5">
                    ${kritikMi
                        ? '<span class="bg-rose-600 text-white px-2 py-0.5 rounded font-bold text-[10px]">Kritik</span>'
                        : '<span class="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold text-[10px]">Normal</span>'}
                </td>
                <td class="p-2.5 text-right">
                    <button type="button" onclick="updateMinStokFromKontrol(${u.id})" class="bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1 rounded-lg text-[10px] font-bold">Kaydet</button>
                </td>
            </tr>
        `;
    }).join('');
}

async function updateMinStokFromKontrol(urunId) {
    const input = document.getElementById(`kontrol-min-input-${urunId}`);
    if (!input) return;
    const yeniMin = parseInt(input.value, 10);
    if (isNaN(yeniMin) || yeniMin < 0) {
        return showToast('HATA: Minimum stok seviyesi negatif (-) olamaz!', 'error');
    }
    const u = APP_STATE.urunler.find(x => x.id === urunId);
    if (!u) return;

    u.kritik_stok = yeniMin;
    saveState(APP_STATE);
    refreshAllUI(false);

    if (supabaseClient) {
        try {
            await supabaseClient.from('urunler').update({ kritik_stok: yeniMin }).eq('id', urunId);
        } catch {}
    }
    showToast(`${getBaseUrunKodu(u)} (${u.beden}) için min. stok ${yeniMin} olarak güncellendi.`, 'success');
}

function sepettenSil(urunId) {
    cikisSepeti = cikisSepeti.filter(i => i.urunId !== urunId);
    renderCikisSepeti();
}

function renderCikisSepeti() {
    const el = document.getElementById('cikis-sepet-liste');
    if (!el) return;
    if (cikisSepeti.length === 0) {
        el.innerHTML = '<p class="text-[11px] text-slate-400 italic">Liste boş. Yukarıdan ana ürün seçip açılan pencereden sevk edilecek beden ve adetleri işaretleyin.</p>';
        return;
    }
    const toplam = cikisSepeti.reduce((a, i) => a + i.adet, 0);
    el.innerHTML = cikisSepeti.map(i => {
        const u = APP_STATE.urunler.find(x => x.id === i.urunId);
        return `<div class="flex items-center justify-between gap-2 p-2 bg-white rounded-lg border border-slate-200 text-xs">
            <div class="min-w-0">
                <span class="font-mono font-bold text-godeer-blue">${u ? getBaseUrunKodu(u) : '#' + i.urunId}</span>
                <span class="ml-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-black text-[10px]">${u ? u.beden : ''}</span>
                <span class="text-slate-700 ml-1">${u ? getBaseUrunAdi(u) : ''}</span>
                <span class="text-slate-400 ml-1">(Raf: ${u ? u.raf_konumu : '-'} &bull; Stok: ${u ? u.mevcut_stok : '-'})</span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <span class="font-black text-rose-600">-${i.adet}</span>
                <button type="button" onclick="sepettenSil(${i.urunId})" class="text-rose-500 hover:text-rose-700 font-bold">Sil</button>
            </div>
        </div>`;
    }).join('') + `<div class="text-[11px] font-bold text-slate-600 text-right pt-1">Toplam: ${cikisSepeti.length} beden / ${toplam} adet</div>`;
}

// ==========================================
// YÖNETİCİ EMRİ ⇄ ÇIKIŞ EŞLEŞTİRME
// ==========================================
const EMIR_GENEL_KELIMELER = new Set(['godeer', 'mağazası', 'mağaza', 'şube', 'acil', 'sevkiyat', 'sevk', 'talebi', 'talep', 'sipariş', 'siparişi']);

function emirKelimeleri(s) {
    return String(s || '').toLocaleLowerCase('tr')
        .split(/[^a-z0-9çğıöşüâîû]+/)
        .filter(w => w.length > 2 && !EMIR_GENEL_KELIMELER.has(w));
}

function ortakKelimeSayisi(a, b) {
    const kb = new Set(emirKelimeleri(b));
    return emirKelimeleri(a).filter(w => kb.has(w)).length;
}

function emirinMagazasi(talep, magazaListesi) {
    let en = null, enSkor = 0;
    magazaListesi.forEach(m => {
        const skor = ortakKelimeSayisi(talep.baslik, m);
        if (skor > enSkor) { en = m; enSkor = skor; }
    });
    return en;
}

function eslesenEmirleriBul(items, magaza) {
    const magazaListesi = [...(document.getElementById('cikis-hedef-magaza')?.options || [])]
        .filter(o => o.value).map(o => o.value);

    const adaylar = APP_STATE.onayTalepleri
        .filter(t => t.durum === 'ONAYLANDI' && (t.tip === 'MAGAZA_TALEBI' || t.tip === 'FABRIKA_IADE'))
        .map(t => ({ t, m: emirinMagazasi(t, magazaListesi) }))
        .filter(x => !x.m || x.m === magaza);

    const kullanilan = new Set();
    const perUrun = new Map();
    const hepsi = [];

    items.forEach(it => {
        const u = APP_STATE.urunler.find(x => x.id === it.urunId);
        if (!u) return;
        const baseKod = getBaseUrunKodu(u);
        const urunAdaylari = adaylar
            .filter(x => !kullanilan.has(x.t.id) &&
                (String(x.t.urun).includes(baseKod) || String(x.t.urun).includes(getBaseUrunAdi(u))))
            .sort((a, b) => (b.m === magaza) - (a.m === magaza));

        let kalan = it.adet;
        const eslesen = [];
        urunAdaylari.forEach(x => {
            if (kalan >= x.t.miktar) {
                kalan -= x.t.miktar;
                kullanilan.add(x.t.id);
                eslesen.push(x.t);
                hepsi.push(x.t);
            }
        });
        if (eslesen.length) perUrun.set(it.urunId, eslesen);
    });

    return { perUrun, hepsi };
}

async function handleStokCikis(e) {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"], button:not([type])');
    if (btn && btn.disabled) return;

    const magaza = document.getElementById('cikis-hedef-magaza').value;
    if (!magaza) return showToast('HATA: Hedef mağaza seçiniz!', 'error');
    if (cikisSepeti.length === 0) return showToast('HATA: Çıkış için en az bir beden seçin!', 'error');

    for (const it of cikisSepeti) {
        const u = APP_STATE.urunler.find(x => x.id === it.urunId);
        if (!u || it.adet > u.mevcut_stok) {
            return showToast(`HATA: ${u ? `${getBaseUrunAdi(u)} (${u.beden})` : 'Ürün'} için yetersiz stok!`, 'error');
        }
    }

    if (btn) btn.disabled = true;
    try {
        const items = cikisSepeti.map(i => ({ ...i }));
        const personelAd = currentUser ? `${currentUser.ad} (${currentUser.rol})` : 'Sevkiyat Personeli';
        const zaman = formatTarihSaat();
        const eslesme = eslesenEmirleriBul(items, magaza);
        const stokGuncellemeleri = [];
        const dbHareketler = [];

        items.forEach(it => {
            const u = APP_STATE.urunler.find(x => x.id === it.urunId);
            const emirli = eslesme.perUrun.has(it.urunId);
            const magazaYazi = emirli ? `${magaza} (Yönetici Emri)` : magaza;
            u.mevcut_stok -= it.adet;
            APP_STATE.cikisHareketleri.unshift({
                saat: zaman,
                urunKodu: getBaseUrunKodu(u),
                urunAdi: formatUrunAdiWithBeden(u),
                miktar: it.adet,
                raf: u.raf_konumu,
                magaza: magazaYazi,
                personel: personelAd
            });
            dbHareketler.push({
                urun_id: u.id,
                islem_turu: 'CIKIS',
                miktar: it.adet,
                hedef_magaza: magazaYazi,
                hedef_raf: u.raf_konumu,
                personel: personelAd
            });
            stokGuncellemeleri.push({ id: u.id, mevcut_stok: u.mevcut_stok });
        });

        eslesme.hepsi.forEach(t => {
            t.durum = 'TAMAMLANDI';
            t.islemTarihi = `${zaman} (Çıkış Yapıldı)`;
        });
        const emirIdleri = eslesme.hepsi.map(t => t.id);

        cikisSepeti = [];
        saveState(APP_STATE);
        refreshAllUI(false);

        if (supabaseClient) {
            const sonuclar = await Promise.all([
                ...stokGuncellemeleri.map(s => supabaseClient.from('urunler').update({ mevcut_stok: s.mevcut_stok }).eq('id', s.id)),
                supabaseClient.from('stok_hareketleri').insert(dbHareketler),
                ...emirIdleri.map(id => supabaseClient.from('onay_talepleri')
                    .update({ durum: 'TAMAMLANDI', islem_tarihi: new Date().toISOString() }).eq('id', id))
            ]);
            const hatali = sonuclar.find(r => r && r.error);
            if (hatali) showToast(`Bulut Kayıt Uyarısı: ${hatali.error.message}`, 'warning');
        }

        const toplam = items.reduce((a, i) => a + i.adet, 0);
        showToast(`SEVKİYAT: ${items.length} beden, toplam ${toplam} adet ${magaza} için çıkış yapıldı.` +
            (eslesme.hepsi.length ? ` ${eslesme.hepsi.length} yönetici emri "Çıkışı Yapıldı" oldu.` : ''), 'success');
        e.target.reset();
    } catch (err) {
        showToast(`İşlem Hatası: ${err.message}`, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

function renderCikisHareketleri() {
    let toplam = 0;
    const el = document.getElementById('cikis-hareket-tablo');
    if (!el) return;
    el.innerHTML = APP_STATE.cikisHareketleri.map(c => {
        toplam += Number(c.miktar) || 0;
        return `<tr class="hover:bg-slate-50"><td class="p-2.5 font-mono text-slate-500">${c.saat}</td><td class="p-2.5"><span class="font-mono font-bold block">${c.urunKodu}</span><span>${c.urunAdi}</span></td><td class="p-2.5 text-rose-600 font-bold">-${c.miktar}</td><td class="p-2.5 font-mono text-godeer-blue">${c.raf}</td><td class="p-2.5 font-medium">${c.magaza}</td><td class="p-2.5 text-slate-500">${c.personel}</td></tr>`;
    }).join('');
    const topEl = document.getElementById('bugun-cikis-toplam');
    if (topEl) topEl.textContent = `${toplam} adet`;
}

function renderBekleyenCikislar() {
    const listEl = document.getElementById('cikis-bekleyen-listesi');
    const rozetEl = document.getElementById('cikis-bekleyen-rozet');
    if (!listEl) return;

    const emirler = APP_STATE.onayTalepleri.filter(t => t.tip === 'MAGAZA_TALEBI' || t.tip === 'FABRIKA_IADE');
    const bekleyen = emirler.filter(t => t.durum === 'ONAYLANDI');
    const biten = emirler.filter(t => t.durum === 'TAMAMLANDI').slice(0, 5);

    if (rozetEl) {
        if (bekleyen.length > 0) {
            rozetEl.textContent = `${bekleyen.length} Bekleyen`;
            rozetEl.classList.remove('hidden');
        } else {
            rozetEl.classList.add('hidden');
        }
    }

    if (bekleyen.length + biten.length === 0) {
        listEl.innerHTML = '<div class="col-span-full p-3 text-center text-xs text-amber-800 italic bg-white/60 rounded-xl border border-amber-200/50">Şu an yöneticiden gelen sevkiyat emri bulunmuyor.</div>';
        return;
    }

    const kart = (t, bitti) => `
        <div class="p-3 bg-white rounded-xl border ${bitti ? 'border-emerald-300' : 'border-amber-300'} shadow-sm flex flex-col gap-1 text-xs">
            <div class="flex items-center justify-between text-[10px] font-bold ${bitti ? 'text-emerald-800' : 'text-amber-800'}">
                <span>${t.baslik}</span>
                <span class="${bitti ? 'bg-emerald-100' : 'bg-amber-100'} px-1.5 py-0.5 rounded">${t.islemTarihi || t.tarih}</span>
            </div>
            <h5 class="font-bold text-slate-800">${t.urun}</h5>
            <div class="flex items-center justify-between">
                <p class="text-slate-600">Sevk Adedi: <strong class="text-rose-600 font-black">${t.miktar} Adet</strong></p>
                <span class="font-bold text-[10px] px-2 py-0.5 rounded ${bitti ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                    ${bitti ? '✔ Çıkışı Yapıldı' : '⏳ Çıkış Bekliyor'}
                </span>
            </div>
        </div>`;

    listEl.innerHTML = bekleyen.map(t => kart(t, false)).join('') + biten.map(t => kart(t, true)).join('');
}

// ==========================================
// 7. YÖNETİCİ KPI, ONAY MASASI & ÇOKLU BEDEN TEDARİK
// ==========================================
function updateYoneticiKPI() {
    const kritik = APP_STATE.urunler.filter(u => u.mevcut_stok <= u.kritik_stok);
    const gruplar = getAnaUrunGruplari();
    const kCesit = document.getElementById('kpi-toplam-cesit');
    const kVaryantAlt = document.getElementById('kpi-toplam-varyant-alt');
    const kStok = document.getElementById('kpi-toplam-stok');
    const kKritik = document.getElementById('kpi-kritik-stok');
    const kOnay = document.getElementById('kpi-bekleyen-onay');
    const kTablo = document.getElementById('kritik-stok-tablo');

    if (kCesit) kCesit.textContent = gruplar.length;
    if (kVaryantAlt) kVaryantAlt.textContent = `${gruplar.length} Ana Model / ${APP_STATE.urunler.length} Beden`;
    if (kStok) kStok.textContent = APP_STATE.urunler.reduce((a, u) => a + u.mevcut_stok, 0).toLocaleString('tr-TR');
    if (kKritik) kKritik.textContent = kritik.length;
    if (kOnay) kOnay.textContent = APP_STATE.onayTalepleri.filter(t => t.durum === 'BEKLEMEDE' && t.tip !== 'FABRIKA_TALEBI').length;
    if (kTablo) {
        kTablo.innerHTML = kritik.slice(0, 15).map(u => {
            const baseKod = getBaseUrunKodu(u);
            return `<tr class="hover:bg-rose-50/50">
                <td class="p-2 font-mono font-bold text-slate-700">${baseKod}</td>
                <td class="p-2 font-semibold text-slate-800">${getBaseUrunAdi(u)}</td>
                <td class="p-2 font-black text-slate-700">${u.beden}</td>
                <td class="p-2 font-black text-rose-600">${u.mevcut_stok} ad.</td>
                <td class="p-2 font-mono text-blue-700">${u.raf_konumu}</td>
                <td class="p-2">
                    <button onclick="tetikleSiparis('${baseKod}', ${u.id})" class="bg-rose-600 hover:bg-rose-700 text-white px-2 py-1 rounded text-[10px] font-semibold">Tedarik İste</button>
                </td>
            </tr>`;
        }).join('');
    }
}

function renderOnayTalepleri() {
    const container = document.getElementById('onay-talepleri-listesi');
    if (container) {
        const bekleyenler = APP_STATE.onayTalepleri.filter(t => t.durum === 'BEKLEMEDE' && t.tip !== 'FABRIKA_TALEBI');

        if (bekleyenler.length === 0) {
            container.innerHTML = '<p class="text-xs text-slate-400 italic py-3 text-center">Bekleyen mağaza sevkiyat veya fabrika iade onayı bulunmuyor.</p>';
        } else {
            container.innerHTML = bekleyenler.map(t => `
                <div class="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white flex flex-col md:flex-row md:items-center justify-between gap-2 transition">
                    <div>
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded ${t.tip === 'MAGAZA_TALEBI' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'}">
                            ${t.tip === 'MAGAZA_TALEBI' ? 'Mağaza Sevkiyatı' : 'Fabrika İadesi'}
                        </span>
                        <h5 class="font-bold text-xs text-slate-800 mt-1">${t.baslik}</h5>
                        <p class="text-[11px] text-slate-600">${t.urun} &bull; <strong class="text-slate-800">${t.miktar} Adet</strong> &bull; <span class="text-slate-400 font-mono">${t.tarih}</span></p>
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
        }
    }

    const gecmisEl = document.getElementById('onay-gecmis-listesi');
    if (gecmisEl) {
        const gecmis = APP_STATE.onayTalepleri.filter(t => t.durum !== 'BEKLEMEDE' || t.tip === 'FABRIKA_TALEBI');
        if (gecmis.length === 0) {
            gecmisEl.innerHTML = '<p class="text-[11px] text-slate-400 italic py-2">Henüz sonuçlanan veya gönderilen bir tedarik işlemi yok.</p>';
        } else {
            gecmisEl.innerHTML = gecmis.map(t => {
                let badgeClass = 'bg-slate-100 text-slate-700';
                let durumText = t.durum;
                if (t.tip === 'FABRIKA_TALEBI') {
                    if (t.durum === 'TAMAMLANDI') {
                        badgeClass = 'bg-emerald-600 text-white shadow-sm';
                        durumText = '✓ GİRİŞ TAMAMLANDI';
                    } else {
                        badgeClass = 'bg-indigo-100 text-indigo-800';
                        durumText = 'ONAYLANDI • GİRİŞ BEKLİYOR';
                    }
                } else if (t.durum === 'ONAYLANDI') {
                    badgeClass = 'bg-blue-100 text-blue-700';
                    durumText = 'ONAYLANDI • SEVK BEKLİYOR';
                } else if (t.durum === 'REDDEDILDI') {
                    badgeClass = 'bg-rose-100 text-rose-700';
                    durumText = 'REDDEDİLDİ';
                } else if (t.durum === 'TAMAMLANDI') {
                    badgeClass = 'bg-teal-100 text-teal-800';
                    durumText = '✓ SEVK EDİLDİ';
                }

                return `
                    <div class="p-2 rounded-lg border ${t.tip === 'FABRIKA_TALEBI' && t.durum === 'TAMAMLANDI' ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-100 bg-slate-50/70'} flex items-center justify-between gap-2">
                        <div class="min-w-0">
                            <div class="truncate">
                                <span class="font-semibold text-slate-700">${t.urun}</span>
                                <span class="text-slate-500 font-bold"> (${t.miktar} ad.)</span>
                            </div>
                            <div class="text-[10px] text-slate-500 truncate">
                                ${t.baslik || ''} &bull; <span class="font-mono">${t.islemTarihi || t.tarih}</span>
                            </div>
                        </div>
                        <span class="shrink-0 font-bold text-[10px] px-2 py-0.5 rounded ${badgeClass}">
                            ${durumText}
                        </span>
                    </div>
                `;
            }).join('');
        }
    }
    window.lucide?.createIcons();
}

// ==========================================
// YAPAY SEVKİYAT TALEBİ SİMÜLASYONU (GÜNDE 4x RASSAL + MANUEL)
// ==========================================
const SIM_ENABLED_KEY = 'godeer_sim_enabled';
const SIM_NEXT_TIME_KEY = 'godeer_next_sim_time';
let simIntervalHandle = null;

function isSimulasyonAktif() {
    const val = localStorage.getItem(SIM_ENABLED_KEY);
    return val === null ? true : val === 'true';
}

function scheduleNextSimulatedDemand() {
    const minMs = 4.5 * 60 * 60 * 1000;
    const maxMs = 7.5 * 60 * 60 * 1000;
    const delay = Math.floor(minMs + Math.random() * (maxMs - minMs));
    localStorage.setItem(SIM_NEXT_TIME_KEY, String(Date.now() + delay));
    updateSimulasyonUI();
}

function updateSimulasyonUI() {
    const aktif = isSimulasyonAktif();
    const durumEl = document.getElementById('sim-durum-text');
    const btnEl = document.getElementById('btn-sim-toggle');
    const pingEl = document.getElementById('sim-ping-dot');
    const solidEl = document.getElementById('sim-solid-dot');

    const nextTs = parseInt(localStorage.getItem(SIM_NEXT_TIME_KEY) || '0');
    const nextStr = nextTs > Date.now() ? formatTarihSaat(new Date(nextTs)) : 'Hazırlanıyor';

    if (durumEl) durumEl.textContent = aktif ? `Aktif (Sonraki: ${nextStr})` : 'Duraklatıldı';
    if (btnEl) btnEl.textContent = aktif ? 'Duraklat' : 'Başlat';
    if (pingEl) pingEl.classList.toggle('hidden', !aktif);
    if (solidEl) {
        solidEl.classList.toggle('bg-emerald-500', aktif);
        solidEl.classList.toggle('bg-slate-400', !aktif);
    }
}

function toggleYapaySimulasyon() {
    const yeniDurum = !isSimulasyonAktif();
    localStorage.setItem(SIM_ENABLED_KEY, String(yeniDurum));
    if (yeniDurum && !localStorage.getItem(SIM_NEXT_TIME_KEY)) {
        scheduleNextSimulatedDemand();
    }
    updateSimulasyonUI();
    showToast(yeniDurum ? 'Otomatik talep simülasyonu (günde 4x rassal) başlatıldı.' : 'Otomatik talep simülasyonu duraklatıldı.', 'info');
}

function initYapayTalepSimulasyonu() {
    if (!localStorage.getItem(SIM_NEXT_TIME_KEY)) {
        scheduleNextSimulatedDemand();
    }
    updateSimulasyonUI();
    if (simIntervalHandle) clearInterval(simIntervalHandle);
    simIntervalHandle = setInterval(() => {
        if (!isSimulasyonAktif() || !currentUser) return;
        const nextTs = parseInt(localStorage.getItem(SIM_NEXT_TIME_KEY) || '0');
        if (nextTs > 0 && Date.now() >= nextTs) {
            scheduleNextSimulatedDemand();
            tetikleYapayTalep(true);
        }
    }, 60000);
}

async function tetikleYapayTalep(isAuto = false) {
    if (!APP_STATE.urunler || APP_STATE.urunler.length === 0) return;
    const rastgeleUrun = APP_STATE.urunler[Math.floor(Math.random() * APP_STATE.urunler.length)];
    const magazaTalebiMi = Math.random() < 0.72;
    const magazalar = [
        'GODEER Cevahir AVM Acil Mağaza Sevkiyatı',
        'GODEER Zorlu Center Hafta Sonu Takviyesi',
        'GODEER Mall of Istanbul Vitrin Yenileme',
        'GODEER Denizli Forum Çamlık Ek Sevkiyatı'
    ];
    const iadeler = [
        'Fabrika Geri Çağırma (Dikiş Kontrolü)',
        'Fabrika İade Talebi (Renk Ton Farkı)'
    ];

    const tip = magazaTalebiMi ? 'MAGAZA_TALEBI' : 'FABRIKA_IADE';
    const baslik = magazaTalebiMi
        ? magazalar[Math.floor(Math.random() * magazalar.length)]
        : iadeler[Math.floor(Math.random() * iadeler.length)];
    const miktar = Math.floor(Math.random() * 16) + 5;
    const urunStr = `${getBaseUrunKodu(rastgeleUrun)} - ${formatUrunAdiWithBeden(rastgeleUrun)}`;
    const zaman = formatTarihSaat();

    const yeniTalep = {
        id: Date.now(),
        tip,
        baslik,
        urun: urunStr,
        miktar,
        tarih: zaman,
        islemTarihi: null,
        durum: 'BEKLEMEDE'
    };

    APP_STATE.onayTalepleri.unshift(yeniTalep);
    saveState(APP_STATE);
    refreshAllUI(true);

    if (supabaseClient) {
        try {
            const { data, error } = await supabaseClient.from('onay_talepleri').insert([{
                tip,
                baslik,
                urun: urunStr,
                miktar,
                durum: 'BEKLEMEDE'
            }]).select();
            if (!error && data && data.length > 0) {
                yeniTalep.id = data[0].id;
                saveState(APP_STATE);
            }
        } catch (e) {
            console.warn('Yapay talep Supabase kayıt hatası:', e);
        }
    }

    showToast(
        `${isAuto ? '[Otomatik Simülasyon] ' : ''}Yeni ${magazaTalebiMi ? 'Mağaza Sevkiyat' : 'Fabrika İade'} Talebi geldi: ${urunStr} (${miktar} ad.)`,
        'warning'
    );
}

async function onaylaTalep(id) {
    const talep = APP_STATE.onayTalepleri.find(t => t.id === id);
    if (talep) {
        const zaman = formatTarihSaat();
        talep.durum = 'ONAYLANDI';
        talep.islemTarihi = `${zaman} (Onaylandı)`;
        saveState(APP_STATE);
        refreshAllUI(false);

        if (supabaseClient) {
            await supabaseClient.from('onay_talepleri').update({
                durum: 'ONAYLANDI',
                islem_tarihi: new Date().toISOString()
            }).eq('id', id);
        }
        showToast(`ONAYLANDI: "${talep.baslik}" onaylandı, Stok Çıkış ekranına sevk emri iletildi.`, 'success');
    }
}

async function reddetTalep(id) {
    const talep = APP_STATE.onayTalepleri.find(t => t.id === id);
    if (talep) {
        const zaman = formatTarihSaat();
        talep.durum = 'REDDEDILDI';
        talep.islemTarihi = `${zaman} (Reddedildi)`;
        saveState(APP_STATE);
        refreshAllUI(false);

        if (supabaseClient) {
            await supabaseClient.from('onay_talepleri').update({
                durum: 'REDDEDILDI',
                islem_tarihi: new Date().toISOString()
            }).eq('id', id);
        }
        showToast(`REDDEDİLDİ: "${talep.baslik}" talebi iptal edildi.`, 'info');
    }
}

function tetikleSiparis(kod, odakUrunId = null) {
    const cleanKod = getBaseUrunKodu(kod);
    const sel = document.getElementById('tedarik-ana-urun-select');
    if (sel) {
        renderDropdowns(true);
        sel.value = cleanKod;
    }
    renderTedarikBedenTablosu(cleanKod, odakUrunId);
    const inputNot = document.getElementById('tedarik-not');
    if (inputNot) inputNot.value = 'Fabrika Tedarik Talebi';
    document.getElementById('modal-tedarik')?.classList.remove('hidden');
}

function onTedarikUrunDegisti() {
    const anaKod = document.getElementById('tedarik-ana-urun-select')?.value || '';
    renderTedarikBedenTablosu(anaKod, null);
}

function renderTedarikBedenTablosu(anaKod, odakUrunId = null) {
    const tbody = document.getElementById('tedarik-beden-tablo-body');
    if (!tbody) return;
    const varyantlar = getVaryantlarByAnaKod(anaKod);
    if (varyantlar.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="p-3 text-center text-slate-400">Ana ürün seçiniz</td></tr>';
        return;
    }

    tbody.innerHTML = varyantlar.map(u => {
        const kritikMi = u.mevcut_stok <= (u.kritik_stok ?? 0);
        const secili = (odakUrunId && u.id === odakUrunId) || kritikMi;
        return `
            <tr class="hover:bg-rose-50/40 ${kritikMi ? 'bg-rose-50/20' : ''}">
                <td class="p-2 text-center">
                    <input type="checkbox" class="tedarik-beden-chk rounded text-rose-600 w-4 h-4" data-urun-id="${u.id}" ${secili ? 'checked' : ''} onchange="onTedarikBedenChk(${u.id})">
                </td>
                <td class="p-2 font-black text-slate-800">${u.beden}</td>
                <td class="p-2 font-mono text-godeer-blue font-bold">${u.raf_konumu}</td>
                <td class="p-2">
                    <span class="font-bold ${kritikMi ? 'text-rose-600' : 'text-slate-700'}">${u.mevcut_stok}</span>
                    <span class="text-slate-400"> / ${u.kritik_stok ?? 0}</span>
                </td>
                <td class="p-2">
                    <input type="number" class="tedarik-beden-qty w-20 text-xs font-bold border border-slate-300 rounded-lg px-2 py-1 bg-white outline-none focus:ring-2 focus:ring-rose-500"
                        data-urun-id="${u.id}" min="1" value="${secili ? 50 : ''}" placeholder="Adet" oninput="onTedarikBedenInput(${u.id})">
                </td>
            </tr>
        `;
    }).join('');
}

function onTedarikBedenChk(urunId) {
    const chk = document.querySelector(`.tedarik-beden-chk[data-urun-id="${urunId}"]`);
    const qty = document.querySelector(`.tedarik-beden-qty[data-urun-id="${urunId}"]`);
    if (!chk || !qty) return;
    if (chk.checked && !qty.value) qty.value = 50;
    if (!chk.checked) qty.value = '';
}

function onTedarikBedenInput(urunId) {
    const chk = document.querySelector(`.tedarik-beden-chk[data-urun-id="${urunId}"]`);
    const qty = document.querySelector(`.tedarik-beden-qty[data-urun-id="${urunId}"]`);
    if (chk && qty) chk.checked = qty.value !== '';
}

function toggleTedarikTumBedenler(secili) {
    document.querySelectorAll('.tedarik-beden-chk').forEach(chk => {
        chk.checked = secili;
        onTedarikBedenChk(parseInt(chk.dataset.urunId, 10));
    });
}

function closeTedarikModal() {
    document.getElementById('modal-tedarik')?.classList.add('hidden');
}

async function handleTedarikGonder(event) {
    event.preventDefault();
    const not = document.getElementById('tedarik-not').value.trim() || 'Fabrika Tedarik Talebi';
    const talepler = [];
    let hata = null;

    document.querySelectorAll('.tedarik-beden-chk:checked').forEach(chk => {
        if (hata) return;
        const urunId = parseInt(chk.dataset.urunId, 10);
        const u = APP_STATE.urunler.find(x => x.id === urunId);
        const qty = document.querySelector(`.tedarik-beden-qty[data-urun-id="${urunId}"]`);
        const miktar = parseInt(qty?.value || '', 10);
        if (!u) return;
        if (isNaN(miktar) || miktar < 1) {
            hata = `${u.beden} bedeni için geçerli tedarik adedi giriniz!`;
            return;
        }
        talepler.push({
            u,
            miktar,
            urunBilgi: `${getBaseUrunKodu(u)} - ${formatUrunAdiWithBeden(u)}`
        });
    });

    if (hata) return showToast(`HATA: ${hata}`, 'error');
    if (talepler.length === 0) return showToast('HATA: Tedarik istenecek en az 1 beden seçiniz!', 'error');

    const zaman = formatTarihSaat();
    const talepEden = currentUser ? currentUser.ad : 'Yönetici';
    const yeniKayitlar = talepler.map((t, idx) => ({
        id: Date.now() + idx,
        tip: 'FABRIKA_TALEBI',
        baslik: `Fabrika Tedarik (${talepEden}): ${not}`,
        urun: t.urunBilgi,
        miktar: t.miktar,
        tarih: zaman,
        islemTarihi: `${zaman} (Anında Onaylandı)`,
        durum: 'ONAYLANDI'
    }));

    yeniKayitlar.slice().reverse().forEach(k => APP_STATE.onayTalepleri.unshift(k));
    saveState(APP_STATE);
    refreshAllUI(true);
    closeTedarikModal();

    if (supabaseClient) {
        try {
            const payload = yeniKayitlar.map(k => ({
                tip: 'FABRIKA_TALEBI',
                baslik: k.baslik,
                urun: k.urun,
                miktar: k.miktar,
                durum: 'ONAYLANDI',
                islem_tarihi: new Date().toISOString()
            }));
            const { data, error } = await supabaseClient.from('onay_talepleri').insert(payload).select();
            if (!error && Array.isArray(data)) {
                data.forEach((row, i) => {
                    if (yeniKayitlar[i]) yeniKayitlar[i].id = row.id;
                });
                saveState(APP_STATE);
            }
        } catch (e) {
            console.warn('Tedarik supabase kayıt hatası:', e);
        }
    }

    const toplamAdet = talepler.reduce((a, t) => a + t.miktar, 0);
    showToast(`Fabrika tedarik talebi ANINDA ONAYLANDI ve Stok Giriş ekranına görev emri olarak iletildi: ${talepler.length} beden, toplam ${toplamAdet} adet.`, 'success');
}

// ==========================================
// 8. PERSONEL YÖNETİMİ
// ==========================================
function renderPersoneller() {
    const tbody = document.getElementById('personel-tablo');
    if (!tbody) return;
    tbody.innerHTML = APP_STATE.personeller.map(p => {
        const alanListesi = Array.isArray(p.alanlar) ? p.alanlar.join(', ') : (p.alanlar || '');
        return `
        <tr class="hover:bg-slate-50 border-b border-slate-100">
            <td class="p-2.5 font-bold text-slate-800">
                <div class="flex items-center gap-2">
                    <div class="w-6 h-6 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-bold">${p.ad.charAt(0).toUpperCase()}</div>
                    ${p.ad}
                </div>
            </td>
            <td class="p-2.5 font-mono font-bold text-godeer-blue">${p.username}</td>
            <td class="p-2.5 font-mono text-slate-600 bg-slate-50 px-2 py-1 rounded inline-block my-1.5">
                ${p.sifre}
            </td>
            <td class="p-2.5 font-semibold text-slate-700">${p.rol}</td>
            <td class="p-2.5 text-slate-500 max-w-xs truncate" title="${alanListesi}">
                ${alanListesi}
            </td>
            <td class="p-2.5 text-right space-x-2">
                <button onclick="openEditUserModal(${p.id})" class="text-indigo-600 hover:text-indigo-800 font-bold text-xs">Düzenle</button>
                ${p.username !== 'yonetici' ? `<button onclick="silPersonel(${p.id})" class="text-rose-500 hover:text-rose-700 font-bold text-xs">Sil</button>` : ''}
            </td>
        </tr>
    `;
    }).join('');
}

const ROL_DEFAULT_ALANLAR = {
    yonetici: [
        'Tüm Sistem ve Yönetim',
        'Personel Ekleme & Yetki Yönetimi',
        'Mağaza & Fabrika İade Onay Masası',
        'Stok Girişi & Mal Kabul (Peron-A)',
        'Raflar Arası Transfer',
        'Fiziki Sayım & Raf Fark Düzeltme',
        'Raf Sorgulama & Uyuşmazlık Kontrolü',
        'Stok Çıkış & Sevkiyat Yükleme (Peron-B)',
        'Kritik Stok Görme & Tedarik Talebi Oluşturma',
        'Genel Ürün Kataloğu Görüntüleme'
    ],
    giris: [
        'Stok Girişi & Mal Kabul (Peron-A)',
        'Genel Ürün Kataloğu Görüntüleme'
    ],
    kontrol: [
        'Raflar Arası Transfer',
        'Fiziki Sayım & Raf Fark Düzeltme',
        'Raf Sorgulama & Uyuşmazlık Kontrolü',
        'Kritik Stok Görme & Tedarik Talebi Oluşturma',
        'Genel Ürün Kataloğu Görüntüleme'
    ],
    cikis: [
        'Stok Çıkış & Sevkiyat Yükleme (Peron-B)',
        'Genel Ürün Kataloğu Görüntüleme'
    ],
    ozel: ['Genel Ürün Kataloğu Görüntüleme']
};

const ROL_DEFAULT_UNVAN = {
    yonetici: 'Depo Müdürü / Yönetici',
    giris: 'Stok Giriş Personeli',
    kontrol: 'Stok Kontrol Personeli',
    cikis: 'Stok Çıkış Personeli',
    ozel: ''
};

function getDefaultAlanlarByRol(rolTipi) {
    return [...(ROL_DEFAULT_ALANLAR[rolTipi] || ROL_DEFAULT_ALANLAR.ozel)];
}

function inferRolTipiFromText(text) {
    const t = (text || '').toLowerCase();
    if (t.includes('yönetici') || t.includes('yonetici') || t.includes('müdür') || t.includes('mudur') || t.includes('admin')) return 'yonetici';
    if (t.includes('giriş') || t.includes('giris') || t.includes('mal kabul') || t.includes('peron-a')) return 'giris';
    if (t.includes('kontrol') || t.includes('sayım') || t.includes('sayim') || t.includes('transfer') || t.includes('raf')) return 'kontrol';
    if (t.includes('çıkış') || t.includes('cikis') || t.includes('sevkiyat') || t.includes('peron-b')) return 'cikis';
    return null;
}

function applyCheckboxesByRol(checkboxName, rolTipi) {
    const hedefAlanlar = getDefaultAlanlarByRol(rolTipi);
    document.querySelectorAll(`input[name="${checkboxName}"]`).forEach(cb => {
        cb.checked = hedefAlanlar.includes(cb.value);
    });
}

function onYeniPersonelRolChange() {
    const sel = document.getElementById('yeni-per-rol-tipi');
    const rolInput = document.getElementById('yeni-per-rol');
    if (!sel) return;
    const rolTipi = sel.value;
    if (rolInput && ROL_DEFAULT_UNVAN[rolTipi]) rolInput.value = ROL_DEFAULT_UNVAN[rolTipi];
    applyCheckboxesByRol('alan-chk', rolTipi);
}

function onYeniPersonelIsTanimiInput() {
    const rolInput = document.getElementById('yeni-per-rol');
    const sel = document.getElementById('yeni-per-rol-tipi');
    if (!rolInput) return;
    const inferred = inferRolTipiFromText(rolInput.value);
    if (inferred) {
        if (sel) sel.value = inferred;
        applyCheckboxesByRol('alan-chk', inferred);
    }
}

function onEditUserRolChange() {
    const sel = document.getElementById('edit-user-rol-tipi');
    const rolInput = document.getElementById('edit-user-rol');
    if (!sel) return;
    const rolTipi = sel.value;
    if (rolInput && ROL_DEFAULT_UNVAN[rolTipi]) rolInput.value = ROL_DEFAULT_UNVAN[rolTipi];
    applyCheckboxesByRol('edit-alan-chk', rolTipi);
}

function onEditUserIsTanimiInput() {
    const rolInput = document.getElementById('edit-user-rol');
    const sel = document.getElementById('edit-user-rol-tipi');
    if (!rolInput) return;
    const inferred = inferRolTipiFromText(rolInput.value);
    if (inferred) {
        if (sel) sel.value = inferred;
        applyCheckboxesByRol('edit-alan-chk', inferred);
    }
}

function openYeniPersonelModal() {
    const form = document.querySelector('#modal-personel form');
    if (form) form.reset();
    const sel = document.getElementById('yeni-per-rol-tipi');
    if (sel) sel.value = 'ozel';
    applyCheckboxesByRol('alan-chk', 'ozel');
    document.getElementById('modal-personel')?.classList.remove('hidden');
}

function closeYeniPersonelModal() {
    document.getElementById('modal-personel')?.classList.add('hidden');
    const chk = document.getElementById('chk-diger');
    if (chk) chk.checked = false;
    document.getElementById('diger-alan-input-wrap')?.classList.add('hidden');
    const digerInput = document.getElementById('yeni-per-diger-alan');
    if (digerInput) digerInput.value = '';
}

function toggleDigerAlan() {
    const chk = document.getElementById('chk-diger');
    const wrap = document.getElementById('diger-alan-input-wrap');
    if (chk?.checked) wrap?.classList.remove('hidden');
    else wrap?.classList.add('hidden');
}

async function handleYeniPersonel(event) {
    event.preventDefault();
    const ad = document.getElementById('yeni-per-ad').value.trim();
    const username = document.getElementById('yeni-per-username').value.trim().toLowerCase();
    const sifre = document.getElementById('yeni-per-sifre').value.trim();
    const rol = document.getElementById('yeni-per-rol').value.trim();
    const secilenSablon = document.getElementById('yeni-per-rol-tipi')?.value || 'ozel';

    let alanlar = [];
    document.querySelectorAll('input[name="alan-chk"]:checked').forEach(cb => {
        alanlar.push(cb.value);
    });

    if (document.getElementById('chk-diger')?.checked) {
        const digerMetin = document.getElementById('yeni-per-diger-alan')?.value.trim();
        if (digerMetin) alanlar.push(`Özel Alan: ${digerMetin}`);
    }

    let rolTipi = secilenSablon !== 'ozel' ? secilenSablon : (inferRolTipiFromText(rol) || 'ozel');
    if (rolTipi === 'ozel') {
        if (alanlar.some(a => a.includes('Personel Ekleme') || a.includes('Onay Masası') || a.includes('Tüm Sistem'))) rolTipi = 'yonetici';
        else if (alanlar.some(a => a.includes('Stok Girişi'))) rolTipi = 'giris';
        else if (alanlar.some(a => a.includes('Transfer') || a.includes('Sayım'))) rolTipi = 'kontrol';
        else if (alanlar.some(a => a.includes('Stok Çıkış'))) rolTipi = 'cikis';
    }

    if (alanlar.length === 0 || (alanlar.length === 1 && alanlar[0] === 'Genel Ürün Kataloğu Görüntüleme' && rolTipi !== 'ozel')) {
        alanlar = getDefaultAlanlarByRol(rolTipi);
    }

    if (alanlar.length === 0) {
        showToast('HATA: Lütfen personelin sorumlu olduğu en az 1 alan seçiniz!', 'error');
        return;
    }

    if (APP_STATE.personeller.some(p => p.username.toLowerCase() === username)) {
        showToast('HATA: Bu kullanıcı adı zaten kullanılıyor!', 'error');
        return;
    }

    const yeniId = Date.now();
    const yeniPersonel = { id: yeniId, ad, username, sifre, rol, alanlar, rolTipi };
    APP_STATE.personeller.push(yeniPersonel);
    saveState(APP_STATE);

    renderPersoneller();
    refreshAllUI(true);
    closeYeniPersonelModal();

    if (supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from('personeller')
                .insert([{ ad, username, sifre, rol, alanlar, rol_tipi: rolTipi }])
                .select();
            if (!error && data && data.length > 0) {
                const idx = APP_STATE.personeller.findIndex(p => p.id === yeniId);
                if (idx !== -1) {
                    APP_STATE.personeller[idx].id = data[0].id;
                    saveState(APP_STATE);
                }
            } else if (error) {
                showToast(`Bulut Kayıt Hatası (Supabase): ${error.message}`, 'error');
            }
        } catch (e) {
            showToast(`Bulut Bağlantı Hatası: ${e.message || e}`, 'error');
        }
    }

    showToast(`Personel Tanımlandı: ${ad} (${rol})`, 'success');
}

async function silPersonel(id) {
    const onay = window.confirm('Bu personeli silmek istediğinize emin misiniz?');
    if (!onay) return;

    APP_STATE.personeller = APP_STATE.personeller.filter(p => p.id !== id);
    saveState(APP_STATE);
    renderPersoneller();
    refreshAllUI(true);

    if (supabaseClient) {
        try {
            const { error } = await supabaseClient.from('personeller').delete().eq('id', id);
            if (error) {
                showToast(`Silme Hatası: ${error.message}`, 'error');
            } else {
                await syncFromSupabase(true);
            }
        } catch (e) {
            console.warn('Supabase bağlantı hatası:', e);
        }
    }
    showToast('Personel kaydı silindi ve diğer cihazlardan da kaldırıldı.', 'info');
}

function openEditUserModal(id) {
    const user = APP_STATE.personeller.find(p => p.id === id);
    if (!user) return;
    document.getElementById('edit-user-id').value = user.id;
    document.getElementById('edit-user-ad').value = user.ad;
    document.getElementById('edit-user-username').value = user.username;
    document.getElementById('edit-user-sifre').value = user.sifre;
    const rolInput = document.getElementById('edit-user-rol');
    if (rolInput) rolInput.value = user.rol;
    const rolTipiSelect = document.getElementById('edit-user-rol-tipi');
    if (rolTipiSelect) rolTipiSelect.value = user.rolTipi || 'ozel';

    const mevcutAlanlar = Array.isArray(user.alanlar) ? user.alanlar : [];
    document.querySelectorAll('input[name="edit-alan-chk"]').forEach(cb => {
        cb.checked = mevcutAlanlar.includes(cb.value);
    });

    document.getElementById('modal-edit-user')?.classList.remove('hidden');
}

function closeEditUserModal() {
    document.getElementById('modal-edit-user')?.classList.add('hidden');
}

async function handleSaveEditUser(event) {
    event.preventDefault();
    const id = parseInt(document.getElementById('edit-user-id').value);
    const newAd = document.getElementById('edit-user-ad').value.trim();
    const newUsername = document.getElementById('edit-user-username').value.trim().toLowerCase();
    const newSifre = document.getElementById('edit-user-sifre').value.trim();
    const newRol = document.getElementById('edit-user-rol').value.trim();
    const newRolTipi = document.getElementById('edit-user-rol-tipi').value;

    let newAlanlar = [];
    document.querySelectorAll('input[name="edit-alan-chk"]:checked').forEach(cb => {
        newAlanlar.push(cb.value);
    });
    if (newAlanlar.length === 0) {
        newAlanlar = getDefaultAlanlarByRol(newRolTipi);
    }

    const user = APP_STATE.personeller.find(p => p.id === id);
    if (!user) return;

    user.ad = newAd;
    user.username = newUsername;
    user.sifre = newSifre;
    user.rol = newRol;
    user.rolTipi = newRolTipi;
    user.alanlar = newAlanlar;

    saveState(APP_STATE);
    renderPersoneller();
    refreshAllUI(true);
    closeEditUserModal();

    if (supabaseClient) {
        try {
            const { error } = await supabaseClient
                .from('personeller')
                .update({
                    ad: newAd,
                    username: newUsername,
                    sifre: newSifre,
                    rol: newRol,
                    rol_tipi: newRolTipi,
                    alanlar: newAlanlar
                })
                .eq('id', id);
            if (error) {
                showToast(`Supabase Güncelleme Hatası: ${error.message}`, 'error');
            } else {
                await syncFromSupabase(true);
            }
        } catch (e) {
            console.warn('Personel güncelleme hatası:', e);
        }
    }

    showToast(`${user.ad} için görev ve sorumlu alanlar güncellendi!`, 'success');
}

// ==========================================
// 9. ANA ÜRÜN DROPDOWNLARI & GENEL ÜRÜN KATALOĞU
// ==========================================
function renderDropdowns(preserve = false) {
    const selects = [
        document.getElementById('giris-urun-select'),
        document.getElementById('transfer-urun-select'),
        document.getElementById('sayim-urun-select'),
        document.getElementById('cikis-urun-select'),
        document.getElementById('tedarik-ana-urun-select')
    ];

    const gruplar = getAnaUrunGruplari();
    const options = '<option value="">-- Ana Ürün Seçiniz --</option>' + gruplar.map(g => `
        <option value="${g.anaKod}">${g.anaKod} - ${g.urunAdi} (${g.bedenSayisi} Beden | Stok: ${g.toplamStok})</option>
    `).join('');

    selects.forEach(sel => {
        if (!sel) return;
        const prevVal = sel.value;

        if (preserve && document.activeElement === sel) return;

        if (sel._optionsHTML === options) {
            if (!preserve) sel.value = '';
            return;
        }

        sel.innerHTML = options;
        sel._optionsHTML = options;
        sel.value = (preserve && prevVal) ? prevVal : '';
    });
}

function renderKatalog(list = APP_STATE.urunler) {
    const tbody = document.getElementById('katalog-tablo-body');
    if (!tbody) return;
    if (document.activeElement && document.activeElement.id?.startsWith('min-stok-input-')) return;
    let filtered = [...list].sort((a, b) => a.id - b.id);
    if (aktifKategoriFiltre !== 'hepsi') {
        filtered = filtered.filter(u => u.kategori === aktifKategoriFiltre);
    }

    const sadeceKritik = document.getElementById('katalog-kritik-filtre')?.checked;
    if (sadeceKritik) {
        filtered = filtered.filter(u => u.mevcut_stok <= (u.kritik_stok ?? 0));
    }

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" class="p-8 text-center">
                    <div class="inline-flex flex-col items-center gap-1.5 text-rose-600 bg-rose-50 border border-rose-200 px-5 py-3 rounded-2xl">
                        <span class="font-bold text-sm">⚠️ Ürün bulunamadı</span>
                        <span class="text-xs text-slate-500">Aradığınız ürün adı, kodu veya beden ile eşleşen bir kayıt depo kataloğunda yer almıyor.</span>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    const isYonetici = currentUser?.rolTipi === 'yonetici';
    const canPlaceShelf = isYonetici || currentUser?.rolTipi === 'kontrol' || (currentUser?.alanlar || []).some(a => a.includes('Transfer'));

    tbody.innerHTML = filtered.map(u => {
        const minStok = u.kritik_stok ?? 0;
        const baseKod = getBaseUrunKodu(u);
        const isBosta = u.raf_konumu === 'BOŞTA';
        let durumBadge = '<span class="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">Yeterli</span>';
        if (u.mevcut_stok === 0) {
            durumBadge = '<span class="bg-rose-600 text-white px-2 py-0.5 rounded font-bold">Tükendi</span>';
        } else if (u.mevcut_stok <= minStok) {
            durumBadge = '<span class="bg-rose-600 text-white px-2.5 py-0.5 rounded-full font-bold animate-pulse shadow-sm">Kritik Stok</span>';
        } else if (u.mevcut_stok <= minStok * 1.5) {
            durumBadge = '<span class="bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-bold">Azalıyor</span>';
        }

        const rafCell = isBosta
            ? `<div class="flex items-center gap-1.5">
                   <span class="bg-orange-600 text-white px-2 py-0.5 rounded font-black text-[10px] animate-pulse">⚠️ BOŞTA</span>
                   ${canPlaceShelf ? `<button type="button" onclick="openRafYerlestirModal(${u.id})" class="bg-orange-100 hover:bg-orange-200 text-orange-800 px-1.5 py-0.5 rounded text-[10px] font-bold">Yerleştir</button>` : ''}
               </div>`
            : `<span class="font-mono font-bold text-orange-600">${u.raf_konumu}</span>`;

        const minStokCell = isYonetici
            ? `<div class="flex items-center gap-1">
                    <input type="number" id="min-stok-input-${u.id}" min="0" value="${minStok}" class="w-14 text-xs font-bold text-center border border-slate-300 rounded-lg px-1.5 py-1 bg-white outline-none focus:ring-2 focus:ring-indigo-500">
                    <button onclick="updateMinStok(${u.id})" title="Min. Stok Kaydet" class="bg-indigo-600 hover:bg-indigo-700 text-white px-2 py-1 rounded-lg text-[10px] font-bold">Kaydet</button>
               </div>`
            : `<span class="font-bold text-slate-600">${minStok}</span>`;

        return `
            <tr class="hover:bg-slate-50 border-b border-slate-100 ${isBosta ? 'bg-orange-50/40' : (u.mevcut_stok <= minStok ? 'bg-rose-50/30' : '')}">
                <td class="p-3 font-mono font-bold text-godeer-blue">${baseKod}</td>
                <td class="p-3 font-semibold text-slate-600">${u.kategori}</td>
                <td class="p-3 font-bold text-slate-800">${getBaseUrunAdi(u)}</td>
                <td class="p-3 text-slate-700 font-black">${u.beden}</td>
                <td class="p-3">${rafCell}</td>
                <td class="p-3 font-black text-sm text-slate-900">${u.mevcut_stok}</td>
                <td class="p-3">${minStokCell}</td>
                <td class="p-3">${durumBadge}</td>
                <td class="p-3">
                    <button onclick="tetikleSiparis('${baseKod}', ${u.id})" class="bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 rounded-lg text-xs font-semibold shadow-sm transition whitespace-nowrap">
                        Tedarik İste
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

async function updateMinStok(urunId) {
    if (currentUser?.rolTipi !== 'yonetici') {
        return showToast('YETKİ HATASI: Minimum stok seviyesini sadece Depo Müdürü / Yönetici değiştirebilir!', 'error');
    }
    const input = document.getElementById(`min-stok-input-${urunId}`);
    if (!input) return;
    const yeniMin = parseInt(input.value);
    if (isNaN(yeniMin) || yeniMin < 0) {
        return showToast('HATA: Minimum stok seviyesi negatif (-) olamaz!', 'error');
    }

    const u = APP_STATE.urunler.find(x => x.id === urunId);
    if (!u) return;

    u.kritik_stok = yeniMin;
    saveState(APP_STATE);
    refreshAllUI(true);

    if (supabaseClient) {
        try {
            const { error } = await supabaseClient
                .from('urunler')
                .update({ kritik_stok: yeniMin })
                .eq('id', urunId);
            if (error) console.warn('Min stok Supabase güncelleme hatası:', error.message);
        } catch (e) {}
    }

    showToast(`${getBaseUrunKodu(u)} (${u.beden}) için minimum stok seviyesi ${yeniMin} olarak güncellendi.`, 'success');
}

function filterKatalog(kategori, btnEl = null) {
    aktifKategoriFiltre = kategori;
    document.querySelectorAll('.kat-btn').forEach(b => {
        b.classList.remove('bg-white', 'shadow-sm', 'text-slate-800');
        b.classList.add('text-slate-600');
    });
    const activeBtn = btnEl || document.querySelector(`.kat-btn[data-kat="${kategori}"]`);
    if (activeBtn) {
        activeBtn.classList.add('bg-white', 'shadow-sm', 'text-slate-800');
        activeBtn.classList.remove('text-slate-600');
    }
    searchKatalog();
}

function searchKatalog() {
    const q = (document.getElementById('katalog-arama-input')?.value || '').trim().toLowerCase();
    if (!q) {
        renderKatalog(APP_STATE.urunler);
        return;
    }
    const filtered = APP_STATE.urunler.filter(u =>
        u.urun_adi.toLowerCase().includes(q) ||
        getBaseUrunKodu(u).toLowerCase().includes(q) ||
        (u.beden || '').toLowerCase().includes(q) ||
        u.raf_konumu.toLowerCase().includes(q) ||
        u.kategori.toLowerCase().includes(q)
    );
    renderKatalog(filtered);
}

// ==========================================
// 10. BİLDİRİM / TOAST MESAJLARI
// ==========================================
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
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
    window.lucide?.createIcons();

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// ==========================================
// 11. ÜRÜN LİSTESİ SEÇİM KORUMASI
// ==========================================
(function installUrunSelectGuard() {
    const IDS = ['giris-urun-select', 'transfer-urun-select', 'sayim-urun-select', 'cikis-urun-select'];
    const userValues = {};

    window.clearUrunSelectGuard = () => IDS.forEach(id => { userValues[id] = ''; });
    window.clearUrunSelectGuard();

    document.addEventListener('change', (e) => {
        const id = e.target && e.target.id;
        if (IDS.includes(id)) userValues[id] = e.target.value;
    }, true);

    document.addEventListener('reset', (e) => {
        IDS.forEach(id => {
            const sel = document.getElementById(id);
            if (sel && e.target && e.target.contains && e.target.contains(sel)) userValues[id] = '';
        });
    }, true);

    setInterval(() => {
        IDS.forEach(id => {
            const sel = document.getElementById(id);
            const saved = userValues[id];
            if (!sel || !saved || sel.value !== '') return;
            if (![...sel.options].some(o => o.value === saved)) return;
            sel.value = saved;
        });
    }, 250);
})();

// ==========================================
// 12. YENİ ÜRÜN TANIMLAMA ("+ Yeni Ürün Tanımla" butonu)
// ==========================================
(function installYeniUrunModulu() {
    const KATEGORI_ONEK = { 'Kadın': 'W', 'Erkek': 'M', 'Çocuk': 'K', 'Bebek': 'B' };
    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const KAYDET_YAZI = 'Yeni Ürünü Tanımla &amp; Stoğa Al';

    function injectStyle() {
        if ($('yu-style')) return;
        const st = document.createElement('style');
        st.id = 'yu-style';
        st.textContent = `
#yu-modal{position:fixed;inset:0;z-index:90;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(15,23,42,.6)}
#yu-modal.yu-open{display:flex}
#yu-modal .yu-card{background:#fff;width:100%;max-width:540px;max-height:92vh;overflow:auto;border-radius:18px;box-shadow:0 20px 50px rgba(0,0,0,.35);padding:20px;color:#0f172a;box-sizing:border-box}
#yu-modal .yu-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}
#yu-modal .yu-title{font-size:16px;font-weight:800}
#yu-modal .yu-sub{font-size:12px;color:#64748b;margin-bottom:14px}
#yu-modal .yu-x{border:0;background:#f1f5f9;border-radius:8px;width:30px;height:30px;font-size:18px;line-height:1;cursor:pointer;color:#475569}
#yu-modal .yu-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#yu-modal .yu-full{grid-column:1 / -1}
#yu-modal .yu-f label{display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:3px}
#yu-modal .yu-f input,#yu-modal .yu-f select{width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:10px;padding:8px 10px;font-size:13px;background:#fff;outline:none;color:#0f172a}
#yu-modal .yu-f input:focus,#yu-modal .yu-f select:focus{border-color:#f97316;box-shadow:0 0 0 3px rgba(249,115,22,.2)}
#yu-modal .yu-up{text-transform:uppercase}
#yu-modal .yu-hint{font-size:10px;color:#94a3b8;margin-top:2px}
#yu-modal .yu-err{display:none;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font-size:12px;font-weight:600;padding:8px 10px;border-radius:10px;margin-top:10px}
#yu-modal .yu-err.yu-show{display:block}
#yu-modal .yu-actions{display:flex;gap:8px;margin-top:14px}
#yu-modal .yu-btn{border:0;border-radius:10px;padding:10px 14px;font-size:13px;font-weight:700;cursor:pointer}
#yu-modal .yu-cancel{background:#e2e8f0;color:#334155}
#yu-modal .yu-save{flex:1;background:#ea580c;color:#fff}
#yu-modal .yu-save:disabled{opacity:.6;cursor:wait}
@media (max-width:480px){#yu-modal .yu-grid{grid-template-columns:1fr}}
`;
        document.head.appendChild(st);
    }

    function buildModal() {
        let m = $('yu-modal');
        if (m) return m;
        injectStyle();
        m = document.createElement('div');
        m.id = 'yu-modal';
        m.innerHTML = `
<div class="yu-card" role="dialog" aria-modal="true" aria-labelledby="yu-title">
  <div class="yu-head">
    <div class="yu-title" id="yu-title">Yeni Ürün / Beden Varyantı Tanımla</div>
    <button type="button" class="yu-x" id="yu-close" aria-label="Kapat">&times;</button>
  </div>
  <div class="yu-sub">Ana ürün kodunu (bedensiz) ve bedeni ayrı girerek yeni ürün veya mevcut ürüne yeni beden tanımlayın.</div>
  <form id="yu-form" novalidate autocomplete="off">
    <div class="yu-grid">
      <div class="yu-f">
        <label for="yu-kategori">Kategori *</label>
        <select id="yu-kategori">
          <option value="Kadın">Kadın</option>
          <option value="Erkek">Erkek</option>
          <option value="Çocuk">Çocuk</option>
          <option value="Bebek">Bebek</option>
        </select>
      </div>
      <div class="yu-f">
        <label for="yu-kod">Ana Ürün Kodu (Bedensiz) *</label>
        <input id="yu-kod" class="yu-up" placeholder="Örn: W-COAT-BLK">
        <div class="yu-hint">Format: CİNSİYET-KATEGORİ-RENK (Beden eklemeyin)</div>
      </div>
      <div class="yu-f yu-full">
        <label for="yu-ad">Ürün Adı *</label>
        <input id="yu-ad" placeholder="Örn: Siyah Deri Şişme Mont">
      </div>
      <div class="yu-f">
        <label for="yu-alt">Alt Kategori</label>
        <input id="yu-alt" list="yu-alt-list" placeholder="Örn: Mont | Ceket">
        <datalist id="yu-alt-list"></datalist>
      </div>
      <div class="yu-f">
        <label for="yu-renk">Renk *</label>
        <input id="yu-renk" placeholder="Örn: Siyah">
      </div>
      <div class="yu-f">
        <label for="yu-beden">Beden (Tekil Varyant) *</label>
        <input id="yu-beden" class="yu-up" placeholder="Örn: M, XL, 5-6Y, 3-6M">
      </div>
      <div class="yu-f">
        <label for="yu-raf">Raf Ataması *</label>
        <input id="yu-raf" class="yu-up" list="yu-raf-list" placeholder="Örn: A-01-01">
        <datalist id="yu-raf-list"></datalist>
        <div class="yu-hint">Boş bir raf yazın (dolu raflar seçilemez)</div>
      </div>
      <div class="yu-f">
        <label for="yu-min">Min. Stok Eşiği *</label>
        <input id="yu-min" type="number" min="0" step="1" value="6">
      </div>
      <div class="yu-f">
        <label for="yu-miktar">İlk Kabul Miktarı (Adet) *</label>
        <input id="yu-miktar" type="number" min="1" step="1" placeholder="Örn: 20">
      </div>
      <div class="yu-f yu-full">
        <label for="yu-kaynak">Malın Nereden Geldiği (Tedarikçi / Kaynak) *</label>
        <input id="yu-kaynak" placeholder="Örn: Merkez Fabrika">
      </div>
    </div>
    <div class="yu-err" id="yu-err"></div>
    <div class="yu-actions">
      <button type="button" class="yu-btn yu-cancel" id="yu-cancel">İptal</button>
      <button type="submit" class="yu-btn yu-save" id="yu-save">${KAYDET_YAZI}</button>
    </div>
  </form>
</div>`;
        document.body.appendChild(m);

        $('yu-close').addEventListener('click', closeModal);
        $('yu-cancel').addEventListener('click', closeModal);
        m.addEventListener('mousedown', (e) => { if (e.target === m) closeModal(); });
        $('yu-form').addEventListener('submit', handleSubmit);
        $('yu-kategori').addEventListener('change', () => { applyPrefix(); validateLive(); });
        ['yu-kod', 'yu-ad', 'yu-beden', 'yu-renk', 'yu-raf'].forEach(id => {
            $(id).addEventListener('input', validateLive);
        });
        return m;
    }

    function setErr(msg) {
        const el = $('yu-err');
        if (!el) return;
        el.textContent = msg || '';
        el.classList.toggle('yu-show', !!msg);
    }

    const norm = (s) => String(s || '').trim().toLocaleLowerCase('tr');

    function findDuplicate(kod, ad, beden) {
        const urunler = APP_STATE.urunler || [];
        return urunler.find(u =>
            (kod && beden && !/^[WMKB]-?$/.test(kod) && getBaseUrunKodu(u) === kod && norm(u.beden) === norm(beden)) ||
            (ad && beden && norm(getBaseUrunAdi(u)) === norm(ad) && norm(u.beden) === norm(beden))
        );
    }

    function findRafOwner(raf) {
        return (APP_STATE.urunler || []).find(u => String(u.raf_konumu || '').trim().toUpperCase() === raf);
    }

    function validateLive() {
        const beden = $('yu-beden').value.trim().toUpperCase();
        const rawKod = $('yu-kod').value.trim().toUpperCase().replace(/\s+/g, '');
        const kod = getBaseUrunKodu({ urun_kodu: rawKod, beden });
        const ad = $('yu-ad').value.trim();
        const raf = $('yu-raf').value.trim().toUpperCase();
        const save = $('yu-save');
        let msg = '';

        const dup = findDuplicate(kod, ad, beden);
        if (dup) {
            msg = `⚠️ Bu ürün ve beden depoda zaten kayıtlı: ${getBaseUrunKodu(dup)} (${dup.beden}) - ${getBaseUrunAdi(dup)} (Raf: ${dup.raf_konumu}). Mevcut bedene stok eklemek için Stok Giriş formunu kullanın.`;
        } else if (raf) {
            const sahip = findRafOwner(raf);
            if (sahip) msg = `⚠️ ${raf} rafı dolu: ${getBaseUrunKodu(sahip)} (${sahip.beden}) - ${getBaseUrunAdi(sahip)}. Lütfen boş bir raf yazın.`;
        }
        setErr(msg);
        if (save) save.disabled = !!msg;
        return !msg;
    }

    function applyPrefix() {
        const kod = $('yu-kod');
        const onek = (KATEGORI_ONEK[$('yu-kategori').value] || '') + '-';
        if (!kod.value || /^[WMKB]-?$/i.test(kod.value)) kod.value = onek;
    }

    function fillLists() {
        const urunler = (typeof APP_STATE !== 'undefined' && APP_STATE.urunler) || [];
        const uniq = (arr) => [...new Set(arr.filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'tr'));
        const opt = (v) => `<option value="${esc(v)}"></option>`;
        $('yu-raf-list').innerHTML = '';
        $('yu-alt-list').innerHTML = uniq(urunler.map(u => u.alt_kategori)).map(opt).join('');
    }

    function openModal() {
        const m = buildModal();
        $('yu-form').reset();
        $('yu-min').value = 6;
        setErr('');
        $('yu-save').disabled = false;
        fillLists();
        applyPrefix();
        m.classList.add('yu-open');
        setTimeout(() => { $('yu-kod').focus(); }, 50);
    }

    function closeModal() {
        const m = $('yu-modal');
        if (m) m.classList.remove('yu-open');
    }

    function nextId() {
        return (APP_STATE.urunler || []).reduce((mx, u) => Math.max(mx, Number(u.id) || 0), 0) + 1;
    }

    async function insertUrun(u) {
        const base = {
            urun_kodu: u.urun_kodu, urun_adi: u.urun_adi, kategori: u.kategori,
            alt_kategori: u.alt_kategori, renk: u.renk, beden: u.beden,
            raf_konumu: u.raf_konumu, mevcut_stok: u.mevcut_stok, kritik_stok: u.kritik_stok
        };
        const without = (obj, keys) => Object.fromEntries(Object.entries(obj).filter(([k]) => !keys.includes(k)));
        const variants = [base, without(base, ['alt_kategori']), without(base, ['alt_kategori', 'renk'])];
        let lastError = null;
        for (const payload of variants) {
            let res = await supabaseClient.from('urunler').insert([payload]).select();
            if (res.error && /null value in column "id"/i.test(res.error.message || '')) {
                res = await supabaseClient.from('urunler').insert([Object.assign({ id: u.id }, payload)]).select();
            }
            if (!res.error) return { row: (Array.isArray(res.data) && res.data[0]) || null };
            lastError = res.error;
            const txt = `${lastError.message || ''} ${lastError.code || ''}`;
            if (!/column|schema cache|PGRST204|42703/i.test(txt)) break;
        }
        return { error: lastError };
    }

    async function handleSubmit(e) {
        e.preventDefault();
        const btn = $('yu-save');
        if (btn.disabled) return;
        setErr('');

        const kategori = $('yu-kategori').value;
        const beden = $('yu-beden').value.trim().toUpperCase();
        const rawKod = $('yu-kod').value.trim().toUpperCase().replace(/\s+/g, '');
        const kod = getBaseUrunKodu({ urun_kodu: rawKod, beden });
        const ad = $('yu-ad').value.trim();
        const alt = $('yu-alt').value.trim();
        const renk = $('yu-renk').value.trim();
        const raf = $('yu-raf').value.trim().toUpperCase();
        const minStok = parseInt($('yu-min').value, 10);
        const miktar = parseInt($('yu-miktar').value, 10);
        const kaynak = $('yu-kaynak').value.trim();

        if (!kod || /^[WMKB]-?$/.test(kod)) return setErr('Ana ürün kodunu giriniz (Örn: W-COAT-BLK).');
        if (!ad) return setErr('Ürün adını giriniz.');
        if (!renk) return setErr('Rengi giriniz.');
        if (!beden) return setErr('Bedeni giriniz.');
        if (!raf) return setErr('Ürünün atanacağı raf konumunu giriniz (Örn: A-01-01).');
        if (isNaN(minStok) || minStok < 0) return setErr('Min. stok eşiği 0 veya daha büyük olmalıdır.');
        if (isNaN(miktar) || miktar < 1) return setErr('İlk kabul miktarı en az 1 olmalıdır.');
        if (!kaynak) return setErr('Malın nereden geldiğini (Tedarikçi / Kaynak) giriniz.');

        if (!validateLive()) return;

        btn.disabled = true;
        btn.textContent = 'Kaydediliyor...';
        try {
            const personelAd = (typeof currentUser !== 'undefined' && currentUser) ? `${currentUser.ad} (${currentUser.rol})` : 'Mal Kabul Personeli';
            let yeni = {
                id: nextId(), urun_kodu: kod, urun_adi: ad, kategori,
                alt_kategori: alt || 'Diğer', renk, beden, raf_konumu: raf,
                mevcut_stok: miktar, kritik_stok: minStok
            };

            if (supabaseClient) {
                const res = await insertUrun(yeni);
                if (res.error) {
                    const msg = res.error.message || String(res.error);
                    const ipucu = /row-level security|permission denied|42501/i.test(`${msg} ${res.error.code || ''}`)
                        ? ' (Supabase\'de "urunler" tablosu için INSERT izni / RLS policy gerekiyor.)' : '';
                    return setErr(`Ürün buluta kaydedilemedi: ${msg}${ipucu}`);
                }
                if (res.row) yeni = Object.assign({}, yeni, res.row);

                const hr = await supabaseClient.from('stok_hareketleri').insert([{
                    urun_id: yeni.id,
                    islem_turu: 'GIRIS',
                    miktar: miktar,
                    kaynak_tedarikci: kaynak,
                    hedef_raf: raf,
                    personel: personelAd
                }]);
                if (hr && hr.error) console.warn('Yeni ürün giriş hareketi kaydedilemedi:', hr.error.message);
            }

            if (!APP_STATE.urunler.some(x => x.id === yeni.id)) APP_STATE.urunler.push(yeni);
            APP_STATE.girisHareketleri.unshift({
                saat: formatTarihSaat(),
                urunKodu: kod,
                urunAdi: formatUrunAdiWithBeden(yeni),
                miktar,
                raf,
                tedarikci: kaynak,
                personel: personelAd
            });
            saveState(APP_STATE);
            closeModal();
            refreshAllUI(true);
            showToast(`Yeni ürün tanımlandı: ${kod} (${beden}) - ${ad} (${miktar} adet -> ${raf} rafına alındı)`, 'success');
        } catch (err) {
            setErr(`İşlem hatası: ${err && err.message ? err.message : err}`);
        } finally {
            btn.disabled = false;
            btn.innerHTML = KAYDET_YAZI;
        }
    }

    document.addEventListener('click', (e) => {
        const el = e.target && e.target.closest ? e.target.closest('button, a, [onclick], [role="button"]') : null;
        if (!el || el.closest('#yu-modal')) return;
        const txt = (el.textContent || '').replace(/\s+/g, ' ').trim().toLocaleLowerCase('tr');
        if (txt.includes('yeni ürün tanımla')) {
            e.preventDefault();
            e.stopPropagation();
            openModal();
        }
    }, true);

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && $('yu-modal') && $('yu-modal').classList.contains('yu-open')) closeModal();
    });

    window.openYeniUrunModal = openModal;
    window.closeYeniUrunModal = closeModal;
})();
