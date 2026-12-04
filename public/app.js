/**
 * GODEER Depo ve Stok Yönetim Sistemi (WMS) - CENG 409
 * Güvenli Sunucu Taraflı Mimari (Vercel Serverless API + HttpOnly Oturum + RBAC + XSS/CSRF Koruması)
 *
 * NOT: Bu istemci dosyasında hiçbir veritabanı anahtarı, şifre veya statik veri seti bulunmaz.
 * Tüm veriler ve yetkili ekran şablonları yalnızca doğrulanan oturum sonrasında sunucudan (/api/*) alınır.
 */

// ==========================================
// 1. GÜVENLİK YARDIMCILARI (XSS KAÇIŞI & GÜVENLİ API İSTEMCİSİ)
// ==========================================
function escapeHtml(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeJsAttr(value) {
    return escapeHtml(
        String(value == null ? '' : value)
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'")
            .replace(/\r/g, '')
            .replace(/\n/g, ' ')
    );
}

let isHandlingUnauthorized = false;

async function apiFetch(path, { method = 'GET', body = undefined, suppressAuthRedirect = false } = {}) {
    const headers = {
        'X-Requested-With': 'GODEER-WMS',
        Accept: 'application/json'
    };
    const options = {
        method,
        credentials: 'same-origin',
        cache: 'no-store',
        headers
    };
    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
    }

    const res = await fetch(path, options);
    let data = {};
    try {
        data = await res.json();
    } catch {
        data = {};
    }

    if (res.status === 401 && !suppressAuthRedirect) {
        if (!isHandlingUnauthorized && currentUser) {
            isHandlingUnauthorized = true;
            clearProtectedSessionUI();
            showToast('Oturumunuz sona erdi. Lütfen tekrar giriş yapın.', 'warning');
            setTimeout(() => { isHandlingUnauthorized = false; }, 1000);
        }
        const err = new Error(data.error || 'Oturum gerekli.');
        err.status = 401;
        err.data = data;
        throw err;
    }

    if (!res.ok) {
        const err = new Error(data.error || `Sunucu isteği başarısız (HTTP ${res.status})`);
        err.status = res.status;
        err.data = data;
        throw err;
    }

    return data;
}

// ==========================================
// 2. BELLEK İÇİ DURUM (LocalStorage/SessionStorage KULLANILMAZ)
// ==========================================
function createEmptyState() {
    return {
        urunler: [],
        personeller: [],
        girisHareketleri: [],
        cikisHareketleri: [],
        sayimHareketleri: [],
        transferHareketleri: [],
        onayTalepleri: []
    };
}

let APP_STATE = createEmptyState();
let currentUser = null;
let currentAllowedViews = [];
let currentActiveView = null;
let aktifKategoriFiltre = 'hepsi';
let isSyncing = false;
let syncTimerHandle = null;

let girisSepeti = [];
let cikisSepeti = [];
let transferSecimi = [];
let sayimSecimi = [];

// ==========================================
// 3. ÜRÜN KODU, BEDEN & TARİH YARDIMCILARI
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
        id: Number(u.id),
        mevcut_stok: Number(u.mevcut_stok) || 0,
        kritik_stok: Number(u.kritik_stok ?? 0) || 0,
        urun_kodu: getBaseUrunKodu(u)
    }));
}

function compareBeden(a, b) {
    const ba = String(typeof a === 'string' ? a : (a?.beden || '')).trim().toUpperCase();
    const bb = String(typeof b === 'string' ? b : (b?.beden || '')).trim().toUpperCase();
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

function formatTarihSaat(dateObj = new Date()) {
    const d = new Date(dateObj);
    if (isNaN(d.getTime())) return '-';
    const gun = String(d.getDate()).padStart(2, '0');
    const ay = String(d.getMonth() + 1).padStart(2, '0');
    const yil = d.getFullYear();
    const saat = String(d.getHours()).padStart(2, '0');
    const dakika = String(d.getMinutes()).padStart(2, '0');
    return `${gun}.${ay}.${yil} ${saat}:${dakika}`;
}

// Talep başlığını ayrıştır: "Fabrika Tedarik (Açan Kişi): Not | Giriş Tamamlandı: Yapan Kişi"
function parseTalepBaslik(baslik) {
    const parcalar = String(baslik || '').split(' | ');
    const ana = parcalar[0] || '';
    const m = ana.match(/^(.*?)\s*\(([^)]+)\):\s*(.*)$/);
    let acan = '';
    let aciklama = ana;
    if (m) {
        acan = m[2].trim();
        aciklama = m[3].trim();
    }
    let yapan = '';
    let yapanEtiket = '';
    parcalar.slice(1).forEach(p => {
        const i = p.indexOf(':');
        if (i > 0) {
            yapanEtiket = p.slice(0, i).trim();
            yapan = p.slice(i + 1).trim();
        }
    });
    return { acan, aciklama, yapan, yapanEtiket };
}

function gunBasligi(ts) {
    const d = new Date(ts);
    if (!ts || isNaN(d.getTime())) return 'Tarih yok';
    const baslangic = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const fark = Math.round((baslangic(new Date()) - baslangic(d)) / 86400000);
    const tam = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
    if (fark === 0) return `Bugün (${tam})`;
    if (fark === 1) return `Dün (${tam})`;
    return tam;
}

// ==========================================
// 4. SUNUCUDAN CANLI VERİ SENKRONİZASYONU (YALNIZCA OTURUM AÇIKKEN)
// ==========================================
async function syncFromServer(forceRender = false) {
    if (!currentUser || isSyncing) return;
    isSyncing = true;
    try {
        const res = await apiFetch('/api/sync');
        if (!currentUser) return;

        if (res.user) {
            currentUser = res.user;
            const nameEl = document.getElementById('header-user-name');
            const roleEl = document.getElementById('header-user-role');
            const avatarEl = document.getElementById('header-user-avatar');
            if (nameEl) nameEl.textContent = currentUser.ad;
            if (roleEl) roleEl.textContent = currentUser.rol;
            if (avatarEl) avatarEl.textContent = (currentUser.ad || '-').charAt(0).toUpperCase();
        }

        APP_STATE.urunler = normalizeUrunListesi(res.urunler);
        APP_STATE.personeller = Array.isArray(res.personeller) ? res.personeller : [];

        const urunMap = new Map(APP_STATE.urunler.map(u => [u.id, u]));
        const girisler = [];
        const cikislar = [];
        const sayimlar = [];
        const transferler = [];

        (res.hareketler || []).forEach(h => {
            const u = urunMap.get(Number(h.urun_id));
            const kod = u ? getBaseUrunKodu(u) : `#${h.urun_id}`;
            const ad = u ? formatUrunAdiWithBeden(u) : 'Ürün';
            const zaman = formatTarihSaat(h.created_at || new Date());

            if (h.islem_turu === 'GIRIS') {
                girisler.push({
                    saat: zaman,
                    ts: new Date(h.created_at || Date.now()).getTime(),
                    urunKodu: kod,
                    urunAdi: ad,
                    miktar: Number(h.miktar) || 0,
                    raf: h.hedef_raf || '-',
                    tedarikci: h.kaynak_tedarikci || '-',
                    personel: h.personel || 'Sistem'
                });
            } else if (h.islem_turu === 'CIKIS') {
                cikislar.push({
                    saat: zaman,
                    urunKodu: kod,
                    urunAdi: ad,
                    miktar: Number(h.miktar) || 0,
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
                    fark: Number(h.miktar) || 0,
                    gerekce: h.aciklama || 'Sayım Düzeltme',
                    personel: h.personel || 'Sistem'
                });
            } else if (h.islem_turu === 'TRANSFER') {
                transferler.push({
                    saat: zaman,
                    urun: ad,
                    kaynak: h.aciklama || '-',
                    hedef: h.hedef_raf || '-',
                    adet: Number(h.miktar) || 0,
                    personel: h.personel || 'Sistem'
                });
            }
        });

        APP_STATE.girisHareketleri = girisler;
        APP_STATE.cikisHareketleri = cikislar;
        APP_STATE.sayimHareketleri = sayimlar;
        APP_STATE.transferHareketleri = transferler;

        APP_STATE.onayTalepleri = (res.onayTalepleri || [])
            .filter(t => !isLegacyOrOrphanTalepClient(t))
            .map(t => ({
                id: Number(t.id),
                tip: t.tip,
                baslik: t.baslik,
                urun: t.urun,
                miktar: Number(t.miktar) || 0,
                durum: t.durum,
                tarih: formatTarihSaat(t.created_at || new Date()),
                islemTarihi: t.islem_tarihi ? formatTarihSaat(t.islem_tarihi) : null,
                sortTs: new Date(t.islem_tarihi || t.created_at || 0).getTime() || 0
            }));

        if (currentUser) refreshAllUI(!forceRender ? true : true);
    } catch (e) {
        if (e.status !== 401) {
            console.warn('Canlı senkronizasyon hatası:', e.message || e);
        }
    } finally {
        isSyncing = false;
    }
}

function startAuthenticatedPolling() {
    stopAuthenticatedPolling();
    syncTimerHandle = setInterval(() => {
        if (currentUser && !document.hidden) syncFromServer(false);
    }, 4000);
}

function stopAuthenticatedPolling() {
    if (syncTimerHandle) {
        clearInterval(syncTimerHandle);
        syncTimerHandle = null;
    }
}

// ==========================================
// 5. GİRİŞ / ÇIKIŞ, KORUMALI HTML YÜKLEME VE NAVİGASYON
// ==========================================
function wipeLegacyBrowserStorage() {
    try {
        localStorage.removeItem('godeer_wms_state');
        localStorage.removeItem('godeer_sim_enabled');
        localStorage.removeItem('godeer_next_sim_time');
        sessionStorage.removeItem('godeer_active_user');
    } catch {}
}

document.addEventListener('DOMContentLoaded', async () => {
    wipeLegacyBrowserStorage();
    window.lucide?.createIcons();

    window.addEventListener('focus', () => {
        if (currentUser && !document.hidden) syncFromServer(true);
    });
    document.addEventListener('visibilitychange', () => {
        if (currentUser && !document.hidden) syncFromServer(true);
    });

    try {
        const status = await apiFetch('/api/auth', { suppressAuthRedirect: true });
        const demoWrap = document.getElementById('demo-login-section');
        if (demoWrap) {
            demoWrap.classList.toggle('hidden', status.demoEnabled === false);
        }
        if (status.authenticated && status.user) {
            await loadProtectedShellAndStart(status.user);
            return;
        }
    } catch (err) {
        console.warn('Oturum kontrol hatası:', err.message || err);
    }

    showLoginScreen();
});

function showLoginScreen() {
    document.getElementById('login-screen')?.classList.remove('hidden');
    window.lucide?.createIcons();
}

function clearProtectedSessionUI() {
    stopAuthenticatedPolling();
    stopSimulasyonTimer();
    currentUser = null;
    currentAllowedViews = [];
    currentActiveView = null;
    APP_STATE = createEmptyState();
    girisSepeti = [];
    cikisSepeti = [];
    transferSecimi = [];
    sayimSecimi = [];
    aktifKategoriFiltre = 'hepsi';
    window.clearUrunSelectGuard?.();

    const root = document.getElementById('protected-app-root');
    if (root) root.innerHTML = '';

    const yuModal = document.getElementById('yu-modal');
    if (yuModal) yuModal.remove();

    showLoginScreen();
}

function setLoginBusy(busy) {
    const submitBtn = document.getElementById('btn-login-submit');
    if (submitBtn) submitBtn.disabled = busy;
    document.querySelectorAll('.demo-login-btn').forEach(b => { b.disabled = busy; });
}

async function handleLogin(event) {
    if (event) event.preventDefault();
    const uEl = document.getElementById('login-username');
    const pEl = document.getElementById('login-password');
    const username = (uEl?.value || '').trim().toLowerCase();
    const password = (pEl?.value || '');

    if (!username || !password) {
        return showToast('HATA: Kullanıcı adı ve şifre boş bırakılamaz!', 'error');
    }

    setLoginBusy(true);
    try {
        const res = await apiFetch('/api/auth', {
            method: 'POST',
            body: { action: 'login', username, password },
            suppressAuthRedirect: true
        });
        if (uEl) uEl.value = '';
        if (pEl) pEl.value = '';
        await loadProtectedShellAndStart(res.user);
        showToast(`Giriş Yapıldı: ${res.user.ad}`, 'success');
    } catch (err) {
        showToast(`HATA: ${err.message || 'Giriş başarısız!'}`, 'error');
    } finally {
        setLoginBusy(false);
    }
}

async function quickDemoLogin(role) {
    setLoginBusy(true);
    try {
        const res = await apiFetch('/api/auth', {
            method: 'POST',
            body: { action: 'demo-login', role },
            suppressAuthRedirect: true
        });
        await loadProtectedShellAndStart(res.user);
        showToast(`Giriş Yapıldı: ${res.user.ad}`, 'success');
    } catch (err) {
        showToast(`HATA: ${err.message || 'Hızlı giriş yapılamadı!'}`, 'error');
    } finally {
        setLoginBusy(false);
    }
}

async function loadProtectedShellAndStart(user) {
    const shell = await apiFetch('/api/shell');
    const root = document.getElementById('protected-app-root');
    if (root) {
        root.innerHTML = shell.html || '';
    }
    currentUser = shell.user || user;
    currentAllowedViews = Array.isArray(shell.allowedViews) ? shell.allowedViews : ['giris'];
    startAppWithUser(currentUser);
    await syncFromServer(true);
    startAuthenticatedPolling();
    initYapayTalepSimulasyonu();
}

function resetAllUserSessionUI() {
    window.clearUrunSelectGuard?.();

    girisSepeti = [];
    cikisSepeti = [];
    transferSecimi = [];
    sayimSecimi = [];
    if (typeof aktifBedenModalMode !== 'undefined') aktifBedenModalMode = null;
    if (typeof aktifBedenModalAnaKod !== 'undefined') aktifBedenModalAnaKod = '';

    document.querySelectorAll('#protected-app-root form').forEach(f => {
        try { f.reset(); } catch {}
    });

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

    [
        'giris-log-arama', 'giris-log-tarih', 'giris-log-depo', 'raf-filtre-input', 'min-stok-arama-input',
        'giris-kaynak-tedarikci', 'transfer-hedef-raf', 'sayim-aciklama',
        'giris-urun-select', 'transfer-urun-select', 'sayim-urun-select', 'cikis-urun-select', 'tedarik-ana-urun-select'
    ].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    ['raf-sadece-bosta-filtre', 'min-stok-kritik-filtre'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.checked = false;
    });

    if (document.getElementById('kontrol-tab-transfer')) {
        switchKontrolTab('transfer');
    }

    ['modal-beden-secim', 'modal-urun-sil', 'modal-personel', 'modal-edit-user', 'modal-reset-password', 'modal-tedarik', 'modal-raf-yerlestir'].forEach(id => {
        document.getElementById(id)?.classList.add('hidden');
    });
    document.getElementById('yu-modal')?.classList.remove('yu-open');

    renderGirisSepeti();
    renderCikisSepeti();
    renderTransferSecimOzeti();
    renderSayimSecimOzeti();
    window.refreshSearchableUrunDropdowns?.(true);
    window.scrollTo(0, 0);
}

async function handleLogout() {
    try {
        await apiFetch('/api/auth', {
            method: 'POST',
            body: { action: 'logout' },
            suppressAuthRedirect: true
        });
    } catch {}
    clearProtectedSessionUI();
    showToast('Güvenli çıkış yapıldı.', 'info');
}

function startAppWithUser(user) {
    resetAllUserSessionUI();
    document.getElementById('login-screen')?.classList.add('hidden');
    const nameEl = document.getElementById('header-user-name');
    const roleEl = document.getElementById('header-user-role');
    const avatarEl = document.getElementById('header-user-avatar');
    if (nameEl) nameEl.textContent = user.ad;
    if (roleEl) roleEl.textContent = user.rol;
    if (avatarEl) avatarEl.textContent = (user.ad || '-').charAt(0).toUpperCase();
    buildNavigation(user);
    refreshAllUI(false);
}

function buildNavigation(user) {
    const nav = document.getElementById('nav-role-switcher');
    if (!nav) return;

    const meta = {
        yonetici: { label: user.rolTipi === 'yonetici' ? 'Yönetim Paneli' : 'Yönetim', icon: 'shield-check' },
        giris: { label: 'Stok Giriş', icon: 'package-plus' },
        kontrol: { label: 'Stok Kontrol', icon: 'clipboard-check' },
        cikis: { label: 'Stok Çıkış', icon: 'truck' }
    };

    const items = (currentAllowedViews.length ? currentAllowedViews : ['giris'])
        .filter(id => meta[id] && document.getElementById(`view-${id}`))
        .map(id => ({ id, ...meta[id] }));

    if (!items.length) return;

    nav.innerHTML = items.map(i =>
        `<button onclick="setActiveView('${escapeJsAttr(i.id)}')" id="nav-btn-${escapeHtml(i.id)}" class="nav-view-btn px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition text-blue-200 hover:bg-white/10">` +
        `<i data-lucide="${escapeHtml(i.icon)}" class="w-3.5 h-3.5"></i>` +
        `<span>${escapeHtml(i.label)}</span>` +
        `<span id="nav-badge-${escapeHtml(i.id)}" class="ml-0.5 bg-rose-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full hidden">0</span>` +
        `</button>`
    ).join('');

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
    if (!document.getElementById(`view-${viewId}`)) return;
    currentActiveView = viewId;
    document.querySelectorAll('.role-view').forEach(v => v.classList.add('hidden'));
    document.getElementById(`view-${viewId}`)?.classList.remove('hidden');
    document.querySelectorAll('.nav-view-btn').forEach(b => {
        b.classList.remove('bg-orange-500', 'text-white', 'shadow');
        b.classList.add('text-blue-200');
    });
    const btn = document.getElementById(`nav-btn-${viewId}`);
    if (btn) {
        btn.classList.remove('text-blue-200');
        btn.classList.add('bg-orange-500', 'text-white', 'shadow');
    }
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
// 6. YÖNETİCİ ÜRÜN SİLME MODALI
// ==========================================
function openUrunSilModal(prefillKod = '') {
    if (!document.getElementById('modal-urun-sil')) {
        return showToast('YETKİ HATASI: Ürün silme işlemini sadece Depo Müdürü / Yönetici yapabilir!', 'error');
    }

    const datalist = document.getElementById('sil-urun-kodu-list');
    if (datalist) {
        const gruplar = getAnaUrunGruplari();
        datalist.innerHTML = gruplar.map(g =>
            `<option value="${escapeHtml(g.anaKod)}">${escapeHtml(g.urunAdi)} (${g.bedenSayisi} Beden - Toplam ${g.toplamStok} ad.)</option>`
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
                <strong>"${escapeHtml(raw)}"</strong> ürün koduna ait kayıt bulunamadı. Listeden geçerli bir ürün kodu seçiniz.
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
                        <span class="font-mono font-black text-rose-700 text-sm">${escapeHtml(anaKod)}</span>
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-white text-slate-700 border">${escapeHtml(kategori)}</span>
                    </div>
                    <p class="font-bold text-slate-800 text-xs mt-0.5">${escapeHtml(urunAdi)}</p>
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
                                    <input type="checkbox" class="sil-urun-beden-chk rounded text-rose-600 w-4 h-4 cursor-pointer" data-urun-id="${Number(v.id)}" checked onchange="updateUrunSilBtnState()">
                                </td>
                                <td class="p-2 font-black text-slate-800">${escapeHtml(v.beden)}</td>
                                <td class="p-2 font-mono font-bold text-godeer-blue">${escapeHtml(v.raf_konumu)}</td>
                                <td class="p-2 font-bold text-slate-700">${Number(v.mevcut_stok)} ad.</td>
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
        await apiFetch('/api/urunler', {
            method: 'DELETE',
            body: { ids: silinecekIds }
        });

        const silSet = new Set(silinecekIds);
        girisSepeti = girisSepeti.filter(i => !silSet.has(i.urunId));
        cikisSepeti = cikisSepeti.filter(i => !silSet.has(i.urunId));
        transferSecimi = transferSecimi.filter(i => !silSet.has(i.urunId));
        sayimSecimi = sayimSecimi.filter(i => !silSet.has(i.urunId));

        closeUrunSilModal();
        await syncFromServer(true);
        showToast(`ÜRÜN SİLİNDİ: ${anaKod} (${bedenListesi}) sistemden kalıcı olarak kaldırıldı.`, 'success');
    } catch (err) {
        showToast(`Silme İşlem Hatası: ${err.message || err}`, 'error');
        updateUrunSilBtnState();
    }
}

// ==========================================
// 7. ÇOKTAN SEÇMELİ BEDEN & ADET PENCERESİ (MODAL)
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
    if (badgeEl) {
        badgeEl.textContent = cfg.badge;
        badgeEl.className = `text-[10px] font-bold px-2 py-0.5 rounded uppercase ${cfg.badgeClass}`;
    }

    const toplamStok = varyantlar.reduce((a, v) => a + (Number(v.mevcut_stok) || 0), 0);
    const baslikEl = document.getElementById('beden-modal-baslik');
    const altEl = document.getElementById('beden-modal-alt-bilgi');
    const kolonEl = document.getElementById('beden-modal-input-kolon-baslik');
    if (baslikEl) baslikEl.textContent = `${anaKod} - ${getBaseUrunAdi(varyantlar[0])}`;
    if (altEl) altEl.textContent = `Kategori: ${varyantlar[0].kategori} • Toplam ${varyantlar.length} Beden • Depodaki Toplam Stok: ${toplamStok} adet`;
    if (kolonEl) kolonEl.textContent = cfg.kolonBaslik;

    const btnOnay = document.getElementById('btn-beden-modal-onayla');
    if (btnOnay) {
        btnOnay.className = `px-5 py-2 rounded-xl text-white font-bold text-xs shadow flex items-center gap-1.5 ${cfg.butonClass}`;
        btnOnay.innerHTML = `<i data-lucide="check-circle" class="w-4 h-4"></i><span>${escapeHtml(cfg.butonYazi)}</span>`;
    }

    const topluInput = document.getElementById('beden-modal-toplu-adet');
    if (topluInput) topluInput.value = '';

    const tbody = document.getElementById('beden-modal-tablo-body');
    if (!tbody) return;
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
                    <span class="font-black text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200">${escapeHtml(u.beden)}</span>
                </td>
                <td class="p-2.5 font-mono font-bold text-godeer-blue">${escapeHtml(u.raf_konumu)}</td>
                <td class="p-2.5 font-bold ${u.mevcut_stok <= (u.kritik_stok ?? 0) ? 'text-rose-600' : 'text-emerald-700'}">
                    ${u.mevcut_stok} ad.
                </td>
                <td class="p-2.5">
                    <div class="flex items-center gap-1.5">
                        <input type="number" class="beden-modal-qty w-24 text-xs font-bold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white outline-none focus:ring-2 focus:ring-blue-500"
                            data-urun-id="${u.id}" data-sistem-stok="${u.mevcut_stok}" ${minAttr} ${maxAttr}
                            value="${escapeHtml(val)}" placeholder="${escapeHtml(placeholder)}" ${stokYetersiz ? 'disabled' : ''}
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
        if (aktifBedenModalMode === 'transfer' || aktifBedenModalMode === 'sayim') qty.value = sistemStok;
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
// 8. DEPO OPERASYONLARI (GİRİŞ / TRANSFER / SAYIM / ÇIKIŞ)
// ==========================================
function findUrunFromTalep(talep) {
    if (!talep || !talep.urun) return null;
    const raw = String(talep.urun);
    const bedenMatch = raw.match(/\(([^)]+)\)\s*$/);
    const bedenStr = bedenMatch ? bedenMatch[1].trim().toUpperCase() : '';
    const kodPart = raw.split(' - ')[0].trim().toUpperCase();

    if (bedenStr) {
        const sameBeden = APP_STATE.urunler.find(
            u => (u.beden || '').toUpperCase() === bedenStr && raw.toUpperCase().includes(String(u.urun_kodu || '').toUpperCase())
        );
        if (sameBeden) return sameBeden;
    }
    const exactCode = APP_STATE.urunler.find(u => raw.includes(u.urun_kodu));
    if (exactCode && !bedenStr) return exactCode;

    if (kodPart && bedenStr) {
        const byKodAndBeden = APP_STATE.urunler.find(
            u => getBaseUrunKodu(u).toUpperCase() === kodPart && (u.beden || '').toUpperCase() === bedenStr
        );
        if (byKodAndBeden) return byKodAndBeden;
    }
    return APP_STATE.urunler.find(u => raw.includes(getBaseUrunKodu(u)) || raw.includes(getBaseUrunAdi(u))) || null;
}

function isLegacyOrOrphanTalepClient(t) {
    const raw = String(t?.urun || '').trim();
    if (!raw || /^[WMKBE]-\d+-\d+/i.test(raw) || /\bSeri-\d+\b/i.test(raw)) return true;
    if (APP_STATE.urunler.length > 0 && !findUrunFromTalep(t)) return true;
    return false;
}

function renderBekleyenGirisler() {
    const listEl = document.getElementById('giris-bekleyen-listesi');
    const rozetEl = document.getElementById('giris-bekleyen-rozet');
    if (!listEl) return;

    const tumEmirler = APP_STATE.onayTalepleri.filter(t => t.tip === 'FABRIKA_TALEBI' && !isLegacyOrOrphanTalepClient(t));
    const bekleyen = tumEmirler.filter(t => t.durum === 'ONAYLANDI' || t.durum === 'ILETILDI');
    const biten = tumEmirler.filter(t => t.durum === 'TAMAMLANDI').slice(0, 5);

    if (rozetEl) {
        if (bekleyen.length > 0) {
            rozetEl.textContent = `${bekleyen.length} Bekleyen`;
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
        return `
        <div class="p-3 bg-white rounded-xl border ${bitti ? 'border-emerald-300' : 'border-indigo-300'} shadow-sm flex flex-col gap-1 text-xs">
            <div class="flex items-center justify-between gap-1 text-[10px] font-bold ${bitti ? 'text-emerald-800' : 'text-indigo-800'}">
                <span class="truncate" title="${escapeHtml(t.baslik)}">${escapeHtml(t.baslik)}</span>
                <span class="${bitti ? 'bg-emerald-100' : 'bg-indigo-100'} px-1.5 py-0.5 rounded shrink-0">${escapeHtml(t.islemTarihi || t.tarih)}</span>
            </div>
            <h5 class="font-bold text-slate-800">${escapeHtml(t.urun)}</h5>
            <div class="flex items-center justify-between gap-2 pt-0.5">
                <p class="text-slate-600">Giriş Adedi: <strong class="text-emerald-700 font-black">+${Number(t.miktar)} Adet</strong> <span class="text-slate-400 font-mono">(${escapeHtml(hedefRaf)})</span></p>
                <div class="flex items-center gap-1 shrink-0">
                    ${!bitti && currentAllowedViews.includes('yonetici') ? `<button type="button" onclick="iptalGirisEmri(${Number(t.id)})" class="font-bold text-[10px] px-2 py-0.5 rounded bg-red-100 text-red-700 hover:bg-red-200">✖ İptal</button>` : ''}
                    <span class="font-bold text-[10px] px-2 py-0.5 rounded ${bitti ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-100 text-indigo-800'}">
                        ${bitti ? '✔ Giriş Tamamlandı' : '⏳ Giriş Bekliyor'}
                    </span>
                </div>
            </div>
        </div>`;
    };

    listEl.innerHTML = bekleyen.map(t => kart(t, false)).join('') + biten.map(t => kart(t, true)).join('');
}

async function iptalGirisEmri(id) {
    const talep = APP_STATE.onayTalepleri.find(t => t.id === id);
    if (!confirm(`Bu giriş emri iptal edilsin mi?\n\n${talep ? talep.urun + ' (+' + talep.miktar + ' adet)' : '#' + id}`)) return;
    try {
        await apiFetch('/api/talepler', {
            method: 'PATCH',
            body: { id, action: 'iptal_giris_emri' }
        });
        await syncFromServer(true);
        showToast('Giriş emri iptal edildi.', 'info');
    } catch (err) {
        showToast(`İptal Hatası: ${err.message}`, 'error');
    }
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
                <span class="font-mono font-bold text-godeer-blue">${escapeHtml(u ? getBaseUrunKodu(u) : '#' + i.urunId)}</span>
                <span class="ml-1 px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 font-black text-[10px]">${escapeHtml(u ? u.beden : '')}</span>
                <span class="text-slate-700 ml-1">${escapeHtml(u ? getBaseUrunAdi(u) : '')}</span>
                <span class="text-slate-400 ml-1">(Raf: ${escapeHtml(i.raf || '-')} &bull; Mevcut: ${u ? u.mevcut_stok : '-'})</span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <span class="font-black text-emerald-600">+${Number(i.adet)}</span>
                <button type="button" onclick="girisSepettenSil(${Number(i.urunId)})" class="text-rose-500 hover:text-rose-700 font-bold">Sil</button>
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
        const items = girisSepeti.map(i => ({ urunId: i.urunId, adet: i.adet }));
        const res = await apiFetch('/api/stok', {
            method: 'POST',
            body: { operation: 'mal_kabul', tedarikci, items }
        });

        girisSepeti = [];
        e.target.reset();
        await syncFromServer(true);

        showToast(
            `MAL KABUL: ${res.itemCount} beden, toplam ${res.toplamAdet} adet (${tedarikci}) rafına eklendi.` +
            (res.matchedOrders ? ` ${res.matchedOrders} fabrika tedarik görevi otomatik "Giriş Tamamlandı" oldu.` : ''),
            'success'
        );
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
                    <span class="font-mono font-bold text-godeer-blue bg-blue-100 px-2 py-0.5 rounded shrink-0">${escapeHtml(h.raf)}</span>
                    <span class="font-mono font-bold text-slate-700 truncate">${escapeHtml(h.urunKodu)}</span>
                </div>
                <span class="font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded shrink-0">+${Number(h.miktar)} ad.</span>
            </div>
            <div class="font-semibold text-slate-800">${escapeHtml(h.urunAdi)}</div>
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-500 pt-1 border-t border-slate-200/70">
                <span><strong>Kaynak:</strong> ${escapeHtml(h.tedarikci || 'Belirtilmedi')}</span>
                <span><strong>Personel:</strong> ${escapeHtml(h.personel)} &bull; <span class="font-mono">${escapeHtml(h.saat)}</span></span>
            </div>
        </div>
    `).join('');
}

function switchKontrolTab(tabId) {
    document.querySelectorAll('.kontrol-tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.kontrol-tab-btn').forEach(b => {
        b.className = 'kontrol-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-200 text-slate-700 flex items-center gap-1.5';
    });
    document.getElementById(`kontrol-tab-${tabId}`)?.classList.remove('hidden');
    const btn = document.getElementById(`kontrol-tab-btn-${tabId}`);
    if (btn) btn.className = 'kontrol-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 text-white flex items-center gap-1.5';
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
                <span class="font-mono font-bold text-slate-800">${escapeHtml(getBaseUrunKodu(u))}</span>
                <span class="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-black text-[10px]">${escapeHtml(u.beden)}</span>
                <span class="text-slate-500 ml-1">Kaynak Raf: <strong class="font-mono">${escapeHtml(u.raf_konumu)}</strong></span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <span class="font-bold text-amber-700">${Number(i.adet)} ad.</span>
                <button type="button" onclick="transferSecimSil(${u.id})" class="text-rose-500 hover:text-rose-700 font-bold">Sil</button>
            </div>
        </div>`;
    }).join('');
}

async function handleRafTransfer(e) {
    e.preventDefault();
    if (transferSecimi.length === 0) return showToast('HATA: Transfer edilecek en az 1 beden seçiniz!', 'error');

    const hedefRaf = (document.getElementById('transfer-hedef-raf')?.value || '').trim().toUpperCase();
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
    const raftakiBaskaUrunler = APP_STATE.urunler.filter(
        x => !seciliIdSet.has(x.id) && x.raf_konumu === hedefRaf && !seciliAnaKodlar.has(getBaseUrunKodu(x))
    );
    let confirmDisplace = false;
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
        confirmDisplace = true;
    }

    try {
        const items = transferSecimi.map(i => ({ urunId: i.urunId, adet: i.adet }));
        const res = await apiFetch('/api/stok', {
            method: 'POST',
            body: { operation: 'transfer', hedefRaf, items, confirmDisplace }
        });

        transferSecimi = [];
        e.target.reset();
        await syncFromServer(true);

        if (res.displacedCount > 0) {
            showToast(`TRANSFER TAMAMLANDI! ${hedefRaf} rafındaki ${res.displacedCount} ürün BOŞTA durumuna çıkarıldı. Yerleştirme paneli açılıyor...`, 'warning');
            openRafYerlestirModal(res.firstDisplacedKod || null);
        } else {
            showToast(`TRANSFER: ${res.movedCount} beden -> ${hedefRaf} rafına taşındı.`, 'success');
        }
    } catch (err) {
        showToast(`Transfer Hatası: ${err.message}`, 'error');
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
        g.varyantlar.sort(compareBeden);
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
                    <span class="font-mono font-bold text-slate-700 text-[11px] truncate">${escapeHtml(g.anaKod)}</span>
                </div>
                <p class="font-bold text-slate-800 truncate mt-0.5" title="${escapeHtml(g.urunAdi)}">${escapeHtml(g.urunAdi)}</p>
                <span class="text-[11px] text-slate-500">Bedenler: <strong class="text-slate-700">${escapeHtml(bedenler)}</strong> &bull; Toplam: <strong>${g.toplamStok} ad.</strong></span>
            </div>
            <button type="button" onclick="openRafYerlestirModal('${escapeJsAttr(g.anaKod)}')" class="shrink-0 bg-orange-600 hover:bg-orange-700 text-white font-bold px-2.5 py-1.5 rounded-lg text-[11px] shadow-sm transition">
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
    if (!document.getElementById('modal-raf-yerlestir')) return;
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
            return `<option value="GROUP:${escapeHtml(g.anaKod)}">[TÜM BEDENLER] ${escapeHtml(g.anaKod)} - ${escapeHtml(g.urunAdi)} (${escapeHtml(bedenler)} | ${g.toplamStok} ad.)</option>`;
        }).join('');
        const tekilOpts = bosta.map(u =>
            `<option value="ID:${u.id}">[Tek Beden: ${escapeHtml(u.beden)}] ${escapeHtml(getBaseUrunKodu(u))} - ${escapeHtml(getBaseUrunAdi(u))} (${u.mevcut_stok} ad.)</option>`
        ).join('');
        sel.innerHTML = `<optgroup label="Ürün Grupları (Tüm Boşta Bedenleri Birlikte)">${grupOpts}</optgroup><optgroup label="Tekil Beden Bazlı Yerleştirme">${tekilOpts}</optgroup>`;

        if (selectedTarget) {
            const v = typeof selectedTarget === 'number' ? `ID:${selectedTarget}` : `GROUP:${selectedTarget}`;
            if ([...sel.options].some(o => o.value === v)) sel.value = v;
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
            <button type="button" onclick="selectOneriBosRaf('${escapeJsAttr(r)}')" class="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-mono font-bold text-[11px] transition">
                ${escapeHtml(r)}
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
        durumEl.innerHTML = `<span class="text-emerald-700">✅ ${escapeHtml(raf)} rafı şu an tamamen BOŞ, güvenle yerleştirebilirsiniz.</span>`;
    } else {
        durumEl.innerHTML = `<span class="text-amber-700">⚠️ ${escapeHtml(raf)} rafında şu an ${mevcutlar.length} beden ürün var (${escapeHtml(getBaseUrunKodu(mevcutlar[0]))} - ${escapeHtml(getBaseUrunAdi(mevcutlar[0]))}). Yerleştirirseniz onlar BOŞTA durumuna geçer.</span>`;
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
    let confirmDisplace = false;
    if (raftakiBaskaUrunler.length > 0) {
        const onay = window.confirm(
            `DİKKAT: ${yeniRaf} rafında şu an ${raftakiBaskaUrunler.length} beden ürün bulunuyor (${getBaseUrunKodu(raftakiBaskaUrunler[0])} - ${getBaseUrunAdi(raftakiBaskaUrunler[0])}).\n` +
            `Devam ederseniz onlar BOŞTA durumuna çıkarılacaktır. Onaylıyor musunuz?`
        );
        if (!onay) return;
        confirmDisplace = true;
    }

    try {
        const res = await apiFetch('/api/stok', {
            method: 'POST',
            body: {
                operation: 'bosta_yerlestir',
                ids: [...yerlestirilenIds],
                yeniRaf,
                confirmDisplace
            }
        });

        await syncFromServer(true);
        if (res.remainingBostaCount > 0) {
            showToast(`${res.movedCount} beden ${yeniRaf} rafına yerleştirildi! Kalan ${res.remainingBostaCount} boşta beden listede.`, 'success');
            openRafYerlestirModal(res.nextBostaKod || null);
        } else {
            closeRafYerlestirModal();
            showToast(`Boşta olan tüm ürünler ${yeniRaf} rafına başarıyla yerleştirildi!`, 'success');
        }
    } catch (err) {
        showToast(`Yerleştirme Hatası: ${err.message}`, 'error');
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
                <span class="font-mono font-bold text-slate-800">${escapeHtml(getBaseUrunKodu(u))}</span>
                <span class="ml-1 px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 font-black text-[10px]">${escapeHtml(u.beden)}</span>
                <span class="text-slate-500 ml-1">Sistem: <strong>${u.mevcut_stok}</strong> &rarr; Fiziki: <strong>${Number(i.fizikiAdet)}</strong></span>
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
    const gerekce = (document.getElementById('sayim-aciklama')?.value || '').trim();
    if (!gerekce) return showToast('HATA: Gerekçe / sayım notu giriniz!', 'error');

    try {
        const items = sayimSecimi.map(i => ({ urunId: i.urunId, fizikiAdet: i.fizikiAdet }));
        const res = await apiFetch('/api/stok', {
            method: 'POST',
            body: { operation: 'sayim', gerekce, items }
        });
        sayimSecimi = [];
        e.target.reset();
        await syncFromServer(true);
        showToast(`SAYIM GÜNCELLENDİ: ${res.updatedCount} beden için fiziki stoklar işlendi.`, 'info');
    } catch (err) {
        showToast(`Sayım Hatası: ${err.message}`, 'error');
    }
}

function renderTransferHareketleri() {
    const el = document.getElementById('transfer-log-tablo');
    if (!el) return;
    const list = APP_STATE.transferHareketleri || [];
    if (list.length === 0) {
        el.innerHTML = '<tr><td colspan="5" class="p-3 text-center text-slate-400">Henüz transfer hareketi yok</td></tr>';
        return;
    }
    el.innerHTML = list.map(t =>
        `<tr class="hover:bg-slate-50">` +
        `<td class="p-2 font-mono text-[11px] text-slate-500">${escapeHtml(t.saat)}</td>` +
        `<td class="p-2 font-semibold">${escapeHtml(t.urun)}</td>` +
        `<td class="p-2 font-mono text-[11px]"><span class="text-slate-500">${escapeHtml(t.kaynak)}</span> &rarr; <strong class="text-amber-700">${escapeHtml(t.hedef)}</strong></td>` +
        `<td class="p-2 font-bold">${Number(t.adet)} ad.</td>` +
        `<td class="p-2 text-slate-600">${escapeHtml(t.personel || '-')}</td>` +
        `</tr>`
    ).join('');
}

function renderSayimHareketleri() {
    const el = document.getElementById('sayim-log-tablo');
    if (!el) return;
    el.innerHTML = APP_STATE.sayimHareketleri.map(s =>
        `<tr class="hover:bg-slate-50">` +
        `<td class="p-2 font-mono text-[11px] text-slate-500">${escapeHtml(s.tarih)}</td>` +
        `<td class="p-2 font-semibold">${escapeHtml(s.urun)}</td>` +
        `<td class="p-2">${escapeHtml(s.eski)} &rarr; <strong>${escapeHtml(s.yeni)}</strong></td>` +
        `<td class="p-2 font-bold ${s.fark < 0 ? 'text-rose-600' : 'text-blue-600'}">${s.fark > 0 ? '+' : ''}${Number(s.fark)}</td>` +
        `<td class="p-2 italic text-slate-500">${escapeHtml(s.gerekce)}</td>` +
        `<td class="p-2 text-slate-600">${escapeHtml(s.personel || '-')}</td>` +
        `</tr>`
    ).join('');
}

function renderRafHaritasi(filtre = '') {
    const el = document.getElementById('raf-kartlari-grid');
    if (!el) return;
    const sadeceBosta = document.getElementById('raf-sadece-bosta-filtre')?.checked;
    const q = (filtre || '').trim().toLowerCase();
    let list = APP_STATE.urunler.filter(u => {
        if (sadeceBosta && u.raf_konumu !== 'BOŞTA') return false;
        if (!q) return true;
        return (u.raf_konumu || '').toLowerCase().includes(q) ||
            (u.urun_adi || '').toLowerCase().includes(q) ||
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
                <span class="font-mono font-bold px-2 py-0.5 rounded ${isBosta ? 'bg-orange-600 text-white animate-pulse' : 'text-godeer-blue bg-blue-100'}">${isBosta ? '⚠️ BOŞTA' : escapeHtml(u.raf_konumu)}</span>
                <span class="font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-800">${escapeHtml(u.beden)}</span>
            </div>
            <p class="font-mono text-[10px] text-slate-500">${escapeHtml(getBaseUrunKodu(u))}</p>
            <h5 class="font-bold text-xs line-clamp-1">${escapeHtml(getBaseUrunAdi(u))}</h5>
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
    if (document.activeElement && document.activeElement.id?.startsWith('kontrol-min-input-')) return;
    const q = (document.getElementById('min-stok-arama-input')?.value || '').trim().toLowerCase();
    const sadeceKritik = document.getElementById('min-stok-kritik-filtre')?.checked;

    let list = [...APP_STATE.urunler].sort((a, b) => a.id - b.id);
    if (q) {
        list = list.filter(u =>
            getBaseUrunKodu(u).toLowerCase().includes(q) ||
            (u.urun_adi || '').toLowerCase().includes(q) ||
            (u.raf_konumu || '').toLowerCase().includes(q) ||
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
                <td class="p-2.5 font-mono font-bold text-godeer-blue">${escapeHtml(getBaseUrunKodu(u))}</td>
                <td class="p-2.5 font-semibold text-slate-800">${escapeHtml(getBaseUrunAdi(u))}</td>
                <td class="p-2.5 font-bold text-slate-700">${escapeHtml(u.beden)}</td>
                <td class="p-2.5 font-mono text-orange-600 font-bold">${escapeHtml(u.raf_konumu)}</td>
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

    try {
        await apiFetch('/api/urunler', {
            method: 'PATCH',
            body: { id: urunId, kritik_stok: yeniMin }
        });
        await syncFromServer(true);
        showToast(`${getBaseUrunKodu(u)} (${u.beden}) için min. stok ${yeniMin} olarak güncellendi.`, 'success');
    } catch (err) {
        showToast(`Güncelleme Hatası: ${err.message}`, 'error');
    }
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
                <span class="font-mono font-bold text-godeer-blue">${escapeHtml(u ? getBaseUrunKodu(u) : '#' + i.urunId)}</span>
                <span class="ml-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-black text-[10px]">${escapeHtml(u ? u.beden : '')}</span>
                <span class="text-slate-700 ml-1">${escapeHtml(u ? getBaseUrunAdi(u) : '')}</span>
                <span class="text-slate-400 ml-1">(Raf: ${escapeHtml(u ? u.raf_konumu : '-')} &bull; Stok: ${u ? u.mevcut_stok : '-'})</span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <span class="font-black text-rose-600">-${Number(i.adet)}</span>
                <button type="button" onclick="sepettenSil(${Number(i.urunId)})" class="text-rose-500 hover:text-rose-700 font-bold">Sil</button>
            </div>
        </div>`;
    }).join('') + `<div class="text-[11px] font-bold text-slate-600 text-right pt-1">Toplam: ${cikisSepeti.length} beden / ${toplam} adet</div>`;
}

async function handleStokCikis(e) {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"], button:not([type])');
    if (btn && btn.disabled) return;

    const magaza = document.getElementById('cikis-hedef-magaza')?.value || '';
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
        const items = cikisSepeti.map(i => ({ urunId: i.urunId, adet: i.adet }));
        const res = await apiFetch('/api/stok', {
            method: 'POST',
            body: { operation: 'cikis', magaza, items }
        });

        cikisSepeti = [];
        e.target.reset();
        await syncFromServer(true);

        showToast(
            `SEVKİYAT: ${res.itemCount} beden, toplam ${res.toplamAdet} adet ${magaza} için çıkış yapıldı.` +
            (res.matchedOrders ? ` ${res.matchedOrders} yönetici emri "Çıkışı Yapıldı" oldu.` : ''),
            'success'
        );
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
        return `<tr class="hover:bg-slate-50">` +
            `<td class="p-2.5 font-mono text-slate-500">${escapeHtml(c.saat)}</td>` +
            `<td class="p-2.5"><span class="font-mono font-bold block">${escapeHtml(c.urunKodu)}</span><span>${escapeHtml(c.urunAdi)}</span></td>` +
            `<td class="p-2.5 text-rose-600 font-bold">-${Number(c.miktar)}</td>` +
            `<td class="p-2.5 font-mono text-godeer-blue">${escapeHtml(c.raf)}</td>` +
            `<td class="p-2.5 font-medium">${escapeHtml(c.magaza)}</td>` +
            `<td class="p-2.5 text-slate-500">${escapeHtml(c.personel)}</td>` +
            `</tr>`;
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

    const kart = (t, bitti) => {
        const u = findUrunFromTalep(t);
        const mevcutStok = u ? (Number(u.mevcut_stok) || 0) : null;
        const stokYetersiz = !bitti && u !== null && Number(t.miktar) > mevcutStok;
        const zatenBildirildi = stokYetersiz && APP_STATE.onayTalepleri.some(
            b => b.tip === 'TEDARIK_TALEBI' && (b.durum === 'BEKLEMEDE' || b.durum === 'ONAYLANDI') && String(b.baslik || '').includes(`Talep #${t.id}`)
        );

        const uyariAlani = stokYetersiz
            ? `<div class="mt-1.5 pt-1.5 border-t border-rose-200 flex items-center justify-between gap-2">
                    <span class="text-[11px] font-bold text-rose-700">⚠️ Yetersiz Stok (Mevcut: ${mevcutStok} ad.)</span>
                    ${zatenBildirildi
                        ? '<span class="shrink-0 text-[10px] font-bold px-2 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-200">✔ Yöneticiye Bildirildi</span>'
                        : `<button type="button" onclick="bildirYetersizStok(${t.id})" class="shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition">⚠️ Yetersiz Stok Bildir</button>`
                    }
               </div>`
            : '';

        return `
        <div class="p-3 bg-white rounded-xl border ${bitti ? 'border-emerald-300' : (stokYetersiz ? 'border-rose-400 bg-rose-50/30' : 'border-amber-300')} shadow-sm flex flex-col gap-1 text-xs">
            <div class="flex items-center justify-between text-[10px] font-bold ${bitti ? 'text-emerald-800' : 'text-amber-800'}">
                <span>${escapeHtml(t.baslik)}</span>
                <span class="${bitti ? 'bg-emerald-100' : 'bg-amber-100'} px-1.5 py-0.5 rounded">${escapeHtml(t.islemTarihi || t.tarih)}</span>
            </div>
            <h5 class="font-bold text-slate-800">${escapeHtml(t.urun)}</h5>
            <div class="flex items-center justify-between">
                <p class="text-slate-600">Sevk Adedi: <strong class="text-rose-600 font-black">${Number(t.miktar)} Adet</strong>${mevcutStok !== null && !bitti ? ` <span class="text-slate-400">(Stok: ${mevcutStok})</span>` : ''}</p>
                <span class="font-bold text-[10px] px-2 py-0.5 rounded ${bitti ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                    ${bitti ? '✔ Çıkışı Yapıldı' : '⏳ Çıkış Bekliyor'}
                </span>
            </div>
            ${uyariAlani}
        </div>`;
    };

    listEl.innerHTML = bekleyen.map(t => kart(t, false)).join('') + biten.map(t => kart(t, true)).join('');
}

async function bildirYetersizStok(talepId) {
    try {
        await apiFetch('/api/talepler', {
            method: 'POST',
            body: { action: 'yetersiz_stok_bildir', talepId }
        });
        await syncFromServer(true);
        showToast('Yetersiz stok geri bildirimi yöneticiye iletildi.', 'warning');
    } catch (err) {
        showToast(`Bildirim Hatası: ${err.message}`, 'error');
    }
}

// ==========================================
// 9. YÖNETİCİ KPI, ONAY MASASI & ÇOKLU BEDEN TEDARİK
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
                <td class="p-2 font-mono font-bold text-slate-700">${escapeHtml(baseKod)}</td>
                <td class="p-2 font-semibold text-slate-800">${escapeHtml(getBaseUrunAdi(u))}</td>
                <td class="p-2 font-black text-slate-700">${escapeHtml(u.beden)}</td>
                <td class="p-2 font-black text-rose-600">${u.mevcut_stok} ad.</td>
                <td class="p-2 font-mono text-blue-700">${escapeHtml(u.raf_konumu)}</td>
                <td class="p-2">
                    <button onclick="tetikleSiparis('${escapeJsAttr(baseKod)}', ${u.id})" class="bg-rose-600 hover:bg-rose-700 text-white px-2 py-1 rounded text-[10px] font-semibold">Tedarik İste</button>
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
            container.innerHTML = bekleyenler.map(t => {
                if (t.tip === 'TEDARIK_TALEBI') {
                    const u = findUrunFromTalep(t);
                    const baseKod = u ? getBaseUrunKodu(u) : '';
                    const uId = u ? u.id : 'null';
                    return `
                    <div class="p-3 rounded-xl border border-rose-300 bg-rose-50/70 flex flex-col md:flex-row md:items-center justify-between gap-2 transition">
                        <div>
                            <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-600 text-white">
                                ⚠️ Yetersiz Stok Bildirimi
                            </span>
                            <h5 class="font-bold text-xs text-slate-800 mt-1">${escapeHtml(t.baslik)}</h5>
                            <p class="text-[11px] text-slate-600">${escapeHtml(t.urun)} &bull; <strong class="text-rose-700">Eksik: ${Number(t.miktar)} Adet</strong> &bull; <span class="text-slate-400 font-mono">${escapeHtml(t.tarih)}</span></p>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            ${baseKod ? `<button onclick="tetikleSiparis('${escapeJsAttr(baseKod)}', ${uId})" class="bg-rose-600 hover:bg-rose-700 text-white text-xs px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1">Tedarik İste</button>` : ''}
                            <button onclick="reddetTalep(${t.id})" class="bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs px-2.5 py-1.5 rounded-lg font-semibold">Kapat</button>
                        </div>
                    </div>`;
                }

                return `
                <div class="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white flex flex-col md:flex-row md:items-center justify-between gap-2 transition">
                    <div>
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded ${t.tip === 'MAGAZA_TALEBI' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'}">
                            ${t.tip === 'MAGAZA_TALEBI' ? 'Mağaza Sevkiyatı' : 'Fabrika İadesi'}
                        </span>
                        <h5 class="font-bold text-xs text-slate-800 mt-1">${escapeHtml(t.baslik)}</h5>
                        <p class="text-[11px] text-slate-600">${escapeHtml(t.urun)} &bull; <strong class="text-slate-800">${Number(t.miktar)} Adet</strong> &bull; <span class="text-slate-400 font-mono">${escapeHtml(t.tarih)}</span></p>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button onclick="onaylaTalep(${t.id})" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1">
                            <i data-lucide="check" class="w-3.5 h-3.5"></i> Onayla
                        </button>
                        <button onclick="reddetTalep(${t.id})" class="bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1">
                            <i data-lucide="x" class="w-3.5 h-3.5"></i> Reddet
                        </button>
                    </div>
                </div>`;
            }).join('');
        }
    }

    const gecmisEl = document.getElementById('onay-gecmis-listesi');
    if (gecmisEl) {
        const gecmis = APP_STATE.onayTalepleri.filter(t => t.durum !== 'BEKLEMEDE' || t.tip === 'FABRIKA_TALEBI')
            .sort((a, b) => (b.sortTs - a.sortTs) || (b.id - a.id));

        const kartlar = gecmis.map(t => {
            let badgeClass = 'bg-slate-100 text-slate-700';
            let durumText = t.durum;
            if (t.tip === 'FABRIKA_TALEBI') {
                if (t.durum === 'TAMAMLANDI') {
                    badgeClass = 'bg-emerald-600 text-white shadow-sm';
                    durumText = '✔ GİRİŞ TAMAMLANDI';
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
                durumText = '✔ SEVK EDİLDİ';
            }

            const b = parseTalepBaslik(t.baslik);
            const tamTarihSaat = t.islemTarihi || t.tarih || '-';
            const kisiler = [];
            if (b.yapan) {
                kisiler.push(`<span title="${escapeHtml(b.yapanEtiket)}">👤 <strong class="text-slate-800">${escapeHtml(b.yapan)}</strong> <span class="text-slate-500">(${escapeHtml(b.yapanEtiket)})</span></span>`);
            }
            if (b.acan && b.acan !== b.yapan) {
                kisiler.push(`<span>${b.yapan ? '• Talebi açan:' : '👤 Talebi açan:'} <strong class="text-slate-700">${escapeHtml(b.acan)}</strong></span>`);
            }

            return {
                ts: t.sortTs,
                html: `
                <div class="p-2.5 rounded-lg border ${t.tip === 'FABRIKA_TALEBI' && t.durum === 'TAMAMLANDI' ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-slate-50/70'} flex flex-col gap-1">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0 text-xs">
                            <span class="font-semibold text-slate-800">${escapeHtml(t.urun)}</span>
                            <span class="text-slate-500 font-bold"> · ${Number(t.miktar)} ad.</span>
                        </div>
                        <span class="shrink-0 font-bold text-[10px] px-2 py-0.5 rounded ${badgeClass}">${escapeHtml(durumText)}</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                        <span class="font-mono font-bold text-slate-800">🕒 ${escapeHtml(tamTarihSaat)}</span>
                        ${kisiler.join(' ')}
                    </div>
                    ${b.aciklama ? `<div class="text-[11px] text-slate-500 break-words">📝 ${escapeHtml(b.aciklama)}</div>` : ''}
                </div>`
            };
        });

        // Fiili stok girişleri (mal kabul hareketleri) de geçmişte en üstte görünsün
        (APP_STATE.girisHareketleri || []).forEach(h => {
            kartlar.push({
                ts: h.ts,
                html: `
                <div class="p-2.5 rounded-lg border border-teal-200 bg-teal-50/60 flex flex-col gap-1">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0 text-xs">
                            <span class="font-semibold text-slate-800">${escapeHtml(h.urunKodu)} - ${escapeHtml(h.urunAdi)}</span>
                            <span class="text-slate-500 font-bold"> · +${Number(h.miktar)} ad.</span>
                        </div>
                        <span class="shrink-0 font-bold text-[10px] px-2 py-0.5 rounded bg-teal-600 text-white">📦 STOK GİRİŞİ YAPILDI</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                        <span class="font-mono font-bold text-slate-800">🕒 ${escapeHtml(h.saat)}</span>
                        <span>👤 <strong class="text-slate-800">${escapeHtml(h.personel)}</strong></span>
                    </div>
                    <div class="text-[11px] text-slate-500 break-words">📝 Kaynak: ${escapeHtml(h.tedarikci)} • Raf: ${escapeHtml(h.raf)}</div>
                </div>`
            });
        });

        kartlar.sort((a, b) => (b.ts || 0) - (a.ts || 0));

        if (kartlar.length === 0) {
            gecmisEl.innerHTML = '<p class="text-[11px] text-slate-400 italic py-2">Henüz sonuçlanan veya gönderilen bir tedarik işlemi yok.</p>';
        } else {
            let sonGun = '';
            gecmisEl.innerHTML = kartlar.map(k => {
                const gun = gunBasligi(k.ts);
                const baslik = gun !== sonGun
                    ? `<div class="sticky top-0 z-10 bg-white/95 backdrop-blur text-[10px] font-black uppercase tracking-wider text-indigo-700 pt-2 pb-1 border-b border-indigo-100">── ${escapeHtml(gun)} ──</div>`
                    : '';
                sonGun = gun;
                return baslik + k.html;
            }).join('');
        }
    }
    window.lucide?.createIcons();
}

// ==========================================
// YAPAY SEVKİYAT TALEBİ SİMÜLASYONU (BELLEK İÇİ, LocalStorage YOK)
// ==========================================
let simEnabled = true;
let simNextTs = 0;
let simIntervalHandle = null;

function stopSimulasyonTimer() {
    if (simIntervalHandle) {
        clearInterval(simIntervalHandle);
        simIntervalHandle = null;
    }
}

function scheduleNextSimulatedDemand() {
    const minMs = 4.5 * 60 * 60 * 1000;
    const maxMs = 7.5 * 60 * 60 * 1000;
    const delay = Math.floor(minMs + Math.random() * (maxMs - minMs));
    simNextTs = Date.now() + delay;
    updateSimulasyonUI();
}

function updateSimulasyonUI() {
    const durumEl = document.getElementById('sim-durum-text');
    const btnEl = document.getElementById('btn-sim-toggle');
    const pingEl = document.getElementById('sim-ping-dot');
    const solidEl = document.getElementById('sim-solid-dot');

    const nextStr = simNextTs > Date.now() ? formatTarihSaat(new Date(simNextTs)) : 'Hazırlanıyor';
    if (durumEl) durumEl.textContent = simEnabled ? `Aktif (Sonraki: ${nextStr})` : 'Duraklatıldı';
    if (btnEl) btnEl.textContent = simEnabled ? 'Duraklat' : 'Başlat';
    if (pingEl) pingEl.classList.toggle('hidden', !simEnabled);
    if (solidEl) {
        solidEl.classList.toggle('bg-emerald-500', simEnabled);
        solidEl.classList.toggle('bg-slate-400', !simEnabled);
    }
}

function toggleYapaySimulasyon() {
    simEnabled = !simEnabled;
    if (simEnabled && !simNextTs) scheduleNextSimulatedDemand();
    updateSimulasyonUI();
    showToast(simEnabled ? 'Otomatik talep simülasyonu (günde 4x rassal) başlatıldı.' : 'Otomatik talep simülasyonu duraklatıldı.', 'info');
}

function initYapayTalepSimulasyonu() {
    stopSimulasyonTimer();
    if (!currentAllowedViews.includes('yonetici')) return;
    if (!simNextTs) scheduleNextSimulatedDemand();
    updateSimulasyonUI();
    simIntervalHandle = setInterval(() => {
        if (!simEnabled || !currentUser || !currentAllowedViews.includes('yonetici')) return;
        if (simNextTs > 0 && Date.now() >= simNextTs) {
            scheduleNextSimulatedDemand();
            tetikleYapayTalep(true);
        }
    }, 60000);
}

async function tetikleYapayTalep(isAuto = false) {
    try {
        const res = await apiFetch('/api/talepler', {
            method: 'POST',
            body: { action: 'yapay_talep' }
        });
        await syncFromServer(true);
        const t = res.talep || {};
        const tur = t.tip === 'MAGAZA_TALEBI' ? 'Mağaza Sevkiyat' : 'Fabrika İade';
        showToast(`${isAuto ? '[Otomatik Simülasyon] ' : ''}Yeni ${tur} Talebi geldi: ${t.urun || ''} (${t.miktar || 0} ad.)`, 'warning');
    } catch (err) {
        if (!isAuto) showToast(`Talep Hatası: ${err.message}`, 'error');
    }
}

async function onaylaTalep(id) {
    const talep = APP_STATE.onayTalepleri.find(t => t.id === id);
    try {
        await apiFetch('/api/talepler', {
            method: 'PATCH',
            body: { id, action: 'onayla' }
        });
        await syncFromServer(true);
        showToast(`ONAYLANDI: "${talep ? talep.baslik : '#' + id}" onaylandı, Stok Çıkış ekranına sevk emri iletildi.`, 'success');
    } catch (err) {
        showToast(`Onay Hatası: ${err.message}`, 'error');
    }
}

async function reddetTalep(id) {
    const talep = APP_STATE.onayTalepleri.find(t => t.id === id);
    try {
        await apiFetch('/api/talepler', {
            method: 'PATCH',
            body: { id, action: 'reddet' }
        });
        await syncFromServer(true);
        showToast(`REDDEDİLDİ: "${talep ? talep.baslik : '#' + id}" talebi iptal edildi.`, 'info');
    } catch (err) {
        showToast(`Red Hatası: ${err.message}`, 'error');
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
                <td class="p-2 font-black text-slate-800">${escapeHtml(u.beden)}</td>
                <td class="p-2 font-mono text-godeer-blue font-bold">${escapeHtml(u.raf_konumu)}</td>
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
    const not = (document.getElementById('tedarik-not')?.value || '').trim() || 'Fabrika Tedarik Talebi';
    const items = [];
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
        items.push({ urunId, miktar });
    });

    if (hata) return showToast(`HATA: ${hata}`, 'error');
    if (items.length === 0) return showToast('HATA: Tedarik istenecek en az 1 beden seçiniz!', 'error');

    try {
        const res = await apiFetch('/api/talepler', {
            method: 'POST',
            body: { action: 'tedarik', not, items }
        });
        closeTedarikModal();
        await syncFromServer(true);
        showToast(
            `Fabrika tedarik talebi ANINDA ONAYLANDI ve Stok Giriş ekranına görev emri olarak iletildi: ${res.count} beden, toplam ${res.toplamAdet} adet.`,
            'success'
        );
    } catch (err) {
        showToast(`Tedarik Hatası: ${err.message}`, 'error');
    }
}

// ==========================================
// 10. PERSONEL YÖNETİMİ (YALNIZCA YÖNETİCİ, ŞİFRE ASLA GÖRÜNMEZ)
// ==========================================
function renderPersoneller() {
    const tbody = document.getElementById('personel-tablo');
    if (!tbody) return;
    tbody.innerHTML = APP_STATE.personeller.map(p => {
        const alanListesi = Array.isArray(p.alanlar) ? p.alanlar.join(', ') : (p.alanlar || '');
        const initial = (p.ad || '-').charAt(0).toUpperCase();
        return `
        <tr class="hover:bg-slate-50 border-b border-slate-100">
            <td class="p-2.5 font-bold text-slate-800">
                <div class="flex items-center gap-2">
                    <div class="w-6 h-6 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-bold">${escapeHtml(initial)}</div>
                    ${escapeHtml(p.ad)}
                </div>
            </td>
            <td class="p-2.5 font-mono font-bold text-godeer-blue">${escapeHtml(p.username)}</td>
            <td class="p-2.5">
                <span class="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                    🔒 Hashli (scrypt)
                </span>
            </td>
            <td class="p-2.5 font-semibold text-slate-700">${escapeHtml(p.rol)}</td>
            <td class="p-2.5 text-slate-500 max-w-xs truncate" title="${escapeHtml(alanListesi)}">
                ${escapeHtml(alanListesi)}
            </td>
            <td class="p-2.5 text-right space-x-2 whitespace-nowrap">
                <button onclick="openResetPasswordModal(${Number(p.id)})" class="text-amber-600 hover:text-amber-800 font-bold text-xs">Şifre Sıfırla</button>
                <button onclick="openEditUserModal(${Number(p.id)})" class="text-indigo-600 hover:text-indigo-800 font-bold text-xs">Düzenle</button>
                ${p.username !== 'yonetici' ? `<button onclick="silPersonel(${Number(p.id)})" class="text-rose-500 hover:text-rose-700 font-bold text-xs">Sil</button>` : ''}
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
        'Stok Girişi & Mal Kabul',
        'Raflar Arası Transfer',
        'Fiziki Sayım & Raf Fark Düzeltme',
        'Raf Sorgulama & Uyuşmazlık Kontrolü',
        'Stok Çıkış & Sevkiyat Yükleme',
        'Kritik Stok Görme & Tedarik Talebi Oluşturma',
        'Genel Ürün Kataloğu Görüntüleme'
    ],
    giris: [
        'Stok Girişi & Mal Kabul',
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
        'Stok Çıkış & Sevkiyat Yükleme',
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

function togglePasswordVisibility(inputId, btnEl = null) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const willShow = input.type === 'password';
    input.type = willShow ? 'text' : 'password';

    const btn = btnEl || input.parentElement?.querySelector('button');
    if (btn) {
        btn.innerHTML = `<i data-lucide="${willShow ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`;
        btn.title = willShow ? 'Şifreyi Gizle' : 'Şifreyi Göster';
        btn.setAttribute('aria-label', btn.title);
        window.lucide?.createIcons();
    }
}

function resetPasswordInputVisibility(inputId) {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.type = 'password';
    const btn = input.parentElement?.querySelector('button');
    if (btn) {
        btn.innerHTML = '<i data-lucide="eye" class="w-4 h-4"></i>';
        btn.title = 'Şifreyi Göster/Gizle';
        btn.setAttribute('aria-label', btn.title);
    }
}

function openYeniPersonelModal() {
    const form = document.querySelector('#modal-personel form');
    if (form) form.reset();
    resetPasswordInputVisibility('yeni-per-sifre');
    const sel = document.getElementById('yeni-per-rol-tipi');
    if (sel) sel.value = 'ozel';
    applyCheckboxesByRol('alan-chk', 'ozel');
    document.getElementById('modal-personel')?.classList.remove('hidden');
    window.lucide?.createIcons();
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
    const ad = (document.getElementById('yeni-per-ad')?.value || '').trim();
    const username = (document.getElementById('yeni-per-username')?.value || '').trim().toLowerCase();
    const sifre = (document.getElementById('yeni-per-sifre')?.value || '').trim();
    const rol = (document.getElementById('yeni-per-rol')?.value || '').trim();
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
        return showToast('HATA: Lütfen personelin sorumlu olduğu en az 1 alan seçiniz!', 'error');
    }

    try {
        await apiFetch('/api/personeller', {
            method: 'POST',
            body: { ad, username, sifre, rol, alanlar, rolTipi }
        });
        closeYeniPersonelModal();
        await syncFromServer(true);
        showToast(`Personel Tanımlandı: ${ad} (${rol})`, 'success');
    } catch (err) {
        showToast(`Personel Kayıt Hatası: ${err.message}`, 'error');
    }
}

async function silPersonel(id) {
    const onay = window.confirm('Bu personeli silmek istediğinize emin misiniz?');
    if (!onay) return;

    try {
        await apiFetch('/api/personeller', {
            method: 'DELETE',
            body: { id }
        });
        await syncFromServer(true);
        showToast('Personel kaydı silindi ve diğer cihazlardan da kaldırıldı.', 'info');
    } catch (err) {
        showToast(`Silme Hatası: ${err.message}`, 'error');
    }
}

function openEditUserModal(id) {
    const user = APP_STATE.personeller.find(p => p.id === id);
    if (!user) return;
    document.getElementById('edit-user-id').value = user.id;
    document.getElementById('edit-user-ad').value = user.ad;
    document.getElementById('edit-user-username').value = user.username;
    const sifreEl = document.getElementById('edit-user-sifre');
    if (sifreEl) sifreEl.value = '';
    resetPasswordInputVisibility('edit-user-sifre');
    const rolInput = document.getElementById('edit-user-rol');
    if (rolInput) rolInput.value = user.rol;
    const rolTipiSelect = document.getElementById('edit-user-rol-tipi');
    if (rolTipiSelect) rolTipiSelect.value = user.rolTipi || 'ozel';

    const mevcutAlanlar = Array.isArray(user.alanlar) ? user.alanlar : [];
    document.querySelectorAll('input[name="edit-alan-chk"]').forEach(cb => {
        cb.checked = mevcutAlanlar.includes(cb.value);
    });

    document.getElementById('modal-edit-user')?.classList.remove('hidden');
    window.lucide?.createIcons();
}

function openResetPasswordModal(id) {
    const user = APP_STATE.personeller.find(p => p.id === id);
    if (!user) return;
    const idEl = document.getElementById('reset-pass-user-id');
    const infoEl = document.getElementById('reset-pass-user-info');
    const inputEl = document.getElementById('reset-pass-input');
    if (idEl) idEl.value = user.id;
    if (infoEl) {
        infoEl.innerHTML = `<div class="font-bold text-slate-800">${escapeHtml(user.ad)}</div>` +
            `<div class="text-[11px] text-slate-500">Kullanıcı Adı: <span class="font-mono font-bold text-godeer-blue">${escapeHtml(user.username)}</span> &bull; ${escapeHtml(user.rol)}</div>`;
    }
    if (inputEl) inputEl.value = '';
    resetPasswordInputVisibility('reset-pass-input');
    document.getElementById('modal-reset-password')?.classList.remove('hidden');
    window.lucide?.createIcons();
    setTimeout(() => inputEl?.focus(), 50);
}

function closeResetPasswordModal() {
    document.getElementById('modal-reset-password')?.classList.add('hidden');
    const inputEl = document.getElementById('reset-pass-input');
    if (inputEl) inputEl.value = '';
    resetPasswordInputVisibility('reset-pass-input');
}

async function handleResetPassword(event) {
    event.preventDefault();
    const id = parseInt(document.getElementById('reset-pass-user-id')?.value || '', 10);
    const sifre = (document.getElementById('reset-pass-input')?.value || '').trim();
    if (!id) return;
    if (sifre.length < 4) {
        return showToast('HATA: Yeni şifre en az 4 karakter olmalıdır!', 'error');
    }

    const user = APP_STATE.personeller.find(p => p.id === id);
    const btn = document.getElementById('btn-reset-pass-save');
    if (btn) btn.disabled = true;
    try {
        await apiFetch('/api/personeller', {
            method: 'PATCH',
            body: { id, sifre }
        });
        closeResetPasswordModal();
        showToast(`${user ? user.ad : 'Personel'} için yeni şifre scrypt ile hashlenerek güncellendi.`, 'success');
    } catch (err) {
        showToast(`Şifre Sıfırlama Hatası: ${err.message}`, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

function closeEditUserModal() {
    document.getElementById('modal-edit-user')?.classList.add('hidden');
}

async function handleSaveEditUser(event) {
    event.preventDefault();
    const id = parseInt(document.getElementById('edit-user-id')?.value || '', 10);
    const ad = (document.getElementById('edit-user-ad')?.value || '').trim();
    const username = (document.getElementById('edit-user-username')?.value || '').trim().toLowerCase();
    const sifre = (document.getElementById('edit-user-sifre')?.value || '').trim();
    const rol = (document.getElementById('edit-user-rol')?.value || '').trim();
    const rolTipi = document.getElementById('edit-user-rol-tipi')?.value || 'ozel';

    let alanlar = [];
    document.querySelectorAll('input[name="edit-alan-chk"]:checked').forEach(cb => {
        alanlar.push(cb.value);
    });
    if (alanlar.length === 0) {
        alanlar = getDefaultAlanlarByRol(rolTipi);
    }

    try {
        await apiFetch('/api/personeller', {
            method: 'PUT',
            body: { id, ad, username, sifre, rol, rolTipi, alanlar }
        });
        closeEditUserModal();
        await syncFromServer(true);
        showToast(`${ad} için görev ve sorumlu alanlar güncellendi!`, 'success');
    } catch (err) {
        showToast(`Güncelleme Hatası: ${err.message}`, 'error');
    }
}

// ==========================================
// 11. ANA ÜRÜN DROPDOWNLARI & GENEL ÜRÜN KATALOĞU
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
        <option value="${escapeHtml(g.anaKod)}">${escapeHtml(g.anaKod)} - ${escapeHtml(g.urunAdi)} (${g.bedenSayisi} Beden | Stok: ${g.toplamStok})</option>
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

    window.refreshSearchableUrunDropdowns?.(false);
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
    const canPlaceShelf = currentAllowedViews.includes('kontrol');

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
            : `<span class="font-mono font-bold text-orange-600">${escapeHtml(u.raf_konumu)}</span>`;

        const minStokCell = isYonetici
            ? `<div class="flex items-center gap-1">
                    <input type="number" id="min-stok-input-${u.id}" min="0" value="${minStok}" class="w-14 text-xs font-bold text-center border border-slate-300 rounded-lg px-1.5 py-1 bg-white outline-none focus:ring-2 focus:ring-indigo-500">
                    <button onclick="updateMinStok(${u.id})" title="Min. Stok Kaydet" class="bg-indigo-600 hover:bg-indigo-700 text-white px-2 py-1 rounded-lg text-[10px] font-bold">Kaydet</button>
               </div>`
            : `<span class="font-bold text-slate-600">${minStok}</span>`;

        return `
            <tr class="hover:bg-slate-50 border-b border-slate-100 ${isBosta ? 'bg-orange-50/40' : (u.mevcut_stok <= minStok ? 'bg-rose-50/30' : '')}">
                <td class="p-3 font-mono font-bold text-godeer-blue">${escapeHtml(baseKod)}</td>
                <td class="p-3 font-semibold text-slate-600">${escapeHtml(u.kategori)}</td>
                <td class="p-3 font-bold text-slate-800">${escapeHtml(getBaseUrunAdi(u))}</td>
                <td class="p-3 text-slate-700 font-black">${escapeHtml(u.beden)}</td>
                <td class="p-3">${rafCell}</td>
                <td class="p-3 font-black text-sm text-slate-900">${u.mevcut_stok}</td>
                <td class="p-3">${minStokCell}</td>
                <td class="p-3">${durumBadge}</td>
                <td class="p-3">
                    <button onclick="tetikleSiparis('${escapeJsAttr(baseKod)}', ${u.id})" class="bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 rounded-lg text-xs font-semibold shadow-sm transition whitespace-nowrap">
                        Tedarik İste
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

async function updateMinStok(urunId) {
    const input = document.getElementById(`min-stok-input-${urunId}`);
    if (!input) return;
    const yeniMin = parseInt(input.value, 10);
    if (isNaN(yeniMin) || yeniMin < 0) {
        return showToast('HATA: Minimum stok seviyesi negatif (-) olamaz!', 'error');
    }
    const u = APP_STATE.urunler.find(x => x.id === urunId);
    if (!u) return;

    try {
        await apiFetch('/api/urunler', {
            method: 'PATCH',
            body: { id: urunId, kritik_stok: yeniMin }
        });
        await syncFromServer(true);
        showToast(`${getBaseUrunKodu(u)} (${u.beden}) için minimum stok seviyesi ${yeniMin} olarak güncellendi.`, 'success');
    } catch (err) {
        showToast(`Güncelleme Hatası: ${err.message}`, 'error');
    }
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
        (u.urun_adi || '').toLowerCase().includes(q) ||
        getBaseUrunKodu(u).toLowerCase().includes(q) ||
        (u.beden || '').toLowerCase().includes(q) ||
        (u.raf_konumu || '').toLowerCase().includes(q) ||
        (u.kategori || '').toLowerCase().includes(q)
    );
    renderKatalog(filtered);
}

// ==========================================
// 12. BİLDİRİM / TOAST MESAJLARI (XSS-GÜVENLİ textContent)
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
    const iconEl = document.createElement('i');
    iconEl.setAttribute('data-lucide', icon);
    iconEl.className = 'w-4 h-4 shrink-0';
    const textEl = document.createElement('span');
    textEl.textContent = String(message == null ? '' : message);

    toast.appendChild(iconEl);
    toast.appendChild(textEl);
    container.appendChild(toast);
    window.lucide?.createIcons();

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// ==========================================
// 13. ÜRÜN LİSTESİ SEÇİM KORUMASI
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
        if (!currentUser) return;
        IDS.forEach(id => {
            const sel = document.getElementById(id);
            const saved = userValues[id];
            if (!sel || !saved || sel.value !== '') return;
            if (![...sel.options].some(o => o.value === saved)) return;
            sel.value = saved;
            window.refreshSearchableUrunDropdowns?.(false);
        });
    }, 250);
})();

// ==========================================
// 13B. AÇILIR LİSTE İÇİ MANUEL ÜRÜN ARAMA (STOK GİRİŞ & ÇIKIŞ)
// ==========================================
(function installSearchableUrunDropdowns() {
    const TARGET_IDS = ['giris-urun-select', 'cikis-urun-select'];
    const instances = new Map();

    function closeAll(exceptId = null) {
        instances.forEach((inst, id) => {
            if (id !== exceptId) inst.panel.classList.add('hidden');
        });
    }

    function ensureInstance(sel) {
        if (!sel) return null;
        const existing = instances.get(sel.id);
        if (existing) {
            // Ekran şablonu yeniden yüklendiyse (yeni <select>) eski, DOM'dan kopmuş örneği at
            if (existing.sel === sel && existing.wrap.isConnected) return existing;
            instances.delete(sel.id);
        }
        if (sel.dataset.searchableMounted === '1') return null;

        sel.dataset.searchableMounted = '1';
        sel.classList.add('hidden');

        const wrap = document.createElement('div');
        wrap.className = 'relative flex-1 min-w-0';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'w-full text-left text-xs font-mono border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 hover:bg-white focus:bg-white outline-none focus:ring-2 focus:ring-blue-500 flex items-center justify-between gap-2 transition';

        const labelSpan = document.createElement('span');
        labelSpan.className = 'truncate text-slate-700';
        labelSpan.textContent = '-- Ana Ürün Seçiniz --';

        const arrowSpan = document.createElement('span');
        arrowSpan.className = 'shrink-0 text-slate-400 text-[10px]';
        arrowSpan.textContent = '▼';

        btn.appendChild(labelSpan);
        btn.appendChild(arrowSpan);

        const panel = document.createElement('div');
        panel.className = 'hidden absolute left-0 top-full mt-1 w-full min-w-[280px] sm:min-w-[380px] bg-white border border-slate-300 rounded-xl shadow-2xl z-50 overflow-hidden';

        const searchWrap = document.createElement('div');
        searchWrap.className = 'p-2 border-b border-slate-200 bg-slate-50';

        const searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.placeholder = '🔍 Ürün kodu veya adı ile manuel ara...';
        searchInput.className = 'w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white outline-none focus:ring-2 focus:ring-blue-500';
        searchWrap.appendChild(searchInput);

        const listBox = document.createElement('div');
        listBox.className = 'max-h-72 overflow-y-auto divide-y divide-slate-100';

        panel.appendChild(searchWrap);
        panel.appendChild(listBox);

        wrap.appendChild(btn);
        wrap.appendChild(panel);
        sel.parentNode.insertBefore(wrap, sel);

        const inst = { sel, wrap, btn, labelSpan, panel, searchInput, listBox };
        instances.set(sel.id, inst);

        function renderList() {
            const q = searchInput.value.trim().toLocaleLowerCase('tr');
            const opts = [...sel.options].filter(o => {
                if (!q) return true;
                return o.value === '' || o.textContent.toLocaleLowerCase('tr').includes(q);
            });

            if (opts.length === 0 || (q && opts.every(o => o.value === ''))) {
                listBox.innerHTML = '<div class="p-3 text-center text-xs text-slate-400 italic">Eşleşen ürün bulunamadı.</div>';
                return;
            }

            listBox.innerHTML = '';
            opts.forEach(o => {
                if (q && o.value === '') return;
                const itemBtn = document.createElement('button');
                itemBtn.type = 'button';
                const selected = sel.value === o.value;
                itemBtn.className = `w-full text-left px-3 py-2 text-xs font-mono transition ${
                    selected
                        ? 'bg-blue-600 text-white font-bold'
                        : 'text-slate-700 hover:bg-blue-50'
                }`;
                itemBtn.textContent = o.textContent;
                itemBtn.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    sel.value = o.value;
                    sel.dispatchEvent(new Event('change', { bubbles: true }));
                    syncLabel();
                    panel.classList.add('hidden');
                });
                listBox.appendChild(itemBtn);
            });
        }

        function syncLabel() {
            const opt = [...sel.options].find(o => o.value === sel.value);
            labelSpan.textContent = opt ? opt.textContent : '-- Ana Ürün Seçiniz --';
        }

        btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const isHidden = panel.classList.contains('hidden');
            closeAll(sel.id);
            if (isHidden) {
                panel.classList.remove('hidden');
                renderList();
                setTimeout(() => searchInput.focus(), 10);
            } else {
                panel.classList.add('hidden');
            }
        });

        searchInput.addEventListener('input', renderList);
        searchInput.addEventListener('click', (ev) => ev.stopPropagation());
        sel.addEventListener('change', syncLabel);

        inst.renderList = renderList;
        inst.syncLabel = syncLabel;
        syncLabel();
        return inst;
    }

    window.refreshSearchableUrunDropdowns = (clearSearch = false) => {
        TARGET_IDS.forEach(id => {
            const sel = document.getElementById(id);
            if (!sel) return;
            const inst = ensureInstance(sel);
            if (!inst) return;
            if (clearSearch) {
                inst.searchInput.value = '';
                inst.panel.classList.add('hidden');
            }
            inst.syncLabel();
            if (!inst.panel.classList.contains('hidden')) {
                inst.renderList();
            }
        });
    };

    document.addEventListener('click', (e) => {
        const inside = [...instances.values()].some(inst => inst.wrap.contains(e.target));
        if (!inside) closeAll();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeAll();
    });
})();

// ==========================================
// 14. YENİ ÜRÜN TANIMLAMA ("+ Yeni Ürün Tanımla" butonu)
// ==========================================
(function installYeniUrunModulu() {
    const KATEGORI_ONEK = { 'Kadın': 'W', 'Erkek': 'M', 'Çocuk': 'K', 'Bebek': 'B' };
    const $ = (id) => document.getElementById(id);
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
        const urunler = APP_STATE.urunler || [];
        const uniq = (arr) => [...new Set(arr.filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'tr'));
        const opt = (v) => `<option value="${escapeHtml(v)}"></option>`;
        $('yu-raf-list').innerHTML = '';
        $('yu-alt-list').innerHTML = uniq(urunler.map(u => u.alt_kategori)).map(opt).join('');
    }

    function openModal() {
        if (!currentUser || !currentAllowedViews.includes('giris')) return;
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
            await apiFetch('/api/urunler', {
                method: 'POST',
                body: {
                    urun_kodu: kod,
                    urun_adi: ad,
                    kategori,
                    alt_kategori: alt || 'Diğer',
                    renk,
                    beden,
                    raf_konumu: raf,
                    mevcut_stok: miktar,
                    kritik_stok: minStok,
                    kaynak_tedarikci: kaynak
                }
            });

            closeModal();
            await syncFromServer(true);
            showToast(`Yeni ürün tanımlandı: ${kod} (${beden}) - ${ad} (${miktar} adet -> ${raf} rafına alındı)`, 'success');
        } catch (err) {
            setErr(err && err.message ? err.message : String(err));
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
