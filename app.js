/**
 * GODEER Depo ve Stok Yönetim Sistemi (WMS) - CENG 409
 */
const SUPABASE_URL = 'https://eqoegtyftvuzvmsvjcmb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_KNPIG3Le3PHV2Yb4rhKRTw_i_gvsQXT';
const supabaseClient = window.supabase?.createClient ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

// ==========================================
// 1. KOMPAKT 400 ÜRÜN ÜRETİCİ (K, E, C, B - Beden & Renk Kodlu)
// ==========================================
function generate400Products() {
    const RENKLER = [['101','Beyaz'],['102','Siyah'],['103','Lacivert'],['104','Gri'],['105','Bej'],['106','Mavi'],['107','Haki'],['108','Bordo'],['109','Pembe'],['110','Taba']];
    const BEDENLER = {
        K: [['01','XS'],['02','S'],['03','M'],['04','L'],['05','XL']],
        E: [['01','XS'],['02','S'],['03','M'],['04','L'],['05','XL']],
        C: [['11','3-4 Yaş'],['12','5-6 Yaş'],['13','7-8 Yaş'],['14','9-10 Yaş'],['15','11-12 Yaş']],
        B: [['21','0-3 Ay'],['22','3-6 Ay'],['23','6-9 Ay'],['24','9-12 Ay'],['25','12-18 Ay'],['26','18-24 Ay']]
    };
    const KATEGORILER = [
        { ad: 'Kadın', h: 'K', raf: 'A', tipler: [[1,'Üst Giyim','Basic Tişört'],[1,'Üst Giyim','V Yaka Bluz'],[1,'Üst Giyim','Poplin Gömlek'],[1,'Üst Giyim','Keten Gömlek'],[2,'Triko & Sweat','Fitilli Kazak'],[2,'Triko & Sweat','Kapüşonlu Sweatshirt'],[3,'Alt Giyim','Straight Jean'],[3,'Alt Giyim','Palazzo Pantolon'],[4,'Elbise & Tulum','Şifon Elbise'],[5,'Dış Giyim','Kuşaklı Trençkot']] },
        { ad: 'Erkek', h: 'E', raf: 'B', tipler: [[1,'Üst Giyim','Pamuklu Tişört'],[1,'Üst Giyim','Polo Tişört'],[1,'Üst Giyim','Oxford Gömlek'],[1,'Üst Giyim','Oduncu Gömleği'],[2,'Triko & Sweat','Merinos Kazak'],[2,'Triko & Sweat','Şardonlu Sweatshirt'],[3,'Alt Giyim','Chino Pantolon'],[3,'Alt Giyim','Slim Jean'],[4,'Takım & Pijama','Klasik Takım Elbise'],[5,'Dış Giyim','Şişme Mont']] },
        { ad: 'Çocuk', h: 'C', raf: 'C', tipler: [[1,'Üst Giyim','Baskılı Çocuk Tişört'],[1,'Üst Giyim','Okul Gömleği'],[2,'Triko & Sweat','Çizgili Çocuk Triko'],[2,'Triko & Sweat','Kulaklı Peluş Sweatshirt'],[3,'Alt Giyim','Esnek Çocuk Tayt'],[3,'Alt Giyim','Kargo Jogger Pantolon'],[4,'Elbise & Tulum','Tül Prenses Elbise'],[4,'Elbise & Tulum','Kot Bahçıvan Tulum'],[5,'Dış Giyim','Su Geçirmez Kayak Montu'],[6,'Ayakkabı & Aksesuar','Işıklı Spor Ayakkabı']] },
        { ad: 'Bebek', h: 'B', raf: 'D', tipler: [[1,'Üst Giyim','Organik Çıtçıtlı Body'],[1,'Üst Giyim','Kruvaze Bebek Zıbın'],[2,'Triko & Sweat','Örgü Bebek Hırkası'],[2,'Triko & Sweat','Polar Bebek Sweatshirt'],[3,'Alt Giyim','Patikli Bebek Pantolon'],[3,'Alt Giyim','Müslin Bloomer Şort'],[4,'Tulum & Takım','Peluş Kulaklı Tulum'],[4,'Tulum & Takım','Hastane Çıkışı Seti'],[5,'Dış Giyim','Kapitone Bebek Montu'],[6,'Ayakkabı & Patik','İlk Adım Pandufu']] }
    ];

    const urunler = [];
    let id = 1;
    KATEGORILER.forEach(kat => {
        for (let i = 0; i < 100; i++) {
            const [grupNo, altKat, temelAd] = kat.tipler[i % kat.tipler.length];
            const seriNo = Math.floor(i / kat.tipler.length) + 1;
            const sira = String(i + 1).padStart(3, '0');
            const [bKod, bAd] = BEDENLER[kat.h][i % BEDENLER[kat.h].length];
            const [rKod, rAd] = RENKLER[(i + grupNo) % RENKLER.length];
            urunler.push({
                id: id++,
                urun_kodu: `${kat.h}-${grupNo}-${sira}-${bKod}-${rKod}`,
                urun_adi: `${temelAd} Seri-${seriNo} (${rAd})`,
                kategori: kat.ad,
                alt_kategori: altKat,
                renk: rAd,
                beden: bAd,
                raf_konumu: `${kat.raf}-${String(Math.floor(i / 10) + 1).padStart(2, '0')}-${String((i % 10) + 1).padStart(2, '0')}`,
                mevcut_stok: i % 19 === 3 ? 4 : ((i % 6 + 2) * 5),
                kritik_stok: 8
            });
        }
    });
    return urunler;
}

const DEFAULT_USERS = [
    { id: 1, ad: 'Mertcan Tuna', username: 'yonetici', sifre: '1234', rol: 'Depo Müdürü / Yönetici', alanlar: ['Tüm Sistem ve Yönetim', 'Personel Ekleme & Yetki Yönetimi', 'Mağaza & Fabrika İade Onay Masası'], rolTipi: 'yonetici' },
    { id: 2, ad: 'Ahmet Yılmaz', username: 'giris', sifre: '1234', rol: 'Stok Giriş Personeli', alanlar: ['Stok Girişi & Mal Kabul (Peron-A)', 'Genel Ürün Kataloğu Görüntüleme'], rolTipi: 'giris' },
    { id: 3, ad: 'Mehmet Demir', username: 'kontrol', sifre: '1234', rol: 'Stok Kontrol Personeli', alanlar: ['Raflar Arası Transfer', 'Fiziki Sayım & Raf Fark Düzeltme', 'Raf Sorgulama & Uyuşmazlık Kontrolü', 'Genel Ürün Kataloğu Görüntüleme'], rolTipi: 'kontrol' },
    { id: 4, ad: 'Selin Kaya', username: 'cikis', sifre: '1234', rol: 'Stok Çıkış Personeli', alanlar: ['Stok Çıkış & Sevkiyat Yükleme (Peron-B)', 'Genel Ürün Kataloğu Görüntüleme'], rolTipi: 'cikis' }
];

const DEFAULT_STATE = {
    version: '2.5',
    urunler: generate400Products(),
    personeller: [...DEFAULT_USERS],
    girisHareketleri: [{ saat: '10:15', urunKodu: 'E-1-001-01-102', urunAdi: 'Pamuklu Tişört Seri-1 (Siyah)', miktar: 20, raf: 'B-01-01', personel: 'Ahmet Yılmaz' }],
    cikisHareketleri: [{ saat: '13:10', urunKodu: 'E-1-002-02-103', urunAdi: 'Polo Tişört Seri-1 (Lacivert)', miktar: 15, raf: 'B-01-02', magaza: 'GODEER Cevahir AVM', personel: 'Selin Kaya' }],
    sayimHareketleri: [{ tarih: 'Bugün 09:30', urun: 'Straight Jean Seri-1 (Haki)', eski: 6, yeni: 4, fark: -2, gerekce: 'Askıda defolu ürün ayrıldı' }],
    onayTalepleri: [
        { id: 101, tip: 'MAGAZA_TALEBI', baslik: 'GODEER Cevahir AVM Acil Sevkiyat', urun: 'Basic Tişört Seri-1 (Siyah)', miktar: 10, tarih: 'Bugün 15:30', durum: 'BEKLEMEDE' },
        { id: 102, tip: 'FABRIKA_IADE', baslik: 'Fabrika Geri Çağırma (Dikiş Hatası)', urun: 'Chino Pantolon Seri-1 (Bordo)', miktar: 5, tarih: 'Bugün 14:10', durum: 'BEKLEMEDE' }
    ]
};

function loadState() {
    try {
        const parsed = JSON.parse(localStorage.getItem('godeer_wms_state'));
        if (parsed?.version === '2.5') return parsed;
    } catch {}
    localStorage.setItem('godeer_wms_state', JSON.stringify(DEFAULT_STATE));
    return DEFAULT_STATE;
}
const saveState = (s) => localStorage.setItem('godeer_wms_state', JSON.stringify(s));

let APP_STATE = loadState(), currentUser = null, currentActiveView = null, aktifKategoriFiltre = 'hepsi';

// ==========================================
// 2. SUPABASE SENKRONİZASYON (Giriş hesaplarını bozmadan)
// ==========================================
async function syncFromSupabase() {
    if (!supabaseClient) return;
    try {
        const { data: u } = await supabaseClient.from('urunler').select('*').order('id');
        if (u?.length >= 400) APP_STATE.urunler = u;

        const { data: p } = await supabaseClient.from('personeller').select('*').order('id');
        if (p?.length > 0) {
            const dbUsers = p.map(x => ({ ...x, rolTipi: x.rol_tipi || x.rolTipi || 'ozel' }));
            const merged = [...DEFAULT_USERS];
            dbUsers.forEach(du => { if (!merged.some(m => m.username === du.username)) merged.push(du); });
            APP_STATE.personeller = merged;
        }
        saveState(APP_STATE);
        if (currentUser) refreshAllUI();
    } catch (e) { console.warn('Bulut senkronizasyon atlandı:', e); }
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
    syncFromSupabase();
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

function handleLogin(event) {
    if (event) event.preventDefault();
    const uInput = (document.getElementById('login-username')?.value || '').trim().toLowerCase();
    const pInput = (document.getElementById('login-password')?.value || '').trim();
    const user = APP_STATE.personeller.find(p => p.username.toLowerCase() === uInput && String(p.sifre) === pInput);

    if (!user) {
        showToast('HATA: Kullanıcı adı veya şifre hatalı!', 'error');
        return;
    }
    currentUser = user;
    sessionStorage.setItem('godeer_active_user', JSON.stringify(user));
    startAppWithUser(user);
    showToast(`Giriş Yapıldı: ${user.ad}`, 'success');
}

function handleLogout() {
    currentUser = null;
    sessionStorage.removeItem('godeer_active_user');
    showLoginScreen();
}

function startAppWithUser(user) {
    document.getElementById('login-screen')?.classList.add('hidden');
    document.getElementById('app-shell')?.classList.remove('hidden');
    document.getElementById('header-user-name').textContent = user.ad;
    document.getElementById('header-user-role').textContent = user.rol;
    document.getElementById('header-user-avatar').textContent = user.ad.charAt(0);
    buildNavigation(user);
    refreshAllUI();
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
    nav.innerHTML = items.map(i => `<button onclick="setActiveView('${i.id}')" id="nav-btn-${i.id}" class="nav-view-btn px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition text-blue-200 hover:bg-white/10"><i data-lucide="${i.icon}" class="w-3.5 h-3.5"></i><span>${i.label}</span></button>`).join('');
    setActiveView(items[0].id);
}

function setActiveView(viewId) {
    currentActiveView = viewId;
    document.querySelectorAll('.role-view').forEach(v => v.classList.add('hidden'));
    document.getElementById(`view-${viewId}`)?.classList.remove('hidden');
    document.querySelectorAll('.nav-view-btn').forEach(b => b.classList.replace('bg-orange-500', 'text-blue-200'));
    const btn = document.getElementById(`nav-btn-${viewId}`);
    if (btn) { btn.classList.remove('text-blue-200'); btn.classList.add('bg-orange-500', 'text-white', 'shadow'); }
    window.lucide?.createIcons();
}

function refreshAllUI() {
    renderDropdowns(); renderKatalog(); renderGirisHareketleri(); renderCikisHareketleri();
    renderSayimHareketleri(); renderRafHaritasi(); renderOnayTalepleri(); renderPersoneller(); updateYoneticiKPI();
    window.lucide?.createIcons();
}

// ==========================================
// 4. DEPO OPERASYONLARI (GİRİŞ, KONTROL, ÇIKIŞ, YÖNETİM)
// ==========================================
function updateGirisOneriRaf() {
    const u = APP_STATE.urunler.find(x => x.id == document.getElementById('giris-urun-select').value);
    document.getElementById('giris-oneri-raf').textContent = u ? u.raf_konumu : '--';
    document.getElementById('giris-hedef-raf').value = u ? u.raf_konumu : '';
}

async function handleMalKabul(e) {
    e.preventDefault();
    const u = APP_STATE.urunler.find(x => x.id === parseInt(document.getElementById('giris-urun-select').value));
    const miktar = parseInt(document.getElementById('giris-miktar').value);
    const raf = document.getElementById('giris-hedef-raf').value.trim().toUpperCase();
    if (!u || isNaN(miktar) || miktar <= 0) return showToast('HATA: Geçerli ürün ve miktar giriniz!', 'error');

    u.mevcut_stok += miktar; u.raf_konumu = raf;
    APP_STATE.girisHareketleri.unshift({ saat: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }), urunKodu: u.urun_kodu, urunAdi: u.urun_adi, miktar, raf, personel: currentUser?.ad || 'Mal Kabul' });
    saveState(APP_STATE); refreshAllUI();
    supabaseClient?.from('urunler').update({ mevcut_stok: u.mevcut_stok, raf_konumu: raf }).eq('id', u.id);
    showToast(`+${miktar} adet ${u.urun_adi} -> ${raf} rafına eklendi.`, 'success');
    e.target.reset();
}

function renderGirisHareketleri() {
    let toplam = 0;
    document.getElementById('giris-hareket-tablo').innerHTML = APP_STATE.girisHareketleri.map(h => {
        toplam += h.miktar;
        return `<tr class="hover:bg-slate-50"><td class="p-2.5 font-mono text-slate-500">${h.saat}</td><td class="p-2.5"><span class="font-mono font-bold block">${h.urunKodu}</span><span>${h.urunAdi}</span></td><td class="p-2.5 text-emerald-700 font-bold">+${h.miktar}</td><td class="p-2.5 font-mono font-bold text-godeer-blue">${h.raf}</td><td class="p-2.5">${h.personel}</td></tr>`;
    }).join('');
    document.getElementById('bugun-giris-toplam').textContent = `${toplam} adet`;
}

function switchKontrolTab(tabId) {
    document.querySelectorAll('.kontrol-tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.kontrol-tab-btn').forEach(b => b.className = 'kontrol-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-200 text-slate-700');
    document.getElementById(`kontrol-tab-${tabId}`)?.classList.remove('hidden');
    const btn = document.getElementById(`kontrol-tab-btn-${tabId}`);
    if (btn) btn.className = 'kontrol-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 text-white';
}

function updateTransferMevcutRaf() {
    const u = APP_STATE.urunler.find(x => x.id == document.getElementById('transfer-urun-select').value);
    document.getElementById('transfer-kaynak-raf').value = u ? `${u.raf_konumu} (${u.mevcut_stok} ad.)` : '';
}

async function handleRafTransfer(e) {
    e.preventDefault();
    const u = APP_STATE.urunler.find(x => x.id === parseInt(document.getElementById('transfer-urun-select').value));
    const adet = parseInt(document.getElementById('transfer-adet').value);
    const hedefRaf = document.getElementById('transfer-hedef-raf').value.trim().toUpperCase();
    if (!u || u.raf_konumu === hedefRaf) return showToast('HATA: Hedef raf kaynak raf ile aynı olamaz!', 'error');
    if (adet > u.mevcut_stok) return showToast('HATA: Mevcut stoktan fazla transfer edilemez!', 'error');

    const eski = u.raf_konumu; u.raf_konumu = hedefRaf;
    saveState(APP_STATE); refreshAllUI();
    supabaseClient?.from('urunler').update({ raf_konumu: hedefRaf }).eq('id', u.id);
    showToast(`TRANSFER: ${u.urun_adi} (${eski} -> ${hedefRaf})`, 'success');
    e.target.reset();
}

function updateSayimMevcut() {
    const u = APP_STATE.urunler.find(x => x.id == document.getElementById('sayim-urun-select').value);
    document.getElementById('sayim-sistem-stok').value = u ? `${u.mevcut_stok} adet` : '';
    calculateSayimFarki();
}

function calculateSayimFarki() {
    const u = APP_STATE.urunler.find(x => x.id == document.getElementById('sayim-urun-select').value);
    const val = document.getElementById('sayim-fiziki-adet').value;
    const badge = document.getElementById('sayim-fark-badge');
    if (!u || val === '') { badge.textContent = '0 adet'; return; }
    const fark = parseInt(val) - u.mevcut_stok;
    badge.textContent = fark === 0 ? 'Tam Uyumlu' : (fark > 0 ? `+${fark} Fazla` : `${fark} Eksik`);
}

async function handleSayimDuzeltme(e) {
    e.preventDefault();
    const u = APP_STATE.urunler.find(x => x.id === parseInt(document.getElementById('sayim-urun-select').value));
    const fiziki = parseInt(document.getElementById('sayim-fiziki-adet').value);
    const gerekce = document.getElementById('sayim-aciklama').value.trim();
    if (!u || isNaN(fiziki)) return;

    const eski = u.mevcut_stok, fark = fiziki - eski; u.mevcut_stok = fiziki;
    APP_STATE.sayimHareketleri.unshift({ tarih: 'Bugün ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }), urun: u.urun_adi, eski, yeni: fiziki, fark, gerekce });
    saveState(APP_STATE); refreshAllUI();
    supabaseClient?.from('urunler').update({ mevcut_stok: fiziki }).eq('id', u.id);
    showToast(`SAYIM GÜNCELLENDİ: ${eski} -> ${fiziki}`, 'info');
    e.target.reset();
}

function renderSayimHareketleri() {
    document.getElementById('sayim-log-tablo').innerHTML = APP_STATE.sayimHareketleri.map(s => `<tr class="hover:bg-slate-50"><td class="p-2 text-slate-500">${s.tarih}</td><td class="p-2 font-semibold">${s.urun}</td><td class="p-2">${s.eski} &rarr; <strong>${s.yeni}</strong></td><td class="p-2 font-bold ${s.fark < 0 ? 'text-rose-600' : 'text-blue-600'}">${s.fark > 0 ? '+' : ''}${s.fark}</td><td class="p-2 italic text-slate-500">${s.gerekce}</td></tr>`).join('');
}

function renderRafHaritasi(filtre = '') {
    const list = APP_STATE.urunler.filter(u => u.raf_konumu.toLowerCase().includes(filtre.toLowerCase()) || u.urun_adi.toLowerCase().includes(filtre.toLowerCase()) || u.urun_kodu.toLowerCase().includes(filtre.toLowerCase())).slice(0, 60);
    document.getElementById('raf-kartlari-grid').innerHTML = list.map(u => `<div class="p-3 rounded-xl border bg-slate-50"><div class="flex justify-between text-xs mb-1"><span class="font-mono font-bold text-godeer-blue px-2 py-0.5 rounded bg-blue-100">${u.raf_konumu}</span><span class="font-semibold">${u.beden}</span></div><p class="font-mono text-[10px] text-slate-500">${u.urun_kodu}</p><h5 class="font-bold text-xs line-clamp-1">${u.urun_adi}</h5><div class="mt-2 flex justify-between text-xs pt-1 border-t"><span>Stok:</span><span class="font-bold ${u.mevcut_stok <= u.kritik_stok ? 'text-rose-600' : 'text-emerald-700'}">${u.mevcut_stok} ad.</span></div></div>`).join('');
}
const filterRafListesi = () => renderRafHaritasi(document.getElementById('raf-filtre-input').value);

function updateCikisDetay() {
    const u = APP_STATE.urunler.find(x => x.id == document.getElementById('cikis-urun-select').value);
    document.getElementById('cikis-raf-gosterge').textContent = u ? u.raf_konumu : '--';
    document.getElementById('cikis-mevcut-stok').textContent = u ? `${u.mevcut_stok} adet` : '--';
}

async function handleStokCikis(e) {
    e.preventDefault();
    const u = APP_STATE.urunler.find(x => x.id === parseInt(document.getElementById('cikis-urun-select').value));
    const adet = parseInt(document.getElementById('cikis-adet').value);
    const magaza = document.getElementById('cikis-hedef-magaza').value;
    if (!u || adet <= 0 || adet > u.mevcut_stok) return showToast('HATA: Yetersiz stok veya geçersiz adet!', 'error');

    u.mevcut_stok -= adet;
    APP_STATE.cikisHareketleri.unshift({ saat: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }), urunKodu: u.urun_kodu, urunAdi: u.urun_adi, miktar: adet, raf: u.raf_konumu, magaza, personel: currentUser?.ad || 'Sevkiyat' });
    saveState(APP_STATE); refreshAllUI(); updateCikisDetay();
    supabaseClient?.from('urunler').update({ mevcut_stok: u.mevcut_stok }).eq('id', u.id);
    showToast(`SEVKİYAT: ${adet} adet ${magaza} için çıkış yapıldı.`, 'success');
    e.target.reset();
}

function renderCikisHareketleri() {
    let toplam = 0;
    document.getElementById('cikis-hareket-tablo').innerHTML = APP_STATE.cikisHareketleri.map(c => {
        toplam += c.miktar;
        return `<tr class="hover:bg-slate-50"><td class="p-2.5 font-mono text-slate-500">${c.saat}</td><td class="p-2.5"><span class="font-mono font-bold block">${c.urunKodu}</span><span>${c.urunAdi}</span></td><td class="p-2.5 text-rose-600 font-bold">-${c.miktar}</td><td class="p-2.5 font-mono text-godeer-blue">${c.raf}</td><td class="p-2.5 font-medium">${c.magaza}</td><td class="p-2.5 text-slate-500">${c.personel}</td></tr>`;
    }).join('');
    document.getElementById('bugun-cikis-toplam').textContent = `${toplam} adet`;
}

function updateYoneticiKPI() {
    const kritik = APP_STATE.urunler.filter(u => u.mevcut_stok <= u.kritik_stok);
    document.getElementById('kpi-toplam-cesit').textContent = APP_STATE.urunler.length;
    document.getElementById('kpi-toplam-stok').textContent = APP_STATE.urunler.reduce((a, u) => a + u.mevcut_stok, 0).toLocaleString('tr-TR');
    document.getElementById('kpi-kritik-stok').textContent = kritik.length;
    document.getElementById('kpi-bekleyen-onay').textContent = APP_STATE.onayTalepleri.filter(t => t.durum === 'BEKLEMEDE').length;
    document.getElementById('kritik-stok-tablo').innerHTML = kritik.slice(0, 15).map(u =>
`<tr class="hover:bg-rose-50/50">
            <td class="p-2 font-mono font-bold text-slate-700">${u.urun_kodu}</td>
            <td class="p-2 font-semibold text-slate-800">${u.urun_adi}</td>
            <td class="p-2 font-black text-rose-600">${u.mevcut_stok} ad.</td>
            <td class="p-2 font-mono text-blue-700">${u.raf_konumu}</td>
            <td class="p-2">
                <button onclick="tetikleSiparis('${u.urun_kodu}')" class="bg-rose-600 hover:bg-rose-700 text-white px-2 py-1 rounded text-[10px] font-semibold">Tedarik İste</button>
            </td>
        </tr>`
    ).join('');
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
    let filtered = [...list].sort((a, b) => a.id - b.id);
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
