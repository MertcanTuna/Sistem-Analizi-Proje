/**
- GODEER Depo ve Stok Yönetim Sistemi (WMS) - CENG 409
- Çoklu Bilgisayar Canlı Senkronizasyon Sürümü (RPC Tabanlı)
 */
const SUPABASE_URL = 'https://eqoegtyftvuzvmsvjcmb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_KNPIG3Le3PHV2Yb4rhKRTw_i_gvsQXT';
const supabaseClient = window.supabase?.createClient ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

// ==========================================
// 1. KOMPAKT 400 ÜRÜN ÜRETİCİ (Yedek / İlk Kurulum)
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
        { ad: 'Erkek', h: 'E', raf: 'B', tipler: [
            [1,'Mont | Ceket','Kapüşonlu Şişme Mont | Ceket'],
            [2,'Trençkot | Yağmurluk','Kruvaze Trençkot | Yağmurluk'],
            [3,'Kazak | Hırka','Bisiklet Yaka Kazak | Hırka'],
            [4,'Sweatshirt','Fermuarlı Kapüşonlu Sweatshirt'],
            [5,'Tişört','Basic %100 Pamuklu Tişört'],
            [6,'Gömlek','Klasik Oxford Gömlek'],
            [7,'Jean','Slim Fit Jean Pantolon'],
            [8,'Pantolon','Casual Chino Pantolon'],
            [9,'Eşofman Altı','Lastikli Paça Eşofman Altı'],
            [10,'Spor Giyim','Dry-Fit Antrenman Spor Giyim'],
            [11,'Takım Elbise','Slim Fit Klasik Takım Elbise'],
            [12,'Uyumlu Setler','Triko Eşofman Uyumlu Set'],
            [13,'Şort | Bermuda','Kargo Cepli Keten Şort | Bermuda']
        ] },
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
    version: '3.1',
    urunler: generate400Products(),
    personeller: [...DEFAULT_USERS],
    girisHareketleri: [],
    cikisHareketleri: [],
    sayimHareketleri: [],
    onayTalepleri: [
        { id: 101, tip: 'MAGAZA_TALEBI', baslik: 'GODEER Cevahir AVM Acil Sevkiyat', urun: 'Basic Tişört Seri-1 (Siyah)', miktar: 10, tarih: 'Bugün 15:30', durum: 'BEKLEMEDE' },
        { id: 102, tip: 'FABRIKA_IADE', baslik: 'Fabrika Geri Çağırma (Dikiş Hatası)', urun: 'Chino Pantolon Seri-1 (Bordo)', miktar: 5, tarih: 'Bugün 14:10', durum: 'BEKLEMEDE' }
    ]
};

function loadState() {
    try {
        const parsed = JSON.parse(localStorage.getItem('godeer_wms_state'));
        if (parsed?.version === '3.1') {
            if (!Array.isArray(parsed.personeller) || parsed.personeller.length === 0) parsed.personeller = [...DEFAULT_USERS];
            return parsed;
        }
    } catch {}
    localStorage.setItem('godeer_wms_state', JSON.stringify(DEFAULT_STATE));
    return DEFAULT_STATE;
}
const saveState = (s) => localStorage.setItem('godeer_wms_state', JSON.stringify(s));

let APP_STATE = loadState(), currentUser = null, currentActiveView = null, aktifKategoriFiltre = 'hepsi';
let lastCloudHash = '', isSyncing = false;

function formatTarihSaatTR(isoOrDate) {
    const d = isoOrDate ? new Date(isoOrDate) : new Date();
    const tarih = d.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric' });
    const saat = d.toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' });
    return `${tarih} ${saat}`;
}

// ==========================================
// 2. ÇOKLU BİLGİSAYAR CANLI BULUT SENKRONİZASYONU
// ==========================================
async function syncFromSupabase(forceRender = false) {
    if (!supabaseClient || isSyncing) return;
    isSyncing = true;
    try {
        const { data, error } = await supabaseClient.rpc('wms_get_all_data');
        if (error) {
            console.warn('Bulut okuma hatası:', error.message);
            isSyncing = false;
            return;
        }

        if (data?.urunler?.length > 0) {
            const mevcutMap = new Map(APP_STATE.urunler.map(u => [u.urun_kodu, u]));
            data.urunler.forEach(du => {
                mevcutMap.set(du.urun_kodu, du);
            });
            APP_STATE.urunler = Array.from(mevcutMap.values());
        }

        if (Array.isArray(data?.hareketler) && data.hareketler.length > 0) {
            const urunMap = new Map(APP_STATE.urunler.map(u => [String(u.id), u]));
            const girisler = [];
            const cikislar = [];
            const sayimlar = [];

            data.hareketler.forEach(h => {
                const u = urunMap.get(String(h.urun_id));
                const kod = u ? u.urun_kodu : (h.urun_kodu || `#${h.urun_id}`);
                const ad = u ? u.urun_adi : (h.urun_adi || 'Ürün');
                const tarihSaat = h.created_at ? formatTarihSaatTR(h.created_at) : '--.--.---- --:--';
                const saatKisa = h.created_at ? new Date(h.created_at).toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }) : '--:--';

                if (h.islem_turu === 'GIRIS') {
                    girisler.push({
                        saat: tarihSaat,
                        urunKodu: kod,
                        urunAdi: ad,
                        miktar: h.miktar,
                        raf: h.hedef_raf || '-',
                        tedarikci: h.tedarikci || h.hedef_magaza || 'Belirtilmedi',
                        personel: h.personel || 'Sistem'
                    });
                } else if (h.islem_turu === 'CIKIS') {
                    cikislar.push({ saat: saatKisa, urunKodu: kod, urunAdi: ad, miktar: h.miktar, raf: h.hedef_raf || '-', magaza: h.hedef_magaza || '-', personel: h.personel || 'Sistem' });
                } else if (h.islem_turu === 'SAYIM_DUZELTME') {
                    sayimlar.push({ tarih: tarihSaat, urun: ad, eski: '-', yeni: u ? u.mevcut_stok : '-', fark: h.miktar, gerekce: h.personel || 'Sayım' });
                }
            });

            APP_STATE.girisHareketleri = girisler;
            APP_STATE.cikisHareketleri = cikislar;
            if (sayimlar.length > 0) APP_STATE.sayimHareketleri = sayimlar;
        }

        // Hem RPC'den hem de doğrudan personeller tablosundan okuyarak tüm cihazlarla tam eşitle
        let cloudPersoneller = Array.isArray(data?.personeller) ? [...data.personeller] : [];
        const { data: directPers, error: pErr } = await supabaseClient.from('personeller').select('*');
        if (!pErr && Array.isArray(directPers)) {
            directPers.forEach(dp => {
                const dpUser = (dp.username || dp.kullanici_adi || '').toLowerCase();
                if (dpUser && !cloudPersoneller.some(cp => (cp.username || cp.kullanici_adi || '').toLowerCase() === dpUser)) {
                    cloudPersoneller.push(dp);
                }
            });
        }

        if (cloudPersoneller.length > 0) {
            const merged = [...DEFAULT_USERS];
            APP_STATE.personeller.forEach(lp => {
                if (!merged.some(m => m.username.toLowerCase() === lp.username.toLowerCase())) {
                    merged.push(lp);
                }
            });
            cloudPersoneller.forEach(x => {
                const uname = (x.username || x.kullanici_adi || '').trim().toLowerCase();
                if (!uname) return;
                const normalized = {
                    id: x.id,
                    ad: x.ad || x.ad_soyad || uname,
                    username: uname,
                    sifre: String(x.sifre || ''),
                    rol: x.rol || 'Depo Personeli',
                    alanlar: Array.isArray(x.alanlar) ? x.alanlar : ['Genel Ürün Kataloğu Görüntüleme'],
                    rolTipi: x.rol_tipi || x.rolTipi || 'ozel'
                };
                const idx = merged.findIndex(m => m.username.toLowerCase() === normalized.username);
                if (idx === -1) merged.push(normalized);
                else merged[idx] = { ...merged[idx], ...normalized };
            });
            APP_STATE.personeller = merged;
        }

        if (Array.isArray(data?.talepler) && data.talepler.length > 0) {
            APP_STATE.onayTalepleri = data.talepler;
        }

        const newHash = JSON.stringify({
            s: APP_STATE.urunler.map(u => `${u.id}:${u.mevcut_stok}:${u.kritik_stok}:${u.raf_konumu}`),
            g: APP_STATE.girisHareketleri.length,
            c: APP_STATE.cikisHareketleri.length,
            p: APP_STATE.personeller.length
        });

        if (forceRender || newHash !== lastCloudHash) {
            lastCloudHash = newHash;
            saveState(APP_STATE);
            if (currentUser) refreshAllUI(true);
        }
    } catch (e) {
        console.warn('Canlı senkronizasyon hatası:', e);
    } finally {
        isSyncing = false;
    }
}

async function rpcStokIslem(u, islemTuru, miktar, hedefMagaza = null, personelAd = 'Sistem') {
    if (!supabaseClient || !u) return;
    const { data, error } = await supabaseClient.rpc('wms_stok_islem', {
        p_urun_kodu: u.urun_kodu,
        p_islem_turu: islemTuru,
        p_miktar: miktar,
        p_yeni_stok: u.mevcut_stok,
        p_hedef_raf: u.raf_konumu,
        p_hedef_magaza: hedefMagaza,
        p_personel: personelAd
    });

    if (error || (data && data.ok === false)) {
        const msg = error ? error.message : data.hata;
        showToast(`Bulut Kayıt Hatası: ${msg}`, 'error');
    } else {
        await syncFromSupabase(true);
    }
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
    setInterval(() => {
        if (!document.hidden) syncFromSupabase(false);
    }, 3000);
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

    // Lokal listede yoksa anlık olarak Supabase bulut veritabanından kontrol et (başka PC / mobil için)
    if (!user && supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from('personeller')
                .select('*')
                .or(`username.ilike.${uInput},kullanici_adi.ilike.${uInput}`)
                .eq('sifre', pInput)
                .limit(1);
            if (!error && data && data.length > 0) {
                const x = data[0];
                const uname = (x.username || x.kullanici_adi || uInput).trim().toLowerCase();
                user = {
                    id: x.id,
                    ad: x.ad || x.ad_soyad || uname,
                    username: uname,
                    sifre: String(x.sifre),
                    rol: x.rol || 'Depo Personeli',
                    alanlar: Array.isArray(x.alanlar) ? x.alanlar : ['Genel Ürün Kataloğu Görüntüleme'],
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
    startAppWithUser(user);
    syncFromSupabase(true);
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
    if (viewId === 'yonetici') renderPersoneller();
    if (viewId === 'kontrol') renderMinStokYonetimi();
    window.lucide?.createIcons();
}

function refreshAllUI(preserveSelections = false) {
    updateKatalogFormatLabel();
    renderDropdowns(preserveSelections);
    const aramaVal = document.getElementById('katalog-arama-input')?.value || '';
    if (aramaVal.trim()) searchKatalog();
    else renderKatalog();
    renderGirisHareketleri();
    renderCikisHareketleri();
    renderSayimHareketleri();
    renderTransferHareketleri();
    renderRafHaritasi(document.getElementById('raf-filtre-input')?.value || '');
    renderMinStokYonetimi();
    renderOnayTalepleri();
    renderPersoneller();
    updateYoneticiKPI();
    if (preserveSelections) {
        updateCikisDetay();
        updateSayimMevcut();
    }
    window.lucide?.createIcons();
}

function updateKatalogFormatLabel() {
    document.querySelectorAll('code').forEach(el => {
        if (el.textContent.includes('CİNSİYET/KATEGORİ')) {
            el.textContent = 'CİNSİYET/ÜRÜN GRUBU/MODEL NO/BEDEN KODU/RENK KODU';
        }
    });
}

// ==========================================
// 4. DEPO OPERASYONLARI
// ==========================================
function updateGirisOneriRaf() {
    const u = APP_STATE.urunler.find(x => String(x.id) === String(document.getElementById('giris-urun-select')?.value));
    document.getElementById('giris-oneri-raf').textContent = u ? u.raf_konumu : '--';
    document.getElementById('giris-hedef-raf').value = u ? u.raf_konumu : '';
}

function toggleYeniUrunFormu() {
    const mevcutForm = document.getElementById('form-mal-kabul');
    const yeniForm = document.getElementById('form-yeni-urun-kabul');
    const btn = document.getElementById('btn-toggle-yeni-urun');
    const baslik = document.getElementById('giris-form-baslik');
    if (!mevcutForm || !yeniForm) return;

    const acilacak = yeniForm.classList.contains('hidden');
    mevcutForm.classList.toggle('hidden', acilacak);
    yeniForm.classList.toggle('hidden', !acilacak);

    if (btn) {
        btn.textContent = acilacak ? '← Mevcut Ürüne Giriş' : '+ Yeni Ürün Tanımla';
        btn.className = acilacak
            ? 'text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-300 hover:bg-slate-200 transition shrink-0'
            : 'text-[11px] font-bold px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 transition shrink-0';
    }
    if (baslik) {
        baslik.innerHTML = acilacak
            ? '<i data-lucide="package-plus" class="w-4 h-4 text-orange-600"></i> Yeni Ürün Tanımla & Kabul'
            : '<i data-lucide="plus-circle" class="w-4 h-4 text-blue-600"></i> Yeni Mal Kabul Kaydı';
        window.lucide?.createIcons();
    }
}

async function handleYeniUrunKabul(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-yeni-urun-submit');
    if (btn && btn.disabled) return;

    const kategori = document.getElementById('yeni-urun-kategori').value;
    const urunKodu = document.getElementById('yeni-urun-kod').value.trim().toUpperCase();
    const urunAdi = document.getElementById('yeni-urun-ad').value.trim();
    const renk = document.getElementById('yeni-urun-renk').value.trim();
    const beden = document.getElementById('yeni-urun-beden').value.trim().toUpperCase();
    const raf = document.getElementById('yeni-urun-raf').value.trim().toUpperCase();
    const minStok = parseInt(document.getElementById('yeni-urun-min-stok').value);
    const miktar = parseInt(document.getElementById('yeni-urun-miktar').value);
    const tedarikci = document.getElementById('yeni-urun-tedarikci').value.trim();

    if (!urunKodu || !urunAdi || !renk || !beden || !raf || !tedarikci || isNaN(miktar) || miktar <= 0 || isNaN(minStok) || minStok < 0) {
        return showToast('HATA: Lütfen tüm zorunlu alanları geçerli değerlerle doldurunuz!', 'error');
    }

    if (APP_STATE.urunler.some(x => x.urun_kodu.toLowerCase() === urunKodu.toLowerCase())) {
        return showToast('HATA: Bu ürün kodu zaten kayıtlı! Mevcut ürün üzerinden mal kabul yapınız.', 'error');
    }

    if (btn) btn.disabled = true;

    try {
        const yeniId = APP_STATE.urunler.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
        const tamUrunAdi = urunAdi.toLowerCase().includes(renk.toLowerCase()) ? urunAdi : `${urunAdi} (${renk})`;
        const yeniUrun = {
            id: yeniId,
            urun_kodu: urunKodu,
            urun_adi: tamUrunAdi,
            kategori,
            alt_kategori: 'Yeni Tanım',
            renk,
            beden,
            raf_konumu: raf,
            mevcut_stok: miktar,
            kritik_stok: minStok
        };

        const tarihSaat = formatTarihSaatTR();
        const personelAd = currentUser ? `${currentUser.ad} (${currentUser.rol})` : 'Mal Kabul Personeli';

        APP_STATE.urunler.push(yeniUrun);
        APP_STATE.girisHareketleri.unshift({
            saat: tarihSaat,
            urunKodu: yeniUrun.urun_kodu,
            urunAdi: yeniUrun.urun_adi,
            miktar,
            raf,
            tedarikci,
            personel: personelAd
        });

        saveState(APP_STATE);
        refreshAllUI(false);

        if (supabaseClient) {
            try {
                const { data, error } = await supabaseClient
                    .from('urunler')
                    .insert([{
                        urun_kodu: yeniUrun.urun_kodu,
                        urun_adi: yeniUrun.urun_adi,
                        kategori: yeniUrun.kategori,
                        alt_kategori: yeniUrun.alt_kategori,
                        renk: yeniUrun.renk,
                        beden: yeniUrun.beden,
                        raf_konumu: yeniUrun.raf_konumu,
                        mevcut_stok: yeniUrun.mevcut_stok,
                        kritik_stok: yeniUrun.kritik_stok
                    }])
                    .select();
                if (!error && data && data.length > 0) {
                    yeniUrun.id = data[0].id;
                    saveState(APP_STATE);
                }
                await rpcStokIslem(yeniUrun, 'GIRIS', miktar, tedarikci, personelAd);
            } catch (err) {
                console.warn('Yeni ürün bulut kayıt hatası:', err);
            }
        }

        showToast(`YENİ ÜRÜN TANIMLANDI: ${yeniUrun.urun_kodu} (+${miktar} ad.) -> ${raf}`, 'success');
        e.target.reset();
        toggleYeniUrunFormu();
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function handleMalKabul(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-mal-kabul-submit');
    if (btn && btn.disabled) return;

    const u = APP_STATE.urunler.find(x => String(x.id) === String(document.getElementById('giris-urun-select').value));
    const miktar = parseInt(document.getElementById('giris-miktar').value);
    const raf = (document.getElementById('giris-hedef-raf').value || (u ? u.raf_konumu : '')).trim().toUpperCase();
    const tedarikci = (document.getElementById('giris-kaynak-tedarikci')?.value || '').trim();

    if (!u || isNaN(miktar) || miktar <= 0) return showToast('HATA: Geçerli ürün ve miktar giriniz!', 'error');
    if (!tedarikci) return showToast('HATA: Malın nereden geldiği (Tedarikçi / Kaynak) boş bırakılamaz!', 'error');

    if (btn) btn.disabled = true;

    try {
        const tarihSaat = formatTarihSaatTR();
        const personelAd = currentUser ? `${currentUser.ad} (${currentUser.rol})` : 'Mal Kabul Personeli';

        u.mevcut_stok += miktar;
        u.raf_konumu = raf;
        APP_STATE.girisHareketleri.unshift({
            saat: tarihSaat,
            urunKodu: u.urun_kodu,
            urunAdi: u.urun_adi,
            miktar,
            raf,
            tedarikci,
            personel: personelAd
        });
        saveState(APP_STATE);
        refreshAllUI(false);

        await rpcStokIslem(u, 'GIRIS', miktar, tedarikci, personelAd);

        showToast(`+${miktar} adet ${u.urun_adi} (${tedarikci}) -> ${raf} rafına eklendi.`, 'success');
        e.target.reset();
        const rafGosterge = document.getElementById('giris-oneri-raf');
        if (rafGosterge) rafGosterge.textContent = '--';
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
    document.querySelectorAll('.kontrol-tab-btn').forEach(b => b.className = 'kontrol-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-200 text-slate-700 flex items-center gap-1.5');
    document.getElementById(`kontrol-tab-${tabId}`)?.classList.remove('hidden');
    const btn = document.getElementById(`kontrol-tab-btn-${tabId}`);
    if (btn) btn.className = 'kontrol-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 text-white flex items-center gap-1.5';
    if (tabId === 'min-stok') renderMinStokYonetimi();
    window.lucide?.createIcons();
}

function renderMinStokYonetimi() {
    const tbody = document.getElementById('min-stok-tablo-body');
    if (!tbody) return;

    const arama = (document.getElementById('min-stok-arama-input')?.value || '').trim().toLowerCase();
    const sadeceKritik = document.getElementById('min-stok-kritik-filtre')?.checked;

    const filtered = APP_STATE.urunler.filter(u => {
        const minStok = u.kritik_stok ?? 0;
        if (sadeceKritik && u.mevcut_stok > minStok) return false;
        if (!arama) return true;
        return (
            (u.urun_kodu || '').toLowerCase().includes(arama) ||
            (u.urun_adi || '').toLowerCase().includes(arama) ||
            (u.raf_konumu || '').toLowerCase().includes(arama)
        );
    }).sort((a, b) => a.id - b.id);

    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="p-4 text-center text-xs text-slate-400">Kriterlere uygun ürün bulunamadı.</td></tr>';
        return;
    }

    const canEdit = currentUser?.rolTipi === 'yonetici' ||
                    currentUser?.rolTipi === 'kontrol' ||
                    (Array.isArray(currentUser?.alanlar) && currentUser.alanlar.some(a => a.includes('Sayım') || a.includes('Kontrol') || a.includes('Yönetim')));

    tbody.innerHTML = filtered.map(u => {
        const minStok = u.kritik_stok ?? 0;
        const kritikMi = u.mevcut_stok <= minStok;
        const durumBadge = u.mevcut_stok === 0
            ? '<span class="bg-rose-600 text-white px-2 py-0.5 rounded font-bold">Tükendi</span>'
            : (kritikMi
                ? '<span class="bg-rose-600 text-white px-2.5 py-0.5 rounded-full font-bold animate-pulse">Kritik Stok</span>'
                : '<span class="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">Yeterli</span>');

        const inputCell = canEdit
            ? `<input type="number" id="kontrol-min-input-${u.id}" min="0" value="${minStok}" class="w-16 text-xs font-bold text-center border border-slate-300 rounded-lg px-2 py-1 bg-white outline-none focus:ring-2 focus:ring-amber-500">`
            : `<span class="font-bold text-slate-600">${minStok}</span>`;

        const actionCell = canEdit
            ? `<button type="button" onclick="updateMinStok('${u.id}', 'kontrol-min-input-')" class="bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1 rounded-lg text-[11px] font-bold">Kaydet</button>`
            : `<span class="text-[11px] text-slate-400">Salt Okunur</span>`;

        return `
            <tr class="hover:bg-slate-50 border-b border-slate-100 ${kritikMi ? 'bg-rose-50/30' : ''}">
                <td class="p-2.5 font-mono font-bold text-godeer-blue">${u.urun_kodu}</td>
                <td class="p-2.5 font-semibold text-slate-800">${u.urun_adi}</td>
                <td class="p-2.5 font-mono font-bold text-orange-600">${u.raf_konumu}</td>
                <td class="p-2.5 font-black text-slate-900">${u.mevcut_stok} ad.</td>
                <td class="p-2.5">${inputCell}</td>
                <td class="p-2.5">${durumBadge}</td>
                <td class="p-2.5 text-right">${actionCell}</td>
            </tr>
        `;
    }).join('');
}

function updateTransferMevcutRaf() {
    const u = APP_STATE.urunler.find(x => String(x.id) === String(document.getElementById('transfer-urun-select')?.value));
    const el = document.getElementById('transfer-kaynak-raf');
    if (el) el.value = u ? `${u.raf_konumu} (${u.mevcut_stok} ad.)` : '';
}

async function handleRafTransfer(e) {
    e.preventDefault();
    const u = APP_STATE.urunler.find(x => String(x.id) === String(document.getElementById('transfer-urun-select').value));
    const adet = parseInt(document.getElementById('transfer-adet').value);
    const hedefRaf = document.getElementById('transfer-hedef-raf').value.trim().toUpperCase();
    if (!u || u.raf_konumu === hedefRaf) return showToast('HATA: Hedef raf kaynak raf ile aynı olamaz!', 'error');
    if (adet > u.mevcut_stok) return showToast('HATA: Mevcut stoktan fazla transfer edilemez!', 'error');

    const personelAd = currentUser?.ad || 'Stok Kontrol';
    const eski = u.raf_konumu; u.raf_konumu = hedefRaf;
    if (!APP_STATE.transferHareketleri) APP_STATE.transferHareketleri = [];
    APP_STATE.transferHareketleri.unshift({
        saat: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
        urun: u.urun_adi,
        kaynak: eski,
        hedef: hedefRaf,
        adet: adet,
        personel: personelAd
    });
    saveState(APP_STATE); refreshAllUI(false); renderTransferHareketleri();

    await rpcStokIslem(u, 'TRANSFER', adet, null, personelAd);

    showToast(`TRANSFER: ${u.urun_adi} (${eski} -> ${hedefRaf})`, 'success');
    e.target.reset();
}

function updateSayimMevcut() {
    const u = APP_STATE.urunler.find(x => String(x.id) === String(document.getElementById('sayim-urun-select')?.value));
    const el = document.getElementById('sayim-sistem-stok');
    if (el) el.value = u ? `${u.mevcut_stok} adet` : '';
    calculateSayimFarki();
}

function calculateSayimFarki() {
    const u = APP_STATE.urunler.find(x => String(x.id) === String(document.getElementById('sayim-urun-select')?.value));
    const val = document.getElementById('sayim-fiziki-adet')?.value;
    const badge = document.getElementById('sayim-fark-badge');
    if (!badge) return;
    if (!u || val === '') { badge.textContent = '0 adet'; return; }
    const fark = parseInt(val) - u.mevcut_stok;
    badge.textContent = fark === 0 ? 'Tam Uyumlu' : (fark > 0 ? `+${fark} Fazla` : `${fark} Eksik`);
}

async function handleSayimDuzeltme(e) {
    e.preventDefault();
    const u = APP_STATE.urunler.find(x => String(x.id) === String(document.getElementById('sayim-urun-select').value));
    const fiziki = parseInt(document.getElementById('sayim-fiziki-adet').value);
    const gerekce = document.getElementById('sayim-aciklama').value.trim();
    if (!u || isNaN(fiziki)) return;

    const personelAd = currentUser?.ad || 'Sayım Personeli';
    const eski = u.mevcut_stok, fark = fiziki - eski; u.mevcut_stok = fiziki;
    APP_STATE.sayimHareketleri.unshift({ tarih: 'Bugün ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }), urun: u.urun_adi, eski, yeni: fiziki, fark, gerekce, personel: personelAd });
    saveState(APP_STATE); refreshAllUI(false);

    await rpcStokIslem(u, 'SAYIM_DUZELTME', fark, null, personelAd);

    showToast(`SAYIM GÜNCELLENDİ: ${eski} -> ${fiziki}`, 'info');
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
    el.innerHTML = list.map(t => `<tr class="hover:bg-slate-50"><td class="p-2 text-slate-500">${t.saat}</td><td class="p-2 font-semibold">${t.urun}</td><td class="p-2 font-mono text-[11px]"><span class="text-slate-500">${t.kaynak}</span> &rarr; <strong class="text-amber-700">${t.hedef}</strong></td><td class="p-2 font-bold">${t.adet} ad.</td><td class="p-2 text-slate-600">${t.personel || '-'}</td></tr>`).join('');
}

function renderSayimHareketleri() {
    const el = document.getElementById('sayim-log-tablo');
    if (!el) return;
    el.innerHTML = APP_STATE.sayimHareketleri.map(s => `<tr class="hover:bg-slate-50"><td class="p-2 text-slate-500">${s.tarih}</td><td class="p-2 font-semibold">${s.urun}</td><td class="p-2">${s.eski} &rarr; <strong>${s.yeni}</strong></td><td class="p-2 font-bold ${s.fark < 0 ? 'text-rose-600' : 'text-blue-600'}">${s.fark > 0 ? '+' : ''}${s.fark}</td><td class="p-2 italic text-slate-500">${s.gerekce}</td><td class="p-2 text-slate-600">${s.personel || '-'}</td></tr>`).join('');
}

function renderRafHaritasi(filtre = '') {
    const el = document.getElementById('raf-kartlari-grid');
    if (!el) return;
    const list = APP_STATE.urunler.filter(u => u.raf_konumu.toLowerCase().includes(filtre.toLowerCase()) || u.urun_adi.toLowerCase().includes(filtre.toLowerCase()) || u.urun_kodu.toLowerCase().includes(filtre.toLowerCase())).slice(0, 60);
    el.innerHTML = list.map(u => `<div class="p-3 rounded-xl border bg-slate-50"><div class="flex justify-between text-xs mb-1"><span class="font-mono font-bold text-godeer-blue px-2 py-0.5 rounded bg-blue-100">${u.raf_konumu}</span><span class="font-semibold">${u.beden}</span></div><p class="font-mono text-[10px] text-slate-500">${u.urun_kodu}</p><h5 class="font-bold text-xs line-clamp-1">${u.urun_adi}</h5><div class="mt-2 flex justify-between text-xs pt-1 border-t"><span>Stok:</span><span class="font-bold ${u.mevcut_stok <= u.kritik_stok ? 'text-rose-600' : 'text-emerald-700'}">${u.mevcut_stok} ad.</span></div></div>`).join('');
}
const filterRafListesi = () => renderRafHaritasi(document.getElementById('raf-filtre-input').value);

function updateCikisDetay() {
    const u = APP_STATE.urunler.find(x => String(x.id) === String(document.getElementById('cikis-urun-select')?.value));
    const rafEl = document.getElementById('cikis-raf-gosterge');
    const stokEl = document.getElementById('cikis-mevcut-stok');
    if (rafEl) rafEl.textContent = u ? u.raf_konumu : '--';
    if (stokEl) stokEl.textContent = u ? `${u.mevcut_stok} adet` : '--';
}

async function handleStokCikis(e) {
    e.preventDefault();
    const u = APP_STATE.urunler.find(x => String(x.id) === String(document.getElementById('cikis-urun-select').value));
    const adet = parseInt(document.getElementById('cikis-adet').value);
    const magaza = document.getElementById('cikis-hedef-magaza').value;
    if (!u || adet <= 0 || adet > u.mevcut_stok) return showToast('HATA: Yetersiz stok veya geçersiz adet!', 'error');

    const personelAd = currentUser?.ad || 'Sevkiyat';
    u.mevcut_stok -= adet;
    APP_STATE.cikisHareketleri.unshift({ saat: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }), urunKodu: u.urun_kodu, urunAdi: u.urun_adi, miktar: adet, raf: u.raf_konumu, magaza, personel: personelAd });
    saveState(APP_STATE); refreshAllUI(false); updateCikisDetay();

    await rpcStokIslem(u, 'CIKIS', adet, magaza, personelAd);

    showToast(`SEVKİYAT: ${adet} adet ${magaza} için çıkış yapıldı.`, 'success');
    e.target.reset();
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

function updateYoneticiKPI() {
    const kritik = APP_STATE.urunler.filter(u => u.mevcut_stok <= u.kritik_stok);
    const kCesit = document.getElementById('kpi-toplam-cesit');
    const kStok = document.getElementById('kpi-toplam-stok');
    const kKritik = document.getElementById('kpi-kritik-stok');
    const kOnay = document.getElementById('kpi-bekleyen-onay');
    const kTablo = document.getElementById('kritik-stok-tablo');

    if (kCesit) kCesit.textContent = APP_STATE.urunler.length;
    if (kStok) kStok.textContent = APP_STATE.urunler.reduce((a, u) => a + u.mevcut_stok, 0).toLocaleString('tr-TR');
    if (kKritik) kKritik.textContent = kritik.length;
    if (kOnay) kOnay.textContent = APP_STATE.onayTalepleri.filter(t => t.durum === 'BEKLEMEDE').length;
    if (kTablo) {
        kTablo.innerHTML = kritik.slice(0, 15).map(u =>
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
}

function renderOnayTalepleri() {
    const container = document.getElementById('onay-talepleri-listesi');
    if (container) {
        const bekleyenler = APP_STATE.onayTalepleri.filter(t => t.durum === 'BEKLEMEDE');

        if (bekleyenler.length === 0) {
            container.innerHTML = '<p class="text-xs text-slate-400 italic py-3 text-center">Bekleyen onay talebi bulunmuyor.</p>';
        } else {
            container.innerHTML = bekleyenler.map(t => `
                <div class="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white flex flex-col md:flex-row md:items-center justify-between gap-2 transition">
                    <div>
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded ${t.tip === 'MAGAZA_TALEBI' ? 'bg-blue-100 text-blue-800' : (t.tip === 'TEDARIK_TALEBI' ? 'bg-rose-100 text-rose-800' : (t.tip === 'FABRIKA_IADE' ? 'bg-amber-100 text-amber-800' : 'bg-purple-100 text-purple-800'))}">
                            ${t.tip === 'MAGAZA_TALEBI' ? 'Mağaza Talebi' : (t.tip === 'TEDARIK_TALEBI' ? 'Tedarik İsteği' : (t.tip === 'FABRIKA_IADE' ? 'Fabrika İadesi' : 'Sezon Dönüşü'))}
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
        }
    }

    const gecmisEl = document.getElementById('onay-gecmis-listesi');
    if (gecmisEl) {
        const gecmis = APP_STATE.onayTalepleri.filter(t => t.durum !== 'BEKLEMEDE');
        if (gecmis.length === 0) {
            gecmisEl.innerHTML = '<p class="text-[11px] text-slate-400 italic py-2">Henüz sonuçlanan bir onay veya tedarik işlemi yok.</p>';
        } else {
            gecmisEl.innerHTML = gecmis.map(t => `
                <div class="p-2 rounded-lg border border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
                    <div class="truncate">
                        <span class="font-semibold text-slate-700">${t.urun}</span>
                        <span class="text-slate-500"> (${t.miktar} ad.)</span>
                        <span class="text-slate-400 ml-1">&bull; ${t.islemTarihi || t.tarih}</span>
                    </div>
                    <span class="shrink-0 font-bold text-[10px] px-2 py-0.5 rounded ${t.durum === 'ONAYLANDI' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">
                        ${t.durum === 'ONAYLANDI' ? 'ONAYLANDI' : 'REDDEDİLDİ'}
                    </span>
                </div>
            `).join('');
        }
    }
    window.lucide?.createIcons();
}

async function onaylaTalep(id) {
    const talep = APP_STATE.onayTalepleri.find(t => String(t.id) === String(id));
    if (talep) {
        talep.durum = 'ONAYLANDI';
        talep.islemTarihi = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) + ' (Onaylandı)';
        saveState(APP_STATE);
        refreshAllUI(false);
        if (supabaseClient) {
            try { await supabaseClient.rpc('wms_talep_durum', { p_id: id, p_durum: 'ONAYLANDI' }); } catch (e) {}
        }
        showToast(`ONAYLANDI: "${talep.baslik}" talebi için onay verildi.`, 'success');
    }
}

async function reddetTalep(id) {
    const talep = APP_STATE.onayTalepleri.find(t => String(t.id) === String(id));
    if (talep) {
        talep.durum = 'REDDEDILDI';
        talep.islemTarihi = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) + ' (Reddedildi)';
        saveState(APP_STATE);
        refreshAllUI(false);
        if (supabaseClient) {
            try { await supabaseClient.rpc('wms_talep_durum', { p_id: id, p_durum: 'REDDEDILDI' }); } catch (e) {}
        }
        showToast(`REDDEDİLDİ: "${talep.baslik}" talebi iptal edildi.`, 'info');
    }
}

function tetikleSiparis(kod) {
    const u = APP_STATE.urunler.find(x => x.urun_kodu === kod);
    const inputUrun = document.getElementById('tedarik-urun-bilgi');
    const inputMiktar = document.getElementById('tedarik-miktar');
    const inputNot = document.getElementById('tedarik-not');
    if (inputUrun) inputUrun.value = u ? `${u.urun_kodu} - ${u.urun_adi}` : (kod || '');
    if (inputMiktar) inputMiktar.value = 50;
    if (inputNot) inputNot.value = 'Kritik stok altına düştü, acil tedarik talebi';
    document.getElementById('modal-tedarik')?.classList.remove('hidden');
}

function closeTedarikModal() {
    document.getElementById('modal-tedarik')?.classList.add('hidden');
}

async function handleTedarikGonder(event) {
    event.preventDefault();
    const urunBilgi = document.getElementById('tedarik-urun-bilgi').value.trim();
    const miktar = parseInt(document.getElementById('tedarik-miktar').value);
    const not = document.getElementById('tedarik-not').value.trim() || 'Merkez Tedarik Talebi';
    if (!urunBilgi || isNaN(miktar) || miktar < 1) return;

    const yeniTalep = {
        id: Date.now(),
        tip: 'TEDARIK_TALEBI',
        baslik: `Tedarik İsteği: ${not}`,
        urun: urunBilgi,
        miktar: miktar,
        tarih: 'Bugün ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
        durum: 'BEKLEMEDE'
    };

    APP_STATE.onayTalepleri.unshift(yeniTalep);
    saveState(APP_STATE);
    refreshAllUI(false);
    closeTedarikModal();

    if (supabaseClient) {
        try {
            await supabaseClient.from('onay_talepleri').insert([{
                tip: yeniTalep.tip, baslik: yeniTalep.baslik, urun: yeniTalep.urun, miktar: yeniTalep.miktar, durum: 'BEKLEMEDE'
            }]);
        } catch (e) {}
    }

    showToast(`Tedarik isteği oluşturuldu ve onay masasına iletildi: ${urunBilgi} (${miktar} ad.)`, 'success');
}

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
                <button onclick="openEditUserModal('${p.id}')" class="text-indigo-600 hover:text-indigo-800 font-bold text-xs">Düzenle</button>
                ${p.username !== 'yonetici' ? `<button onclick="silPersonel('${p.id}')" class="text-rose-500 hover:text-rose-700 font-bold text-xs">Sil</button>` : ''}
            </td>
        </tr>
    `;
    }).join('');
}

function openYeniPersonelModal() {
    const form = document.querySelector('#modal-personel form');
    if (form) form.reset();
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

    const alanlar = [];
    document.querySelectorAll('input[name="alan-chk"]:checked').forEach(cb => {
        alanlar.push(cb.value);
    });

    if (document.getElementById('chk-diger')?.checked) {
        const digerMetin = document.getElementById('yeni-per-diger-alan')?.value.trim();
        if (digerMetin) alanlar.push(`Özel Alan: ${digerMetin}`);
    }

    if (alanlar.length === 0) {
        showToast('HATA: Lütfen personelin sorumlu olduğu en az 1 alan seçiniz!', 'error');
        return;
    }

    if (APP_STATE.personeller.some(p => p.username.toLowerCase() === username)) {
        showToast('HATA: Bu kullanıcı adı zaten kullanılıyor!', 'error');
        return;
    }

    let rolTipi = 'ozel';
    if (rol.toLowerCase().includes('giriş') || alanlar.some(a => a.includes('Stok Girişi') || a.includes('Giriş'))) rolTipi = 'giris';
    else if (rol.toLowerCase().includes('kontrol') || rol.toLowerCase().includes('sayım')) rolTipi = 'kontrol';
    else if (rol.toLowerCase().includes('çıkış') || rol.toLowerCase().includes('sevkiyat')) rolTipi = 'cikis';

    const yeniId = Date.now();
    const yeniPersonel = { id: yeniId, ad, username, sifre, rol, alanlar, rolTipi };
    APP_STATE.personeller.push(yeniPersonel);
    saveState(APP_STATE);

    renderPersoneller();
    refreshAllUI(false);
    closeYeniPersonelModal();

    if (supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from('personeller')
                .insert([{ ad, username, sifre, rol, alanlar, rol_tipi: rolTipi }])
                .select();
            if (!error && data && data.length > 0) {
                const idx = APP_STATE.personeller.findIndex(p => String(p.id) === String(yeniId));
                if (idx !== -1) {
                    APP_STATE.personeller[idx].id = data[0].id;
                    saveState(APP_STATE);
                }
            } else if (error) {
                console.warn('Supabase personel ekleme hatası:', error.message);
                showToast(`Bulut Kayıt Hatası (Supabase): ${error.message}`, 'error');
            }
        } catch (e) {
            console.warn('Supabase bağlantı hatası:', e);
            showToast(`Bulut Bağlantı Hatası: ${e.message || e}`, 'error');
        }
    }

    showToast(`Personel Tanımlandı: ${ad} (Kullanıcı: ${username})`, 'success');
}

async function silPersonel(id) {
    APP_STATE.personeller = APP_STATE.personeller.filter(p => String(p.id) !== String(id));
    saveState(APP_STATE);
    renderPersoneller();
    refreshAllUI(false);

    if (supabaseClient) {
        try { await supabaseClient.rpc('wms_personel_islem', { p_aksiyon: 'SIL', p_id: id }); } catch (e) {}
    }
    showToast('Personel kaydı silindi.', 'info');
}

function openEditUserModal(id) {
    const user = APP_STATE.personeller.find(p => String(p.id) === String(id));
    if (!user) return;
    document.getElementById('edit-user-id').value = user.id;
    document.getElementById('edit-user-ad').value = user.ad;
    document.getElementById('edit-user-username').value = user.username;
    document.getElementById('edit-user-sifre').value = user.sifre;
    document.getElementById('modal-edit-user')?.classList.remove('hidden');
}

function closeEditUserModal() {
    document.getElementById('modal-edit-user')?.classList.add('hidden');
}

async function handleSaveEditUser(event) {
    event.preventDefault();
    const id = document.getElementById('edit-user-id').value;
    const newUsername = document.getElementById('edit-user-username').value.trim().toLowerCase();
    const newSifre = document.getElementById('edit-user-sifre').value.trim();

    const user = APP_STATE.personeller.find(p => String(p.id) === String(id));
    if (!user) return;

    user.username = newUsername;
    user.sifre = newSifre;

    saveState(APP_STATE);
    renderPersoneller();
    refreshAllUI(false);
    closeEditUserModal();

    if (supabaseClient) {
        try {
            await supabaseClient.rpc('wms_personel_islem', {
                p_aksiyon: 'GUNCELLE', p_id: id, p_username: newUsername, p_sifre: newSifre
            });
        } catch (e) {}
    }

    showToast(`${user.ad} için giriş bilgileri güncellendi!`, 'success');
}

// ==========================================
// 8. GENEL ÜRÜN KATALOĞU (TÜM ROLLER İÇİN)
// ==========================================
function renderDropdowns(preserve = false) {
    const selects = [
        document.getElementById('giris-urun-select'),
        document.getElementById('transfer-urun-select'),
        document.getElementById('sayim-urun-select'),
        document.getElementById('cikis-urun-select')
    ];

    const options = '<option value="">-- Ürün Seçiniz --</option>' + APP_STATE.urunler.map(u => `
        <option value="${u.id}">${u.urun_kodu} - ${u.urun_adi} [Stok: ${u.mevcut_stok}]</option>
    `).join('');

    selects.forEach(sel => {
        if (!sel) return;
        const prevVal = preserve ? sel.value : '';
        sel.innerHTML = options;
        if (preserve && prevVal) sel.value = prevVal;
    });
}

function renderKatalog(list = APP_STATE.urunler) {
    const tbody = document.getElementById('katalog-tablo-body');
    if (!tbody) return;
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
                <td colspan="8" class="p-8 text-center">
                    <div class="inline-flex flex-col items-center gap-1.5 text-rose-600 bg-rose-50 border border-rose-200 px-5 py-3 rounded-2xl">
                        <span class="font-bold text-sm">⚠️ Ürün bulunamadı</span>
                        <span class="text-xs text-slate-500">Aradığınız ürün adı veya kodu ile eşleşen bir kayıt depo kataloğunda yer almıyor.</span>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    const isYonetici = currentUser?.rolTipi === 'yonetici';

    tbody.innerHTML = filtered.map(u => {
        const minStok = u.kritik_stok ?? 0;
        let durumBadge = '<span class="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">Yeterli</span>';
        if (u.mevcut_stok === 0) {
            durumBadge = '<span class="bg-rose-600 text-white px-2 py-0.5 rounded font-bold">Tükendi</span>';
        } else if (u.mevcut_stok <= minStok) {
            durumBadge = '<span class="bg-rose-600 text-white px-2.5 py-0.5 rounded-full font-bold animate-pulse shadow-sm">Kritik Stok</span>';
        } else if (u.mevcut_stok <= minStok * 1.5) {
            durumBadge = '<span class="bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-bold">Azalıyor</span>';
        }

        const minStokCell = isYonetici
            ? `<div class="flex items-center gap-1">
                    <input type="number" id="min-stok-input-${u.id}" min="0" value="${minStok}" class="w-14 text-xs font-bold text-center border border-slate-300 rounded-lg px-1.5 py-1 bg-white outline-none focus:ring-2 focus:ring-indigo-500">
                    <button onclick="updateMinStok('${u.id}')" title="Min. Stok Kaydet" class="bg-indigo-600 hover:bg-indigo-700 text-white px-2 py-1 rounded-lg text-[10px] font-bold">Kaydet</button>
               </div>`
            : `<span class="font-bold text-slate-600">${minStok}</span>`;

        return `
            <tr class="hover:bg-slate-50 border-b border-slate-100 ${u.mevcut_stok <= minStok ? 'bg-rose-50/30' : ''}">
                <td class="p-3 font-mono font-bold text-godeer-blue">${u.urun_kodu}</td>
                <td class="p-3 font-semibold text-slate-600">${u.kategori}</td>
                <td class="p-3 font-bold text-slate-800">${u.urun_adi}</td>
                <td class="p-3 text-slate-600">${u.beden}</td>
                <td class="p-3 font-mono font-bold text-orange-600">${u.raf_konumu}</td>
                <td class="p-3 font-black text-sm text-slate-900">${u.mevcut_stok}</td>
                <td class="p-3">${minStokCell}</td>
                <td class="p-3">${durumBadge}</td>
            </tr>
        `;
    }).join('');
}

async function updateMinStok(urunId, inputPrefix = 'min-stok-input-') {
    const canEdit = currentUser?.rolTipi === 'yonetici' ||
                    currentUser?.rolTipi === 'kontrol' ||
                    (Array.isArray(currentUser?.alanlar) && currentUser.alanlar.some(a => a.includes('Sayım') || a.includes('Kontrol') || a.includes('Yönetim')));
    if (!canEdit) {
        return showToast('YETKİ HATASI: Minimum stok seviyesini değiştirme yetkiniz bulunmuyor!', 'error');
    }
    const input = document.getElementById(`${inputPrefix}${urunId}`);
    if (!input) return;
    const yeniMin = parseInt(input.value);
    if (isNaN(yeniMin) || yeniMin < 0) {
        return showToast('HATA: Minimum stok seviyesi negatif (-) olamaz!', 'error');
    }

    const u = APP_STATE.urunler.find(x => String(x.id) === String(urunId));
    if (!u) return;

    u.kritik_stok = yeniMin;
    saveState(APP_STATE);
    refreshAllUI(false);

    if (supabaseClient) {
        const { data, error } = await supabaseClient.rpc('wms_kritik_stok_guncelle', {
            p_urun_kodu: u.urun_kodu,
            p_kritik_stok: yeniMin
        });
        if (error || (data && data.ok === false)) {
            const msg = error ? error.message : data.hata;
            return showToast(`Bulut Kayıt Hatası: ${msg}`, 'error');
        }
        await syncFromSupabase(true);
    }

    showToast(`${u.urun_adi} için minimum stok seviyesi ${yeniMin} olarak güncellendi.`, 'success');
}

function filterKatalog(kategori) {
    aktifKategoriFiltre = kategori;
    document.querySelectorAll('.kat-btn').forEach(b => {
        b.classList.remove('bg-white', 'shadow-sm', 'text-slate-800');
        b.classList.add('text-slate-600');
    });
    if (event?.target) {
        event.target.classList.add('bg-white', 'shadow-sm', 'text-slate-800');
        event.target.classList.remove('text-slate-600');
    }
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
