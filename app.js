/**
 * GODEER Depo ve Stok Yönetim Sistemi (WMS) - CENG 409
 * Çoklu Cihaz / Çoklu Bilgisayar Canlı Senkronizasyon (Supabase Entegre)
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

const DEFAULT_STATE = {
    version: '5.0',
    urunler: typeof INITIAL_PRODUCTS !== 'undefined' ? INITIAL_PRODUCTS : [],
    personeller: [...DEFAULT_USERS],
    girisHareketleri: [],
    cikisHareketleri: [],
    sayimHareketleri: [],
    transferHareketleri: [],
    onayTalepleri: [
        { id: 101, tip: 'MAGAZA_TALEBI', baslik: 'GODEER Cevahir AVM Acil Sevkiyat', urun: 'M-COAT-BLK-M - Şişme Mont - Siyah (M)', miktar: 10, tarih: 'Bugün 15:30', durum: 'BEKLEMEDE' },
        { id: 102, tip: 'FABRIKA_IADE', baslik: 'Fabrika Geri Çağırma (Dikiş Hatası)', urun: 'M-PNT-BEI-L - Chino Pantolon - Bej (L)', miktar: 5, tarih: 'Bugün 14:10', durum: 'BEKLEMEDE' }
    ]
};

function loadState() {
    try {
        const parsed = JSON.parse(localStorage.getItem('godeer_wms_state'));
        if (parsed?.version === '5.0') {
            if (!Array.isArray(parsed.personeller) || parsed.personeller.length === 0) parsed.personeller = [...DEFAULT_USERS];
            return parsed;
        }
    } catch {}
    localStorage.setItem('godeer_wms_state', JSON.stringify(DEFAULT_STATE));
    return DEFAULT_STATE;
}
const saveState = (s) => localStorage.setItem('godeer_wms_state', JSON.stringify(s));

let APP_STATE = loadState(), currentUser = null, currentActiveView = null, aktifKategoriFiltre = 'hepsi';
let isSyncing = false;

// Formatlama yardımcısı: Tarih ve Saat (GG.AA.YYYY SS:DD)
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
        // 1. Ürünleri Çek
        const { data: dbUrunler, error: uErr } = await supabaseClient.from('urunler').select('*');
        if (!uErr && Array.isArray(dbUrunler) && dbUrunler.length > 0) {
            APP_STATE.urunler = dbUrunler;
        }

        // 2. Personelleri Çek (Silinen personelin diğer cihazlarda da listeden düşmesi için)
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

        // 3. Stok Hareketlerini Çek (GİRİŞ, ÇIKIŞ, TRANSFER, SAYIM)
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
                const kod = u ? u.urun_kodu : `#${h.urun_id}`;
                const ad = u ? u.urun_adi : 'Ürün';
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

        // 4. Onay Taleplerini Çek (Tüm cihazlarda geçmişin görünmesi için)
        const { data: dbTalepler, error: tErr } = await supabaseClient
            .from('onay_talepleri')
            .select('*')
            .order('created_at', { ascending: false });

        if (!tErr && Array.isArray(dbTalepler) && dbTalepler.length > 0) {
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

        saveState(APP_STATE);
        // DÜZELTME: Arka plan senkronizasyonu her zaman kullanıcının seçimlerini KORUMALI.
        // (Eskiden 4 sn'lik otomatik yenilemede false gidiyor ve tüm ürün listeleri sıfırlanıyordu.)
        if (currentUser) refreshAllUI(true);
    } catch (e) {
        console.warn('Canlı senkronizasyon hatası:', e);
    } finally {
        isSyncing = false;
    }
}

// Supabase Realtime ve Sekme Odaklanması Dinleyicileri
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

    // Pencere/Sekme tekrar öne geldiğinde anında senkronize et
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
    startAppWithUser(user);
    syncFromSupabase(true);
    showToast(`Giriş Yapıldı: ${user.ad}`, 'success');
}

function handleLogout() {
    window.clearUrunSelectGuard?.();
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
    if (viewId === 'cikis') renderBekleyenCikislar();
    window.lucide?.createIcons();
}

function refreshAllUI(preserveSelections = false) {
    renderDropdowns(preserveSelections);
    const aramaVal = document.getElementById('katalog-arama-input')?.value || '';
    if (aramaVal.trim()) searchKatalog();
    else renderKatalog();
    renderGirisHareketleri();
    renderCikisHareketleri();
    renderSayimHareketleri();
    renderTransferHareketleri();
    renderRafHaritasi(document.getElementById('raf-filtre-input')?.value || '');
    renderOnayTalepleri();
    renderPersoneller();
    renderBekleyenCikislar();
    updateYoneticiKPI();
    if (preserveSelections) {
        updateCikisDetay();
        updateSayimMevcut();
        updateTransferMevcutRaf(); // DÜZELTME: Transfer ekranındaki kaynak raf/stok bilgisi de güncel kalsın
    }
    window.lucide?.createIcons();
}

// ==========================================
// 4. DEPO OPERASYONLARI
// ==========================================
function updateGirisOneriRaf() {
    const u = APP_STATE.urunler.find(x => x.id == document.getElementById('giris-urun-select')?.value);
    document.getElementById('giris-oneri-raf').textContent = u ? u.raf_konumu : '--';
    document.getElementById('giris-hedef-raf').value = u ? u.raf_konumu : '';
}

// ------------------------------------------
// ÇOKLU ÜRÜNLÜ MAL KABUL (GİRİŞ LİSTESİ)
// Aynı kaynaktan (tedarikçi) gelen farklı ürün / bedenler "+ Listeye Ekle" ile biriktirilir,
// "Fiziki Kabulü Onayla" ile hepsi tek seferde stoğa işlenir ve rafına yerleştirilir.
// ------------------------------------------
let girisSepeti = []; // [{ urunId, adet, raf }]

function ensureGirisSepetUI() {
    const sel = document.getElementById('giris-urun-select');
    if (!sel || document.getElementById('giris-sepet-box')) return;
    const form = sel.closest('form');
    if (!form) return;

    // Liste doluyken ürün/miktar alanları boş kalabilir; kontrolü tarayıcı değil kendi kodumuz yapar
    form.noValidate = true;

    const box = document.createElement('div');
    box.id = 'giris-sepet-box';
    box.style.gridColumn = '1 / -1';
    box.className = 'mt-2 p-3 rounded-xl border border-slate-200 bg-slate-50 w-full';
    box.innerHTML = `
        <div class="flex items-center justify-between gap-2 mb-2">
            <span class="text-xs font-bold text-slate-700">Mal Kabul Listesi (aynı kaynaktan gelen ürünler)</span>
            <button type="button" id="btn-giris-sepete-ekle" class="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow">+ Listeye Ekle</button>
        </div>
        <div id="giris-sepet-liste" class="space-y-1.5"></div>`;

    // Kutuyu "Fiziki Kabulü Onayla" butonunun hemen üstüne yerleştir
    const submit = form.querySelector('#btn-mal-kabul-submit') || form.querySelector('button[type="submit"], input[type="submit"]');
    if (submit) {
        let anchor = submit;
        while (anchor.parentNode !== form && anchor.parentNode.querySelectorAll('input, select, textarea').length === 0) {
            anchor = anchor.parentNode;
        }
        anchor.parentNode.insertBefore(box, anchor);
    } else {
        form.appendChild(box);
    }

    document.getElementById('btn-giris-sepete-ekle').addEventListener('click', handleGirisSepeteEkle);
    renderGirisSepeti();
}
setInterval(ensureGirisSepetUI, 1000); // ekran sonradan çizilirse de kurulur

// Listeye ekler; hata varsa metin döner, başarılıysa null. Aynı ürün tekrar eklenirse adetler birleşir.
function girisSepeteUrunEkle(urunId, adet, raf) {
    const u = APP_STATE.urunler.find(x => x.id === urunId);
    if (!u || isNaN(adet) || adet <= 0) return 'Geçerli ürün ve adet giriniz!';
    const hedefRaf = String(raf || u.raf_konumu || '').trim().toUpperCase();
    const mevcut = girisSepeti.find(i => i.urunId === urunId);
    if (mevcut) { mevcut.adet += adet; mevcut.raf = hedefRaf; }
    else girisSepeti.push({ urunId, adet, raf: hedefRaf });
    return null;
}

// Ürün seçimi ve miktar alanını boşaltır (tedarikçi aynı kaldığı için korunur).
// change olayı seçim korumasının eski seçimi geri yüklememesi ve raf önerisinin sıfırlanması için tetiklenir.
function girisFormunuTemizle() {
    const sel = document.getElementById('giris-urun-select');
    const miktarEl = document.getElementById('giris-miktar');
    if (sel) {
        sel.value = '';
        sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (miktarEl) miktarEl.value = '';
    const rafGosterge = document.getElementById('giris-oneri-raf');
    if (rafGosterge) rafGosterge.textContent = '--';
    const hedefRafEl = document.getElementById('giris-hedef-raf');
    if (hedefRafEl) hedefRafEl.value = '';
}

function handleGirisSepeteEkle() {
    const sel = document.getElementById('giris-urun-select');
    const miktarEl = document.getElementById('giris-miktar');
    if (!sel || !sel.value) return showToast('HATA: Önce kabul edilecek ürünü seçiniz!', 'error');
    const hata = girisSepeteUrunEkle(
        parseInt(sel.value, 10),
        parseInt(miktarEl.value, 10),
        document.getElementById('giris-hedef-raf')?.value
    );
    if (hata) return showToast(`HATA: ${hata}`, 'error');
    girisFormunuTemizle();
    renderGirisSepeti();
}

function girisSepettenSil(urunId) {
    girisSepeti = girisSepeti.filter(i => i.urunId !== urunId);
    renderGirisSepeti();
}

function renderGirisSepeti() {
    const el = document.getElementById('giris-sepet-liste');
    if (!el) return;
    if (girisSepeti.length === 0) {
        el.innerHTML = '<p class="text-[11px] text-slate-400 italic">Liste boş. Ürün ve miktar seçip "+ Listeye Ekle"ye basın; farklı ürün ve bedenleri aynı mal kabulde girebilirsiniz.</p>';
        return;
    }
    const toplam = girisSepeti.reduce((a, i) => a + i.adet, 0);
    el.innerHTML = girisSepeti.map(i => {
        const u = APP_STATE.urunler.find(x => x.id === i.urunId);
        return `<div class="flex items-center justify-between gap-2 p-2 bg-white rounded-lg border border-slate-200 text-xs">
            <div class="min-w-0"><span class="font-mono font-bold text-godeer-blue">${u ? u.urun_kodu : '#' + i.urunId}</span>
            <span class="text-slate-700 ml-1">${u ? u.urun_adi : ''}</span>
            <span class="text-slate-400 ml-1">(Raf: ${i.raf || '-'} &bull; Mevcut: ${u ? u.mevcut_stok : '-'})</span></div>
            <div class="flex items-center gap-2 shrink-0"><span class="font-black text-emerald-600">+${i.adet}</span>
            <button type="button" onclick="girisSepettenSil(${i.urunId})" class="text-rose-500 hover:text-rose-700 font-bold">Sil</button></div>
        </div>`;
    }).join('') + `<div class="text-[11px] font-bold text-slate-600 text-right pt-1">Toplam: ${girisSepeti.length} çeşit / ${toplam} adet</div>`;
}

async function handleMalKabul(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-mal-kabul-submit');
    if (btn && btn.disabled) return;

    const tedarikci = (document.getElementById('giris-kaynak-tedarikci')?.value || '').trim();

    // Formda seçili ama "+ Listeye Ekle" ile eklenmemiş ürün varsa onu da listeye kat
    const curId = parseInt(document.getElementById('giris-urun-select').value, 10);
    const curMiktar = parseInt(document.getElementById('giris-miktar').value, 10);
    if (curId) {
        if (isNaN(curMiktar) || curMiktar <= 0) {
            return showToast('HATA: Seçili ürün için kabul miktarı giriniz (ya da ürün seçimini kaldırın)!', 'error');
        }
        const hata = girisSepeteUrunEkle(curId, curMiktar, document.getElementById('giris-hedef-raf')?.value);
        if (hata) return showToast(`HATA: ${hata}`, 'error');
        girisFormunuTemizle();
        renderGirisSepeti();
    }
    if (girisSepeti.length === 0) return showToast('HATA: Mal kabul için en az bir ürün ve miktar ekleyin!', 'error');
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
                urunKodu: u.urun_kodu,
                urunAdi: u.urun_adi,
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
            // Bulut yazımı sırasında arka plan senkronu listeyi yenilese bile doğru stok değeri kaybolmasın
            stokGuncellemeleri.push({ id: u.id, mevcut_stok: u.mevcut_stok, raf_konumu: raf });
        });

        girisSepeti = [];
        saveState(APP_STATE);
        refreshAllUI(false);
        renderGirisSepeti();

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
        showToast(`MAL KABUL: ${items.length} çeşit, toplam ${toplam} adet (${tedarikci}) rafına eklendi.`, 'success');
        e.target.reset();
        const rafGosterge = document.getElementById('giris-oneri-raf');
        if (rafGosterge) rafGosterge.textContent = '--';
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
}

function updateTransferMevcutRaf() {
    const u = APP_STATE.urunler.find(x => x.id == document.getElementById('transfer-urun-select')?.value);
    const el = document.getElementById('transfer-kaynak-raf');
    if (el) el.value = u ? `${u.raf_konumu} (${u.mevcut_stok} ad.)` : '';
}

// Madde 8: Çakışma Uyarısı ile Raf Transferi
async function handleRafTransfer(e) {
    e.preventDefault();
    const u = APP_STATE.urunler.find(x => x.id === parseInt(document.getElementById('transfer-urun-select').value));
    const adet = parseInt(document.getElementById('transfer-adet').value);
    const hedefRaf = document.getElementById('transfer-hedef-raf').value.trim().toUpperCase();

    if (!u || u.raf_konumu === hedefRaf) return showToast('HATA: Hedef raf kaynak raf ile aynı olamaz!', 'error');
    if (adet > u.mevcut_stok) return showToast('HATA: Mevcut stoktan fazla transfer edilemez!', 'error');

    // Hedef rafta halihazırda başka ürün var mı kontrol et
    const raftakiBaskaUrunler = APP_STATE.urunler.filter(x => x.id !== u.id && x.raf_konumu === hedefRaf && x.mevcut_stok > 0);
    if (raftakiBaskaUrunler.length > 0) {
        const mevcutUrun = raftakiBaskaUrunler[0];
        const onay = window.confirm(`DİKKAT: Bu rafta (${hedefRaf}) şu an [${mevcutUrun.urun_kodu} - ${mevcutUrun.urun_adi}] bulunuyor.\nYine de bu rafa taşımak/birleştirmek istiyor musunuz?`);
        if (!onay) return;
    }

    const personelAd = currentUser ? `${currentUser.ad} (${currentUser.rol})` : 'Stok Kontrol';
    const eski = u.raf_konumu;
    u.raf_konumu = hedefRaf;

    const zaman = formatTarihSaat();
    APP_STATE.transferHareketleri.unshift({
        saat: zaman,
        urun: u.urun_adi,
        kaynak: eski,
        hedef: hedefRaf,
        adet: adet,
        personel: personelAd
    });
    saveState(APP_STATE);
    refreshAllUI(false);

    if (supabaseClient) {
        await supabaseClient.from('urunler').update({ raf_konumu: hedefRaf }).eq('id', u.id);
        await supabaseClient.from('stok_hareketleri').insert([{
            urun_id: u.id,
            islem_turu: 'TRANSFER',
            miktar: adet,
            aciklama: eski,
            hedef_raf: hedefRaf,
            personel: personelAd
        }]);
    }

    showToast(`TRANSFER: ${u.urun_adi} (${eski} -> ${hedefRaf})`, 'success');
    e.target.reset();
}

function updateSayimMevcut() {
    const u = APP_STATE.urunler.find(x => x.id == document.getElementById('sayim-urun-select')?.value);
    const el = document.getElementById('sayim-sistem-stok');
    if (el) el.value = u ? `${u.mevcut_stok} adet` : '';
    calculateSayimFarki();
}

function calculateSayimFarki() {
    const u = APP_STATE.urunler.find(x => x.id == document.getElementById('sayim-urun-select')?.value);
    const val = document.getElementById('sayim-fiziki-adet')?.value;
    const badge = document.getElementById('sayim-fark-badge');
    if (!badge) return;
    if (!u || val === '') { badge.textContent = '0 adet'; return; }
    const fark = parseInt(val) - u.mevcut_stok;
    badge.textContent = fark === 0 ? 'Tam Uyumlu' : (fark > 0 ? `+${fark} Fazla` : `${fark} Eksik`);
}

// Madde 3: Fiziki Sayım / Fark Düzeltme Tarih ve Saat Bilgisi
async function handleSayimDuzeltme(e) {
    e.preventDefault();
    const u = APP_STATE.urunler.find(x => x.id === parseInt(document.getElementById('sayim-urun-select').value));
    const fiziki = parseInt(document.getElementById('sayim-fiziki-adet').value);
    const gerekce = document.getElementById('sayim-aciklama').value.trim();
    if (!u || isNaN(fiziki)) return;

    const personelAd = currentUser ? `${currentUser.ad} (${currentUser.rol})` : 'Sayım Personeli';
    const eski = u.mevcut_stok;
    const fark = fiziki - eski;
    u.mevcut_stok = fiziki;

    const zaman = formatTarihSaat();
    APP_STATE.sayimHareketleri.unshift({
        tarih: zaman,
        urun: u.urun_adi,
        eski,
        yeni: fiziki,
        fark,
        gerekce,
        personel: personelAd
    });
    saveState(APP_STATE);
    refreshAllUI(false);

    if (supabaseClient) {
        await supabaseClient.from('urunler').update({ mevcut_stok: fiziki }).eq('id', u.id);
        await supabaseClient.from('stok_hareketleri').insert([{
            urun_id: u.id,
            islem_turu: 'SAYIM_DUZELTME',
            miktar: fark,
            aciklama: gerekce,
            personel: personelAd
        }]);
    }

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
    const list = APP_STATE.urunler.filter(u => u.raf_konumu.toLowerCase().includes(filtre.toLowerCase()) || u.urun_adi.toLowerCase().includes(filtre.toLowerCase()) || u.urun_kodu.toLowerCase().includes(filtre.toLowerCase())).slice(0, 80);
    el.innerHTML = list.map(u => `<div class="p-3 rounded-xl border bg-slate-50"><div class="flex justify-between text-xs mb-1"><span class="font-mono font-bold text-godeer-blue px-2 py-0.5 rounded bg-blue-100">${u.raf_konumu}</span><span class="font-semibold">${u.beden}</span></div><p class="font-mono text-[10px] text-slate-500">${u.urun_kodu}</p><h5 class="font-bold text-xs line-clamp-1">${u.urun_adi}</h5><div class="mt-2 flex justify-between text-xs pt-1 border-t"><span>Stok:</span><span class="font-bold ${u.mevcut_stok <= u.kritik_stok ? 'text-rose-600' : 'text-emerald-700'}">${u.mevcut_stok} ad.</span></div></div>`).join('');
}
const filterRafListesi = () => renderRafHaritasi(document.getElementById('raf-filtre-input').value);

function updateCikisDetay() {
    const u = APP_STATE.urunler.find(x => x.id == document.getElementById('cikis-urun-select')?.value);
    const rafEl = document.getElementById('cikis-raf-gosterge');
    const stokEl = document.getElementById('cikis-mevcut-stok');
    if (rafEl) rafEl.textContent = u ? u.raf_konumu : '--';
    if (stokEl) stokEl.textContent = u ? `${u.mevcut_stok} adet` : '--';
}

// ------------------------------------------
// ÇOKLU ÜRÜNLÜ ÇIKIŞ (SEVKİYAT LİSTESİ)
// Aynı mağazaya giden farklı ürün / bedenler "+ Listeye Ekle" ile biriktirilir,
// "Sevkiyatı Tamamla" ile hepsi tek seferde stoktan düşülür.
// ------------------------------------------
let cikisSepeti = []; // [{ urunId, adet }]

function ensureCikisSepetUI() {
    const sel = document.getElementById('cikis-urun-select');
    if (!sel || document.getElementById('cikis-sepet-box')) return;
    const form = sel.closest('form');
    if (!form) return;

    // Liste doluyken ürün/adet alanları boş kalabilir; kontrolü tarayıcı değil kendi kodumuz yapar
    form.noValidate = true;

    const box = document.createElement('div');
    box.id = 'cikis-sepet-box';
    box.style.gridColumn = '1 / -1';
    box.className = 'mt-2 p-3 rounded-xl border border-slate-200 bg-slate-50 w-full';
    box.innerHTML = `
        <div class="flex items-center justify-between gap-2 mb-2">
            <span class="text-xs font-bold text-slate-700">Sevkiyat Listesi (aynı mağazaya gidecek ürünler)</span>
            <button type="button" id="btn-sepete-ekle" class="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow">+ Listeye Ekle</button>
        </div>
        <div id="cikis-sepet-liste" class="space-y-1.5"></div>`;

    // Kutuyu "Sevkiyatı Tamamla" butonunun hemen üstüne yerleştir
    const submit = form.querySelector('button[type="submit"], input[type="submit"], button:not([type])');
    if (submit) {
        let anchor = submit;
        while (anchor.parentNode !== form && anchor.parentNode.querySelectorAll('input, select, textarea').length === 0) {
            anchor = anchor.parentNode;
        }
        anchor.parentNode.insertBefore(box, anchor);
    } else {
        form.appendChild(box);
    }

    document.getElementById('btn-sepete-ekle').addEventListener('click', handleSepeteEkle);
    renderCikisSepeti();
}
setInterval(ensureCikisSepetUI, 1000); // ekran sonradan çizilirse de kurulur

function sepetteMiktar(urunId) {
    return cikisSepeti.filter(i => i.urunId === urunId).reduce((a, i) => a + i.adet, 0);
}

// Listeye ekler; hata varsa metin döner, başarılıysa null
function sepeteUrunEkle(urunId, adet) {
    const u = APP_STATE.urunler.find(x => x.id === urunId);
    if (!u || isNaN(adet) || adet <= 0) return 'Geçerli ürün ve adet giriniz!';
    if (sepetteMiktar(urunId) + adet > u.mevcut_stok) {
        return `Yetersiz stok! ${u.urun_adi} için mevcut: ${u.mevcut_stok}, listedeki: ${sepetteMiktar(urunId)}`;
    }
    const mevcut = cikisSepeti.find(i => i.urunId === urunId);
    if (mevcut) mevcut.adet += adet; else cikisSepeti.push({ urunId, adet });
    return null;
}

// Ürün seçimi ve adet alanını boşaltır (seçim koruması geri yüklemesin diye change olayı da tetiklenir)
function sepetFormuTemizle() {
    const sel = document.getElementById('cikis-urun-select');
    const adetEl = document.getElementById('cikis-adet');
    if (sel) {
        sel.value = '';
        sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (adetEl) adetEl.value = '';
    updateCikisDetay();
}

function handleSepeteEkle() {
    const sel = document.getElementById('cikis-urun-select');
    const adetEl = document.getElementById('cikis-adet');
    if (!sel || !sel.value) return showToast('HATA: Önce sevk edilecek ürünü seçiniz!', 'error');
    const hata = sepeteUrunEkle(parseInt(sel.value, 10), parseInt(adetEl.value, 10));
    if (hata) return showToast(`HATA: ${hata}`, 'error');
    sepetFormuTemizle();
    renderCikisSepeti();
}

function sepettenSil(urunId) {
    cikisSepeti = cikisSepeti.filter(i => i.urunId !== urunId);
    renderCikisSepeti();
}

function renderCikisSepeti() {
    const el = document.getElementById('cikis-sepet-liste');
    if (!el) return;
    if (cikisSepeti.length === 0) {
        el.innerHTML = '<p class="text-[11px] text-slate-400 italic">Liste boş. Ürün ve adet seçip "+ Listeye Ekle"ye basın; farklı ürün ve bedenleri aynı sevkiyatta çıkarabilirsiniz.</p>';
        return;
    }
    const toplam = cikisSepeti.reduce((a, i) => a + i.adet, 0);
    el.innerHTML = cikisSepeti.map(i => {
        const u = APP_STATE.urunler.find(x => x.id === i.urunId);
        return `<div class="flex items-center justify-between gap-2 p-2 bg-white rounded-lg border border-slate-200 text-xs">
            <div class="min-w-0"><span class="font-mono font-bold text-godeer-blue">${u ? u.urun_kodu : '#' + i.urunId}</span>
            <span class="text-slate-700 ml-1">${u ? u.urun_adi : ''}</span>
            <span class="text-slate-400 ml-1">(Raf: ${u ? u.raf_konumu : '-'} &bull; Stok: ${u ? u.mevcut_stok : '-'})</span></div>
            <div class="flex items-center gap-2 shrink-0"><span class="font-black text-rose-600">-${i.adet}</span>
            <button type="button" onclick="sepettenSil(${i.urunId})" class="text-rose-500 hover:text-rose-700 font-bold">Sil</button></div>
        </div>`;
    }).join('') + `<div class="text-[11px] font-bold text-slate-600 text-right pt-1">Toplam: ${cikisSepeti.length} çeşit / ${toplam} adet</div>`;
}

// ------------------------------------------
// YÖNETİCİ EMRİ ⇄ ÇIKIŞ EŞLEŞTİRME
// Yönetici emirleri Stok Çıkış personeline yalnızca bildirim olarak düşer.
// Personel çıkışı yapınca ürün + mağaza + adet üzerinden eşleşen emir "Çıkışı Yapıldı" olur.
// ------------------------------------------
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

// Emrin başlığına en çok benzeyen mağazayı bulur (belirlenemezse null)
function emirinMagazasi(talep, magazaListesi) {
    let en = null, enSkor = 0;
    magazaListesi.forEach(m => {
        const skor = ortakKelimeSayisi(talep.baslik, m);
        if (skor > enSkor) { en = m; enSkor = skor; }
    });
    return en;
}

// Dönen değer: { perUrun: Map(urunId -> [emirler]), hepsi: [emirler] }
function eslesenEmirleriBul(items, magaza) {
    const magazaListesi = [...(document.getElementById('cikis-hedef-magaza')?.options || [])]
        .filter(o => o.value).map(o => o.value);

    // Sadece bu mağazaya ait (veya mağazası belirlenemeyen) onaylı emirler aday olur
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
        // Mağazası kesin eşleşen emirler önce gelir
        const urunAdaylari = adaylar
            .filter(x => !kullanilan.has(x.t.id) &&
                (String(x.t.urun).includes(u.urun_kodu) || String(x.t.urun).includes(u.urun_adi)))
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

// Madde 4: Stok Çıkış Tarih ve Saat Bilgisi + çoklu ürün + yönetici emri güncelleme
async function handleStokCikis(e) {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"], button:not([type])');
    if (btn && btn.disabled) return;

    const magaza = document.getElementById('cikis-hedef-magaza').value;
    if (!magaza) return showToast('HATA: Hedef mağaza seçiniz!', 'error');

    // Formda seçili ama "+ Listeye Ekle" ile eklenmemiş ürün varsa onu da listeye kat
    const curId = parseInt(document.getElementById('cikis-urun-select').value, 10);
    const curAdet = parseInt(document.getElementById('cikis-adet').value, 10);
    if (curId) {
        if (isNaN(curAdet) || curAdet <= 0) {
            return showToast('HATA: Seçili ürün için çıkış adedi giriniz (ya da ürün seçimini kaldırın)!', 'error');
        }
        const hata = sepeteUrunEkle(curId, curAdet);
        if (hata) return showToast(`HATA: ${hata}`, 'error');
        sepetFormuTemizle();
        renderCikisSepeti();
    }
    if (cikisSepeti.length === 0) return showToast('HATA: Çıkış için en az bir ürün ekleyin!', 'error');

    // Son stok doğrulaması
    for (const it of cikisSepeti) {
        const u = APP_STATE.urunler.find(x => x.id === it.urunId);
        if (!u || it.adet > u.mevcut_stok) {
            return showToast(`HATA: ${u ? u.urun_adi : 'Ürün'} için yetersiz stok!`, 'error');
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
                saat: zaman, urunKodu: u.urun_kodu, urunAdi: u.urun_adi,
                miktar: it.adet, raf: u.raf_konumu, magaza: magazaYazi, personel: personelAd
            });
            dbHareketler.push({
                urun_id: u.id, islem_turu: 'CIKIS', miktar: it.adet,
                hedef_magaza: magazaYazi, hedef_raf: u.raf_konumu, personel: personelAd
            });
            // Bulut yazımı sırasında arka plan senkronu listeyi yenilese bile doğru stok değeri kaybolmasın
            stokGuncellemeleri.push({ id: u.id, mevcut_stok: u.mevcut_stok });
        });

        // Eşleşen yönetici emirlerini "Çıkışı Yapıldı" olarak güncelle
        eslesme.hepsi.forEach(t => {
            t.durum = 'TAMAMLANDI';
            t.islemTarihi = `${zaman} (Çıkış Yapıldı)`;
        });
        const emirIdleri = eslesme.hepsi.map(t => t.id);

        cikisSepeti = [];
        saveState(APP_STATE);
        refreshAllUI(false);
        renderCikisSepeti();
        updateCikisDetay();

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
        showToast(`SEVKİYAT: ${items.length} çeşit, toplam ${toplam} adet ${magaza} için çıkış yapıldı.` +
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

// Madde 6: Yönetici emirleri Stok Çıkış ekranında SADECE bildirim olarak görünür (buton yok).
// Çıkış yapılınca emir otomatik "Çıkışı Yapıldı" durumuna geçer.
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
    if (kOnay) kOnay.textContent = APP_STATE.onayTalepleri.filter(t => t.durum === 'BEKLEMEDE' && t.tip !== 'FABRIKA_TALEBI').length;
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

// Madde 1 ve 5: Onay Masası ve Fabrika Talepleri
function renderOnayTalepleri() {
    const container = document.getElementById('onay-talepleri-listesi');
    if (container) {
        // Madde 5: Fabrika talepleri onay masasında görünmez, doğrudan tedarik geçmişinde görünür!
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
        // Fabrika talepleri + sonuçlanan işlemler geçmişte listelenir
        const gecmis = APP_STATE.onayTalepleri.filter(t => t.durum !== 'BEKLEMEDE' || t.tip === 'FABRIKA_TALEBI');
        if (gecmis.length === 0) {
            gecmisEl.innerHTML = '<p class="text-[11px] text-slate-400 italic py-2">Henüz sonuçlanan veya gönderilen bir tedarik işlemi yok.</p>';
        } else {
            gecmisEl.innerHTML = gecmis.map(t => {
                let badgeClass = 'bg-slate-100 text-slate-700';
                let durumText = t.durum;
                if (t.tip === 'FABRIKA_TALEBI') {
                    badgeClass = 'bg-indigo-100 text-indigo-800';
                    durumText = 'FABRİKAYA İLETİLDİ';
                } else if (t.durum === 'ONAYLANDI') {
                    badgeClass = 'bg-emerald-100 text-emerald-700';
                    durumText = 'ONAYLANDI';
                } else if (t.durum === 'REDDEDILDI') {
                    badgeClass = 'bg-rose-100 text-rose-700';
                    durumText = 'REDDEDİLDİ';
                } else if (t.durum === 'TAMAMLANDI') {
                    badgeClass = 'bg-teal-100 text-teal-800';
                    durumText = 'SEVK EDİLDİ';
                }

                return `
                    <div class="p-2 rounded-lg border border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
                        <div class="truncate">
                            <span class="font-semibold text-slate-700">${t.urun}</span>
                            <span class="text-slate-500 font-bold"> (${t.miktar} ad.)</span>
                            <span class="text-slate-400 ml-1 font-mono">&bull; ${t.islemTarihi || t.tarih}</span>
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

// Madde 7: Tüm Ürünlerde Tedarik İste Butonu
function tetikleSiparis(kod) {
    const u = APP_STATE.urunler.find(x => x.urun_kodu === kod);
    const inputUrun = document.getElementById('tedarik-urun-bilgi');
    const inputMiktar = document.getElementById('tedarik-miktar');
    const inputNot = document.getElementById('tedarik-not');
    if (inputUrun) inputUrun.value = u ? `${u.urun_kodu} - ${u.urun_adi}` : (kod || '');
    if (inputMiktar) inputMiktar.value = 50;
    if (inputNot) inputNot.value = 'Fabrika Tedarik Talebi';
    document.getElementById('modal-tedarik')?.classList.remove('hidden');
}

function closeTedarikModal() {
    document.getElementById('modal-tedarik')?.classList.add('hidden');
}

// Madde 5: Fabrikadan Talep Edilen Ürünler (FABRIKA_TALEBI)
async function handleTedarikGonder(event) {
    event.preventDefault();
    const urunBilgi = document.getElementById('tedarik-urun-bilgi').value.trim();
    const miktar = parseInt(document.getElementById('tedarik-miktar').value);
    const not = document.getElementById('tedarik-not').value.trim() || 'Fabrika Tedarik Talebi';
    if (!urunBilgi || isNaN(miktar) || miktar < 1) return;

    const zaman = formatTarihSaat();
    const yeniTalep = {
        id: Date.now(),
        tip: 'FABRIKA_TALEBI',
        baslik: `Fabrika Tedarik: ${not}`,
        urun: urunBilgi,
        miktar: miktar,
        tarih: zaman,
        islemTarihi: zaman,
        durum: 'ILETILDI'
    };

    APP_STATE.onayTalepleri.unshift(yeniTalep);
    saveState(APP_STATE);
    refreshAllUI(false);
    closeTedarikModal();

    if (supabaseClient) {
        try {
            const { data, error } = await supabaseClient.from('onay_talepleri').insert([{
                tip: 'FABRIKA_TALEBI',
                baslik: yeniTalep.baslik,
                urun: yeniTalep.urun,
                miktar: yeniTalep.miktar,
                durum: 'ILETILDI',
                islem_tarihi: new Date().toISOString()
            }]).select();

            if (!error && data && data.length > 0) {
                yeniTalep.id = data[0].id;
                saveState(APP_STATE);
            }
        } catch (e) {
            console.warn('Tedarik supabase kayıt hatası:', e);
        }
    }

    showToast(`Fabrika tedarik talebi oluşturuldu ve geçmişe kaydedildi: ${urunBilgi} (${miktar} ad.)`, 'success');
}

// Madde 2: Personel Listesi ve Silme Senkronizasyonu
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
    else if (rol.toLowerCase().includes('yönetici') || rol.toLowerCase().includes('müdür')) rolTipi = 'yonetici';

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

    showToast(`Personel Tanımlandı: ${ad} (Kullanıcı: ${username})`, 'success');
}

// Madde 2: Personel Silme - Hem Veritabanından hem Lokalden Silinir
async function silPersonel(id) {
    const onay = window.confirm('Bu personeli silmek istediğinize emin misiniz?');
    if (!onay) return;

    APP_STATE.personeller = APP_STATE.personeller.filter(p => p.id !== id);
    saveState(APP_STATE);
    renderPersoneller();
    refreshAllUI(false);

    if (supabaseClient) {
        try {
            const { error } = await supabaseClient.from('personeller').delete().eq('id', id);
            if (error) {
                console.warn('Supabase personel silme hatası:', error.message);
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

// Madde 9: Genişletilmiş Personel Düzenleme (Ad, Soyad, Şifre, Rol ve İş Tanımı)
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

    const user = APP_STATE.personeller.find(p => p.id === id);
    if (!user) return;

    user.ad = newAd;
    user.username = newUsername;
    user.sifre = newSifre;
    user.rol = newRol;
    user.rolTipi = newRolTipi;

    saveState(APP_STATE);
    renderPersoneller();
    refreshAllUI(false);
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
                    rol_tipi: newRolTipi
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

    showToast(`${user.ad} için yetki ve görev bilgileri güncellendi!`, 'success');
}

// ==========================================
// 8. GENEL ÜRÜN KATALOĞU (TÜM ROLLER İÇİN)
// ==========================================

// DÜZELTME: Ürün açılır listeleri artık her otomatik yenilemede (4 sn) sıfırlanmıyor.
//  - Seçenekler (ürün listesi / stok sayıları) değişmediyse listeye hiç dokunulmaz,
//    böylece açık olan liste kapanmaz ve seçim kaybolmaz.
//  - Kullanıcı o an listeyi kullanıyorsa (odakta) arka plan yenilemesi listeyi yeniden çizmez.
//  - Liste yeniden çizilmesi gerekirse önceki seçim geri yüklenir.
//  - Sadece preserve=false ile (işlem sonrası) çağrıldığında liste sıfırlanır.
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
        const prevVal = sel.value;

        // Kullanıcı bu listeyi kullanıyor: arka plan yenilemesi dokunmasın
        if (preserve && document.activeElement === sel) return;

        // Seçenekler aynıysa DOM'u yeniden çizme (seçim ve açık liste korunur)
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
                    <button onclick="updateMinStok(${u.id})" title="Min. Stok Kaydet" class="bg-indigo-600 hover:bg-indigo-700 text-white px-2 py-1 rounded-lg text-[10px] font-bold">Kaydet</button>
               </div>`
            : `<span class="font-bold text-slate-600">${minStok}</span>`;

        // Madde 7: Her ürün için Tedarik İste butonu
        return `
            <tr class="hover:bg-slate-50 border-b border-slate-100 ${u.mevcut_stok <= minStok ? 'bg-rose-50/30' : ''}">
                <td class="p-3 font-mono font-bold text-godeer-blue">${u.urun_kodu}</td>
                <td class="p-3 font-semibold text-slate-600">${u.kategori}</td>
                <td class="p-3 font-bold text-slate-800">${u.urun_adi}</td>
                <td class="p-3 text-slate-600 font-bold">${u.beden}</td>
                <td class="p-3 font-mono font-bold text-orange-600">${u.raf_konumu}</td>
                <td class="p-3 font-black text-sm text-slate-900">${u.mevcut_stok}</td>
                <td class="p-3">${minStokCell}</td>
                <td class="p-3">${durumBadge}</td>
                <td class="p-3">
                    <button onclick="tetikleSiparis('${u.urun_kodu}')" class="bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 rounded-lg text-xs font-semibold shadow-sm transition">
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
    refreshAllUI(false);

    if (supabaseClient) {
        try {
            const { error } = await supabaseClient
                .from('urunler')
                .update({ kritik_stok: yeniMin })
                .eq('id', urunId);
            if (error) console.warn('Min stok Supabase güncelleme hatası:', error.message);
        } catch (e) {}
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

// ==========================================
// 10. ÜRÜN LİSTESİ SEÇİM KORUMASI
// ==========================================
// Kullanıcı bir ürün seçtiğinde, form gönderilene / sıfırlanana kadar seçim korunur.
// Listeyi hangi kod yeniden çizerse çizsin (senkronizasyon, başka bir script vb.)
// seçim boşalırsa 250 ms içinde otomatik geri yüklenir.
(function installUrunSelectGuard() {
    const AFTER_RESTORE = {
        'giris-urun-select': null,
        'transfer-urun-select': () => typeof updateTransferMevcutRaf === 'function' && updateTransferMevcutRaf(),
        'sayim-urun-select': () => typeof updateSayimMevcut === 'function' && updateSayimMevcut(),
        'cikis-urun-select': () => typeof updateCikisDetay === 'function' && updateCikisDetay()
    };
    const IDS = Object.keys(AFTER_RESTORE);
    const userValues = {};

    // Çıkış yapıldığında / dışarıdan istenirse tüm kayıtlı seçimleri unut
    window.clearUrunSelectGuard = () => IDS.forEach(id => { userValues[id] = ''; });
    window.clearUrunSelectGuard();

    // Kullanıcı kendi seçimini yaptığında kaydet
    document.addEventListener('change', (e) => {
        const id = e.target && e.target.id;
        if (IDS.includes(id)) userValues[id] = e.target.value;
    }, true);

    // Form bilinçli olarak sıfırlandığında (işlem tamamlandı) seçimi unut
    document.addEventListener('reset', (e) => {
        IDS.forEach(id => {
            const sel = document.getElementById(id);
            if (sel && e.target && e.target.contains && e.target.contains(sel)) userValues[id] = '';
        });
    }, true);

    // Seçim dışarıdan boşaltıldıysa geri yükle
    setInterval(() => {
        IDS.forEach(id => {
            const sel = document.getElementById(id);
            const saved = userValues[id];
            if (!sel || !saved || sel.value !== '') return;
            if (![...sel.options].some(o => o.value === saved)) return;
            sel.value = saved;
            if (AFTER_RESTORE[id]) AFTER_RESTORE[id]();
        });
    }, 250);
})();

// ==========================================
// 11. YENİ ÜRÜN TANIMLAMA ("+ Yeni Ürün Tanımla" butonu)
// ==========================================
// Stok Girişi ekranındaki "+ Yeni Ürün Tanımla" butonuna basılınca kendi penceresini açar.
// Sayfadaki eski/boş formdan bağımsızdır: HTML'deki hiçbir id'ye ihtiyaç duymaz.
// Ürün kodunu ve atanacak rafı kullanıcı yazar; kayıt Supabase'e ve yerel duruma eklenir,
// ilk kabul miktarı Mal Kabul hareketi olarak kaydedilir.
// Ürün depoda zaten varsa veya yazılan raf doluysa uyarı verilir ve kayıt engellenir.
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
    <div class="yu-title" id="yu-title">Yeni Ürün Tanımla</div>
    <button type="button" class="yu-x" id="yu-close" aria-label="Kapat">&times;</button>
  </div>
  <div class="yu-sub">Depoda kayıtlı olmayan yeni bir ürünü tanımlayın, rafını belirleyin ve ilk stoğunu alın.</div>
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
        <label for="yu-kod">Ürün Kodu *</label>
        <input id="yu-kod" class="yu-up" placeholder="Örn: W-COAT-BLK-M">
        <div class="yu-hint">Format: CİNSİYET-KATEGORİ-RENK-BEDEN</div>
      </div>
      <div class="yu-f yu-full">
        <label for="yu-ad">Ürün Adı *</label>
        <input id="yu-ad" placeholder="Örn: Siyah Deri Şişme Mont - Siyah (M)">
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
        <label for="yu-beden">Beden *</label>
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
        $('yu-kategori').addEventListener('change', () => { applyPrefix(false); validateLive(); });
        // Yazarken canlı kontrol: ürün zaten kayıtlıysa veya raf doluysa uyarı ver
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

    // ---- Mevcut ürün / dolu raf kontrolü ----
    const norm = (s) => String(s || '').trim().toLocaleLowerCase('tr');

    // Aynı ürün kodu ya da aynı ad + beden kombinasyonu depoda varsa o ürünü döndürür
    function findDuplicate(kod, ad, beden) {
        const urunler = APP_STATE.urunler || [];
        return urunler.find(u =>
            (kod && !/^[WMKB]-?$/.test(kod) && String(u.urun_kodu).toUpperCase() === kod) ||
            (ad && beden && norm(u.urun_adi) === norm(ad) && norm(u.beden) === norm(beden))
        );
    }

    // Yazılan rafa daha önce atanmış bir ürün varsa onu döndürür
    function findRafOwner(raf) {
        return (APP_STATE.urunler || []).find(u => String(u.raf_konumu || '').trim().toUpperCase() === raf);
    }

    // Sorun varsa uyarı gösterir ve kaydet butonunu kilitler; sorun yoksa true döner
    function validateLive() {
        const kod = $('yu-kod').value.trim().toUpperCase().replace(/\s+/g, '');
        const ad = $('yu-ad').value.trim();
        const beden = $('yu-beden').value.trim();
        const raf = $('yu-raf').value.trim().toUpperCase();
        const save = $('yu-save');
        let msg = '';

        const dup = findDuplicate(kod, ad, beden);
        if (dup) {
            msg = `⚠️ Bu ürün depoda zaten kayıtlı: ${dup.urun_kodu} - ${dup.urun_adi} (Raf: ${dup.raf_konumu}). Mevcut ürüne stok eklemek için Stok Giriş formunu kullanın.`;
        } else if (raf) {
            const sahip = findRafOwner(raf);
            if (sahip) msg = `⚠️ ${raf} rafı dolu: ${sahip.urun_kodu} - ${sahip.urun_adi}. Lütfen boş bir raf yazın.`;
        }
        setErr(msg);
        if (save) save.disabled = !!msg;
        return !msg;
    }

    // Kategoriye göre ürün koduna W- / M- / K- / B- öneki koy (kod boşsa veya sadece önekse)
    function applyPrefix() {
        const kod = $('yu-kod');
        const onek = (KATEGORI_ONEK[$('yu-kategori').value] || '') + '-';
        if (!kod.value || /^[WMKB]-?$/i.test(kod.value)) kod.value = onek;
    }

    function fillLists() {
        const urunler = (typeof APP_STATE !== 'undefined' && APP_STATE.urunler) || [];
        const uniq = (arr) => [...new Set(arr.filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'tr'));
        const opt = (v) => `<option value="${esc(v)}"></option>`;
        // Dolu raflar artık önerilmez: raf boş bir değer olarak elle yazılır
        $('yu-raf-list').innerHTML = '';
        $('yu-alt-list').innerHTML = uniq(urunler.map(u => u.alt_kategori)).map(opt).join('');
    }

    function openModal() {
        const m = buildModal();
        $('yu-form').reset();
        $('yu-min').value = 6;
        setErr('');
        $('yu-save').disabled = false; // önceki uyarıdan kalan kilidi kaldır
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

    // Supabase'e ekle. Tabloda olmayan sütun varsa (alt_kategori / renk) sırayla çıkarıp tekrar dener.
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
                // id sütunu otomatik üretilmiyorsa kendimiz veriyoruz
                res = await supabaseClient.from('urunler').insert([Object.assign({ id: u.id }, payload)]).select();
            }
            if (!res.error) return { row: (Array.isArray(res.data) && res.data[0]) || null };
            lastError = res.error;
            const txt = `${lastError.message || ''} ${lastError.code || ''}`;
            if (!/column|schema cache|PGRST204|42703/i.test(txt)) break; // sütun hatası değilse tekrar deneme
        }
        return { error: lastError };
    }

    async function handleSubmit(e) {
        e.preventDefault();
        const btn = $('yu-save');
        if (btn.disabled) return;
        setErr('');

        const kategori = $('yu-kategori').value;
        const kod = $('yu-kod').value.trim().toUpperCase().replace(/\s+/g, '');
        const ad = $('yu-ad').value.trim();
        const alt = $('yu-alt').value.trim();
        const renk = $('yu-renk').value.trim();
        const beden = $('yu-beden').value.trim().toUpperCase();
        const raf = $('yu-raf').value.trim().toUpperCase();
        const minStok = parseInt($('yu-min').value, 10);
        const miktar = parseInt($('yu-miktar').value, 10);
        const kaynak = $('yu-kaynak').value.trim();

        if (!kod || /^[WMKB]-?$/.test(kod)) return setErr('Ürün kodunu giriniz (Örn: W-COAT-BLK-M).');
        if (!ad) return setErr('Ürün adını giriniz.');
        if (!renk) return setErr('Rengi giriniz.');
        if (!beden) return setErr('Bedeni giriniz.');
        if (!raf) return setErr('Ürünün atanacağı raf konumunu giriniz (Örn: A-01-01).');
        if (isNaN(minStok) || minStok < 0) return setErr('Min. stok eşiği 0 veya daha büyük olmalıdır.');
        if (isNaN(miktar) || miktar < 1) return setErr('İlk kabul miktarı en az 1 olmalıdır.');
        if (!kaynak) return setErr('Malın nereden geldiğini (Tedarikçi / Kaynak) giriniz.');

        // Ürün zaten kayıtlıysa veya raf doluysa kaydı engelle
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
                urunAdi: ad,
                miktar,
                raf,
                tedarikci: kaynak,
                personel: personelAd
            });
            saveState(APP_STATE);
            closeModal();
            refreshAllUI(true);
            showToast(`Yeni ürün tanımlandı: ${kod} - ${ad} (${miktar} adet -> ${raf} rafına alındı)`, 'success');
        } catch (err) {
            setErr(`İşlem hatası: ${err && err.message ? err.message : err}`);
        } finally {
            btn.disabled = false;
            btn.innerHTML = KAYDET_YAZI;
        }
    }

    // "+ Yeni Ürün Tanımla" butonunu bul ve kendi penceremizi aç
    // (capture aşamasında çalışır: butondaki eski/kopuk onclick çalışmaz)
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
