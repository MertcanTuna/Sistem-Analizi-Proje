'use strict';

const {
    getAllowedViews,
    canManagePersonel,
    canDeleteUrun,
    canDeleteRaf,
    canManageRaf,
    canRequestTedarik,
    canViewKatalog,
    canKontrol,
    canGiris,
    canCikis
} = require('./security');

/**
 * Korumalı Sunucu Taraflı HTML Şablonları.
 * Giriş yapmamış kullanıcılara bu HTML bloklarından HİÇBİRİ gönderilmez.
 * Giriş yapmış kullanıcılara ise yalnızca yetkili olduğu rollerin panelleri ve modalları sunulur.
 */

const SHELL_HEADER = `
    <div id="app-shell" class="min-h-screen flex flex-col">
        <!-- Top Header -->
        <header class="bg-godeer-blue text-white shadow-lg sticky top-0 z-40 border-b border-slate-700">
            <div class="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center space-x-3">
                    <div class="bg-white text-godeer-blue font-black px-2.5 py-1 rounded-xl text-base tracking-wider shadow">
                        <span class="text-blue-600 font-black">GO</span>DEER
                    </div>
                    <div>
                        <div class="flex items-center gap-2">
                            <h1 class="font-bold text-sm md:text-base leading-tight">Mobil Depo Yönetim Sistemi</h1>
                            <span id="connection-status-badge" class="text-[10px] bg-emerald-500/20 text-emerald-300 font-semibold px-2 py-0.5 rounded-full border border-emerald-400/30 flex items-center gap-1 transition">
                                <span id="connection-status-dot" class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                <span id="connection-status-text">Güvenli Canlı Senkron</span>
                            </span>
                        </div>
                        <p class="text-[11px] text-blue-200">Giyim Mağazaları Merkezi Dağıtım Deposu</p>
                    </div>
                </div>

                <nav id="nav-role-switcher" class="flex items-center bg-slate-900/80 p-1 rounded-xl border border-slate-700 overflow-x-auto text-xs"></nav>

                <div class="flex items-center gap-2">
                    <button type="button" id="offline-queue-header-btn" onclick="openOfflineQueueModal()" title="Kuyrukta Bekleyen İşlemler" class="hidden px-2.5 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 rounded-xl transition border border-amber-400/40 text-xs flex items-center gap-1.5 font-bold">
                        <i data-lucide="clock" class="w-3.5 h-3.5 text-amber-300"></i>
                        <span class="hidden sm:inline">Kuyrukta:</span>
                        <span id="offline-queue-header-count" class="bg-amber-500 text-slate-950 font-black text-[10px] px-1.5 py-0.5 rounded-full">0</span>
                    </button>
                    <div class="bg-slate-800/80 px-2.5 py-1 rounded-xl border border-slate-700 flex items-center gap-2 text-xs">
                        <div class="w-5 h-5 rounded-full bg-orange-500 text-white font-bold flex items-center justify-center text-[10px]" id="header-user-avatar">-</div>
                        <div class="text-left leading-tight">
                            <p class="font-bold text-[11px]" id="header-user-name">-</p>
                            <p class="text-[10px] text-slate-400" id="header-user-role">-</p>
                        </div>
                    </div>
                    <button onclick="handleLogout()" title="Çıkış Yap" class="p-2 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 rounded-xl transition border border-rose-500/30 text-xs flex items-center gap-1 font-semibold">
                        <i data-lucide="log-out" class="w-3.5 h-3.5"></i>
                        <span class="hidden sm:inline">Çıkış</span>
                    </button>
                </div>
            </div>
        </header>

        <!-- Main Body -->
        <main class="flex-1 max-w-7xl w-full mx-auto p-3 md:p-6 space-y-5">
            <!-- Çevrimdışı / Kuyrukta Bekleyen İşlemler Bildirim Çubuğu -->
            <div id="offline-queue-banner" class="hidden rounded-2xl border-2 border-amber-300 bg-amber-50 p-3.5 shadow-sm space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5">
                        <div id="offline-banner-icon-wrap" class="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-800 flex items-center justify-center shrink-0">
                            <i data-lucide="wifi-off" class="w-4 h-4"></i>
                        </div>
                        <div>
                            <h3 id="offline-banner-title" class="text-xs font-extrabold text-amber-950">Kuyrukta Bekleyen İşlemler</h3>
                            <p id="offline-banner-subtitle" class="text-[11px] text-amber-800">İnternet bağlantısı geri geldiğinde bekleyen işlemler sırayla veritabanına aktarılacaktır.</p>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                        <button type="button" id="btn-offline-banner-sync" onclick="flushOfflineQueue(true)" class="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5">
                            <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
                            <span>Şimdi Gönder</span>
                        </button>
                        <button type="button" onclick="openOfflineQueueModal()" class="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold transition flex items-center gap-1.5">
                            <i data-lucide="list-checks" class="w-3.5 h-3.5"></i>
                            <span>Kuyruğu Yönet</span>
                        </button>
                    </div>
                </div>
                <div id="offline-banner-list" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"></div>
            </div>

            <!-- İlk Veri Yükleme Hatası Bildirim Çubuğu -->
            <div id="initial-sync-error-banner" class="hidden rounded-2xl border-2 border-rose-300 bg-rose-50 p-3.5 shadow-sm">
                <div class="flex flex-wrap items-center justify-between gap-2.5">
                    <div class="flex items-center gap-2.5">
                        <div class="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-700 flex items-center justify-center shrink-0">
                            <i data-lucide="alert-triangle" class="w-4 h-4"></i>
                        </div>
                        <div>
                            <h3 class="text-xs font-extrabold text-rose-900">Veriler Alınamadı</h3>
                            <p class="text-[11px] text-rose-700">Veriler alınamadı. İnternet bağlantınızı kontrol edin.</p>
                        </div>
                    </div>
                    <button type="button" onclick="retryInitialSync()" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5">
                        <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
                        <span>Tekrar Dene</span>
                    </button>
                </div>
            </div>
`;

const VIEW_GIRIS = `
            <!-- EKRAN 1: STOK GİRİŞİ & MAL KABUL -->
            <div id="view-giris" class="role-view space-y-4 hidden">
                <div class="bg-gradient-to-r from-blue-900 to-godeer-blue text-white p-4 rounded-2xl shadow-sm flex flex-wrap items-center justify-between gap-2 border border-blue-800">
                    <div>
                        <h2 class="text-base font-bold flex items-center gap-2">
                            <i data-lucide="package-plus" class="w-5 h-5 text-orange-400"></i>
                            Stok Girişi & Mal Kabul
                        </h2>
                        <p class="text-xs text-blue-200 mt-0.5">Sağlam ürün mal kabulü ve mağazadan gelen defolu ürünlerin K bloğu karantina raflarına girişi</p>
                    </div>
                    <span class="text-[11px] font-bold bg-white/10 px-3 py-1 rounded-full border border-white/20">Görev: Fiziki Mal Kabul & Karantina Giriş</span>
                </div>

                <!-- Stok Giriş Mod Seçici: Sağlam Stok vs Karantina Deposu -->
                <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
                    <button type="button" onclick="switchGirisTab('normal')" id="giris-tab-btn-normal" class="giris-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-godeer-blue text-white shadow-sm flex items-center gap-1.5 transition">
                        <i data-lucide="package-check" class="w-3.5 h-3.5 text-orange-400"></i>
                        <span>Sağlam Stok Mal Kabul</span>
                    </button>
                    <button type="button" onclick="switchGirisTab('karantina')" id="giris-tab-btn-karantina" class="giris-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 text-slate-700 hover:bg-purple-100 hover:text-purple-900 flex items-center gap-1.5 transition">
                        <i data-lucide="shield-alert" class="w-3.5 h-3.5 text-purple-700"></i>
                        <span>Karantina Girişi (Mağaza Defolu Ürün • K Rafı)</span>
                        <span id="giris-karantina-tab-rozet" class="ml-1 bg-purple-700 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full hidden">0</span>
                    </button>
                </div>

                <!-- SEKME 1: NORMAL SAĞLAM STOK MAL KABUL -->
                <div id="giris-tab-normal" class="giris-tab-content grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div class="lg:col-span-3 bg-indigo-50 border border-indigo-200 p-4 rounded-2xl shadow-sm space-y-3">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <h3 class="font-bold text-xs text-indigo-900 uppercase flex items-center gap-1.5">
                                <i data-lucide="bell-ring" class="w-4 h-4 text-indigo-600 animate-bounce"></i>
                                Fabrika Tedarik / Mal Kabul İş Emirleri
                                <span id="giris-bekleyen-rozet" class="ml-1 bg-rose-600 text-white font-black text-[10px] px-2 py-0.5 rounded-full hidden">0 Bekleyen</span>
                            </h3>
                            <span class="text-[11px] text-indigo-700">Fabrikadan istenen tedarikler anında onaylanır; ilgili ürün ve adedin Mal Kabul girişi yapıldığında görev otomatik "Giriş Tamamlandı" olur. Gelen sevkiyat emirle uyuşmuyorsa (adet, beden, ürün, hasar) kart üzerindeki <strong>"⚠️ Uyuşmazlık Bildir"</strong> ile yöneticiye tutanak gönderin.</span>
                        </div>
                        <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
                            <div class="bg-white/75 rounded-xl border border-indigo-200 p-3 flex flex-col gap-2.5">
                                <div class="flex items-center justify-between gap-2 pb-2 border-b border-indigo-200/80">
                                    <h4 class="font-bold text-xs text-indigo-900 uppercase flex items-center gap-1.5">
                                        <i data-lucide="clock" class="w-3.5 h-3.5 text-indigo-600"></i>
                                        Bekleyen İş Emirleri
                                    </h4>
                                    <span id="giris-bekleyen-sutun-sayac" class="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">…</span>
                                </div>
                                <div id="giris-bekleyen-listesi" class="space-y-2 max-h-72 overflow-y-auto terminal-scroll"></div>
                            </div>
                            <div class="bg-[#ECFDF5]/90 rounded-xl border border-emerald-200 p-3 flex flex-col gap-2.5">
                                <div class="flex items-center justify-between gap-2 pb-2 border-b border-emerald-200/80">
                                    <h4 class="font-bold text-xs text-emerald-900 uppercase flex items-center gap-1.5">
                                        <i data-lucide="check-circle-2" class="w-3.5 h-3.5 text-emerald-600"></i>
                                        Stok Girişi Yapılanlar
                                    </h4>
                                    <span id="giris-tamamlanan-sutun-sayac" class="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">…</span>
                                </div>
                                <div id="giris-tamamlanan-listesi" class="space-y-2 max-h-72 overflow-y-auto terminal-scroll"></div>
                            </div>
                        </div>
                    </div>

                    <div class="lg:col-span-1 bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
                        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                            <h3 id="giris-form-baslik" class="font-bold text-xs text-slate-700 flex items-center gap-1.5 uppercase tracking-wider">
                                <i data-lucide="plus-circle" class="w-4 h-4 text-blue-600"></i>
                                Yeni Mal Kabul Kaydı
                            </h3>
                            <div class="flex items-center gap-1.5 shrink-0">
                                <button type="button" onclick="openRafEkleModal()" class="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition">
                                    + Raf Ekle (<span class="raf-toplam-badge">…</span>)
                                </button>
                                <button type="button" id="btn-toggle-yeni-urun" class="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 transition">
                                    + Yeni Ürün Tanımla
                                </button>
                            </div>
                        </div>

                        <form id="form-mal-kabul" onsubmit="handleMalKabul(event)" novalidate class="space-y-3">
                            <div>
                                <label class="block text-xs font-semibold text-slate-600 mb-1">Ana Ürün Seç (Format: CİNSİYET-KATEGORİ-RENK)</label>
                                <div class="flex gap-1.5">
                                    <select id="giris-urun-select" onchange="onAnaUrunSecildi('giris')" class="flex-1 min-w-0 text-xs font-mono border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-blue-500">
                                        <option value="">-- Ana Ürün Seçiniz --</option>
                                    </select>
                                    <button type="button" onclick="openBedenModal('giris')" class="shrink-0 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3 py-2 rounded-xl shadow-sm transition flex items-center gap-1">
                                        <i data-lucide="layers" class="w-3.5 h-3.5"></i>
                                        <span>Beden Seç</span>
                                    </button>
                                </div>
                                <p class="text-[11px] text-slate-400 mt-1">Ürün seçtiğinizde çoktan seçmeli beden & adet penceresi açılır.</p>
                            </div>

                            <div id="giris-sepet-box" class="p-3 rounded-xl border border-slate-200 bg-slate-50 w-full">
                                <div class="flex items-center justify-between gap-2 mb-2">
                                    <span class="text-xs font-bold text-slate-700">Mal Kabul Listesi (Seçilen Bedenler)</span>
                                    <button type="button" onclick="openBedenModal('giris')" class="text-[11px] font-bold text-blue-600 hover:text-blue-800">+ Beden Ekle / Düzenle</button>
                                </div>
                                <div id="giris-sepet-liste" class="space-y-1.5"></div>
                            </div>

                            <div>
                                <label class="block text-xs font-semibold text-slate-600 mb-1">Malın Nereden Geldiği (Tedarikçi / Kaynak) <span class="text-rose-500">*</span></label>
                                <input type="text" id="giris-kaynak-tedarikci" required placeholder="Örn: Merkez Tekstil A.Ş. / İzmir Fabrika" class="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-orange-500">
                            </div>

                            <button type="submit" id="btn-mal-kabul-submit" class="w-full bg-godeer-blue hover:bg-blue-900 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-2.5 px-4 rounded-xl text-xs shadow transition flex items-center justify-center gap-2">
                                <i data-lucide="check" class="w-4 h-4 text-orange-400"></i>
                                <span>Fiziki Kabulü Onayla & Rafa Yerleştir</span>
                            </button>
                        </form>
                    </div>

                    <div class="lg:col-span-2 bg-[#ECFDF5] p-4 md:p-5 rounded-2xl shadow-sm border border-emerald-200 space-y-3">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <h3 class="font-bold text-xs text-emerald-950 flex items-center gap-1.5 uppercase tracking-wider">
                                <i data-lucide="history" class="w-4 h-4 text-emerald-600"></i>
                                Son Mal Kabul Hareketleri
                            </h3>
                            <span class="text-xs text-slate-500">Bugünkü Giriş: <strong id="bugun-giris-toplam" class="text-emerald-700">…</strong></span>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-[#D1FAE5]/60 p-2.5 rounded-xl border border-emerald-200/80">
                            <input type="text" id="giris-log-arama" oninput="renderGirisHareketleri()" placeholder="Ürün, kod veya tedarikçi ara..." class="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white outline-none focus:ring-2 focus:ring-emerald-500">
                            <input type="text" id="giris-log-tarih" oninput="renderGirisHareketleri()" placeholder="Tarih (GG.AA.YYYY)" class="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white outline-none focus:ring-2 focus:ring-emerald-500">
                            <select id="giris-log-depo" onchange="renderGirisHareketleri()" class="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white outline-none focus:ring-2 focus:ring-emerald-500">
                                <option value="">Tüm Depo / Raflar</option>
                                <option value="A-">A Blok (Kadın)</option>
                                <option value="B-">B Blok (Erkek)</option>
                                <option value="C-">C Blok (Çocuk)</option>
                                <option value="D-">D Blok (Bebek)</option>
                            </select>
                        </div>

                        <div id="giris-hareket-tablo" class="space-y-2 max-h-96 overflow-y-auto terminal-scroll"></div>
                    </div>
                </div>

                <!-- SEKME 2: KARANTİNA DEPOSU GİRİŞİ (MAĞAZA DEFOLU ÜRÜN -> K-* RAFLARI, STOĞA EKLENMEZ) -->
                <div id="giris-tab-karantina" class="giris-tab-content grid grid-cols-1 lg:grid-cols-3 gap-4 hidden">
                    <div class="lg:col-span-3 bg-purple-50 border border-purple-200 p-4 rounded-2xl shadow-sm space-y-2.5">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 class="font-bold text-xs text-purple-950 uppercase flex items-center gap-1.5">
                                    <i data-lucide="store" class="w-4 h-4 text-purple-700"></i>
                                    Mağazadan Gelen Defolu Ürün & Kusur Bildirimleri
                                    <span id="karantina-bekleyen-rozet" class="ml-1 bg-purple-700 text-white font-black text-[10px] px-2 py-0.5 rounded-full hidden">0 Bekleyen</span>
                                </h3>
                                <p class="text-[11px] text-purple-800 mt-0.5">Mağazanın kusur açıklamasını yazarak gönderdiği defolu ürün bildirimlerini tek tıkla forma aktarıp K-* karantina rafına kabul edebilirsiniz.</p>
                            </div>
                            <div class="flex flex-wrap items-center gap-1.5">
                                <button type="button" onclick="openMagazaDefoluModal()" class="px-3 py-1.5 rounded-xl bg-white hover:bg-purple-100 text-purple-900 border border-purple-300 text-xs font-bold shadow-sm transition flex items-center gap-1.5">
                                    <i data-lucide="file-warning" class="w-3.5 h-3.5 text-purple-700"></i>
                                    <span>Mağaza Kusur Bildirimi Oluştur</span>
                                </button>
                                <button type="button" onclick="tetikleSimuleMagazaDefolu()" class="px-2.5 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold shadow-sm transition flex items-center gap-1">
                                    <i data-lucide="zap" class="w-3.5 h-3.5"></i>
                                    <span>Örnek Mağaza Bildirimi</span>
                                </button>
                            </div>
                        </div>
                        <div id="karantina-bekleyen-listesi" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5"></div>
                    </div>

                    <div class="lg:col-span-1 bg-white p-5 rounded-2xl shadow-sm border-2 border-purple-200 space-y-3">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <h3 class="font-bold text-xs text-purple-900 flex items-center gap-1.5 uppercase tracking-wider">
                                <i data-lucide="shield-alert" class="w-4 h-4 text-purple-700"></i>
                                Karantina Rafına Defolu Giriş
                            </h3>
                            <button type="button" onclick="openRafEkleModal('karantina-giris-raf', 'K')" class="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-purple-50 text-purple-800 border border-purple-200 hover:bg-purple-100 transition">
                                + K-Raf Ekle (<span class="karantina-raf-toplam-badge">…</span>)
                            </button>
                        </div>

                        <div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
                            <strong>🔒 İzole Karantina Kuralı:</strong> Kabul edilen defolu ürünler <strong>mevcut sağlam stoğa eklenmez</strong>; yalnızca <code>K-*</code> karantina raflarına ve ayrı <strong>Karantina Kataloğuna</strong> kaydedilir.
                        </div>

                        <div id="karantina-secili-bildirim-bar" class="hidden p-2.5 rounded-xl bg-purple-50 border border-purple-300 text-xs flex items-center justify-between gap-2">
                            <span id="karantina-secili-bildirim-text" class="font-bold text-purple-900 truncate"></span>
                            <button type="button" onclick="temizleSeciliMagazaBildirimi()" class="text-[11px] font-bold text-rose-600 hover:underline shrink-0">Temizle</button>
                        </div>

                        <form id="form-karantina-giris" onsubmit="handleKarantinaGiris(event)" novalidate class="space-y-3 text-xs">
                            <input type="hidden" id="karantina-giris-bildirim-id" value="">

                            <div>
                                <label class="block font-semibold text-slate-700 mb-1">Gönderen Mağaza <span class="text-rose-500">*</span></label>
                                <select id="karantina-giris-magaza" required class="w-full border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-purple-500">
                                    <option value="GODEER Cevahir AVM Mağazası">GODEER Cevahir AVM Mağazası</option>
                                    <option value="GODEER Zorlu Center Mağazası">GODEER Zorlu Center Mağazası</option>
                                    <option value="GODEER Mall of Istanbul">GODEER Mall of Istanbul</option>
                                    <option value="GODEER Denizli Forum Çamlık">GODEER Denizli Forum Çamlık</option>
                                </select>
                            </div>

                            <div>
                                <label class="block font-semibold text-slate-700 mb-1">Defolu Gelen Ana Ürün Seç</label>
                                <div class="flex gap-1.5">
                                    <select id="karantina-giris-urun-select" onchange="onAnaUrunSecildi('karantina_giris')" class="flex-1 min-w-0 text-xs font-mono border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-purple-500">
                                        <option value="">-- Ana Ürün Seçiniz --</option>
                                    </select>
                                    <button type="button" onclick="openBedenModal('karantina_giris')" class="shrink-0 bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold px-3 py-2 rounded-xl shadow-sm transition flex items-center gap-1">
                                        <i data-lucide="layers" class="w-3.5 h-3.5"></i>
                                        <span>Beden Seç</span>
                                    </button>
                                </div>
                            </div>

                            <div class="p-3 rounded-xl border border-purple-200 bg-purple-50/40 w-full">
                                <div class="flex items-center justify-between gap-2 mb-2">
                                    <span class="text-xs font-bold text-purple-950">Karantina Kabul Listesi (Bedenler)</span>
                                    <button type="button" onclick="openBedenModal('karantina_giris')" class="text-[11px] font-bold text-purple-700 hover:text-purple-900">+ Beden Ekle / Düzenle</button>
                                </div>
                                <div id="karantina-giris-sepet-liste" class="space-y-1.5"></div>
                            </div>

                            <div>
                                <div class="flex items-center justify-between gap-2 mb-1">
                                    <label class="block font-semibold text-slate-700">Karantina Rafı (<code>K-*</code>) <span class="text-rose-500">*</span></label>
                                    <button type="button" onclick="openRafEkleModal('karantina-giris-raf', 'K')" class="text-[11px] font-bold text-purple-700 hover:underline">+ Yeni K-Rafı</button>
                                </div>
                                <select id="karantina-giris-raf" required class="w-full font-mono font-bold uppercase border border-purple-300 rounded-xl px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-purple-500">
                                    <option value="">-- K-* Karantina Rafı Seçiniz --</option>
                                </select>
                            </div>

                            <div>
                                <label class="block font-semibold text-slate-700 mb-1">Mağazanın Yazdığı Kusur Açıklaması <span class="text-rose-500">*</span></label>
                                <textarea id="karantina-giris-kusur" rows="2" required placeholder="Mağazanın iade fişinde belirttiği kusuru giriniz (Örn: Fermuar bozuk, sağ omuz dikişi sökük)..." class="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-purple-500 resize-y"></textarea>
                            </div>

                            <button type="submit" id="btn-karantina-giris-submit" class="w-full bg-purple-700 hover:bg-purple-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-2.5 px-4 rounded-xl text-xs shadow transition flex items-center justify-center gap-2">
                                <i data-lucide="shield-check" class="w-4 h-4 text-amber-300"></i>
                                <span>Karantina Rafına Giriş Yap (Stoğa Eklenmez)</span>
                            </button>
                        </form>
                    </div>

                    <div class="lg:col-span-2 bg-[#FAF5FF] p-4 md:p-5 rounded-2xl shadow-sm border border-purple-200 space-y-3">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <h3 class="font-bold text-xs text-purple-900 flex items-center gap-1.5 uppercase tracking-wider">
                                <i data-lucide="history" class="w-4 h-4 text-purple-700"></i>
                                Son Karantina Giriş Hareketleri (K Bloğu)
                            </h3>
                            <span class="text-xs text-slate-500">Bugünkü Karantina Girişi: <strong id="bugun-karantina-giris-toplam" class="text-purple-700">…</strong></span>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-[#F3E8FF]/70 p-2.5 rounded-xl border border-purple-200/80">
                            <input type="text" id="karantina-giris-log-arama" oninput="renderKarantinaGirisHareketleri()" placeholder="Ürün, kod, K-rafı, mağaza veya kusur ara..." class="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white outline-none focus:ring-2 focus:ring-purple-500">
                            <input type="text" id="karantina-giris-log-tarih" oninput="renderKarantinaGirisHareketleri()" placeholder="Tarih (GG.AA.YYYY)" class="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white outline-none focus:ring-2 focus:ring-purple-500">
                        </div>

                        <div id="karantina-giris-hareket-tablo" class="space-y-2 max-h-96 overflow-y-auto terminal-scroll"></div>
                    </div>
                </div>
            </div>
`;

const VIEW_KONTROL = `
            <!-- EKRAN 2: STOK KONTROL (RAF TRANSFER, SAYIM, SORGULAMA, MİNİMUM STOK) -->
            <div id="view-kontrol" class="role-view space-y-4 hidden">
                <div class="bg-gradient-to-r from-amber-700 to-amber-900 text-white p-4 rounded-2xl shadow-sm flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 class="text-base font-bold flex items-center gap-2">
                            <i data-lucide="clipboard-check" class="w-5 h-5 text-amber-300"></i>
                            Stok Kontrol, Sayım ve Raf Yönetimi
                        </h2>
                        <p class="text-xs text-amber-200 mt-0.5">Raflar arası çoklu beden transferi, fiziki sayım farkı düzeltme, raf kontrol ve minimum stok seviyeleri</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <button type="button" onclick="openRafEkleModal()" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow flex items-center gap-1.5 transition">
                            <i data-lucide="plus-circle" class="w-3.5 h-3.5"></i>
                            <span>+ Raf Ekle (<span class="raf-toplam-badge">…</span>)</span>
                        </button>
                        <button type="button" onclick="openRafSilModal()" class="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow flex items-center gap-1.5 transition">
                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                            <span>Raf Sil</span>
                        </button>
                        <span class="text-[11px] font-bold bg-white/10 px-3 py-1 rounded-full border border-white/20">Görev: Raf & Sayım</span>
                    </div>
                </div>

                <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
                    <button onclick="switchKontrolTab('transfer')" id="kontrol-tab-btn-transfer" class="kontrol-tab-btn px-4 py-1.5 rounded-lg text-xs font-bold bg-amber-600 text-white flex items-center gap-1.5">
                        <i data-lucide="arrow-left-right" class="w-3.5 h-3.5"></i> Raflar Arası Transfer
                        <span id="kontrol-bosta-tab-rozet" class="ml-1 bg-rose-600 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full hidden">0</span>
                    </button>
                    <button onclick="switchKontrolTab('sayim')" id="kontrol-tab-btn-sayim" class="kontrol-tab-btn px-4 py-1.5 rounded-lg text-xs font-bold bg-slate-200 text-slate-700 flex items-center gap-1.5">
                        <i data-lucide="calculator" class="w-3.5 h-3.5"></i> Fiziki Sayım & Fark Düzeltme
                    </button>
                    <button onclick="switchKontrolTab('raf-haritasi')" id="kontrol-tab-btn-raf-haritasi" class="kontrol-tab-btn px-4 py-1.5 rounded-lg text-xs font-bold bg-slate-200 text-slate-700 flex items-center gap-1.5">
                        <i data-lucide="layers" class="w-3.5 h-3.5"></i> Raf Yönetimi & Sorgulama (<span class="raf-toplam-badge">…</span>)
                    </button>
                    <button onclick="switchKontrolTab('min-stok')" id="kontrol-tab-btn-min-stok" class="kontrol-tab-btn px-4 py-1.5 rounded-lg text-xs font-bold bg-slate-200 text-slate-700 flex items-center gap-1.5">
                        <i data-lucide="sliders" class="w-3.5 h-3.5"></i> Minimum Stok Seviyesi
                    </button>
                </div>

                <!-- Tab 1: Transfer -->
                <div id="kontrol-tab-transfer" class="kontrol-tab-content grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div id="bosta-urunler-panel" class="md:col-span-2 bg-orange-50 border-2 border-orange-300 p-4 rounded-2xl shadow-sm space-y-2.5 hidden">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <h3 class="font-bold text-xs text-orange-900 uppercase flex items-center gap-1.5">
                                <i data-lucide="package-open" class="w-4 h-4 text-orange-600 animate-pulse"></i>
                                Şu An Boşta Olan Ürünler (Raf Ataması Bekliyor)
                                <span id="bosta-urun-rozet" class="ml-1 bg-orange-600 text-white font-black text-[10px] px-2 py-0.5 rounded-full">0 Ürün</span>
                            </h3>
                            <button type="button" onclick="openRafYerlestirModal()" class="bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-sm transition flex items-center gap-1.5">
                                <i data-lucide="map-pin" class="w-3.5 h-3.5"></i> Rafa Yerleştirme Panelini Aç
                            </button>
                        </div>
                        <div id="bosta-urunler-listesi" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"></div>
                    </div>
                    <div class="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 space-y-3">
                        <h3 class="font-bold text-xs text-slate-700 uppercase">Raflar Arası Transfer İşlemi</h3>
                        <form id="form-raf-transfer" onsubmit="handleRafTransfer(event)" novalidate class="space-y-3 text-xs">
                            <div>
                                <label class="block font-semibold text-slate-600 mb-1">Transfer Edilecek Ana Ürün</label>
                                <div class="flex gap-1.5">
                                    <select id="transfer-urun-select" onchange="onAnaUrunSecildi('transfer')" class="flex-1 min-w-0 font-mono border rounded-xl px-3 py-2 bg-slate-50 outline-none focus:ring-2 focus:ring-amber-500">
                                        <option value="">-- Ana Ürün Seçiniz --</option>
                                    </select>
                                    <button type="button" onclick="openBedenModal('transfer')" class="shrink-0 bg-amber-600 hover:bg-amber-700 text-white font-bold px-3 py-2 rounded-xl transition flex items-center gap-1">
                                        <i data-lucide="layers" class="w-3.5 h-3.5"></i>
                                        <span>Beden Seç</span>
                                    </button>
                                </div>
                            </div>

                            <div class="p-3 rounded-xl border border-amber-200 bg-amber-50/40 space-y-1.5">
                                <div class="flex items-center justify-between">
                                    <span class="font-bold text-amber-900">Transfer Edilecek Bedenler</span>
                                    <button type="button" onclick="openBedenModal('transfer')" class="text-[11px] font-bold text-amber-700 hover:underline">Bedenleri Düzenle</button>
                                </div>
                                <div id="transfer-secili-bedenler-ozet" class="space-y-1">
                                    <p class="text-[11px] text-slate-400 italic">Henüz beden seçilmedi. Ana ürün seçerek açılan pencereden bedenleri işaretleyin.</p>
                                </div>
                            </div>

                            <div>
                                <div class="flex items-center justify-between gap-2 mb-1">
                                    <label class="block font-semibold text-slate-600">Hedef Raf Seçimi (Mevcut Raflar)</label>
                                    <button type="button" onclick="openRafEkleModal('transfer-hedef-raf')" class="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-lg transition">+ Raf Ekle</button>
                                </div>
                                <select id="transfer-hedef-raf" onchange="checkTransferRafDurumu()" required class="w-full font-mono font-bold uppercase border border-amber-300 rounded-xl px-3 py-2 bg-amber-50/50 outline-none focus:ring-2 focus:ring-amber-500">
                                    <option value="">-- Mevcut Raflardan Seçiniz --</option>
                                </select>
                                <div id="transfer-raf-durum" class="mt-1 text-[11px] font-semibold"></div>
                            </div>
                            <button type="submit" class="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 rounded-xl transition flex items-center justify-center gap-2">
                                <i data-lucide="check" class="w-4 h-4"></i> Seçili Bedenlerin Transferini Gerçekleştir
                            </button>
                        </form>
                    </div>

                    <div class="bg-[#FFFBEB] p-5 rounded-2xl shadow-sm border border-amber-200 space-y-3">
                        <h3 class="font-bold text-xs text-amber-950 uppercase flex items-center gap-1.5">
                            <i data-lucide="history" class="w-4 h-4 text-amber-600"></i>
                            Geçmiş Transfer Hareketleri
                        </h3>
                        <div class="overflow-x-auto terminal-scroll max-h-60 rounded-xl border border-amber-200/80">
                            <table class="w-full text-left text-xs">
                                <thead class="bg-[#FEF3C7] text-amber-900 font-semibold border-b border-amber-200 sticky top-0 z-10">
                                    <tr>
                                        <th class="p-2">Saat</th>
                                        <th class="p-2">Ürün</th>
                                        <th class="p-2">Kaynak &rarr; Hedef</th>
                                        <th class="p-2">Adet</th>
                                        <th class="p-2">Personel</th>
                                    </tr>
                                </thead>
                                <tbody id="transfer-log-tablo" class="divide-y divide-amber-200/60"></tbody>
                            </table>
                        </div>
                        <div class="p-2.5 bg-white/80 rounded-xl border border-amber-200 text-[11px] text-amber-900">
                            <strong>⚠️ Kural:</strong> Kaynak ve Hedef raf aynı olamaz, mevcut stoktan fazla transfer yapılamaz.
                        </div>
                    </div>
                </div>

                <!-- Tab 2: Sayım -->
                <div id="kontrol-tab-sayim" class="kontrol-tab-content grid grid-cols-1 md:grid-cols-2 gap-4 hidden">
                    <div class="md:col-span-2 bg-rose-50 border border-rose-200 p-3.5 rounded-2xl shadow-sm flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h4 class="font-bold text-xs text-rose-900 uppercase flex items-center gap-1.5">
                                <i data-lucide="trash-2" class="w-4 h-4 text-rose-600"></i>
                                Sistemden Ürün / Varyant Kaydı Silme
                            </h4>
                            <p class="text-[11px] text-rose-700 mt-0.5">Fiziki sayım sonucunda depodan tamamen kaldırılan ürün veya bedenleri sistemden kalıcı olarak silebilirsiniz.</p>
                        </div>
                        <button type="button" onclick="openUrunSilModal(document.getElementById('sayim-urun-select')?.value || '')" class="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow flex items-center gap-1.5 transition shrink-0">
                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                            <span>Ürün Sil</span>
                        </button>
                    </div>

                    <div class="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 space-y-3">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <h3 class="font-bold text-xs text-slate-700 uppercase">Fiziki Sayım Girişi (Çoklu Beden)</h3>
                        </div>
                        <form id="form-sayim" onsubmit="handleSayimDuzeltme(event)" novalidate class="space-y-3 text-xs">
                            <div>
                                <label class="block font-semibold text-slate-600 mb-1">Sayılan Ana Ürün</label>
                                <div class="flex gap-1.5">
                                    <select id="sayim-urun-select" onchange="onAnaUrunSecildi('sayim')" class="flex-1 min-w-0 font-mono border rounded-xl px-3 py-2 bg-slate-50 outline-none focus:ring-2 focus:ring-indigo-500">
                                        <option value="">-- Ana Ürün Seçiniz --</option>
                                    </select>
                                    <button type="button" onclick="openBedenModal('sayim')" class="shrink-0 bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3 py-2 rounded-xl transition flex items-center gap-1">
                                        <i data-lucide="layers" class="w-3.5 h-3.5"></i>
                                        <span>Beden Seç</span>
                                    </button>
                                </div>
                            </div>

                            <div class="p-3 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-1.5">
                                <div class="flex items-center justify-between">
                                    <span class="font-bold text-indigo-900">Sayım Girilen Bedenler & Farklar</span>
                                    <button type="button" onclick="openBedenModal('sayim')" class="text-[11px] font-bold text-indigo-700 hover:underline">Bedenleri Düzenle</button>
                                </div>
                                <div id="sayim-secili-bedenler-ozet" class="space-y-1">
                                    <p class="text-[11px] text-slate-400 italic">Henüz sayım bedeni seçilmedi. Ana ürün seçerek açılan pencereden fiziki adetleri girin.</p>
                                </div>
                            </div>

                            <div>
                                <label class="block font-semibold text-slate-600 mb-1">Gerekçe / Sayım Notu</label>
                                <input type="text" id="sayim-aciklama" required placeholder="Örn: Askıda defolu ürün ayrıldı" class="w-full border rounded-xl px-3 py-2 bg-slate-50 outline-none focus:ring-2 focus:ring-indigo-500">
                            </div>
                            <button type="submit" class="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-xl transition">
                                Seçili Bedenlerin Sayım Farkını Sisteme İşle
                            </button>
                        </form>
                    </div>

                    <div class="bg-[#EEF2FF] p-5 rounded-2xl shadow-sm border border-indigo-200 space-y-3">
                        <h3 class="font-bold text-xs text-indigo-950 uppercase">Sayım Fark Geçmişi</h3>
                        <div class="overflow-x-auto terminal-scroll max-h-72 rounded-xl border border-indigo-200/80">
                            <table class="w-full text-left text-xs">
                                <thead class="bg-[#E0E7FF] text-indigo-900 font-semibold border-b border-indigo-200 sticky top-0 z-10">
                                    <tr>
                                        <th class="p-2">Tarih</th>
                                        <th class="p-2">Ürün</th>
                                        <th class="p-2">Eski &rarr; Yeni</th>
                                        <th class="p-2">Fark</th>
                                        <th class="p-2">Gerekçe</th>
                                        <th class="p-2">Personel</th>
                                    </tr>
                                </thead>
                                <tbody id="sayim-log-tablo" class="divide-y divide-indigo-200/60"></tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <!-- Tab 3: Raf Haritası & Yönetimi -->
                <div id="kontrol-tab-raf-haritasi" class="kontrol-tab-content bg-white p-5 rounded-2xl shadow-sm border border-slate-200 space-y-3 hidden">
                    <div class="bg-rose-50 border border-rose-200 p-3.5 rounded-2xl shadow-sm flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h4 class="font-bold text-xs text-rose-900 uppercase flex items-center gap-1.5">
                                <i data-lucide="trash-2" class="w-4 h-4 text-rose-600"></i>
                                Sistemden Raf Kaydı Silme (Önce Ürün Transferi &bull; Sonra Raf Silme)
                            </h4>
                            <p class="text-[11px] text-rose-700 mt-0.5">Depodan kaldırılan rafları sistemden kalıcı olarak silebilirsiniz. Silinecek rafta ürün varsa önce başka bir rafa transfer edilir, ardından raf silinir.</p>
                        </div>
                        <button type="button" onclick="openRafSilModal()" class="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow flex items-center gap-1.5 transition shrink-0">
                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                            <span>Raf Sil</span>
                        </button>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3 class="font-bold text-xs text-slate-800 uppercase flex items-center gap-1.5">
                                <i data-lucide="layers" class="w-4 h-4 text-amber-600"></i>
                                Depo Raf Yönetimi & Sorgulama
                            </h3>
                            <p class="text-[11px] text-slate-500 mt-0.5">
                                Raf Kodu Mantığı: <code class="font-bold text-slate-700">[BLOK]-[KORİDOR]-[GÖZ]</code> (Örn: <code>A-01-01</code> &rarr; A Blok, 1. Koridor, 1. Raf Gözü &bull; Her blokta 5 koridor &times; 10 göz = 50 raf)
                            </p>
                        </div>
                        <div class="flex flex-wrap items-center gap-2 text-xs">
                            <span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold border border-slate-200">Toplam: <strong id="raf-ozet-toplam">…</strong> Raf</span>
                            <span class="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">Boş: <strong id="raf-ozet-bos">…</strong></span>
                            <span class="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-bold border border-blue-200">Dolu: <strong id="raf-ozet-dolu">…</strong></span>
                            <button type="button" onclick="openRafEkleModal()" class="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-xl shadow-sm transition flex items-center gap-1.5">
                                <i data-lucide="plus-circle" class="w-3.5 h-3.5"></i>
                                <span>+ Yeni Raf Ekle</span>
                            </button>
                        </div>
                    </div>

                    <div class="flex flex-wrap items-center gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-xs">
                        <select id="raf-durum-filtre" onchange="filterRafListesi()" class="border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white font-semibold text-slate-700 outline-none">
                            <option value="tumu">Tüm Raflar (Dolu + Boş)</option>
                            <option value="bos">🟢 Sadece Boş Raflar</option>
                            <option value="dolu">🔵 Sadece Dolu Raflar</option>
                            <option value="bosta">⚠️ Sadece Boştaki Ürünler</option>
                        </select>
                        <select id="raf-blok-filtre" onchange="filterRafListesi()" class="border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white font-semibold text-slate-700 outline-none">
                            <option value="">Tüm Bloklar (A, B, C, D...)</option>
                        </select>
                        <label class="flex items-center gap-1.5 px-2.5 py-1.5 bg-orange-50 border border-orange-200 rounded-lg cursor-pointer select-none">
                            <input type="checkbox" id="raf-sadece-bosta-filtre" onchange="onRafSadeceBostaChk()" class="rounded text-orange-600">
                            <span class="font-bold text-orange-700">Sadece Boştakiler</span>
                        </label>
                        <input type="text" id="raf-filtre-input" oninput="filterRafListesi()" placeholder="Raf kodu (Örn: A-01-05), ürün kodu veya ad ara..." class="flex-1 min-w-[200px] border border-slate-300 rounded-lg px-3 py-1.5 bg-white outline-none focus:ring-2 focus:ring-amber-500">
                    </div>
                    <div id="raf-kartlari-grid" class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 max-h-[540px] overflow-y-auto terminal-scroll pr-1"></div>
                </div>

                <!-- Tab 4: Minimum Stok Seviyesi Belirleme -->
                <div id="kontrol-tab-min-stok" class="kontrol-tab-content bg-[#FFF1F2] p-5 rounded-2xl shadow-sm border border-rose-200 space-y-3 hidden">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <h3 class="font-bold text-xs text-rose-900 uppercase">Ürün & Beden Bazlı Minimum Stok Seviyesi Belirleme</h3>
                            <p class="text-[11px] text-slate-500">Kritik stok uyarı eşiğini beden bazında belirleyin (Negatif değer girilemez)</p>
                        </div>
                        <div class="flex flex-col sm:flex-row gap-2">
                            <input type="text" id="min-stok-arama-input" oninput="renderMinStokYonetimi()" placeholder="Ürün kodu, adı veya raf ara..." class="text-xs border border-rose-200 rounded-lg px-3 py-1.5 bg-white outline-none">
                            <label class="flex items-center gap-1.5 px-2.5 py-1.5 bg-white/90 border border-rose-200 rounded-lg cursor-pointer select-none shrink-0">
                                <input type="checkbox" id="min-stok-kritik-filtre" onchange="renderMinStokYonetimi()" class="rounded text-rose-600">
                                <span class="text-[11px] font-bold text-rose-700">Sadece Kritik</span>
                            </label>
                        </div>
                    </div>
                    <div class="overflow-x-auto terminal-scroll max-h-96 rounded-xl border border-rose-200/80">
                        <table class="w-full text-left text-xs">
                            <thead class="bg-[#FFE4E6] text-rose-900 font-semibold border-b border-rose-200 sticky top-0 z-10">
                                <tr>
                                    <th class="p-2.5">Ürün Kodu</th>
                                    <th class="p-2.5">Ürün Adı</th>
                                    <th class="p-2.5">Beden</th>
                                    <th class="p-2.5">Raf</th>
                                    <th class="p-2.5">Mevcut Stok</th>
                                    <th class="p-2.5">Min. Stok Eşiği</th>
                                    <th class="p-2.5">Durum</th>
                                    <th class="p-2.5 text-right">İşlem</th>
                                </tr>
                            </thead>
                            <tbody id="min-stok-tablo-body" class="divide-y divide-rose-200/60"></tbody>
                        </table>
                    </div>
                </div>
            </div>
`;

const VIEW_CIKIS = `
            <!-- EKRAN 3: STOK ÇIKIŞI & SEVKİYAT -->
            <div id="view-cikis" class="role-view space-y-4 hidden">
                <div class="bg-gradient-to-r from-emerald-800 to-teal-900 text-white p-4 rounded-2xl shadow-sm flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h2 class="text-base font-bold flex items-center gap-2">
                            <i data-lucide="truck" class="w-5 h-5 text-emerald-300"></i>
                            Stok Çıkışı & Sevkiyat Yükleme
                        </h2>
                        <p class="text-xs text-emerald-200 mt-0.5">Sağlam stok mağaza sevkiyatları ve K bloğu Karantina Deposu defolu ürün çıkış işlemleri</p>
                    </div>
                    <span class="text-[11px] font-bold bg-white/10 px-3 py-1 rounded-full border border-white/20">Görev: Sevkiyat & Karantina Çıkış</span>
                </div>

                <!-- Stok Çıkış Mod Seçici: Sağlam Stok vs Karantina Deposu -->
                <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
                    <button type="button" onclick="switchCikisTab('normal')" id="cikis-tab-btn-normal" class="cikis-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-emerald-700 text-white shadow-sm flex items-center gap-1.5 transition">
                        <i data-lucide="truck" class="w-3.5 h-3.5 text-emerald-200"></i>
                        <span>Sağlam Stok Sevkiyat Çıkışı</span>
                    </button>
                    <button type="button" onclick="switchCikisTab('karantina')" id="cikis-tab-btn-karantina" class="cikis-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 text-slate-700 hover:bg-purple-100 hover:text-purple-900 flex items-center gap-1.5 transition">
                        <i data-lucide="shield-alert" class="w-3.5 h-3.5 text-purple-700"></i>
                        <span>Karantina Deposu Çıkışı (Defolu Ürünler • K Rafı)</span>
                        <span id="cikis-karantina-tab-rozet" class="ml-1 bg-purple-700 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full hidden">0</span>
                    </button>
                </div>

                <!-- SEKME 1: NORMAL SAĞLAM STOK ÇIKIŞI -->
                <div id="cikis-tab-normal" class="cikis-tab-content grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div class="lg:col-span-3 bg-amber-50 border border-amber-200 p-4 rounded-2xl shadow-sm space-y-3">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <h3 class="font-bold text-xs text-amber-900 uppercase flex items-center gap-1.5">
                                <i data-lucide="bell-ring" class="w-4 h-4 text-amber-600 animate-bounce"></i>
                                Çıkış / Sevkiyat İş Emirleri (Yönetici Onaylı)
                                <span id="cikis-bekleyen-rozet" class="ml-2 bg-rose-600 text-white font-black text-[10px] px-2 py-0.5 rounded-full hidden">0 Bekleyen</span>
                            </h3>
                            <span class="text-[11px] text-amber-700">Yönetici onaylı siparişler buraya düşer; mevcut stok azsa eldeki miktarı aşağıdaki formdan elle çıkış yaptığınızda kalan adet iş emrinde ve yönetici bildiriminde otomatik güncellenir</span>
                        </div>
                        <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
                            <div class="bg-white/75 rounded-xl border border-amber-200 p-3 flex flex-col gap-2.5">
                                <div class="flex items-center justify-between gap-2 pb-2 border-b border-amber-200/80">
                                    <h4 class="font-bold text-xs text-amber-900 uppercase flex items-center gap-1.5">
                                        <i data-lucide="clock" class="w-3.5 h-3.5 text-amber-600"></i>
                                        Bekleyen İş Emirleri
                                    </h4>
                                    <span id="cikis-bekleyen-sutun-sayac" class="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">…</span>
                                </div>
                                <div id="cikis-bekleyen-listesi" class="space-y-2 max-h-72 overflow-y-auto terminal-scroll"></div>
                            </div>
                            <div class="bg-[#F0FDFA]/90 rounded-xl border border-teal-200 p-3 flex flex-col gap-2.5">
                                <div class="flex items-center justify-between gap-2 pb-2 border-b border-teal-200/80">
                                    <h4 class="font-bold text-xs text-teal-900 uppercase flex items-center gap-1.5">
                                        <i data-lucide="check-circle-2" class="w-3.5 h-3.5 text-teal-600"></i>
                                        Stok Çıkışı Yapılanlar
                                    </h4>
                                    <span id="cikis-tamamlanan-sutun-sayac" class="text-[10px] font-black px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">…</span>
                                </div>
                                <div id="cikis-tamamlanan-listesi" class="space-y-2 max-h-72 overflow-y-auto terminal-scroll"></div>
                            </div>
                        </div>
                    </div>

                    <div class="lg:col-span-1 bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
                        <h3 class="font-bold text-xs text-slate-700 mb-3 flex items-center gap-1.5 uppercase">
                            <i data-lucide="arrow-up-right" class="w-4 h-4 text-emerald-600"></i>
                            Sevkiyat Çıkış Emri
                        </h3>
                        <form id="form-stok-cikis" onsubmit="handleStokCikis(event)" novalidate class="space-y-3 text-xs">
                            <div>
                                <label class="block font-semibold text-slate-600 mb-1">Sevk Edilecek Ana Ürün</label>
                                <div class="flex gap-1.5">
                                    <select id="cikis-urun-select" onchange="onAnaUrunSecildi('cikis')" class="flex-1 min-w-0 font-mono border rounded-xl px-3 py-2 bg-slate-50 outline-none focus:ring-2 focus:ring-emerald-500">
                                        <option value="">-- Ana Ürün Seçiniz --</option>
                                    </select>
                                    <button type="button" onclick="openBedenModal('cikis')" class="shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-2 rounded-xl transition flex items-center gap-1">
                                        <i data-lucide="layers" class="w-3.5 h-3.5"></i>
                                        <span>Beden Seç</span>
                                    </button>
                                </div>
                                <p class="text-[11px] text-slate-400 mt-1">Ürün seçtiğinizde mevcut raflı bedenler çoktan seçmeli olarak açılır.</p>
                            </div>

                            <div id="cikis-sepet-box" class="p-3 rounded-xl border border-slate-200 bg-slate-50 w-full">
                                <div class="flex items-center justify-between gap-2 mb-2">
                                    <span class="text-xs font-bold text-slate-700">Sevkiyat Listesi (Seçilen Bedenler)</span>
                                    <button type="button" onclick="openBedenModal('cikis')" class="text-[11px] font-bold text-emerald-700 hover:text-emerald-900">+ Beden Ekle / Düzenle</button>
                                </div>
                                <div id="cikis-sepet-liste" class="space-y-1.5"></div>
                            </div>

                            <div>
                                <label class="block font-semibold text-slate-600 mb-1">Hedef Mağaza / Şube</label>
                                <select id="cikis-hedef-magaza" class="w-full border rounded-xl px-2 py-2.5 bg-slate-50 outline-none">
                                    <option>GODEER Cevahir AVM Mağazası</option>
                                    <option>GODEER Zorlu Center Mağazası</option>
                                    <option>GODEER Mall of Istanbul</option>
                                    <option>GODEER Denizli Forum Çamlık</option>
                                    <option>Fabrika İadesi (Kusurlu/Sezonluk)</option>
                                </select>
                            </div>

                            <button type="submit" class="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 rounded-xl transition flex items-center justify-center gap-2">
                                <i data-lucide="check-check" class="w-4 h-4"></i>
                                <span>Sevkiyatı Tamamla & Stoktan Düş</span>
                            </button>
                        </form>
                    </div>

                    <div class="lg:col-span-2 bg-[#F0FDFA] p-5 rounded-2xl shadow-sm border border-teal-200 space-y-3">
                        <div class="flex items-center justify-between">
                            <h3 class="font-bold text-xs text-teal-950 flex items-center gap-1.5 uppercase">
                                <i data-lucide="truck" class="w-4 h-4 text-emerald-600"></i>
                                Tamamlanan Sevkiyatlar
                            </h3>
                            <span class="text-xs text-slate-500">Bugünkü Çıkış: <strong id="bugun-cikis-toplam" class="text-emerald-700">…</strong></span>
                        </div>
                        <div class="overflow-x-auto terminal-scroll max-h-80 rounded-xl border border-teal-200/80">
                            <table class="w-full text-left text-xs">
                                <thead class="bg-[#CCFBF1] text-teal-900 font-semibold border-b border-teal-200 sticky top-0 z-10">
                                    <tr>
                                        <th class="p-2.5">Saat</th>
                                        <th class="p-2.5">Ürün & Beden</th>
                                        <th class="p-2.5">Miktar</th>
                                        <th class="p-2.5">Toplanan Raf</th>
                                        <th class="p-2.5">Hedef Şube</th>
                                        <th class="p-2.5">Personel</th>
                                    </tr>
                                </thead>
                                <tbody id="cikis-hareket-tablo" class="divide-y divide-teal-200/60"></tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <!-- SEKME 2: KARANTİNA DEPOSU ÇIKIŞI (K BLOĞU DEFOLU ÜRÜNLER) -->
                <div id="cikis-tab-karantina" class="cikis-tab-content grid grid-cols-1 lg:grid-cols-3 gap-4 hidden">
                    <div class="lg:col-span-1 bg-white p-5 rounded-2xl shadow-sm border-2 border-purple-200 space-y-3">
                        <h3 class="font-bold text-xs text-purple-900 flex items-center gap-1.5 uppercase">
                            <i data-lucide="arrow-up-right" class="w-4 h-4 text-purple-700"></i>
                            Karantina Çıkış Emri (K Bloğu)
                        </h3>

                        <div class="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-[11px] text-purple-900">
                            Karantinadan çıkış yapılan defolu ürünler yalnızca <code>K-*</code> karantina stoğundan düşer; ana deponun sağlam stoğu etkilenmez.
                        </div>

                        <form id="form-karantina-cikis" onsubmit="handleKarantinaCikis(event)" novalidate class="space-y-3 text-xs">
                            <div>
                                <label class="block font-semibold text-slate-700 mb-1">Karantinadaki Ana Ürünü Seç</label>
                                <div class="flex gap-1.5">
                                    <select id="karantina-cikis-urun-select" onchange="onKarantinaCikisUrunSecildi()" class="flex-1 min-w-0 font-mono border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 outline-none focus:ring-2 focus:ring-purple-500">
                                        <option value="">-- Karantinadaki Ürünü Seçiniz --</option>
                                    </select>
                                    <button type="button" onclick="openKarantinaCikisSecimModal()" class="shrink-0 bg-purple-700 hover:bg-purple-800 text-white font-bold px-3 py-2 rounded-xl transition flex items-center gap-1">
                                        <i data-lucide="layers" class="w-3.5 h-3.5"></i>
                                        <span>Beden Seç</span>
                                    </button>
                                </div>
                                <p class="text-[11px] text-slate-400 mt-1">Ürün seçtiğinizde K-* raflarındaki bedenler, kusur açıklamaları ve adetler açılır.</p>
                            </div>

                            <div class="p-3 rounded-xl border border-purple-200 bg-purple-50/40 w-full">
                                <div class="flex items-center justify-between gap-2 mb-2">
                                    <span class="text-xs font-bold text-purple-950">Karantina Çıkış Listesi</span>
                                    <button type="button" onclick="openKarantinaCikisSecimModal()" class="text-[11px] font-bold text-purple-700 hover:text-purple-900">+ Beden Ekle / Düzenle</button>
                                </div>
                                <div id="karantina-cikis-sepet-liste" class="space-y-1.5"></div>
                            </div>

                            <div>
                                <label class="block font-semibold text-slate-700 mb-1">Çıkış Hedefi / İşlem Türü <span class="text-rose-500">*</span></label>
                                <select id="karantina-cikis-hedef" class="w-full border border-slate-300 rounded-xl px-2.5 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-purple-500">
                                    <option value="Fabrika İadesi (Kusurlu Ürün Sevki)">Fabrika İadesi (Kusurlu Ürün Sevki)</option>
                                    <option value="Merkez Onarım / Tadilat Atölyesi">Merkez Onarım / Tadilat Atölyesi</option>
                                    <option value="Outlet / İkinci Kalite Depo Sevkiyatı">Outlet / İkinci Kalite Depo Sevkiyatı</option>
                                    <option value="Hurda / İmha Çıkışı (Tutanaklı)">Hurda / İmha Çıkışı (Tutanaklı)</option>
                                </select>
                            </div>

                            <div>
                                <label class="block font-semibold text-slate-700 mb-1">Çıkış / Tutanak Notu (İsteğe Bağlı)</label>
                                <input type="text" id="karantina-cikis-not" placeholder="Örn: İade irsaliye no veya atölye sevk notu..." class="w-full border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-purple-500">
                            </div>

                            <button type="submit" id="btn-karantina-cikis-submit" class="w-full bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl transition flex items-center justify-center gap-2 shadow">
                                <i data-lucide="check-check" class="w-4 h-4"></i>
                                <span>Karantina Çıkışını Tamamla & K-Rafından Düş</span>
                            </button>
                        </form>
                    </div>

                    <div class="lg:col-span-2 bg-[#FAF5FF] p-5 rounded-2xl shadow-sm border border-purple-200 space-y-3">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <h3 class="font-bold text-xs text-purple-900 flex items-center gap-1.5 uppercase">
                                <i data-lucide="history" class="w-4 h-4 text-purple-700"></i>
                                Tamamlanan Karantina Çıkışları (K Bloğu)
                            </h3>
                            <span class="text-xs text-slate-500">Bugünkü Karantina Çıkışı: <strong id="bugun-karantina-cikis-toplam" class="text-purple-700">…</strong></span>
                        </div>
                        <input type="text" id="karantina-cikis-log-arama" oninput="renderKarantinaCikisHareketleri()" placeholder="Ürün, kod, K-rafı, hedef veya kusur ara..." class="w-full text-xs border border-purple-200 rounded-xl px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-purple-500">
                        <div class="overflow-x-auto terminal-scroll max-h-80 rounded-xl border border-purple-200/80">
                            <table class="w-full text-left text-xs">
                                <thead class="bg-[#F3E8FF] text-purple-950 font-semibold border-b border-purple-200 sticky top-0 z-10">
                                    <tr>
                                        <th class="p-2.5">Saat</th>
                                        <th class="p-2.5">Ürün & Beden</th>
                                        <th class="p-2.5">Miktar</th>
                                        <th class="p-2.5">K-Rafı</th>
                                        <th class="p-2.5">Çıkış Hedefi & Kusur</th>
                                        <th class="p-2.5">Personel</th>
                                    </tr>
                                </thead>
                                <tbody id="karantina-cikis-hareket-tablo" class="divide-y divide-purple-200/60"></tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
`;

function buildYoneticiView(user) {
    const personelSection = canManagePersonel(user)
        ? `
                <div class="bg-[#EEF2FF] p-5 rounded-2xl shadow-sm border border-indigo-200 space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-200/80 pb-3">
                        <div>
                            <h3 class="font-bold text-xs text-indigo-950 uppercase flex items-center gap-1.5">
                                <i data-lucide="users" class="w-4 h-4 text-indigo-600"></i>
                                Personel Kullanıcı & Yetki Yönetimi
                            </h3>
                            <p class="text-xs text-slate-500">Kullanıcı adı, şifre belirleme (hashli koruma), iş tanımı ve sorumlu alan yetkilendirmesi</p>
                        </div>
                        <button onclick="openYeniPersonelModal()" class="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs px-3 py-2 rounded-xl flex items-center gap-1.5 shadow">
                            <i data-lucide="user-plus" class="w-3.5 h-3.5"></i> Yeni Personel Ekle
                        </button>
                    </div>

                    <div class="overflow-x-auto rounded-xl border border-indigo-200/80">
                        <table class="w-full text-left text-xs">
                            <thead class="bg-[#E0E7FF] text-indigo-900 font-semibold border-b border-indigo-200">
                                <tr>
                                    <th class="p-2.5">Ad Soyad</th>
                                    <th class="p-2.5">Kullanıcı Adı</th>
                                    <th class="p-2.5">Şifre Güvenliği</th>
                                    <th class="p-2.5">İş Tanımı / Görev</th>
                                    <th class="p-2.5">Sorumlu Olduğu Alanlar</th>
                                    <th class="p-2.5 text-right">İşlemler</th>
                                </tr>
                            </thead>
                            <tbody id="personel-tablo" class="divide-y divide-indigo-200/60"></tbody>
                        </table>
                    </div>
                </div>`
        : '';

    return `
            <!-- EKRAN 4: YÖNETİCİ EKRANI -->
            <div id="view-yonetici" class="role-view space-y-4 hidden">
                <div class="bg-gradient-to-r from-slate-900 to-godeer-blue text-white p-4 rounded-2xl shadow-sm flex flex-wrap items-center justify-between gap-3 border border-slate-700">
                    <h2 class="text-base font-bold">GODEER Depo Yönetim & Karar Destek Merkezi</h2>
                    <div class="flex flex-wrap items-center gap-2">
                        <button type="button" onclick="indirOnayGecmisExcel()" class="onay-rapor-btn bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow flex items-center gap-1.5 transition">
                            <i data-lucide="file-spreadsheet" class="w-3.5 h-3.5"></i>
                            <span>Raporla</span>
                        </button>
                        <span class="text-xs font-bold bg-orange-500 text-white px-3 py-1 rounded-full shadow">Depo Müdürü / Yönetici</span>
                    </div>
                </div>

                <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div class="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 flex items-center justify-between">
                        <div>
                            <p class="text-xs text-slate-500">Toplam Ana Model / Varyant</p>
                            <h4 id="kpi-toplam-cesit" class="text-2xl font-black text-slate-800 mt-1">…</h4>
                            <span id="kpi-toplam-varyant-alt" class="text-[10px] text-blue-600 font-semibold">Yükleniyor…</span>
                        </div>
                        <div class="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                            <i data-lucide="shirt" class="w-5 h-5"></i>
                        </div>
                    </div>

                    <div class="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 flex items-center justify-between">
                        <div>
                            <p class="text-xs text-slate-500">Depodaki Toplam Stok</p>
                            <h4 id="kpi-toplam-stok" class="text-2xl font-black text-slate-800 mt-1">…</h4>
                            <span class="text-[10px] text-emerald-600 font-semibold">Kıyafet Adedi</span>
                        </div>
                        <div class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <i data-lucide="boxes" class="w-5 h-5"></i>
                        </div>
                    </div>

                    <div class="bg-white p-4 rounded-2xl shadow-sm border border-rose-200 bg-rose-50/20 flex items-center justify-between">
                        <div>
                            <p class="text-xs text-rose-600 font-semibold">Kritik Stok Uyarısı</p>
                            <h4 id="kpi-kritik-stok" class="text-2xl font-black text-rose-700 mt-1">…</h4>
                            <span class="text-[10px] text-rose-500 font-medium">Beden bazlı eşik altı</span>
                        </div>
                        <div class="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                            <i data-lucide="alert-octagon" class="w-5 h-5"></i>
                        </div>
                    </div>

                    <div class="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 flex items-center justify-between">
                        <div>
                            <p class="text-xs text-slate-500">Bekleyen Onay/Talep</p>
                            <h4 id="kpi-bekleyen-onay" class="text-2xl font-black text-amber-600 mt-1">…</h4>
                            <span class="text-[10px] text-amber-600 font-medium">Mağaza & İade Talebi</span>
                        </div>
                        <div class="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                            <i data-lucide="clock" class="w-5 h-5"></i>
                        </div>
                    </div>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div class="flex flex-col gap-4">
                        <div class="bg-[#FFFBEB] p-5 rounded-2xl shadow-sm border border-amber-200 space-y-3">
                            <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-amber-200/80">
                                <h3 class="font-bold text-xs text-amber-950 uppercase flex items-center gap-1.5">
                                    <i data-lucide="check-square" class="w-4 h-4 text-orange-500"></i>
                                    Mağaza Sevkiyat & Fabrika İade Onay Masası
                                </h3>
                                <div class="flex items-center gap-2">
                                    <span class="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-semibold">Onay Bekliyor</span>
                                    <button type="button" onclick="tetikleYapayTalep()" class="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shadow-sm transition">
                                        Yapay Talep Gönder
                                    </button>
                                </div>
                            </div>
                            <div id="onay-talepleri-listesi" class="space-y-2.5 max-h-60 overflow-y-auto terminal-scroll"></div>
                        </div>

                        <div class="bg-[#F4F6FA] p-5 rounded-2xl shadow-sm border border-slate-300/80 space-y-3 flex-1 flex flex-col">
                            <div class="pb-3 border-b border-slate-300/70">
                                <h3 class="font-bold text-xs text-slate-800 uppercase flex items-center gap-1.5">
                                    <i data-lucide="history" class="w-4 h-4 text-indigo-600"></i>
                                    Tedarik, Fabrika Mal Kabul & Onay İşlem Geçmişi
                                </h3>
                            </div>
                            <div id="onay-gecmis-listesi" class="space-y-1.5 max-h-56 overflow-y-auto terminal-scroll text-[11px] flex-1"></div>
                        </div>
                    </div>

                    <div class="relative lg:min-h-[460px]">
                        <div class="bg-[#FFF1F2] p-5 rounded-2xl shadow-sm border border-rose-200 flex flex-col gap-3 lg:absolute lg:inset-0">
                            <div class="pb-3 border-b border-rose-200/80 shrink-0">
                                <h3 class="font-bold text-xs text-rose-900 uppercase">
                                    Kritik Stok Seviyesi Alarmları
                                </h3>
                            </div>
                            <div class="overflow-auto terminal-scroll flex-1 min-h-0 max-h-[32rem] lg:max-h-none rounded-xl border border-rose-200/80">
                                <table class="w-full text-left text-xs">
                                    <thead class="bg-[#FFE4E6] text-rose-900 font-semibold border-b border-rose-200 sticky top-0 z-10">
                                        <tr>
                                            <th class="p-2">Kod</th>
                                            <th class="p-2">Ürün Adı</th>
                                            <th class="p-2">Beden</th>
                                            <th class="p-2">Kalan</th>
                                            <th class="p-2">Raf</th>
                                            <th class="p-2">İşlem</th>
                                        </tr>
                                    </thead>
                                    <tbody id="kritik-stok-tablo" class="divide-y divide-rose-200/60"></tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
                ${personelSection}
            </div>
`;
}

function buildNormalKatalog(user) {
    const allowTedarik = canRequestTedarik(user);
    return `
            <!-- ORTAK EKRAN 1: GENEL ÜRÜN KATALOĞU (YALNIZCA SAĞLAM STOK - KARANTİNA ÜRÜNLERİ BURADA GÖRÜNMEZ) -->
            <div id="normal-katalog-card" class="bg-[#F0F9FF] p-5 rounded-2xl shadow-sm border border-sky-200 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-3 border-b border-sky-200/80 pb-3">
                    <div>
                        <h3 class="font-bold text-xs text-sky-950 uppercase flex items-center gap-1.5">
                            <i data-lucide="layout-grid" class="w-4 h-4 text-godeer-blue"></i>
                            GODEER Depo Stok & Raf Kataloğu (Sağlam Stok)
                        </h3>
                        <p class="text-xs text-slate-500">Ürün Kodu Formatı: <code>CİNSİYET-KATEGORİ-RENK</code> &bull; Karantina (defolu) ürünleri bu katalogda ve mevcut stokta yer almaz</p>
                    </div>

                    <div class="flex items-center gap-1.5 bg-sky-100/80 border border-sky-200/70 p-1 rounded-xl text-xs font-semibold">
                        <button onclick="filterKatalog('hepsi', this)" data-kat="hepsi" class="kat-btn px-3 py-1 rounded-lg bg-white shadow-sm text-slate-800">Tümü</button>
                        <button onclick="filterKatalog('Kadın', this)" data-kat="Kadın" class="kat-btn px-3 py-1 rounded-lg text-slate-600">Kadın</button>
                        <button onclick="filterKatalog('Erkek', this)" data-kat="Erkek" class="kat-btn px-3 py-1 rounded-lg text-slate-600">Erkek</button>
                        <button onclick="filterKatalog('Çocuk', this)" data-kat="Çocuk" class="kat-btn px-3 py-1 rounded-lg text-slate-600">Çocuk</button>
                        <button onclick="filterKatalog('Bebek', this)" data-kat="Bebek" class="kat-btn px-3 py-1 rounded-lg text-slate-600">Bebek</button>
                    </div>
                </div>

                <div class="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                    <div class="relative flex-1">
                        <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-3"></i>
                        <input type="text" id="katalog-arama-input" autocomplete="off" onkeyup="searchKatalog()" placeholder="Ürün kodu (Örn: W-COAT-BLK), ad, beden veya raf ara..." class="w-full text-xs pl-9 pr-4 py-2.5 border border-sky-200 rounded-xl bg-white focus:ring-2 focus:ring-orange-500 outline-none">
                    </div>
                    <label class="flex items-center gap-2 px-3 py-2 bg-white/90 border border-rose-200 rounded-xl cursor-pointer select-none shrink-0">
                        <input type="checkbox" id="katalog-kritik-filtre" onchange="searchKatalog()" class="rounded text-rose-600 focus:ring-rose-500">
                        <span class="text-xs font-bold text-rose-700">Sadece Kritik Stokları Göster</span>
                    </label>
                </div>

                <div class="overflow-x-auto terminal-scroll max-h-96 rounded-xl border border-sky-200/80">
                    <table class="w-full text-left text-xs">
                        <thead class="bg-[#E0F2FE] text-sky-900 font-semibold border-b border-sky-200 sticky top-0 z-10">
                            <tr>
                                <th class="p-3">Ürün Kodu</th>
                                <th class="p-3">Kategori</th>
                                <th class="p-3">Ürün Adı</th>
                                <th class="p-3">Beden</th>
                                <th class="p-3">Raf Konumu</th>
                                <th class="p-3">Mevcut Stok</th>
                                <th class="p-3">Min. Stok</th>
                                <th class="p-3">Stok Durumu</th>
                                ${allowTedarik ? '<th class="p-3">İşlem</th>' : ''}
                            </tr>
                        </thead>
                        <tbody id="katalog-tablo-body" class="divide-y divide-sky-200/60"></tbody>
                    </table>
                </div>
            </div>

            <!-- ORTAK EKRAN 2: AYRI KARANTİNA DEPOSU ÜRÜN KATALOĞU (K BLOĞU - MAĞAZA DEFOLU ÜRÜNLER) -->
            <div id="karantina-katalog-card" class="bg-[#FAF5FF] p-5 rounded-2xl shadow-sm border-2 border-purple-200 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-3 border-b border-purple-200/80 pb-3">
                    <div>
                        <div class="flex flex-wrap items-center gap-2">
                            <h3 class="font-bold text-xs text-purple-950 uppercase flex items-center gap-1.5">
                                <i data-lucide="shield-alert" class="w-4 h-4 text-purple-700"></i>
                                GODEER Karantina Deposu Kataloğu (Defolu Ürünler • K Bloğu)
                            </h3>
                            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                                Mevcut Sağlam Stoğa Dahil Değildir
                            </span>
                        </div>
                        <p class="text-xs text-slate-500 mt-0.5">Mağazalardan kusur açıklamasıyla gelen ve <code>K-*</code> raflarında tutulan defolu ürünlerin izole kataloğu</p>
                    </div>

                    <div class="flex flex-wrap items-center gap-2 text-xs">
                        <span class="px-2.5 py-1 rounded-xl bg-white/85 text-purple-900 font-bold border border-purple-200">
                            Karantina Adedi: <strong id="karantina-kat-toplam-adet">…</strong>
                        </span>
                        <span class="px-2.5 py-1 rounded-xl bg-white/85 text-slate-700 font-bold border border-slate-200">
                            Aktif Kayıt: <strong id="karantina-kat-kayit-sayisi">…</strong>
                        </span>
                        <span class="px-2.5 py-1 rounded-xl bg-white/85 text-amber-900 font-bold border border-amber-200">
                            Dolu K-Rafı: <strong id="karantina-kat-dolu-raf">…</strong> / <span class="karantina-raf-toplam-badge">…</span>
                        </span>
                        <div class="flex items-center gap-1 bg-purple-100/80 p-1 rounded-xl text-xs font-semibold border border-purple-200/80">
                            <button type="button" onclick="filterKarantinaKatalog('hepsi', this)" data-kkat="hepsi" class="karantina-kat-btn px-2.5 py-1 rounded-lg bg-white shadow-sm text-purple-950">Tümü</button>
                            <button type="button" onclick="filterKarantinaKatalog('Kadın', this)" data-kkat="Kadın" class="karantina-kat-btn px-2.5 py-1 rounded-lg text-slate-600">Kadın</button>
                            <button type="button" onclick="filterKarantinaKatalog('Erkek', this)" data-kkat="Erkek" class="karantina-kat-btn px-2.5 py-1 rounded-lg text-slate-600">Erkek</button>
                            <button type="button" onclick="filterKarantinaKatalog('Çocuk', this)" data-kkat="Çocuk" class="karantina-kat-btn px-2.5 py-1 rounded-lg text-slate-600">Çocuk</button>
                            <button type="button" onclick="filterKarantinaKatalog('Bebek', this)" data-kkat="Bebek" class="karantina-kat-btn px-2.5 py-1 rounded-lg text-slate-600">Bebek</button>
                        </div>
                    </div>
                </div>

                <div class="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center">
                    <div class="relative flex-1">
                        <i data-lucide="search" class="w-4 h-4 text-purple-400 absolute left-3 top-3"></i>
                        <input type="text" id="karantina-katalog-arama-input" autocomplete="off" oninput="renderKarantinaKatalog()" placeholder="Karantina içinde ürün kodu, ürün adı, beden, K-rafı (Örn: K-01-01), mağaza veya kusur ara..." class="w-full text-xs pl-9 pr-4 py-2.5 border border-purple-200 rounded-xl bg-white focus:ring-2 focus:ring-purple-500 outline-none">
                    </div>
                    <select id="karantina-katalog-magaza-filtre" onchange="renderKarantinaKatalog()" class="text-xs border border-purple-200 rounded-xl px-3 py-2.5 bg-white outline-none focus:ring-2 focus:ring-purple-500 font-semibold text-slate-700">
                        <option value="">Tüm Gönderen Mağazalar</option>
                        <option value="GODEER Cevahir AVM Mağazası">GODEER Cevahir AVM Mağazası</option>
                        <option value="GODEER Zorlu Center Mağazası">GODEER Zorlu Center Mağazası</option>
                        <option value="GODEER Mall of Istanbul">GODEER Mall of Istanbul</option>
                        <option value="GODEER Denizli Forum Çamlık">GODEER Denizli Forum Çamlık</option>
                    </select>
                    <label class="flex items-center gap-2 px-3 py-2 bg-white border border-purple-200 rounded-xl cursor-pointer select-none shrink-0">
                        <input type="checkbox" id="karantina-katalog-gecmis-filtre" onchange="renderKarantinaKatalog()" class="rounded text-purple-700 focus:ring-purple-500">
                        <span class="text-xs font-semibold text-slate-700">Çıkışı Yapılanları da Göster</span>
                    </label>
                </div>

                <div class="overflow-x-auto terminal-scroll max-h-96 rounded-xl border border-purple-200/80">
                    <table class="w-full text-left text-xs">
                        <thead class="bg-[#F3E8FF] text-purple-950 font-semibold border-b border-purple-200 sticky top-0 z-10">
                            <tr>
                                <th class="p-3">Ürün Kodu</th>
                                <th class="p-3">Kategori</th>
                                <th class="p-3">Ürün Adı</th>
                                <th class="p-3">Beden</th>
                                <th class="p-3">Karantina Rafı</th>
                                <th class="p-3">Karantina Adedi</th>
                                <th class="p-3">Gönderen Mağaza</th>
                                <th class="p-3">Mağazanın Yazdığı Kusur Açıklaması</th>
                                <th class="p-3">Durum & Kayıt</th>
                            </tr>
                        </thead>
                        <tbody id="karantina-katalog-tablo-body" class="divide-y divide-purple-200/60"></tbody>
                    </table>
                </div>
            </div>
`;
}

const SHELL_FOOTER_ONLY = `
        </main>

        <footer class="bg-white border-t border-slate-200 py-3 text-center text-xs text-slate-500 mt-auto">
            GODEER Depo ve Stok Takip Sistemi &bull; CENG 409 Sistem Analizi ve Tasarımı 2026-2027
        </footer>
    </div>
`;

const MODAL_URUN_SIL = `
    <div id="modal-urun-sil" class="fixed inset-0 bg-slate-900/65 backdrop-blur-sm z-[65] flex items-center justify-center p-4 hidden">
        <div class="bg-white rounded-3xl max-w-xl w-full p-5 md:p-6 shadow-2xl space-y-4 border border-slate-200 max-h-[90vh] flex flex-col">
            <div class="flex items-start justify-between gap-3 border-b pb-3">
                <div>
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-800 uppercase">Yönetici & Stok Kontrol Yetkisi</span>
                    <h4 class="font-bold text-sm text-slate-800 mt-1 flex items-center gap-1.5">
                        <i data-lucide="trash-2" class="w-4 h-4 text-rose-600"></i>
                        Sistemden Ürün Sil (Ürün Kodu İle)
                    </h4>
                </div>
                <button type="button" onclick="closeUrunSilModal()" class="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700">
                    <i data-lucide="x" class="w-4 h-4"></i>
                </button>
            </div>

            <form onsubmit="handleUrunSil(event)" class="space-y-3 text-xs flex-1 flex flex-col min-h-0">
                <div>
                    <label for="sil-urun-kodu-input" class="block font-bold text-slate-700 mb-1">
                        Hangi ürünü silmek istiyorsunuz? (Ürün Kodunu Girin) <span class="text-rose-600">*</span>
                    </label>
                    <input type="text" id="sil-urun-kodu-input" list="sil-urun-kodu-list" oninput="onSilUrunKoduInput()" autocomplete="off" required placeholder="Örn: M-COAT-BLK veya W-JEAN-BLU" class="w-full font-mono font-bold uppercase border border-slate-300 rounded-xl px-3 py-2.5 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-rose-500 outline-none">
                    <datalist id="sil-urun-kodu-list"></datalist>
                    <p class="text-[11px] text-slate-400 mt-1">Ürün kodunu yazdığınızda aşağıda ürün bilgisi ve kayıtlı bedenleri listelenir.</p>
                </div>

                <div id="sil-urun-onizleme" class="flex-1 min-h-0 overflow-y-auto terminal-scroll rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    <p class="text-xs text-slate-400 italic text-center py-4">Silinecek ürünün kodunu yukarıya yazın veya listeden seçin.</p>
                </div>

                <div class="flex items-center justify-end gap-2 pt-2 border-t">
                    <button type="button" onclick="closeUrunSilModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">İptal</button>
                    <button type="submit" id="btn-urun-sil-onayla" disabled class="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold shadow flex items-center gap-1.5 transition">
                        <i data-lucide="trash-2" class="w-4 h-4"></i>
                        <span>Ürünü Kalıcı Olarak Sil</span>
                    </button>
                </div>
            </form>
        </div>
    </div>
`;

const MODAL_RAF_SIL = `
    <div id="modal-raf-sil" class="fixed inset-0 bg-slate-900/65 backdrop-blur-sm z-[66] flex items-center justify-center p-4 hidden">
        <div class="bg-white rounded-3xl max-w-2xl w-full p-5 md:p-6 shadow-2xl space-y-3.5 border border-slate-200 max-h-[92vh] flex flex-col">
            <div class="flex items-start justify-between gap-3 border-b pb-3">
                <div>
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-800 uppercase">Yönetici & Stok Kontrol Yetkisi</span>
                    <h4 class="font-bold text-sm text-slate-800 mt-1 flex items-center gap-1.5">
                        <i data-lucide="trash-2" class="w-4 h-4 text-rose-600"></i>
                        Sistemden Raf Sil (Önce Ürün Transferi &bull; Sonra Kalıcı Silme)
                    </h4>
                </div>
                <button type="button" onclick="closeRafSilModal()" class="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700">
                    <i data-lucide="x" class="w-4 h-4"></i>
                </button>
            </div>

            <div id="sil-raf-adim-cubugu" class="grid grid-cols-2 gap-2 text-[11px]">
                <div id="sil-raf-adim-1" class="p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 font-bold flex items-center gap-1.5">
                    <span class="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-black shrink-0">1</span>
                    <span>Doluluk Kontrolü & Ürün Transferi</span>
                </div>
                <div id="sil-raf-adim-2" class="p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 font-bold flex items-center gap-1.5">
                    <span class="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-black shrink-0">2</span>
                    <span>Rafın Sistemden Kalıcı Silinmesi</span>
                </div>
            </div>

            <form id="form-raf-sil" onsubmit="handleRafSil(event)" class="space-y-3 text-xs flex-1 flex flex-col min-h-0">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                        <label for="sil-raf-kodu-input" class="block font-bold text-slate-700 mb-1">
                            Silinecek Raf Kodu <span class="text-rose-600">*</span>
                        </label>
                        <input type="text" id="sil-raf-kodu-input" list="sil-raf-kodu-list" oninput="onSilRafKoduInput()" autocomplete="off" required placeholder="Örn: A-01-01, B-02-03 veya K-01-01" class="w-full font-mono font-bold uppercase border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-rose-500 outline-none">
                        <datalist id="sil-raf-kodu-list"></datalist>
                    </div>
                    <div>
                        <label for="sil-raf-hizli-select" class="block font-bold text-slate-700 mb-1">
                            veya Kayıtlı Raflardan Seçin
                        </label>
                        <select id="sil-raf-hizli-select" onchange="onSilRafHizliSelectChange(this.value)" class="w-full font-mono text-xs border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-rose-500 outline-none">
                            <option value="">-- Listeden Raf Seçiniz --</option>
                        </select>
                    </div>
                </div>

                <div id="sil-raf-onizleme" class="flex-1 min-h-0 overflow-y-auto terminal-scroll rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    <p class="text-xs text-slate-400 italic text-center py-4">Silinecek raf kodunu yukarıya yazın veya listeden seçin.</p>
                </div>

                <div id="sil-raf-transfer-bolumu" class="hidden p-3.5 rounded-2xl border-2 border-amber-300 bg-amber-50/60 space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <label for="sil-transfer-hedef-raf" class="font-bold text-amber-950 flex items-center gap-1.5">
                            <i data-lucide="arrow-left-right" class="w-3.5 h-3.5 text-amber-700"></i>
                            <span>1. Adım: Raftaki Ürünlerin Aktarılacağı Hedef Raf <span class="text-rose-600">*</span></span>
                        </label>
                        <button type="button" onclick="openSilHedefYeniRafEkle()" class="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 bg-white hover:bg-emerald-50 border border-emerald-300 px-2.5 py-0.5 rounded-lg transition">+ Yeni Raf Ekle</button>
                    </div>

                    <select id="sil-transfer-hedef-raf" onchange="checkSilTransferRafDurumu()" class="w-full font-mono font-bold uppercase border border-amber-300 rounded-xl px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-amber-500">
                        <option value="">-- Ürünlerin Taşınacağı Hedef Rafı Seçiniz --</option>
                    </select>
                    <div id="sil-transfer-raf-durum" class="text-[11px] font-semibold"></div>

                    <div>
                        <span class="block font-semibold text-slate-600 mb-1 text-[11px]">Önerilen Boş Raflar (Tek Tıkla Seçin):</span>
                        <div id="sil-oneri-bos-raflar" class="flex flex-wrap gap-1.5"></div>
                    </div>

                    <button type="button" id="btn-raf-once-transfer" onclick="handleRafBosaltTransfer()" disabled class="w-full bg-amber-600 hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold py-2 px-3 rounded-xl shadow-sm transition flex items-center justify-center gap-1.5">
                        <i data-lucide="arrow-right-circle" class="w-4 h-4"></i>
                        <span>1. Adım: Ürünleri Seçili Rafa Transfer Et (Rafı Boşalt)</span>
                    </button>
                </div>

                <div class="flex flex-wrap items-center justify-end gap-2 pt-2 border-t">
                    <button type="button" onclick="closeRafSilModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">İptal</button>
                    <button type="submit" id="btn-raf-sil-onayla" disabled class="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold shadow flex items-center gap-1.5 transition">
                        <i data-lucide="trash-2" class="w-4 h-4"></i>
                        <span>Rafı Kalıcı Olarak Sil</span>
                    </button>
                </div>
            </form>
        </div>
    </div>
`;

const MODAL_BEDEN_SECIM = `
    <div id="modal-beden-secim" class="fixed inset-0 bg-slate-900/65 backdrop-blur-sm z-[60] flex items-center justify-center p-4 hidden">
        <div class="bg-white rounded-3xl max-w-2xl w-full p-5 md:p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col border border-slate-200">
            <div class="flex items-start justify-between gap-3 border-b pb-3">
                <div>
                    <div class="flex items-center gap-2">
                        <span id="beden-modal-badge" class="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800 uppercase">Mal Kabul</span>
                        <h4 id="beden-modal-baslik" class="font-bold text-sm text-slate-800">Çoktan Seçmeli Beden Seçimi</h4>
                    </div>
                    <p id="beden-modal-alt-bilgi" class="text-xs text-slate-500 mt-1 font-mono">--</p>
                </div>
                <button type="button" onclick="closeBedenModal()" class="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700">
                    <i data-lucide="x" class="w-4 h-4"></i>
                </button>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-2.5 rounded-2xl border border-slate-200 text-xs">
                <div class="flex items-center gap-2">
                    <button type="button" onclick="toggleTumBedenlerModal(true)" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-bold text-slate-700">Tümünü Seç</button>
                    <button type="button" onclick="toggleTumBedenlerModal(false)" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-semibold text-slate-500">Temizle</button>
                </div>
                <div id="beden-modal-toplu-adet-wrap" class="flex items-center gap-1.5">
                    <span class="text-[11px] font-semibold text-slate-500">Seçililere Adet:</span>
                    <input type="number" id="beden-modal-toplu-adet" min="1" placeholder="Örn: 10" class="w-20 text-xs border border-slate-300 rounded-lg px-2 py-1 bg-white outline-none focus:ring-2 focus:ring-blue-500">
                    <button type="button" onclick="uygulaTopluAdetModal()" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-bold text-[11px]">Uygula</button>
                </div>
            </div>

            <div class="overflow-y-auto terminal-scroll flex-1 border border-slate-200 rounded-2xl">
                <table class="w-full text-left text-xs">
                    <thead class="bg-slate-50 text-slate-600 font-semibold border-b sticky top-0">
                        <tr>
                            <th class="p-2.5 w-10 text-center">Seç</th>
                            <th class="p-2.5">Beden</th>
                            <th class="p-2.5">Raf Konumu</th>
                            <th class="p-2.5">Mevcut Stok</th>
                            <th id="beden-modal-input-kolon-baslik" class="p-2.5 w-36">Miktar (Adet)</th>
                        </tr>
                    </thead>
                    <tbody id="beden-modal-tablo-body" class="divide-y divide-slate-100"></tbody>
                </table>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t">
                <div id="beden-modal-ozet" class="text-xs font-bold text-slate-600">Seçili: 0 Beden</div>
                <div class="flex items-center gap-2">
                    <button type="button" onclick="closeBedenModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs">İptal</button>
                    <button type="button" id="btn-beden-modal-onayla" onclick="confirmBedenModal()" class="px-5 py-2 rounded-xl bg-godeer-blue hover:bg-blue-900 text-white font-bold text-xs shadow flex items-center gap-1.5">
                        <i data-lucide="check-circle" class="w-4 h-4 text-orange-400"></i>
                        <span>Seçilen Bedenleri Uygula</span>
                    </button>
                </div>
            </div>
        </div>
    </div>
`;

const MODAL_PERSONEL = `
    <div id="modal-personel" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 hidden">
        <div class="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto terminal-scroll border border-slate-200">
            <div class="flex items-center justify-between border-b pb-3">
                <h4 class="font-bold text-sm text-slate-800 flex items-center gap-2">
                    <i data-lucide="user-plus" class="w-4 h-4 text-indigo-600"></i>
                    Yeni Personel & Görev Tanımlama
                </h4>
                <button onclick="closeYeniPersonelModal()" class="text-slate-400 hover:text-slate-600"><i data-lucide="x" class="w-5 h-5"></i></button>
            </div>

            <form onsubmit="handleYeniPersonel(event)" class="space-y-3 text-xs">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Ad Soyad</label>
                        <input type="text" id="yeni-per-ad" required placeholder="Örn: Burak Kaya" class="w-full border rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Kullanıcı Adı (Giriş İçin)</label>
                        <input type="text" id="yeni-per-username" required autocomplete="off" placeholder="Örn: burak_k" class="w-full border rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500">
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Şifre (Hashlenerek Saklanır)</label>
                        <div class="relative">
                            <input type="password" id="yeni-per-sifre" required minlength="4" autocomplete="new-password" placeholder="En az 4 karakter" class="w-full border rounded-xl pl-3 pr-9 py-2 outline-none focus:ring-2 focus:ring-indigo-500">
                            <button type="button" onclick="togglePasswordVisibility('yeni-per-sifre', this)" title="Şifreyi Göster/Gizle" aria-label="Şifreyi Göster/Gizle" class="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700">
                                <i data-lucide="eye" class="w-4 h-4"></i>
                            </button>
                        </div>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Yetki / Görev Şablonu</label>
                        <select id="yeni-per-rol-tipi" onchange="onYeniPersonelRolChange()" class="w-full border rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500 bg-white">
                            <option value="ozel">-- Görev Seçin (Alanları Otomatik Günceller) --</option>
                            <option value="giris">Stok Giriş Personeli (Mal Kabul)</option>
                            <option value="kontrol">Stok Kontrol Personeli (Transfer & Sayım)</option>
                            <option value="cikis">Stok Çıkış Personeli (Sevkiyat)</option>
                            <option value="yonetici">Depo Müdürü / Yönetici (Tam Yetki)</option>
                        </select>
                    </div>
                </div>

                <div>
                    <label class="block font-bold text-slate-700 mb-1">İş Tanımı / Görev Ünvanı</label>
                    <input type="text" id="yeni-per-rol" oninput="onYeniPersonelIsTanimiInput()" required placeholder="Örn: Gece Vardiyası Mal Kabul Uzmanı" class="w-full border rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500">
                </div>

                <div>
                    <label class="block font-bold text-slate-700 mb-1.5">Sorumlu Olduğu Alanlar (Yetkiler)</label>
                    <div class="space-y-1.5 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="alan-chk" value="Stok Girişi & Mal Kabul" class="rounded text-indigo-600"><span>1. Stok Girişi & Mal Kabul</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="alan-chk" value="Raflar Arası Transfer" class="rounded text-indigo-600"><span>2. Raflar Arası Transfer</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="alan-chk" value="Fiziki Sayım & Raf Fark Düzeltme" class="rounded text-indigo-600"><span>3. Fiziki Sayım & Raf Fark Düzeltme</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="alan-chk" value="Raf Sorgulama & Uyuşmazlık Kontrolü" class="rounded text-indigo-600"><span>4. Raf Sorgulama & Uyuşmazlık Kontrolü</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="alan-chk" value="Stok Çıkış & Sevkiyat Yükleme" class="rounded text-indigo-600"><span>5. Stok Çıkış & Sevkiyat Yükleme</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="alan-chk" value="Kritik Stok Görme & Tedarik Talebi Oluşturma" class="rounded text-indigo-600"><span>6. Kritik Stok Görme & Tedarik Talebi Oluşturma</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="alan-chk" value="Mağaza & Fabrika İade Onay Masası" class="rounded text-indigo-600"><span>7. Mağaza & Fabrika İade Onay Masası</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="alan-chk" value="Genel Ürün Kataloğu Görüntüleme" checked class="rounded text-indigo-600"><span>8. Genel Ürün Kataloğu Görüntüleme</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="alan-chk" value="Personel Ekleme & Yetki Yönetimi" class="rounded text-indigo-600"><span>9. Personel Ekleme & Yetki Yönetimi</span></label>

                        <div class="pt-2 border-t border-slate-200">
                            <label class="flex items-center gap-2 cursor-pointer font-bold text-orange-600">
                                <input type="checkbox" id="chk-diger" onchange="toggleDigerAlan()" class="rounded text-orange-600">
                                <span>10. DİĞER (Manuel Özel İş Tanımı / Alan)</span>
                            </label>
                            <div id="diger-alan-input-wrap" class="mt-1.5 hidden">
                                <input type="text" id="yeni-per-diger-alan" placeholder="Özel alan/görev tanımınızı buraya yazınız..." class="w-full border border-orange-300 rounded-xl px-3 py-1.5 bg-orange-50/50 outline-none">
                            </div>
                        </div>
                    </div>
                </div>

                <div class="flex justify-end gap-2 pt-2">
                    <button type="button" onclick="closeYeniPersonelModal()" class="px-4 py-2 rounded-xl text-slate-600 font-semibold hover:bg-slate-100">İptal</button>
                    <button type="submit" class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow">Personeli Kaydet</button>
                </div>
            </form>
        </div>
    </div>
`;

const MODAL_EDIT_USER = `
    <div id="modal-edit-user" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 hidden">
        <div class="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-3 border max-h-[90vh] overflow-y-auto terminal-scroll">
            <div class="flex items-center justify-between border-b pb-2">
                <h4 class="font-bold text-sm text-slate-800">Personel Bilgisi & Yetki Düzenle</h4>
                <button onclick="closeEditUserModal()" class="text-slate-400 hover:text-slate-600"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <form onsubmit="handleSaveEditUser(event)" class="space-y-2.5 text-xs">
                <input type="hidden" id="edit-user-id">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                        <label class="block font-semibold text-slate-600 mb-1">Ad Soyad</label>
                        <input type="text" id="edit-user-ad" required class="w-full border rounded-lg px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-indigo-500">
                    </div>
                    <div>
                        <label class="block font-semibold text-slate-600 mb-1">Kullanıcı Adı</label>
                        <input type="text" id="edit-user-username" required class="w-full border rounded-lg px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-indigo-500">
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                        <label class="block font-semibold text-slate-600 mb-1">Yeni Şifre (İsteğe Bağlı)</label>
                        <div class="relative">
                            <input type="password" id="edit-user-sifre" autocomplete="new-password" placeholder="Boş = mevcut şifre korunur" class="w-full border rounded-lg pl-2.5 pr-8 py-1.5 outline-none focus:ring-2 focus:ring-indigo-500">
                            <button type="button" onclick="togglePasswordVisibility('edit-user-sifre', this)" title="Şifreyi Göster/Gizle" aria-label="Şifreyi Göster/Gizle" class="absolute right-2 top-1.5 text-slate-400 hover:text-slate-700">
                                <i data-lucide="eye" class="w-4 h-4"></i>
                            </button>
                        </div>
                    </div>
                    <div>
                        <label class="block font-semibold text-slate-600 mb-1">Sistem Yetki Rolü</label>
                        <select id="edit-user-rol-tipi" onchange="onEditUserRolChange()" class="w-full border rounded-lg px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-indigo-500 bg-white">
                            <option value="giris">Stok Giriş Personeli (Mal Kabul)</option>
                            <option value="kontrol">Stok Kontrol Personeli (Transfer & Sayım)</option>
                            <option value="cikis">Stok Çıkış Personeli (Sevkiyat)</option>
                            <option value="yonetici">Depo Müdürü / Yönetici (Tam Yetki)</option>
                            <option value="ozel">Özel / Kısıtlı Personel</option>
                        </select>
                    </div>
                </div>
                <div>
                    <label class="block font-semibold text-slate-600 mb-1">İş Tanımı / Görev Ünvanı</label>
                    <input type="text" id="edit-user-rol" oninput="onEditUserIsTanimiInput()" required placeholder="Örn: Stok Giriş Personeli" class="w-full border rounded-lg px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-indigo-500">
                </div>
                <div>
                    <label class="block font-semibold text-slate-600 mb-1">Sorumlu Olduğu Alanlar (Göreve Göre Otomatik Güncellenir)</label>
                    <div class="space-y-1 bg-slate-50 p-2.5 rounded-xl border border-slate-200 max-h-40 overflow-y-auto terminal-scroll">
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="edit-alan-chk" value="Stok Girişi & Mal Kabul" class="rounded text-indigo-600"><span>Stok Girişi & Mal Kabul</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="edit-alan-chk" value="Raflar Arası Transfer" class="rounded text-indigo-600"><span>Raflar Arası Transfer</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="edit-alan-chk" value="Fiziki Sayım & Raf Fark Düzeltme" class="rounded text-indigo-600"><span>Fiziki Sayım & Raf Fark Düzeltme</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="edit-alan-chk" value="Raf Sorgulama & Uyuşmazlık Kontrolü" class="rounded text-indigo-600"><span>Raf Sorgulama & Uyuşmazlık Kontrolü</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="edit-alan-chk" value="Stok Çıkış & Sevkiyat Yükleme" class="rounded text-indigo-600"><span>Stok Çıkış & Sevkiyat Yükleme</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="edit-alan-chk" value="Kritik Stok Görme & Tedarik Talebi Oluşturma" class="rounded text-indigo-600"><span>Kritik Stok Görme & Tedarik Talebi Oluşturma</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="edit-alan-chk" value="Mağaza & Fabrika İade Onay Masası" class="rounded text-indigo-600"><span>Mağaza & Fabrika İade Onay Masası</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="edit-alan-chk" value="Genel Ürün Kataloğu Görüntüleme" class="rounded text-indigo-600"><span>Genel Ürün Kataloğu Görüntüleme</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="edit-alan-chk" value="Personel Ekleme & Yetki Yönetimi" class="rounded text-indigo-600"><span>Personel Ekleme & Yetki Yönetimi</span></label>
                        <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" name="edit-alan-chk" value="Tüm Sistem ve Yönetim" class="rounded text-indigo-600"><span>Tüm Sistem ve Yönetim</span></label>
                    </div>
                </div>
                <button type="submit" class="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-xl mt-2 transition">Güncelle ve Kaydet</button>
            </form>
        </div>
    </div>
`;

const MODAL_RESET_PASSWORD = `
    <div id="modal-reset-password" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 hidden">
        <div class="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-3 border border-slate-200">
            <div class="flex items-center justify-between border-b pb-2.5">
                <h4 class="font-bold text-sm text-slate-800 flex items-center gap-2">
                    <i data-lucide="key-round" class="w-4 h-4 text-amber-600"></i>
                    Personel Şifresi Sıfırla
                </h4>
                <button type="button" onclick="closeResetPasswordModal()" class="text-slate-400 hover:text-slate-600"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <div id="reset-pass-user-info" class="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700"></div>
            <form onsubmit="handleResetPassword(event)" class="space-y-3 text-xs">
                <input type="hidden" id="reset-pass-user-id">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Yeni Şifre Belirle</label>
                    <div class="relative">
                        <input type="password" id="reset-pass-input" required minlength="4" autocomplete="new-password" placeholder="En az 4 karakter yeni şifre" class="w-full border border-slate-300 rounded-xl pl-3 pr-9 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-amber-500">
                        <button type="button" onclick="togglePasswordVisibility('reset-pass-input', this)" title="Şifreyi Göster/Gizle" aria-label="Şifreyi Göster/Gizle" class="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700">
                            <i data-lucide="eye" class="w-4 h-4"></i>
                        </button>
                    </div>
                    <p class="text-[11px] text-slate-400 mt-1">Kaydedildiğinde yeni şifre tek yönlü scrypt hash ile kilitlenir.</p>
                </div>
                <div class="flex gap-2 pt-1">
                    <button type="button" onclick="closeResetPasswordModal()" class="w-1/3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2 rounded-xl transition">İptal</button>
                    <button type="submit" id="btn-reset-pass-save" class="w-2/3 bg-amber-600 hover:bg-amber-700 text-white font-bold py-2 rounded-xl transition shadow">Şifreyi Güncelle</button>
                </div>
            </form>
        </div>
    </div>
`;

const MODAL_TEDARIK = `
    <div id="modal-tedarik" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 hidden">
        <div class="bg-white rounded-3xl max-w-xl w-full p-5 md:p-6 shadow-2xl space-y-3 border border-slate-200 max-h-[90vh] flex flex-col">
            <div class="flex items-center justify-between border-b pb-2.5">
                <h4 class="font-bold text-sm text-slate-800 flex items-center gap-2">
                    <i data-lucide="package-plus" class="w-4 h-4 text-rose-600"></i>
                    Merkez Tedarik İsteği Oluştur (Çoklu Beden)
                </h4>
                <button onclick="closeTedarikModal()" class="text-slate-400 hover:text-slate-600"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <form onsubmit="handleTedarikGonder(event)" class="space-y-3 text-xs flex-1 flex flex-col min-h-0">
                <div>
                    <label class="block font-semibold text-slate-600 mb-1">Ana Ürün Kodu / Adı</label>
                    <select id="tedarik-ana-urun-select" onchange="onTedarikUrunDegisti()" class="w-full font-mono border rounded-xl px-3 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-rose-500">
                        <option value="">-- Ana Ürün Seçiniz --</option>
                    </select>
                </div>

                <div class="flex-1 min-h-0 flex flex-col space-y-1.5">
                    <div class="flex items-center justify-between">
                        <span class="font-bold text-slate-700">Talep Edilecek Bedenler & Adetler</span>
                        <div class="flex gap-2">
                            <button type="button" onclick="toggleTedarikTumBedenler(true)" class="text-[11px] font-bold text-rose-600 hover:underline">Tümünü Seç</button>
                            <button type="button" onclick="toggleTedarikTumBedenler(false)" class="text-[11px] font-semibold text-slate-500 hover:underline">Temizle</button>
                        </div>
                    </div>
                    <div class="overflow-y-auto terminal-scroll max-h-52 border border-slate-200 rounded-xl">
                        <table class="w-full text-left text-xs">
                            <thead class="bg-slate-50 text-slate-600 border-b sticky top-0">
                                <tr>
                                    <th class="p-2 w-10 text-center">Seç</th>
                                    <th class="p-2">Beden</th>
                                    <th class="p-2">Raf</th>
                                    <th class="p-2">Mevcut / Kritik</th>
                                    <th class="p-2 w-28">İstenen Adet</th>
                                </tr>
                            </thead>
                            <tbody id="tedarik-beden-tablo-body" class="divide-y divide-slate-100"></tbody>
                        </table>
                    </div>
                </div>

                <div>
                    <label class="block font-semibold text-slate-600 mb-1">Talep Açıklaması / Not</label>
                    <input type="text" id="tedarik-not" placeholder="Örn: Kritik stok altına düştü, acil tedarik" class="w-full border rounded-xl px-3 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-rose-500">
                </div>
                <div class="flex gap-2 pt-1">
                    <button type="button" onclick="closeTedarikModal()" class="w-1/3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 rounded-xl transition">İptal</button>
                    <button type="submit" class="w-2/3 bg-rose-600 hover:bg-rose-700 text-white font-bold py-2.5 rounded-xl transition shadow">Seçili Bedenler İçin Tedarik Talebi Gönder</button>
                </div>
            </form>
        </div>
    </div>
`;

const MODAL_GIRIS_UYUSMAZLIK = `
    <div id="modal-giris-uyusmazlik" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 hidden">
        <div class="bg-white rounded-3xl max-w-lg w-full p-5 md:p-6 shadow-2xl space-y-3 border-2 border-rose-300 max-h-[90vh] overflow-y-auto terminal-scroll">
            <div class="flex items-center justify-between border-b pb-2.5">
                <h4 class="font-bold text-sm text-rose-800 flex items-center gap-2">
                    <i data-lucide="file-warning" class="w-4 h-4 text-rose-600"></i>
                    Sevkiyat Uyuşmazlık Tutanağı (Yöneticiye Bildir)
                </h4>
                <button type="button" onclick="closeGirisUyusmazlikModal()" class="text-slate-400 hover:text-slate-600"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <div id="uyusmazlik-emir-ozet" class="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900"></div>
            <form id="form-giris-uyusmazlik" onsubmit="handleGirisUyusmazlikGonder(event)" novalidate class="space-y-3 text-xs">
                <input type="hidden" id="uyusmazlik-emir-id" value="">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Uyuşmazlık Türü <span class="text-rose-500">*</span></label>
                    <select id="uyusmazlik-tur" onchange="onUyusmazlikTurDegisti()" class="w-full border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-rose-500">
                        <option value="EKSIK">Eksik Adet (Emirden az ürün geldi)</option>
                        <option value="FAZLA">Fazla Adet (Emirden çok ürün geldi)</option>
                        <option value="YANLIS_BEDEN">Yanlış Beden Geldi</option>
                        <option value="YANLIS_URUN">Yanlış Ürün / Renk Geldi</option>
                        <option value="HASARLI">Hasarlı / Defolu Ürün Geldi</option>
                        <option value="DIGER">Diğer</option>
                    </select>
                </div>
                <div class="grid grid-cols-2 gap-2">
                    <div>
                        <label class="block font-semibold text-slate-700 mb-1">Fiilen Gelen Adet <span class="text-rose-500">*</span></label>
                        <input type="number" id="uyusmazlik-gelen-adet" min="0" step="1" class="w-full border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-rose-500 font-bold">
                    </div>
                    <div id="uyusmazlik-gelen-beden-box" class="hidden">
                        <label class="block font-semibold text-slate-700 mb-1">Gelen Beden <span class="text-rose-500">*</span></label>
                        <select id="uyusmazlik-gelen-beden" class="w-full border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-rose-500 font-bold"></select>
                    </div>
                </div>
                <div id="uyusmazlik-fark-bilgi" class="text-[11px] font-bold"></div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Tutanak Açıklaması <span class="text-rose-500">*</span></label>
                    <textarea id="uyusmazlik-aciklama" rows="3" maxlength="300" placeholder="Örn: İrsaliyede 20 adet yazıyor, kolide 14 adet çıktı. Koli bandı açılmış." class="w-full border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-rose-500 resize-y"></textarea>
                </div>
                <div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
                    Tutanak yöneticinin <strong>Onay Masasına</strong> düşer. Yönetici emri gelen adede göre güncelleyebilir, iptal edebilir veya eksik için yeniden tedarik isteyebilir. Uyuşmayan ürünü karar gelene kadar stoğa almayınız.
                </div>
                <div class="flex gap-2 pt-1">
                    <button type="button" onclick="closeGirisUyusmazlikModal()" class="w-1/3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 rounded-xl transition">İptal</button>
                    <button type="submit" id="btn-uyusmazlik-gonder" class="w-2/3 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl transition shadow">Tutanağı Yöneticiye Gönder</button>
                </div>
            </form>
        </div>
    </div>
`;

const MODAL_RAF_YERLESTIR = `
    <div id="modal-raf-yerlestir" class="fixed inset-0 bg-slate-900/65 backdrop-blur-sm z-[62] flex items-center justify-center p-4 hidden">
        <div class="bg-white rounded-3xl max-w-lg w-full p-5 md:p-6 shadow-2xl space-y-3 border-2 border-orange-300 max-h-[90vh] overflow-y-auto terminal-scroll">
            <div class="flex items-center justify-between border-b pb-2.5">
                <h4 class="font-bold text-sm text-orange-800 flex items-center gap-2">
                    <i data-lucide="map-pin" class="w-4 h-4 text-orange-600"></i>
                    Boşta Olan Ürünü Rafa Yerleştir
                </h4>
                <button type="button" onclick="closeRafYerlestirModal()" class="text-slate-400 hover:text-slate-600"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <div class="p-2.5 bg-orange-50 border border-orange-200 rounded-xl text-[11px] text-orange-900">
                Raf düzenlemesi nedeniyle boşa çıkarılan ürünleri aşağıdan seçerek uygun bir rafa yerleştirebilirsiniz.
            </div>
            <form id="form-raf-yerlestir" onsubmit="handleBostaUrunYerlestir(event)" class="space-y-3 text-xs">
                <div>
                    <label class="block font-semibold text-slate-600 mb-1">Boşta Olan Ürün (veya Ürün Grubu)</label>
                    <select id="yerlestir-urun-select" required class="w-full font-mono border border-orange-300 rounded-xl px-3 py-2 bg-orange-50/40 outline-none focus:ring-2 focus:ring-orange-500"></select>
                </div>
                <div id="yerlestir-toplu-wrap" class="hidden bg-slate-50 border border-slate-200 p-2.5 rounded-xl">
                    <label class="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                        <input type="checkbox" id="yerlestir-hepsini-tasi" class="rounded text-orange-600">
                        <span id="yerlestir-toplu-label">Boşta olan tüm ürünleri bu rafa birlikte yerleştir</span>
                    </label>
                </div>
                <div>
                    <div class="flex items-center justify-between gap-2 mb-1">
                        <label class="block font-semibold text-slate-600">Yerleştirilecek Mevcut Raf Seçimi</label>
                        <button type="button" onclick="openRafEkleModal('yerlestir-hedef-raf')" class="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-lg transition">+ Raf Ekle</button>
                    </div>
                    <select id="yerlestir-hedef-raf" onchange="checkYerlestirRafDurumu()" required class="w-full font-mono font-bold uppercase border border-orange-300 rounded-xl px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-orange-500">
                        <option value="">-- Mevcut Raflardan Seçiniz --</option>
                    </select>
                    <div id="yerlestir-raf-durum" class="mt-1.5 text-[11px] font-semibold"></div>
                </div>
                <div>
                    <label class="block font-semibold text-slate-500 mb-1 text-[11px]">Önerilen Boş Raflar (Tıklayarak Seçin):</label>
                    <div id="yerlestir-bos-raflar" class="flex flex-wrap gap-1.5"></div>
                </div>
                <div class="flex gap-2 pt-1">
                    <button type="button" onclick="closeRafYerlestirModal()" class="w-2/5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 rounded-xl transition">Şimdilik Boşta Bırak</button>
                    <button type="submit" class="w-3/5 bg-orange-600 hover:bg-orange-700 text-white font-bold py-2.5 rounded-xl transition shadow flex items-center justify-center gap-1.5">
                        <i data-lucide="check" class="w-4 h-4"></i> Rafa Yerleştir & Kaydet
                    </button>
                </div>
            </form>
        </div>
    </div>
`;

const MODAL_RAF_DEGISTIR = `
    <div id="modal-raf-degistir" class="fixed inset-0 bg-slate-900/65 backdrop-blur-sm z-[70] flex items-center justify-center p-4 hidden">
        <div class="bg-white rounded-3xl max-w-lg w-full p-5 md:p-6 shadow-2xl space-y-3 border border-amber-300 max-h-[90vh] overflow-y-auto terminal-scroll">
            <div class="flex items-center justify-between border-b pb-2.5">
                <h4 class="font-bold text-sm text-slate-800 flex items-center gap-2">
                    <i data-lucide="arrow-left-right" class="w-4 h-4 text-amber-600"></i>
                    Mevcut Ürünün Rafını Değiştir
                </h4>
                <button type="button" onclick="closeRafDegistirModal()" class="text-slate-400 hover:text-slate-600"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>

            <div id="degistir-urun-bilgi" class="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs space-y-1"></div>

            <form id="form-raf-degistir" onsubmit="handleHizliRafDegistir(event)" class="space-y-3 text-xs">
                <div>
                    <div class="flex items-center justify-between mb-1.5">
                        <span class="font-bold text-slate-700">Taşınacak Bedenler:</span>
                        <div class="flex gap-2">
                            <button type="button" onclick="toggleRafDegistirBedenler(true)" class="text-[11px] font-bold text-amber-700 hover:underline">Tümünü Seç</button>
                            <button type="button" onclick="toggleRafDegistirBedenler(false)" class="text-[11px] font-semibold text-slate-500 hover:underline">Temizle</button>
                        </div>
                    </div>
                    <div id="degistir-beden-listesi" class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-40 overflow-y-auto terminal-scroll p-2 bg-slate-50 rounded-xl border border-slate-200"></div>
                </div>

                <div>
                    <div class="flex items-center justify-between gap-2 mb-1">
                        <label class="block font-bold text-slate-700">Atanacak Mevcut Raf <span class="text-rose-500">*</span></label>
                        <button type="button" onclick="openRafEkleModal('degistir-hedef-raf')" class="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-lg transition">+ Raf Ekle</button>
                    </div>
                    <select id="degistir-hedef-raf" onchange="checkDegistirRafDurumu()" required class="w-full font-mono font-bold uppercase border border-amber-300 rounded-xl px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-amber-500">
                        <option value="">-- Mevcut Raflardan Seçiniz --</option>
                    </select>
                    <div id="degistir-raf-durum" class="mt-1.5 text-[11px] font-semibold"></div>
                </div>

                <div class="flex gap-2 pt-1">
                    <button type="button" onclick="closeRafDegistirModal()" class="w-1/3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 rounded-xl transition">İptal</button>
                    <button type="submit" id="btn-raf-degistir-kaydet" class="w-2/3 bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 rounded-xl transition shadow flex items-center justify-center gap-1.5">
                        <i data-lucide="check" class="w-4 h-4"></i> Seçilen Rafa Ata & Kaydet
                    </button>
                </div>
            </form>
        </div>
    </div>
`;

const MODAL_RAF_EKLE = `
    <div id="modal-raf-ekle" class="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-[95] flex items-center justify-center p-4 hidden">
        <div class="bg-white rounded-3xl max-w-lg w-full p-5 md:p-6 shadow-2xl space-y-3.5 border-2 border-emerald-300 max-h-[92vh] overflow-y-auto terminal-scroll">
            <div class="flex items-center justify-between border-b pb-2.5">
                <div>
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 uppercase">Depo Kapasite Yönetimi</span>
                    <h4 class="font-bold text-sm text-slate-800 mt-1 flex items-center gap-2">
                        <i data-lucide="plus-circle" class="w-4 h-4 text-emerald-600"></i>
                        Sisteme Yeni Raf Ekle
                    </h4>
                </div>
                <button type="button" onclick="closeRafEkleModal()" class="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>

            <div class="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-[11px] text-slate-700 space-y-1.5">
                <div class="font-bold text-slate-800 flex items-center justify-between">
                    <span>📐 Raf Kodlama Mantığı: <code class="bg-white px-1.5 py-0.5 rounded border text-emerald-700">[BLOK]-[KORİDOR]-[GÖZ]</code></span>
                    <span id="raf-ekle-mevcut-ozet" class="text-[10px] font-bold text-emerald-700">Toplam: 200 Raf</span>
                </div>
                <p class="text-slate-600 leading-relaxed">
                    • <strong>1. Hane (Blok Harfi):</strong> <code>A</code> Kadın, <code>B</code> Erkek, <code>C</code> Çocuk, <code>D</code> Bebek, <code>E, F...</code> Ek Depo Blokları<br>
                    • <strong>2. Hane (Koridor):</strong> Her blokta <code>01</code> - <code>05</code> arası 5 koridor<br>
                    • <strong>3. Hane (Raf Gözü):</strong> Her koridorda <code>01</code> - <code>10</code> arası 10 raf gözü (Başlangıç: 4 &times; 50 = <strong>200 raf</strong>)<br>
                    • Yeni raf eklediğinizde sistem bu kurala sadık kalarak <strong>otomatik sıradaki raf kodunu</strong> üretir.
                </p>
            </div>

            <form id="form-raf-ekle" onsubmit="handleYeniRafEkle(event)" class="space-y-3 text-xs">
                <div>
                    <label for="raf-ekle-blok" class="block font-bold text-slate-700 mb-1">Hangi Bloğa Eklensin?</label>
                    <select id="raf-ekle-blok" onchange="updateRafEkleOnizleme()" class="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500">
                        <option value="AUTO">Otomatik Sıradaki Blok Düzeni (Önerilen: E, F, G... sırasıyla)</option>
                        <option value="A">A Blok (Kadın) — Bloğa ek koridor/raf ekle</option>
                        <option value="B">B Blok (Erkek) — Bloğa ek koridor/raf ekle</option>
                        <option value="C">C Blok (Çocuk) — Bloğa ek koridor/raf ekle</option>
                        <option value="D">D Blok (Bebek) — Bloğa ek koridor/raf ekle</option>
                    </select>
                </div>

                <div>
                    <div class="flex items-center justify-between mb-1">
                        <label for="raf-ekle-adet" class="font-bold text-slate-700">Eklenecek Raf Adedi (1 - 50)</label>
                        <div class="flex gap-1">
                            <button type="button" onclick="setRafEkleAdet(1)" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 font-bold text-[11px] text-slate-700">+1</button>
                            <button type="button" onclick="setRafEkleAdet(5)" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 font-bold text-[11px] text-slate-700">+5</button>
                            <button type="button" onclick="setRafEkleAdet(10)" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 font-bold text-[11px] text-slate-700">+10</button>
                        </div>
                    </div>
                    <input type="number" id="raf-ekle-adet" min="1" max="50" value="1" oninput="updateRafEkleOnizleme()" required class="w-full border border-slate-300 rounded-xl px-3 py-2 font-bold bg-white outline-none focus:ring-2 focus:ring-emerald-500">
                </div>

                <div class="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1">
                    <span class="text-[11px] font-bold text-emerald-900 block">Oluşturulacak Yeni Raf Kodları (Önizleme):</span>
                    <div id="raf-ekle-onizleme" class="flex flex-wrap gap-1.5 pt-0.5"></div>
                </div>

                <div class="flex gap-2 pt-1">
                    <button type="button" onclick="closeRafEkleModal()" class="w-1/3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 rounded-xl transition">İptal</button>
                    <button type="submit" id="btn-raf-ekle-kaydet" class="w-2/3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl transition shadow flex items-center justify-center gap-1.5">
                        <i data-lucide="plus-circle" class="w-4 h-4"></i>
                        <span>Rafı Sisteme Ekle</span>
                    </button>
                </div>
            </form>
        </div>
    </div>
`;

const MODAL_MAGAZA_DEFOLU = `
    <div id="modal-magaza-defolu" class="fixed inset-0 bg-slate-900/65 backdrop-blur-sm z-[80] flex items-center justify-center p-4 hidden">
        <div class="bg-white rounded-3xl max-w-xl w-full p-5 md:p-6 shadow-2xl space-y-3.5 border-2 border-purple-300 max-h-[90vh] flex flex-col">
            <div class="flex items-center justify-between border-b pb-2.5">
                <div>
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-800 uppercase">Mağaza İade Bildirim Formu</span>
                    <h4 class="font-bold text-sm text-slate-800 mt-1 flex items-center gap-2">
                        <i data-lucide="store" class="w-4 h-4 text-purple-700"></i>
                        Mağaza Defolu Ürün & Kusur Bildirimi Oluştur
                    </h4>
                </div>
                <button type="button" onclick="closeMagazaDefoluModal()" class="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <p class="text-[11px] text-slate-600">Mağaza tarafından merkeze gönderilen defolu ürünlerin kusur açıklamasını mağaza ağzından kaydeder; Stok Giriş ekranına bekleyen karantina kabul bildirimi olarak düşer.</p>
            <form id="form-magaza-defolu" onsubmit="handleMagazaDefoluGonder(event)" class="space-y-3 text-xs flex-1 flex flex-col min-h-0">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Gönderen Mağaza <span class="text-rose-500">*</span></label>
                        <select id="magaza-defolu-sube" required class="w-full border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-purple-500">
                            <option value="GODEER Cevahir AVM Mağazası">GODEER Cevahir AVM Mağazası</option>
                            <option value="GODEER Zorlu Center Mağazası">GODEER Zorlu Center Mağazası</option>
                            <option value="GODEER Mall of Istanbul">GODEER Mall of Istanbul</option>
                            <option value="GODEER Denizli Forum Çamlık">GODEER Denizli Forum Çamlık</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Ana Ürün Kodu / Adı <span class="text-rose-500">*</span></label>
                        <select id="magaza-defolu-ana-urun" onchange="renderMagazaDefoluBedenTablosu()" required class="w-full font-mono border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-purple-500">
                            <option value="">-- Ana Ürün Seçiniz --</option>
                        </select>
                    </div>
                </div>

                <div class="flex-1 min-h-0 overflow-y-auto terminal-scroll max-h-44 border border-slate-200 rounded-xl">
                    <table class="w-full text-left text-xs">
                        <thead class="bg-slate-50 text-slate-600 border-b sticky top-0">
                            <tr>
                                <th class="p-2 w-10 text-center">Seç</th>
                                <th class="p-2">Beden</th>
                                <th class="p-2 w-32">Defolu Adet</th>
                            </tr>
                        </thead>
                        <tbody id="magaza-defolu-beden-tbody" class="divide-y divide-slate-100"></tbody>
                    </table>
                </div>

                <div>
                    <label class="block font-bold text-slate-700 mb-1">Mağazanın Yazdığı Kusur Açıklaması <span class="text-rose-500">*</span></label>
                    <textarea id="magaza-defolu-kusur" rows="2" required placeholder="Örn: Müşteri iadesi - Fermuar dişlisi bozuk ve sağ cep dikişi açılmış..." class="w-full border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-purple-500 resize-y"></textarea>
                </div>

                <div class="flex gap-2 pt-1">
                    <button type="button" onclick="closeMagazaDefoluModal()" class="w-1/3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 rounded-xl transition">İptal</button>
                    <button type="submit" id="btn-magaza-defolu-kaydet" class="w-2/3 bg-purple-700 hover:bg-purple-800 text-white font-bold py-2.5 rounded-xl transition shadow">Defolu Bildirimini Depoya İlet</button>
                </div>
            </form>
        </div>
    </div>
`;

const MODAL_KARANTINA_CIKIS_SECIM = `
    <div id="modal-karantina-cikis-secim" class="fixed inset-0 bg-slate-900/65 backdrop-blur-sm z-[82] flex items-center justify-center p-4 hidden">
        <div class="bg-white rounded-3xl max-w-2xl w-full p-5 md:p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col border-2 border-purple-300">
            <div class="flex items-start justify-between gap-3 border-b pb-3">
                <div>
                    <div class="flex items-center gap-2">
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-800 uppercase">Karantina Çıkışı (K Bloğu)</span>
                        <h4 id="karantina-cikis-modal-baslik" class="font-bold text-sm text-slate-800">Karantinadaki Beden & Parti Seçimi</h4>
                    </div>
                    <p id="karantina-cikis-modal-alt" class="text-xs text-slate-500 mt-1 font-mono">--</p>
                </div>
                <button type="button" onclick="closeKarantinaCikisSecimModal()" class="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-2.5 rounded-2xl border border-slate-200 text-xs">
                <div class="flex items-center gap-2">
                    <button type="button" onclick="toggleTumKarantinaCikisModal(true)" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-bold text-slate-700">Tümünü Seç</button>
                    <button type="button" onclick="toggleTumKarantinaCikisModal(false)" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-semibold text-slate-500">Temizle</button>
                </div>
                <span class="text-[11px] text-purple-800 font-semibold">Seçilen kayıtlar yalnızca K-* karantina stoğundan düşülür</span>
            </div>

            <div class="overflow-y-auto terminal-scroll flex-1 border border-slate-200 rounded-2xl">
                <table class="w-full text-left text-xs">
                    <thead class="bg-purple-50 text-purple-950 font-semibold border-b sticky top-0">
                        <tr>
                            <th class="p-2.5 w-10 text-center">Seç</th>
                            <th class="p-2.5">Beden</th>
                            <th class="p-2.5">K-Rafı</th>
                            <th class="p-2.5">Mağaza & Kusur Açıklaması</th>
                            <th class="p-2.5">Karantinada</th>
                            <th class="p-2.5 w-32">Çıkış Adedi</th>
                        </tr>
                    </thead>
                    <tbody id="karantina-cikis-modal-tbody" class="divide-y divide-slate-100"></tbody>
                </table>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t">
                <div id="karantina-cikis-modal-ozet" class="text-xs font-bold text-slate-600">Seçili: 0 Kayıt</div>
                <div class="flex items-center gap-2">
                    <button type="button" onclick="closeKarantinaCikisSecimModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs">İptal</button>
                    <button type="button" onclick="confirmKarantinaCikisSecimModal()" class="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow flex items-center gap-1.5">
                        <i data-lucide="check-circle" class="w-4 h-4"></i>
                        <span>Seçilenleri Çıkış Listesine Ekle</span>
                    </button>
                </div>
            </div>
        </div>
    </div>
`;

const MODAL_OFFLINE_QUEUE = `
    <div id="modal-offline-queue" class="fixed inset-0 bg-slate-900/65 backdrop-blur-sm z-[90] flex items-center justify-center p-4 hidden">
        <div class="bg-white rounded-3xl max-w-2xl w-full p-5 md:p-6 shadow-2xl space-y-4 max-h-[88vh] flex flex-col border-2 border-amber-300">
            <div class="flex items-start justify-between gap-3 border-b pb-3">
                <div>
                    <div class="flex items-center gap-2">
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900 uppercase">Çevrimdışı İşlem Kuyruğu</span>
                        <h4 class="font-bold text-sm text-slate-800">Kuyrukta Bekleyen İşlemler</h4>
                    </div>
                    <p id="offline-modal-subtitle" class="text-xs text-slate-500 mt-1">İnternet kesintisinde yapılan işlemler burada bekletilir ve bağlantı sağlandığında sırayla veritabanına işlenir.</p>
                </div>
                <button type="button" onclick="closeOfflineQueueModal()" class="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>

            <div id="offline-modal-list" class="overflow-y-auto terminal-scroll flex-1 space-y-2 pr-1"></div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t">
                <button type="button" id="btn-offline-modal-clear" onclick="clearOfflineQueue()" class="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs transition">
                    Kuyruğu Temizle
                </button>
                <div class="flex items-center gap-2">
                    <button type="button" onclick="closeOfflineQueueModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs">Kapat</button>
                    <button type="button" id="btn-offline-modal-sync" onclick="flushOfflineQueue(true)" class="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow flex items-center gap-1.5 transition">
                        <i data-lucide="refresh-cw" class="w-4 h-4"></i>
                        <span>Bekleyenleri Şimdi Gönder</span>
                    </button>
                </div>
            </div>
        </div>
    </div>
`;

function buildAppShellForUser(user) {
    const allowedViews = getAllowedViews(user);
    const parts = [SHELL_HEADER];

    if (allowedViews.includes('giris')) parts.push(VIEW_GIRIS);
    if (allowedViews.includes('kontrol')) parts.push(VIEW_KONTROL);
    if (allowedViews.includes('cikis')) parts.push(VIEW_CIKIS);
    if (allowedViews.includes('yonetici')) parts.push(buildYoneticiView(user));

    if (canViewKatalog(user)) {
        parts.push(buildNormalKatalog(user));
    }
    parts.push(SHELL_FOOTER_ONLY);
    parts.push(MODAL_OFFLINE_QUEUE);

    // Yalnızca yetkili olunan modalları ekle
    if (canDeleteUrun(user)) parts.push(MODAL_URUN_SIL);
    if (canDeleteRaf(user)) parts.push(MODAL_RAF_SIL);
    if (canGiris(user) || canKontrol(user) || canCikis(user)) parts.push(MODAL_BEDEN_SECIM);
    if (canGiris(user)) {
        parts.push(MODAL_MAGAZA_DEFOLU);
        parts.push(MODAL_GIRIS_UYUSMAZLIK);
    }
    if (canCikis(user)) parts.push(MODAL_KARANTINA_CIKIS_SECIM);
    if (canManagePersonel(user)) {
        parts.push(MODAL_PERSONEL);
        parts.push(MODAL_EDIT_USER);
        parts.push(MODAL_RESET_PASSWORD);
    }
    if (canRequestTedarik(user)) {
        parts.push(MODAL_TEDARIK);
    }
    if (canKontrol(user)) {
        parts.push(MODAL_RAF_YERLESTIR);
        parts.push(MODAL_RAF_DEGISTIR);
    }
    if (canManageRaf(user)) {
        parts.push(MODAL_RAF_EKLE);
    }

    return {
        allowedViews,
        html: parts.join('\n')
    };
}

module.exports = {
    buildAppShellForUser
};
