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
