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

// ==========================================
// 1B. ÇEVRİMDIŞI İŞLEM KUYRUĞU (OFFLINE QUEUE) & OTOMATİK SENKRON
// ==========================================
const OFFLINE_QUEUE_STORAGE_KEY = 'godeer_offline_queue_v1';
let isNetworkOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
let isFlushingOfflineQueue = false;

function loadAllOfflineQueueItems() {
    try {
        const raw = localStorage.getItem(OFFLINE_QUEUE_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function saveAllOfflineQueueItems(list) {
    try {
        localStorage.setItem(OFFLINE_QUEUE_STORAGE_KEY, JSON.stringify(Array.isArray(list) ? list : []));
    } catch (err) {
        console.warn('Çevrimdışı kuyruk kaydedilemedi:', err);
    }
}

function getCurrentUserOfflineQueue() {
    const all = loadAllOfflineQueueItems();
    const uname = String(currentUser?.username || '').trim().toLowerCase();
    if (!uname) return all;
    return all.filter(item => !item.username || String(item.username).toLowerCase() === uname);
}

function createClientRequestId(prefix = 'req') {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return `${prefix}_${crypto.randomUUID()}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function getQueuedOrderKey(path, body) {
    const p = String(path || '');
    const b = body && typeof body === 'object' ? body : {};
    if (p.startsWith('/api/stok')) {
        const op = String(b.operation || '').toLowerCase();
        const emirId = Number(b.emirId);
        if ((op === 'mal_kabul' || op === 'cikis') && Number.isInteger(emirId) && emirId > 0) {
            return { type: op, id: emirId, key: `stok:${op}:${emirId}` };
        }
    }
    if (p.startsWith('/api/karantina')) {
        const op = String(b.operation || '').toLowerCase();
        const bildirimId = Number(b.bildirimId);
        if (op === 'giris' && Number.isInteger(bildirimId) && bildirimId > 0) {
            return { type: 'karantina_giris', id: bildirimId, key: `karantina:giris:${bildirimId}` };
        }
    }
    return null;
}

function getQueuedOrderStatusMap() {
    const map = { mal_kabul: {}, cikis: {}, karantina_giris: {} };
    const queue = getCurrentUserOfflineQueue();
    queue.forEach(item => {
        const meta = getQueuedOrderKey(item.path, item.body);
        if (!meta) return;
        const prev = map[meta.type][meta.id];
        if (item.status === 'conflict') {
            map[meta.type][meta.id] = 'conflict';
        } else if (prev !== 'conflict' && (item.status === 'pending' || item.status === 'syncing')) {
            map[meta.type][meta.id] = item.status;
        }
    });
    return map;
}

function refreshOrderQueueBadges() {
    if (typeof ilkVeriDurumu !== 'undefined' && ilkVeriDurumu === 'hazir') {
        if (typeof renderBekleyenGirisler === 'function') renderBekleyenGirisler();
        if (typeof renderBekleyenCikislar === 'function') renderBekleyenCikislar();
        if (typeof renderBekleyenKarantinaBildirimleri === 'function') renderBekleyenKarantinaBildirimleri();
    }
}

function isNetworkFailureError(err) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
    if (!err) return false;
    if (err.isNetworkError === true || err.code === 'NETWORK_OFFLINE' || err.data?.code === 'NETWORK_OFFLINE') return true;
    if (typeof err.status === 'number' && err.status > 0) {
        if (err.status === 502 || err.status === 503 || err.status === 504) return true;
        const msgWithStatus = String(err.message || '').toLowerCase();
        if (err.status >= 500 && /fetch failed|enotfound|econnrefused|etimedout|eai_again|ağ hatası|internet bağlantısı|network/i.test(msgWithStatus)) {
            return true;
        }
        return false;
    }
    if (err instanceof TypeError || err.name === 'TypeError' || err.name === 'AbortError') return true;
    const msg = String(err.message || err || '').toLowerCase();
    return /failed to fetch|fetch failed|networkerror|load failed|network request failed|err_internet|offline|dns|network|ağ|bağlantı|çevrimdışı|zaman aşımı|timeout|enotfound|econnrefused|etimedout/i.test(msg);
}

function summarizeUrunIdsForQueue(idsOrItems) {
    const list = Array.isArray(idsOrItems) ? idsOrItems : [];
    if (list.length === 0) return '';
    const urunMap = new Map((APP_STATE?.urunler || []).map(u => [Number(u.id), u]));
    const first = list[0];
    const firstId = typeof first === 'object' ? Number(first.urunId || first.id) : Number(first);
    const u = urunMap.get(firstId);
    if (!u) return '';
    const ad = getBaseUrunAdi(u) || u.urun_adi || u.urun_kodu || '';
    return list.length > 1 ? `${ad} vb.` : `${ad} (${u.beden || '-'})`;
}

function describeOfflineOperation(path, method, body) {
    const m = String(method || 'POST').toUpperCase();
    const b = body && typeof body === 'object' ? body : {};
    const p = String(path || '');

    if (p.startsWith('/api/stok')) {
        const op = String(b.operation || '');
        if (op === 'mal_kabul') {
            const items = Array.isArray(b.items) ? b.items : [];
            const toplam = items.reduce((s, i) => s + (Number(i.adet) || 0), 0);
            const urunOzeti = summarizeUrunIdsForQueue(items);
            const emirNot = b.emirId ? `Emir #${b.emirId} • ` : '';
            return {
                label: 'Stok Girişi (Mal Kabul)',
                detail: `${emirNot}${urunOzeti ? urunOzeti + ' • ' : ''}${items.length} beden, ${toplam} adet • Kaynak: ${b.tedarikci || '-'}`
            };
        }
        if (op === 'cikis') {
            const items = Array.isArray(b.items) ? b.items : [];
            const toplam = items.reduce((s, i) => s + (Number(i.adet) || 0), 0);
            const urunOzeti = summarizeUrunIdsForQueue(items);
            const emirNot = b.emirId ? `Emir #${b.emirId} • ` : '';
            return {
                label: 'Stok Çıkışı (Sevkiyat)',
                detail: `${emirNot}${urunOzeti ? urunOzeti + ' • ' : ''}${items.length} beden, ${toplam} adet • Mağaza: ${b.magaza || '-'}`
            };
        }
        if (op === 'transfer') {
            const items = Array.isArray(b.items) ? b.items : [];
            const urunOzeti = summarizeUrunIdsForQueue(items);
            return {
                label: 'Raflar Arası Transfer',
                detail: `${urunOzeti ? urunOzeti + ' • ' : ''}${items.length} beden → ${b.hedefRaf || '-'}`
            };
        }
        if (op === 'bosta_yerlestir') {
            const ids = Array.isArray(b.ids) ? b.ids : [];
            const urunOzeti = summarizeUrunIdsForQueue(ids);
            return {
                label: 'Boşta Ürün Rafa Yerleştirme',
                detail: `${urunOzeti ? urunOzeti + ' • ' : ''}${ids.length} kayıt → ${b.yeniRaf || '-'}`
            };
        }
        if (op === 'sayim') {
            const items = Array.isArray(b.items) ? b.items : [];
            return {
                label: 'Fiziki Sayım Fark Düzeltme',
                detail: `${items.length} beden${b.gerekce ? ' • ' + b.gerekce : ''}`
            };
        }
        return { label: 'Stok Güncelleme', detail: op || 'Veritabanı işlemi' };
    }

    if (p.startsWith('/api/raflar')) {
        if (m === 'POST') {
            return {
                label: 'Yeni Raf Ekleme',
                detail: b.rafKodu ? `Raf: ${b.rafKodu}` : `${Number(b.adet) || 1} adet raf (${b.blok || 'AUTO'})`
            };
        }
        if (m === 'PATCH') {
            return {
                label: 'Raf Boşaltma & Transfer',
                detail: `${b.rafKodu || '-'} → ${b.hedefRaf || '-'}`
            };
        }
        if (m === 'DELETE') {
            return {
                label: 'Raf Silme',
                detail: b.hedefRaf ? `${b.rafKodu || '-'} (Önce → ${b.hedefRaf})` : `Raf: ${b.rafKodu || '-'}`
            };
        }
    }

    if (p.startsWith('/api/urunler')) {
        if (m === 'POST') {
            return {
                label: 'Yeni Ürün Tanımlama',
                detail: `${b.urun_kodu || ''} (${b.beden || '-'}) - ${b.urun_adi || ''} (${Number(b.mevcut_stok) || 0} ad. • ${b.raf_konumu || '-'})`
            };
        }
        if (m === 'PATCH') {
            const u = (APP_STATE?.urunler || []).find(x => Number(x.id) === Number(b.id));
            return {
                label: 'Minimum Stok Güncelleme',
                detail: `${u ? `${getBaseUrunKodu(u)} (${u.beden})` : '#' + b.id} → Min. Stok: ${b.kritik_stok}`
            };
        }
        if (m === 'DELETE') {
            const ids = Array.isArray(b.ids) ? b.ids : [];
            const urunOzeti = summarizeUrunIdsForQueue(ids);
            return {
                label: 'Ürün / Varyant Silme',
                detail: `${urunOzeti ? urunOzeti + ' • ' : ''}${ids.length} kayıt`
            };
        }
    }

    if (p.startsWith('/api/karantina')) {
        const op = String(b.operation || '');
        if (op === 'giris') {
            const items = Array.isArray(b.items) ? b.items : [];
            const toplam = items.reduce((s, i) => s + (Number(i.adet) || 0), 0);
            const bildirimNot = b.bildirimId ? `Bildirim #${b.bildirimId} • ` : '';
            return {
                label: 'Karantina Girişi (K-Rafı)',
                detail: `${bildirimNot}${items.length} beden, ${toplam} adet → ${b.hedefRaf || '-'} (${b.magaza || '-'})`
            };
        }
        if (op === 'cikis') {
            const items = Array.isArray(b.items) ? b.items : [];
            const toplam = items.reduce((s, i) => s + (Number(i.adet) || 0), 0);
            return {
                label: 'Karantina Çıkışı',
                detail: `${items.length} kayıt, ${toplam} adet → ${b.hedef || '-'}`
            };
        }
        if (op === 'magaza_bildirim') {
            return {
                label: 'Mağaza Defolu Bildirimi',
                detail: b.simule ? 'Örnek mağaza defolu bildirimi' : `${b.magaza || 'Mağaza'} defolu ürün bildirimi`
            };
        }
    }

    if (p.startsWith('/api/talepler')) {
        const act = String(b.action || '');
        if (act === 'tedarik') {
            const items = Array.isArray(b.items) ? b.items : [];
            const toplam = items.reduce((s, i) => s + (Number(i.adet) || 0), 0);
            return { label: 'Fabrika Tedarik Talebi', detail: `${items.length} beden, toplam ${toplam} adet` };
        }
        if (act === 'onayla') return { label: 'Talep Onaylama', detail: `Talep #${b.id || '-'}` };
        if (act === 'reddet') return { label: 'Talep Reddetme', detail: `Talep #${b.id || '-'}` };
        if (act === 'iptal_giris_emri') return { label: 'Giriş Emri İptali', detail: `Emir #${b.id || '-'}` };
        if (act === 'giris_uyusmazlik_bildir') return { label: 'Uyuşmazlık Tutanağı Bildirimi', detail: `Emir #${b.emirId || '-'} (${b.tur || '-'})` };
        if (act === 'uyusmazlik_coz') return { label: 'Uyuşmazlık Tutanağı Kararı', detail: `Tutanak #${b.id || '-'}` };
        if (act === 'yetersiz_stok_bildir') return { label: 'Yetersiz Stok Bildirimi', detail: `Talep #${b.talepId || '-'}` };
        if (act === 'yapay_talep') return { label: 'Örnek Talep Oluşturma', detail: 'Simülasyon talebi' };
        return { label: 'Talep Güncelleme', detail: act || `${m} ${p}` };
    }

    if (p.startsWith('/api/personeller')) {
        if (m === 'POST') return { label: 'Yeni Personel Ekleme', detail: `${b.ad || '-'} (${b.rol || '-'})` };
        if (m === 'PUT') return { label: 'Personel Güncelleme', detail: `${b.ad || '#' + (b.id || '-')}` };
        if (m === 'PATCH') return { label: 'Personel Şifre Sıfırlama', detail: `Personel #${b.id || '-'}` };
        if (m === 'DELETE') return { label: 'Personel Silme', detail: `Personel #${b.id || '-'}` };
    }

    return { label: 'Veritabanı İşlemi', detail: `${m} ${p}` };
}

function setConnectionStatus(online) {
    const next = Boolean(online);
    const changed = isNetworkOnline !== next;
    isNetworkOnline = next;
    renderOfflineQueueUI();
    return changed;
}

function enqueueOfflineOperation(path, method, body) {
    const orderMeta = getQueuedOrderKey(path, body);
    if (orderMeta) {
        const myQueue = getCurrentUserOfflineQueue();
        const existing = myQueue.find(q => {
            if (q.status !== 'pending' && q.status !== 'syncing') return false;
            const qMeta = getQueuedOrderKey(q.path, q.body);
            return qMeta && qMeta.key === orderMeta.key;
        });
        if (existing) {
            showToast(
                `BU İŞ EMRİ ZATEN KUYRUKTA: İş Emri #${orderMeta.id} çevrimdışı kuyruğunuzda bekliyor. Mükerrer kayıt eklenmedi.`,
                'warning'
            );
            return { queued: true, offlineQueued: true, duplicateQueued: true, queueItem: existing };
        }
    }

    const desc = describeOfflineOperation(path, method, body);
    const item = {
        id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        username: String(currentUser?.username || '').trim().toLowerCase(),
        userAd: String(currentUser?.ad || 'Personel'),
        path,
        method: String(method || 'POST').toUpperCase(),
        body: body !== undefined ? JSON.parse(JSON.stringify(body)) : undefined,
        label: desc.label,
        detail: desc.detail,
        createdAt: new Date().toISOString(),
        status: 'pending',
        attempts: 0,
        lastError: null,
        conflictCode: null
    };

    const all = loadAllOfflineQueueItems();
    all.push(item);
    saveAllOfflineQueueItems(all);

    setConnectionStatus(false);
    renderOfflineQueueUI();
    refreshOrderQueueBadges();

    showToast(
        `İNTERNET YOK • KUYRUĞA ALINDI: "${item.label}" (${item.detail}). Bağlantı geldiğinde otomatik gönderilecek.`,
        'warning'
    );

    return { queued: true, offlineQueued: true, queueItem: item };
}

function renderOfflineQueueUI() {
    const queue = getCurrentUserOfflineQueue();
    const pendingCount = queue.filter(i => i.status === 'pending' || i.status === 'syncing').length;
    const conflictCount = queue.filter(i => i.status === 'conflict').length;
    const failedCount = queue.filter(i => i.status === 'failed').length;
    const totalCount = queue.length;

    // 1. Üst Header Bağlantı Durumu Rozeti
    const badge = document.getElementById('connection-status-badge');
    const dot = document.getElementById('connection-status-dot');
    const text = document.getElementById('connection-status-text');
    if (badge && dot && text) {
        if (!isNetworkOnline) {
            badge.className = 'text-[10px] bg-rose-500/20 text-rose-200 font-bold px-2 py-0.5 rounded-full border border-rose-400/40 flex items-center gap-1 transition';
            dot.className = 'w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse';
            text.textContent = 'Çevrimdışı Mod';
        } else if (isFlushingOfflineQueue) {
            badge.className = 'text-[10px] bg-blue-500/25 text-blue-200 font-bold px-2 py-0.5 rounded-full border border-blue-400/40 flex items-center gap-1 transition';
            dot.className = 'w-1.5 h-1.5 rounded-full bg-blue-300 animate-ping';
            text.textContent = 'Kuyruk Senkronize Ediliyor...';
        } else if (conflictCount > 0) {
            badge.className = 'text-[10px] bg-rose-500/25 text-rose-100 font-bold px-2 py-0.5 rounded-full border border-rose-400/40 flex items-center gap-1 transition';
            dot.className = 'w-1.5 h-1.5 rounded-full bg-rose-300';
            text.textContent = `${conflictCount} İş Emri Çakışması`;
        } else {
            badge.className = 'text-[10px] bg-emerald-500/20 text-emerald-300 font-semibold px-2 py-0.5 rounded-full border border-emerald-400/30 flex items-center gap-1 transition';
            dot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse';
            text.textContent = 'Güvenli Canlı Senkron';
        }
    }

    // 2. Üst Header Kuyruk Butonu
    const headerBtn = document.getElementById('offline-queue-header-btn');
    const headerCount = document.getElementById('offline-queue-header-count');
    if (headerBtn && headerCount) {
        if (totalCount > 0) {
            headerBtn.classList.remove('hidden');
            headerCount.textContent = String(totalCount);
            if ((failedCount > 0 || conflictCount > 0) && pendingCount === 0) {
                headerBtn.className = 'px-2.5 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 rounded-xl transition border border-rose-400/40 text-xs flex items-center gap-1.5 font-bold';
                headerCount.className = 'bg-rose-500 text-white font-black text-[10px] px-1.5 py-0.5 rounded-full';
            } else {
                headerBtn.className = 'px-2.5 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 rounded-xl transition border border-amber-400/40 text-xs flex items-center gap-1.5 font-bold';
                headerCount.className = 'bg-amber-500 text-slate-950 font-black text-[10px] px-1.5 py-0.5 rounded-full';
            }
        } else {
            headerBtn.classList.add('hidden');
        }
    }

    // 3. Ekran Üstü Kalıcı Bildirim Çubuğu (Kuyrukta Bekleyen İşlemler)
    const banner = document.getElementById('offline-queue-banner');
    const bannerTitle = document.getElementById('offline-banner-title');
    const bannerSub = document.getElementById('offline-banner-subtitle');
    const bannerList = document.getElementById('offline-banner-list');
    const bannerSyncBtn = document.getElementById('btn-offline-banner-sync');

    if (banner && bannerTitle && bannerSub && bannerList) {
        if (!isNetworkOnline || totalCount > 0) {
            banner.classList.remove('hidden');
            if (!isNetworkOnline) {
                banner.className = 'rounded-2xl border-2 border-amber-400 bg-amber-50 p-3.5 shadow-sm space-y-2.5';
                bannerTitle.textContent = totalCount > 0
                    ? `İnternet Bağlantısı Yok — Kuyrukta Bekleyen ${totalCount} İşlem Var`
                    : 'İnternet Bağlantısı Kesildi (Çevrimdışı Mod Aktif)';
                bannerSub.textContent = 'Yapacağınız tüm stok, raf ve veritabanı işlemleri hata vermeden kuyruğa alınır ve internet geldiğinde çakışma kontrolüyle gönderilir.';
            } else if (conflictCount > 0 && pendingCount === 0) {
                banner.className = 'rounded-2xl border-2 border-rose-400 bg-rose-50 p-3.5 shadow-sm space-y-2.5';
                bannerTitle.textContent = `İş Emri Çakışması: ${conflictCount} İşlem Başka Personel Tarafından Tamamlandığı İçin Engellendi`;
                bannerSub.textContent = 'Mükerrer stok hareketi oluşturulmadı. Çakışan kayıtları inceleyip kaldırmak için "Kuyruğu Yönet" butonunu açın.';
            } else if (failedCount > 0 && pendingCount === 0) {
                banner.className = 'rounded-2xl border-2 border-rose-300 bg-rose-50 p-3.5 shadow-sm space-y-2.5';
                bannerTitle.textContent = `Kuyrukta Hata Alan ${failedCount} İşlem İnceleme Bekliyor`;
                bannerSub.textContent = 'Bağlantı mevcut. Hata detayını görmek, tekrar denemek veya silmek için "Kuyruğu Yönet" butonunu açın.';
            } else {
                banner.className = 'rounded-2xl border-2 border-amber-300 bg-amber-50 p-3.5 shadow-sm space-y-2.5';
                bannerTitle.textContent = isFlushingOfflineQueue
                    ? `Kuyrukta Bekleyen ${pendingCount} İşlem Veritabanına Gönderiliyor...`
                    : `Kuyrukta Bekleyen ${totalCount} İşlem Var`;
                bannerSub.textContent = 'Bağlantı algılandığında işlemler yapıldığı sırayla veritabanına otomatik aktarılır.';
            }

            if (bannerSyncBtn) {
                bannerSyncBtn.disabled = isFlushingOfflineQueue || pendingCount === 0;
                bannerSyncBtn.classList.toggle('hidden', totalCount === 0 || (pendingCount === 0 && failedCount === 0));
            }

            if (totalCount === 0) {
                bannerList.innerHTML = '';
                bannerList.classList.add('hidden');
            } else {
                bannerList.classList.remove('hidden');
                bannerList.innerHTML = queue.slice(0, 6).map(item => {
                    const saat = formatTarihSaat(item.createdAt);
                    const badgeHtml = item.status === 'syncing'
                        ? '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">Gönderiliyor...</span>'
                        : item.status === 'conflict'
                            ? '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-600 text-white">⚠️ Çakışma</span>'
                            : item.status === 'failed'
                                ? '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">Hata</span>'
                                : '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-200 text-amber-950">Kuyrukta Bekliyor</span>';
                    return `<div class="bg-white border ${item.status === 'conflict' ? 'border-rose-400' : (item.status === 'failed' ? 'border-rose-200' : 'border-amber-200')} rounded-xl p-2.5 flex flex-col gap-1 shadow-xs">
                        <div class="flex items-center justify-between gap-2">
                            <span class="text-[11px] font-bold text-slate-800 truncate">${escapeHtml(item.label)}</span>
                            ${badgeHtml}
                        </div>
                        <p class="text-[11px] text-slate-600 truncate" title="${escapeHtml(item.detail)}">${escapeHtml(item.detail)}</p>
                        ${item.lastError ? `<p class="text-[10px] text-rose-700 font-semibold truncate" title="${escapeHtml(item.lastError)}">${escapeHtml(item.lastError)}</p>` : ''}
                        <div class="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                            <span class="font-mono">${escapeHtml(saat)}</span>
                            <button type="button" onclick="openOfflineQueueModal()" class="text-amber-700 hover:underline font-semibold">Detay</button>
                        </div>
                    </div>`;
                }).join('') + (queue.length > 6 ? `<div class="sm:col-span-2 lg:col-span-3 text-[11px] font-semibold text-amber-900">+${queue.length - 6} bekleyen işlem daha...</div>` : '');
            }
        } else {
            banner.classList.add('hidden');
        }
    }

    // 4. Kuyruk Yönetim Modalı İçeriği
    const modalList = document.getElementById('offline-modal-list');
    const modalSub = document.getElementById('offline-modal-subtitle');
    const modalSyncBtn = document.getElementById('btn-offline-modal-sync');
    const modalClearBtn = document.getElementById('btn-offline-modal-clear');
    if (modalList) {
        if (modalSub) {
            modalSub.textContent = isNetworkOnline
                ? `Bağlantı durumu: Çevrimiçi • Kuyrukta toplam ${totalCount} işlem (${pendingCount} bekleyen, ${conflictCount} çakışma, ${failedCount} hatalı).`
                : `Bağlantı durumu: Çevrimdışı • Kuyrukta bekleyen ${totalCount} işlem var. İnternet geldiğinde otomatik gönderilecek.`;
        }
        if (modalSyncBtn) modalSyncBtn.disabled = isFlushingOfflineQueue || (pendingCount === 0 && failedCount === 0);
        if (modalClearBtn) modalClearBtn.disabled = isFlushingOfflineQueue || totalCount === 0;

        if (totalCount === 0) {
            modalList.innerHTML = `<div class="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                Kuyrukta bekleyen işlem bulunmuyor. Tüm işlemleriniz veritabanı ile senkron.
            </div>`;
        } else {
            modalList.innerHTML = queue.map((item, idx) => {
                const saat = formatTarihSaat(item.createdAt);
                const statusBadge = item.status === 'syncing'
                    ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">Gönderiliyor...</span>'
                    : item.status === 'conflict'
                        ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-600 text-white">⚠️ Çakışma — Başka Personel Tamamladı</span>'
                        : item.status === 'failed'
                            ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">Sunucu Hatası</span>'
                            : '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">Kuyrukta Bekliyor</span>';
                return `<div class="p-3 rounded-2xl border ${item.status === 'conflict' ? 'border-rose-400 bg-rose-50/70' : (item.status === 'failed' ? 'border-rose-200 bg-rose-50/40' : 'border-slate-200 bg-slate-50/60')} flex flex-wrap items-start justify-between gap-3">
                    <div class="min-w-0 flex-1 space-y-1">
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="text-[10px] font-mono font-bold text-slate-400">#${idx + 1}</span>
                            <span class="text-xs font-bold text-slate-800">${escapeHtml(item.label)}</span>
                            ${statusBadge}
                        </div>
                        <p class="text-xs text-slate-600 break-words">${escapeHtml(item.detail)}</p>
                        <p class="text-[10px] text-slate-400 font-mono">${escapeHtml(saat)} &bull; ${escapeHtml(item.method)} ${escapeHtml(item.path)}</p>
                        ${item.lastError ? `<p class="text-[11px] font-semibold text-rose-800 bg-rose-100/80 px-2 py-1 rounded-lg">${item.status === 'conflict' ? 'Çakışma Nedeni' : 'Hata'}: ${escapeHtml(item.lastError)}</p>` : ''}
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        ${item.status === 'failed' ? `<button type="button" onclick="retryOfflineQueueItem('${escapeJsAttr(item.id)}')" class="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition">Tekrar Dene</button>` : ''}
                        <button type="button" onclick="removeOfflineQueueItem('${escapeJsAttr(item.id)}')" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 text-[11px] font-bold transition">${item.status === 'conflict' ? 'Anlaşıldı / Kuyruktan Kaldır' : 'Sil'}</button>
                    </div>
                </div>`;
            }).join('');
        }
    }

    window.lucide?.createIcons();
}

function openOfflineQueueModal() {
    renderOfflineQueueUI();
    document.getElementById('modal-offline-queue')?.classList.remove('hidden');
}

function closeOfflineQueueModal() {
    document.getElementById('modal-offline-queue')?.classList.add('hidden');
}

function removeOfflineQueueItem(id) {
    const all = loadAllOfflineQueueItems().filter(item => item.id !== id);
    saveAllOfflineQueueItems(all);
    renderOfflineQueueUI();
    refreshOrderQueueBadges();
    showToast('İşlem kuyruktan kaldırıldı.', 'info');
}

async function retryOfflineQueueItem(id) {
    const all = loadAllOfflineQueueItems();
    const target = all.find(item => item.id === id);
    if (!target || target.status === 'conflict') return;
    target.status = 'pending';
    target.lastError = null;
    saveAllOfflineQueueItems(all);
    renderOfflineQueueUI();
    refreshOrderQueueBadges();
    await flushOfflineQueue(true);
}

function clearOfflineQueue() {
    const queue = getCurrentUserOfflineQueue();
    if (queue.length === 0) return;
    if (!window.confirm(`Kuyrukta bekleyen ${queue.length} işlem kalıcı olarak silinecek ve veritabanına gönderilmeyecek. Emin misiniz?`)) return;
    const uname = String(currentUser?.username || '').trim().toLowerCase();
    const remaining = uname
        ? loadAllOfflineQueueItems().filter(item => item.username && String(item.username).toLowerCase() !== uname)
        : [];
    saveAllOfflineQueueItems(remaining);
    renderOfflineQueueUI();
    refreshOrderQueueBadges();
    showToast('Bekleyen işlem kuyruğu temizlendi.', 'info');
}

async function flushOfflineQueue(manual = false) {
    if (!currentUser || isFlushingOfflineQueue) return;

    const myQueue = getCurrentUserOfflineQueue();
    const pendingItems = myQueue.filter(i => i.status === 'pending' || (manual && i.status === 'failed'));
    if (pendingItems.length === 0) {
        if (manual) showToast('Kuyrukta gönderilecek bekleyen işlem bulunmuyor.', 'info');
        return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setConnectionStatus(false);
        if (manual) showToast('İnternet bağlantısı hâlâ yok. Bağlantı geldiğinde işlemler otomatik gönderilecek.', 'warning');
        return;
    }

    isFlushingOfflineQueue = true;
    renderOfflineQueueUI();

    let syncedCount = 0;
    let conflictCount = 0;
    let failedCount = 0;
    let stoppedByNetwork = false;

    try {
        for (const qItem of pendingItems) {
            if (!currentUser) break;

            // Durumu syncing olarak işaretle
            let all = loadAllOfflineQueueItems();
            const live = all.find(x => x.id === qItem.id);
            if (!live) continue;
            live.status = 'syncing';
            live.attempts = (Number(live.attempts) || 0) + 1;
            live.lastError = null;
            saveAllOfflineQueueItems(all);
            renderOfflineQueueUI();
            refreshOrderQueueBadges();

            try {
                await apiFetch(live.path, {
                    method: live.method,
                    body: live.body,
                    skipOfflineQueue: true
                });

                // Başarılı: kuyruktan çıkar
                all = loadAllOfflineQueueItems().filter(x => x.id !== qItem.id);
                saveAllOfflineQueueItems(all);
                syncedCount++;
                setConnectionStatus(true);
            } catch (err) {
                all = loadAllOfflineQueueItems();
                const failedLive = all.find(x => x.id === qItem.id);
                if (isNetworkFailureError(err)) {
                    if (failedLive) failedLive.status = 'pending';
                    saveAllOfflineQueueItems(all);
                    setConnectionStatus(false);
                    stoppedByNetwork = true;
                    break;
                }
                if (err && err.status === 401) {
                    if (failedLive) failedLive.status = 'pending';
                    saveAllOfflineQueueItems(all);
                    break;
                }
                if (err && (err.status === 409 || err.data?.conflict === true)) {
                    if (failedLive) {
                        failedLive.status = 'conflict';
                        failedLive.conflictCode = err.data?.code || 'ORDER_CONFLICT';
                        failedLive.lastError = err.message || 'Bu iş emri başka bir personel tarafından tamamlandı.';
                    }
                    saveAllOfflineQueueItems(all);
                    conflictCount++;
                    continue;
                }
                if (failedLive) {
                    failedLive.status = 'failed';
                    failedLive.lastError = err?.message || 'Sunucu doğrulama hatası';
                }
                saveAllOfflineQueueItems(all);
                failedCount++;
            }
        }
    } finally {
        isFlushingOfflineQueue = false;
        renderOfflineQueueUI();
        refreshOrderQueueBadges();
    }

    if (syncedCount > 0 || conflictCount > 0) {
        await syncFromServer(true);
    }
    if (syncedCount > 0) {
        showToast(`BAĞLANTI SAĞLANDI: Kuyrukta bekleyen ${syncedCount} işlem veritabanına başarıyla aktarıldı.`, 'success');
    }
    if (conflictCount > 0) {
        showToast(
            `İŞ EMRİ ÇAKIŞMASI: Kuyruktaki ${conflictCount} iş emri başka bir personel tarafından tamamlandığı/güncellendiği için engellendi (stok değiştirilmedi). Kuyruk penceresinden kaldırabilirsiniz.`,
            'error'
        );
    }
    if (failedCount > 0) {
        showToast(`Kuyruktaki ${failedCount} işlem sunucu doğrulaması nedeniyle tamamlanamadı. Kuyruk penceresinden inceleyebilirsiniz.`, 'error');
    } else if (stoppedByNetwork && manual) {
        showToast('Sunucuya erişilemedi. İşlemler kuyrukta beklemeye devam ediyor.', 'warning');
    }
}

async function apiFetch(path, { method = 'GET', body = undefined, suppressAuthRedirect = false, skipOfflineQueue = false } = {}) {
    const upperMethod = String(method || 'GET').toUpperCase();
    const isWriteRequest = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(upperMethod);
    const isQueueable = isWriteRequest && !skipOfflineQueue && !String(path || '').startsWith('/api/auth');

    if (isQueueable && typeof navigator !== 'undefined' && navigator.onLine === false) {
        return enqueueOfflineOperation(path, upperMethod, body);
    }

    const headers = {
        'X-Requested-With': 'GODEER-WMS',
        Accept: 'application/json'
    };
    const options = {
        method: upperMethod,
        credentials: 'same-origin',
        cache: 'no-store',
        headers
    };
    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller && isWriteRequest
        ? setTimeout(() => { try { controller.abort(); } catch {} }, 12000)
        : null;
    if (controller) options.signal = controller.signal;

    let res;
    try {
        res = await fetch(path, options);
    } catch (netErr) {
        if (timeoutId) clearTimeout(timeoutId);
        // Tarayıcıda fetch() yalnızca ağ/bağlantı/zaman aşımı hatasında reject olur
        setConnectionStatus(false);
        if (isQueueable) {
            return enqueueOfflineOperation(path, upperMethod, body);
        }
        netErr.isNetworkError = true;
        throw netErr;
    } finally {
        if (timeoutId) clearTimeout(timeoutId);
    }

    let data = {};
    try {
        data = await res.json();
    } catch {
        data = {};
    }

    // Yerel sunucu (localhost) veya üst katman veritabanına internet yokluğundan ulaşamazsa (502/503/504 veya NETWORK_OFFLINE)
    const serverOfflineErr = !res.ok && (
        res.status === 0 ||
        res.status === 502 ||
        res.status === 503 ||
        res.status === 504 ||
        data?.code === 'NETWORK_OFFLINE' ||
        (res.status >= 500 && /fetch failed|enotfound|econnrefused|etimedout|eai_again|ağ hatası|internet bağlantısı yok|network/i.test(String(data?.error || '')))
    );
    if (serverOfflineErr) {
        setConnectionStatus(false);
        if (isQueueable) {
            return enqueueOfflineOperation(path, upperMethod, body);
        }
        const err = new Error(data.error || 'Sunucuya erişilemiyor (internet bağlantısı yok).');
        err.status = res.status;
        err.code = 'NETWORK_OFFLINE';
        err.isNetworkError = true;
        err.data = data;
        throw err;
    }

    if (!isNetworkOnline) {
        setConnectionStatus(true);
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
// 2. BELLEK İÇİ DURUM & 200 RAF KODLAMA MANTIĞI
// ==========================================
const VARSAYILAN_RAF_BLOKLARI = ['A', 'B', 'C', 'D'];
const KARANTINA_BLOK_CLIENT = 'K';
const KORIDOR_PER_BLOK_CLIENT = 5;
const GOZ_PER_KORIDOR_CLIENT = 10;
const RAF_BLOK_ETIKETLERI = {
    A: 'A Blok (Kadın)',
    B: 'B Blok (Erkek)',
    C: 'C Blok (Çocuk)',
    D: 'D Blok (Bebek)',
    K: 'K Blok (Karantina Deposu)'
};

function getBlokEtiketiClient(blok) {
    const b = String(blok || '').trim().toUpperCase();
    if (!b) return 'Depo Bloğu';
    return RAF_BLOK_ETIKETLERI[b] || `${b} Blok (Ek Depo)`;
}

function formatRafKoduClient(blok, koridor, goz) {
    return `${String(blok).trim().toUpperCase()}-${String(Number(koridor)).padStart(2, '0')}-${String(Number(goz)).padStart(2, '0')}`;
}

function parseRafKoduClient(kod) {
    const clean = String(kod || '').trim().toUpperCase();
    const m = clean.match(/^([A-Z]{1,2})-(\d{2,3})-(\d{2,3})$/);
    if (!m) return null;
    return {
        kod: clean,
        blok: m[1],
        koridor: parseInt(m[2], 10),
        goz: parseInt(m[3], 10)
    };
}

function compareRafKoduClient(a, b) {
    const pa = parseRafKoduClient(a);
    const pb = parseRafKoduClient(b);
    if (pa && pb) {
        if (pa.blok.length !== pb.blok.length) return pa.blok.length - pb.blok.length;
        const blkCmp = pa.blok.localeCompare(pb.blok, 'en');
        if (blkCmp !== 0) return blkCmp;
        if (pa.koridor !== pb.koridor) return pa.koridor - pb.koridor;
        return pa.goz - pb.goz;
    }
    if (pa) return -1;
    if (pb) return 1;
    return String(a || '').localeCompare(String(b || ''), 'tr', { numeric: true });
}

function indexToBlokHarfiClient(idx) {
    let n = idx;
    let out = '';
    while (n >= 0) {
        out = String.fromCharCode(65 + (n % 26)) + out;
        n = Math.floor(n / 26) - 1;
    }
    return out;
}

function isKarantinaRafClient(kod) {
    const parsed = parseRafKoduClient(kod);
    if (parsed) return parsed.blok === KARANTINA_BLOK_CLIENT;
    return /^K-/i.test(String(kod || '').trim());
}

function getDefault200ShelvesClient() {
    const list = [];
    for (const blk of VARSAYILAN_RAF_BLOKLARI) {
        for (let k = 1; k <= KORIDOR_PER_BLOK_CLIENT; k++) {
            for (let g = 1; g <= GOZ_PER_KORIDOR_CLIENT; g++) {
                list.push(formatRafKoduClient(blk, k, g));
            }
        }
    }
    return list;
}

function getDefaultKarantinaShelvesClient() {
    const list = [];
    for (let k = 1; k <= KORIDOR_PER_BLOK_CLIENT; k++) {
        for (let g = 1; g <= GOZ_PER_KORIDOR_CLIENT; g++) {
            list.push(formatRafKoduClient(KARANTINA_BLOK_CLIENT, k, g));
        }
    }
    return list;
}

function generateNextShelfCodesClient(existingIterable, { blok = 'AUTO', adet = 1 } = {}) {
    const count = Math.max(1, Math.min(50, Number(adet) || 1));
    const existing = new Set([...(existingIterable || [])].map(s => String(s || '').trim().toUpperCase()).filter(Boolean));
    const added = [];
    const targetBlok = String(blok || 'AUTO').trim().toUpperCase();

    if (targetBlok && targetBlok !== 'AUTO' && /^[A-Z]{1,2}$/.test(targetBlok)) {
        for (let k = 1; k <= 999 && added.length < count; k++) {
            for (let g = 1; g <= GOZ_PER_KORIDOR_CLIENT && added.length < count; g++) {
                const kod = formatRafKoduClient(targetBlok, k, g);
                if (!existing.has(kod)) {
                    existing.add(kod);
                    added.push(kod);
                }
            }
        }
        return added;
    }

    for (let bIdx = 0; bIdx < 702 && added.length < count; bIdx++) {
        const blk = indexToBlokHarfiClient(bIdx);
        if (blk === KARANTINA_BLOK_CLIENT) continue; // K harfi yalnızca Karantina Deposu için ayrılmıştır
        for (let k = 1; k <= KORIDOR_PER_BLOK_CLIENT && added.length < count; k++) {
            for (let g = 1; g <= GOZ_PER_KORIDOR_CLIENT && added.length < count; g++) {
                const kod = formatRafKoduClient(blk, k, g);
                if (!existing.has(kod)) {
                    existing.add(kod);
                    added.push(kod);
                }
            }
        }
    }
    return added;
}

function normalizeRafListesi(raflar, urunler = []) {
    const base = Array.isArray(raflar) && raflar.length > 0 ? raflar : getDefault200ShelvesClient();
    const set = new Set(
        base
            .map(r => String(r || '').trim().toUpperCase())
            .filter(r => r && r !== 'BOŞTA' && !isKarantinaRafClient(r))
    );
    for (const u of urunler || []) {
        const rk = String(u?.raf_konumu || '').trim().toUpperCase();
        if (rk && rk !== 'BOŞTA' && !isKarantinaRafClient(rk)) set.add(rk);
    }
    return [...set].sort(compareRafKoduClient);
}

function normalizeKarantinaRafListesi(karantinaRaflari, karantinaKayitlari = []) {
    const base = Array.isArray(karantinaRaflari) && karantinaRaflari.length > 0
        ? karantinaRaflari
        : getDefaultKarantinaShelvesClient();
    const set = new Set(
        base
            .map(r => String(r || '').trim().toUpperCase())
            .filter(r => r && isKarantinaRafClient(r))
    );
    for (const k of karantinaKayitlari || []) {
        if (!k || k.durum !== 'KARANTINADA' || (Number(k.miktar) || 0) <= 0) continue;
        const rk = String(k.karantina_rafi || '').trim().toUpperCase();
        if (rk && isKarantinaRafClient(rk)) set.add(rk);
    }
    return [...set].sort(compareRafKoduClient);
}

function getTumRaflar() {
    return Array.isArray(APP_STATE.raflar) && APP_STATE.raflar.length > 0
        ? APP_STATE.raflar
        : getDefault200ShelvesClient();
}

function getKarantinaRaflari() {
    return Array.isArray(APP_STATE.karantinaRaflari) && APP_STATE.karantinaRaflari.length > 0
        ? APP_STATE.karantinaRaflari
        : getDefaultKarantinaShelvesClient();
}

function getRafDolulukHaritasi() {
    const map = new Map();
    (APP_STATE.urunler || []).forEach(u => {
        const rk = String(u.raf_konumu || '').trim().toUpperCase();
        if (!rk || rk === 'BOŞTA' || isKarantinaRafClient(rk)) return;
        if (!map.has(rk)) map.set(rk, []);
        map.get(rk).push(u);
    });
    return map;
}

function getKarantinaRafDolulukHaritasi() {
    const map = new Map();
    (APP_STATE.karantinaKayitlari || []).forEach(k => {
        if (k.durum !== 'KARANTINADA' || (Number(k.miktar) || 0) <= 0) return;
        const rk = String(k.karantina_rafi || '').trim().toUpperCase();
        if (!rk || !isKarantinaRafClient(rk)) return;
        if (!map.has(rk)) map.set(rk, []);
        map.get(rk).push(k);
    });
    return map;
}

function createEmptyState() {
    return {
        urunler: [],
        raflar: getDefault200ShelvesClient(),
        karantinaRaflari: getDefaultKarantinaShelvesClient(),
        karantinaKayitlari: [],
        karantinaBildirimleri: [],
        personeller: [],
        girisHareketleri: [],
        cikisHareketleri: [],
        karantinaGirisHareketleri: [],
        karantinaCikisHareketleri: [],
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
let aktifKarantinaKategoriFiltre = 'hepsi';
let aktifGirisTab = 'normal';
let aktifCikisTab = 'normal';
let isSyncing = false;
let syncTimerHandle = null;
let ilkVeriDurumu = 'yukleniyor'; // 'yukleniyor' | 'hazir' | 'hata'

function getTableLoadingRowHtml(colspan) {
    return `<tr><td colspan="${colspan}" class="p-6 text-center text-xs text-slate-400 italic">Yükleniyor…</td></tr>`;
}

function getTableErrorRowHtml(colspan) {
    return `<tr><td colspan="${colspan}" class="p-6 text-center">
        <div class="inline-flex flex-col sm:flex-row items-center gap-2.5 text-rose-700 bg-rose-50 border border-rose-200 px-4 py-3 rounded-xl text-xs">
            <span class="font-semibold">Veriler alınamadı. İnternet bağlantınızı kontrol edin.</span>
            <button type="button" onclick="retryInitialSync()" class="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm transition">Tekrar Dene</button>
        </div>
    </td></tr>`;
}

function getBlockLoadingHtml(extraClass = '') {
    return `<div class="${extraClass ? `${extraClass} ` : ''}p-4 text-center text-xs text-slate-400 italic bg-slate-50/80 rounded-xl border border-slate-200/70">Yükleniyor…</div>`;
}

function getBlockErrorHtml(extraClass = '') {
    return `<div class="${extraClass ? `${extraClass} ` : ''}p-4 text-center bg-rose-50 border border-rose-200 rounded-xl">
        <div class="inline-flex flex-col sm:flex-row items-center gap-2.5 text-rose-700 text-xs">
            <span class="font-semibold">Veriler alınamadı. İnternet bağlantınızı kontrol edin.</span>
            <button type="button" onclick="retryInitialSync()" class="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm transition">Tekrar Dene</button>
        </div>
    </div>`;
}

function updateInitialSyncBanner() {
    const banner = document.getElementById('initial-sync-error-banner');
    if (!banner) return;
    banner.classList.toggle('hidden', ilkVeriDurumu !== 'hata');
}

function retryInitialSync() {
    if (!currentUser || isSyncing) return;
    if (ilkVeriDurumu !== 'hazir') {
        ilkVeriDurumu = 'yukleniyor';
        refreshAllUI(true);
    }
    syncFromServer(true);
}

let girisSepeti = [];
let cikisSepeti = [];
let karantinaGirisSepeti = [];
let karantinaCikisSepeti = [];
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
        APP_STATE.raflar = normalizeRafListesi(res.raflar, APP_STATE.urunler);
        APP_STATE.karantinaKayitlari = Array.isArray(res.karantinaKayitlari) ? res.karantinaKayitlari : [];
        APP_STATE.karantinaRaflari = normalizeKarantinaRafListesi(res.karantinaRaflari, APP_STATE.karantinaKayitlari);
        APP_STATE.karantinaBildirimleri = Array.isArray(res.karantinaBildirimleri) ? res.karantinaBildirimleri : [];
        APP_STATE.personeller = Array.isArray(res.personeller) ? res.personeller : [];

        const urunMap = new Map(APP_STATE.urunler.map(u => [u.id, u]));
        const girisler = [];
        const cikislar = [];
        const karantinaGirisler = [];
        const karantinaCikislar = [];
        const sayimlar = [];
        const transferler = [];

        (res.hareketler || []).forEach(h => {
            const u = urunMap.get(Number(h.urun_id));
            const kod = u ? getBaseUrunKodu(u) : (h.urun_kodu ? getBaseUrunKodu({ urun_kodu: h.urun_kodu, beden: h.beden }) : `#${h.urun_id || '-'}`);
            const ad = u
                ? formatUrunAdiWithBeden(u)
                : (h.urun_adi ? formatUrunAdiWithBeden({ urun_adi: h.urun_adi, beden: h.beden }) : 'Ürün');
            const zaman = formatTarihSaat(h.created_at || new Date());

            if (h.islem_turu === 'GIRIS') {
                girisler.push({
                    saat: zaman,
                    ts: h.created_at ? new Date(h.created_at).getTime() : 0,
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
                    ts: h.created_at ? new Date(h.created_at).getTime() : 0,
                    urunKodu: kod,
                    urunAdi: ad,
                    miktar: Number(h.miktar) || 0,
                    raf: h.hedef_raf || '-',
                    magaza: h.hedef_magaza || '-',
                    personel: h.personel || 'Sistem'
                });
            } else if (h.islem_turu === 'KARANTINA_GIRIS') {
                karantinaGirisler.push({
                    saat: zaman,
                    ts: h.created_at ? new Date(h.created_at).getTime() : 0,
                    urunKodu: kod,
                    urunAdi: ad,
                    miktar: Number(h.miktar) || 0,
                    raf: h.hedef_raf || '-',
                    magaza: h.kaynak_tedarikci || '-',
                    aciklama: h.aciklama || '-',
                    personel: h.personel || 'Sistem'
                });
            } else if (h.islem_turu === 'KARANTINA_CIKIS') {
                karantinaCikislar.push({
                    saat: zaman,
                    ts: h.created_at ? new Date(h.created_at).getTime() : 0,
                    urunKodu: kod,
                    urunAdi: ad,
                    miktar: Number(h.miktar) || 0,
                    raf: h.hedef_raf || '-',
                    magaza: h.kaynak_tedarikci || '-',
                    hedef: h.hedef_magaza || '-',
                    aciklama: h.aciklama || '-',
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
        APP_STATE.karantinaGirisHareketleri = karantinaGirisler;
        APP_STATE.karantinaCikisHareketleri = karantinaCikislar;
        APP_STATE.sayimHareketleri = sayimlar;
        APP_STATE.transferHareketleri = transferler;

        APP_STATE.onayTalepleri = (res.onayTalepleri || [])
            .filter(
                t =>
                    t.tip !== 'RAF_TANIMI' &&
                    t.tip !== 'RAF_SILINDI' &&
                    t.tip !== 'KARANTINA_KAYDI' &&
                    t.tip !== 'MAGAZA_DEFOLU_IADE' &&
                    !isLegacyOrOrphanTalepClient(t)
            )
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

        if (currentUser) {
            ilkVeriDurumu = 'hazir';
            refreshAllUI(!forceRender ? true : true);
            renderOfflineQueueUI();
        }
    } catch (e) {
        if (isNetworkFailureError(e)) {
            setConnectionStatus(false);
        } else if (e.status !== 401) {
            console.warn('Canlı senkronizasyon hatası:', e.message || e);
        }
        if (currentUser && e.status !== 401 && ilkVeriDurumu !== 'hazir') {
            ilkVeriDurumu = 'hata';
            refreshAllUI(true);
        }
    } finally {
        isSyncing = false;
    }
}

function startAuthenticatedPolling() {
    stopAuthenticatedPolling();
    syncTimerHandle = setInterval(() => {
        if (!currentUser || document.hidden) return;
        const hasPending = getCurrentUserOfflineQueue().some(i => i.status === 'pending');
        if (hasPending && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
            flushOfflineQueue(false);
        }
        syncFromServer(false);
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

    window.addEventListener('online', () => {
        setConnectionStatus(true);
        if (currentUser) {
            flushOfflineQueue(false);
            syncFromServer(true);
        }
    });
    window.addEventListener('offline', () => {
        setConnectionStatus(false);
        if (currentUser) {
            showToast('İnternet bağlantısı kesildi. Yapacağınız işlemler kuyruğa alınacaktır.', 'warning');
        }
    });
    window.addEventListener('focus', () => {
        if (currentUser && !document.hidden) {
            flushOfflineQueue(false);
            syncFromServer(true);
        }
    });
    document.addEventListener('visibilitychange', () => {
        if (currentUser && !document.hidden) {
            flushOfflineQueue(false);
            syncFromServer(true);
        }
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
    ilkVeriDurumu = 'yukleniyor';
    APP_STATE = createEmptyState();
    girisSepeti = [];
    cikisSepeti = [];
    karantinaGirisSepeti = [];
    karantinaCikisSepeti = [];
    transferSecimi = [];
    sayimSecimi = [];
    aktifKategoriFiltre = 'hepsi';
    aktifKarantinaKategoriFiltre = 'hepsi';
    aktifGirisTab = 'normal';
    aktifCikisTab = 'normal';
    window.clearUrunSelectGuard?.();

    const root = document.getElementById('protected-app-root');
    if (root) root.innerHTML = '';

    const yuModal = document.getElementById('yu-modal');
    if (yuModal) yuModal.remove();
    window.closeGlobalRafPopover?.();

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
    ilkVeriDurumu = 'yukleniyor';
    startAppWithUser(currentUser);
    await syncFromServer(true);
    startAuthenticatedPolling();
    initYapayTalepSimulasyonu();
}

function resetAllUserSessionUI() {
    window.clearUrunSelectGuard?.();

    girisSepeti = [];
    cikisSepeti = [];
    karantinaGirisSepeti = [];
    karantinaCikisSepeti = [];
    transferSecimi = [];
    sayimSecimi = [];
    aktifKarantinaKategoriFiltre = 'hepsi';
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
    const karKatArama = document.getElementById('karantina-katalog-arama-input');
    if (karKatArama) karKatArama.value = '';
    const karKatMagaza = document.getElementById('karantina-katalog-magaza-filtre');
    if (karKatMagaza) karKatMagaza.value = '';
    const karKatGecmis = document.getElementById('karantina-katalog-gecmis-filtre');
    if (karKatGecmis) karKatGecmis.checked = false;
    document.querySelectorAll('.kat-btn').forEach(b => {
        if (b.dataset.kat === 'hepsi') {
            b.classList.add('bg-white', 'shadow-sm', 'text-slate-800');
            b.classList.remove('text-slate-600');
        } else {
            b.classList.remove('bg-white', 'shadow-sm', 'text-slate-800');
            b.classList.add('text-slate-600');
        }
    });
    document.querySelectorAll('.karantina-kat-btn').forEach(b => {
        if (b.dataset.kkat === 'hepsi') {
            b.classList.add('bg-white', 'shadow-sm', 'text-purple-950');
            b.classList.remove('text-slate-600');
        } else {
            b.classList.remove('bg-white', 'shadow-sm', 'text-purple-950');
            b.classList.add('text-slate-600');
        }
    });

    [
        'giris-log-arama', 'giris-log-tarih', 'giris-log-depo', 'raf-filtre-input', 'raf-blok-filtre', 'min-stok-arama-input',
        'giris-kaynak-tedarikci', 'transfer-hedef-raf', 'yerlestir-hedef-raf', 'degistir-hedef-raf', 'sayim-aciklama',
        'giris-urun-select', 'transfer-urun-select', 'sayim-urun-select', 'cikis-urun-select', 'tedarik-ana-urun-select',
        'karantina-giris-urun-select', 'karantina-giris-raf', 'karantina-giris-kusur', 'karantina-giris-bildirim-id',
        'giris-secili-emir-id', 'cikis-secili-emir-id', 'cikis-secili-emir-miktar',
        'karantina-giris-log-arama', 'karantina-giris-log-tarih', 'karantina-cikis-urun-select', 'karantina-cikis-not',
        'karantina-cikis-log-arama', 'sil-raf-kodu-input', 'sil-raf-hizli-select', 'sil-transfer-hedef-raf'
    ].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    ['karantina-secili-bildirim-bar', 'giris-secili-emir-bar', 'cikis-secili-emir-bar', 'giris-secili-emir-uyari', 'cikis-secili-emir-uyari', 'karantina-secili-bildirim-uyari'].forEach(id => {
        document.getElementById(id)?.classList.add('hidden');
    });
    const rafDurumEl = document.getElementById('raf-durum-filtre');
    if (rafDurumEl) rafDurumEl.value = 'tumu';
    ['transfer-raf-durum', 'yerlestir-raf-durum', 'degistir-raf-durum', 'sil-transfer-raf-durum'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = '';
    });
    ['raf-sadece-bosta-filtre', 'min-stok-kritik-filtre'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.checked = false;
    });

    if (document.getElementById('giris-tab-normal')) {
        switchGirisTab('normal');
    }
    if (document.getElementById('cikis-tab-normal')) {
        switchCikisTab('normal');
    }
    if (document.getElementById('kontrol-tab-transfer')) {
        switchKontrolTab('transfer');
    }

    ['modal-beden-secim', 'modal-urun-sil', 'modal-raf-sil', 'modal-personel', 'modal-edit-user', 'modal-reset-password', 'modal-tedarik', 'modal-raf-yerlestir', 'modal-raf-degistir', 'modal-raf-ekle', 'modal-magaza-defolu', 'modal-karantina-cikis-secim', 'modal-giris-uyusmazlik', 'modal-offline-queue'].forEach(id => {
        document.getElementById(id)?.classList.add('hidden');
    });
    document.getElementById('yu-modal')?.classList.remove('yu-open');
    window.closeGlobalRafPopover?.();

    renderGirisSepeti();
    renderKarantinaGirisSepeti();
    renderCikisSepeti();
    renderKarantinaCikisSepeti();
    renderTransferSecimOzeti();
    renderSayimSecimOzeti();
    window.refreshSearchableUrunDropdowns?.(true);
    window.refreshSearchableRafDropdowns?.(true);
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
    renderOfflineQueueUI();
    if (getCurrentUserOfflineQueue().some(i => i.status === 'pending')) {
        setTimeout(() => flushOfflineQueue(false), 600);
    }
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
    const badgeIds = [
        'nav-badge-giris',
        'nav-badge-cikis',
        'nav-badge-kontrol',
        'nav-badge-yonetici',
        'giris-karantina-tab-rozet',
        'cikis-karantina-tab-rozet'
    ];
    if (ilkVeriDurumu !== 'hazir') {
        badgeIds.forEach(id => {
            document.getElementById(id)?.classList.add('hidden');
        });
        return;
    }

    const fabrikaGirisBekleyen = APP_STATE.onayTalepleri.filter(t => t.tip === 'FABRIKA_TALEBI' && (t.durum === 'ONAYLANDI' || t.durum === 'ILETILDI')).length;
    const magazaDefoluBekleyen = (APP_STATE.karantinaBildirimleri || []).filter(b => b.durum === 'BEKLEMEDE').length;
    const girisBekleyen = fabrikaGirisBekleyen + magazaDefoluBekleyen;
    const cikisBekleyen = APP_STATE.onayTalepleri.filter(t => t.durum === 'ONAYLANDI' && (t.tip === 'MAGAZA_TALEBI' || t.tip === 'FABRIKA_IADE')).length;
    const bostaSayisi = APP_STATE.urunler.filter(u => u.raf_konumu === 'BOŞTA').length;
    const onayBekleyen = APP_STATE.onayTalepleri.filter(t => t.durum === 'BEKLEMEDE' && t.tip !== 'FABRIKA_TALEBI').length;
    const aktifKarantinaAdet = (APP_STATE.karantinaKayitlari || [])
        .filter(k => k.durum === 'KARANTINADA' && (Number(k.miktar) || 0) > 0)
        .reduce((a, k) => a + (Number(k.miktar) || 0), 0);

    const map = {
        'nav-badge-giris': girisBekleyen,
        'nav-badge-cikis': cikisBekleyen,
        'nav-badge-kontrol': bostaSayisi,
        'nav-badge-yonetici': onayBekleyen,
        'giris-karantina-tab-rozet': magazaDefoluBekleyen,
        'cikis-karantina-tab-rozet': aktifKarantinaAdet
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
    if (viewId === 'giris') { renderBekleyenGirisler(); renderBekleyenKarantinaBildirimleri(); }
    if (viewId === 'cikis') { renderBekleyenCikislar(); renderKarantinaCikisDropdown(true); }
    if (viewId === 'kontrol') { renderBostaUrunler(); renderMinStokYonetimi(); }
    window.lucide?.createIcons();
}

function refreshAllUI(preserveSelections = false) {
    updateInitialSyncBanner();
    renderDropdowns(preserveSelections);
    renderKarantinaCikisDropdown(preserveSelections);
    renderRafSeciciler(preserveSelections);
    const aramaVal = document.getElementById('katalog-arama-input')?.value || '';
    if (aramaVal.trim()) searchKatalog();
    else renderKatalog();
    renderKarantinaKatalog();
    renderGirisSepeti();
    renderKarantinaGirisSepeti();
    renderBekleyenGirisler();
    renderBekleyenKarantinaBildirimleri();
    renderCikisSepeti();
    renderKarantinaCikisSepeti();
    renderTransferSecimOzeti();
    renderSayimSecimOzeti();
    renderBostaUrunler();
    renderGirisHareketleri();
    renderKarantinaGirisHareketleri();
    renderCikisHareketleri();
    renderKarantinaCikisHareketleri();
    renderSayimHareketleri();
    renderTransferHareketleri();
    renderRafHaritasi(document.getElementById('raf-filtre-input')?.value || '');
    renderMinStokYonetimi();
    renderOnayTalepleri();
    renderPersoneller();
    renderBekleyenCikislar();
    syncSelectedEmirBanners();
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
        return showToast('YETKİ HATASI: Ürün silme işlemini sadece Yönetici veya Stok Kontrol Personeli yapabilir!', 'error');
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
        const res = await apiFetch('/api/urunler', {
            method: 'DELETE',
            body: { ids: silinecekIds }
        });

        const silSet = new Set(silinecekIds);
        girisSepeti = girisSepeti.filter(i => !silSet.has(i.urunId));
        karantinaGirisSepeti = karantinaGirisSepeti.filter(i => !silSet.has(i.urunId));
        cikisSepeti = cikisSepeti.filter(i => !silSet.has(i.urunId));
        transferSecimi = transferSecimi.filter(i => !silSet.has(i.urunId));
        sayimSecimi = sayimSecimi.filter(i => !silSet.has(i.urunId));

        closeUrunSilModal();
        if (res?.queued) return;
        await syncFromServer(true);
        showToast(`ÜRÜN SİLİNDİ: ${anaKod} (${bedenListesi}) sistemden kalıcı olarak kaldırıldı.`, 'success');
    } catch (err) {
        showToast(`Silme İşlem Hatası: ${err.message || err}`, 'error');
        updateUrunSilBtnState();
    }
}

// ==========================================
// 6B. YÖNETİCİ & STOK KONTROL RAF SİLME MODALI (ÖNCE TRANSFER -> SONRA SİLME)
// ==========================================
let sonBosaltilanRafBilgisi = null;

function populateSilRafSecimListeleri(preserveInput = true) {
    const tumRaflar = getTumRaflar();
    const dolulukMap = getRafDolulukHaritasi();
    const karantinaRaflari = getKarantinaRaflari();
    const karDolulukMap = getKarantinaRafDolulukHaritasi();

    const datalist = document.getElementById('sil-raf-kodu-list');
    if (datalist) {
        const normalOpts = tumRaflar.map(kod => {
            const urunler = dolulukMap.get(kod) || [];
            const toplamAdet = urunler.reduce((a, u) => a + (Number(u.mevcut_stok) || 0), 0);
            const aciklama = urunler.length > 0
                ? `DOLU — ${getBaseUrunKodu(urunler[0])} (${urunler.length} Beden, ${toplamAdet} ad.)`
                : 'BOŞ RAF — Doğrudan Silinebilir';
            return `<option value="${escapeHtml(kod)}">${escapeHtml(aciklama)}</option>`;
        });
        const karOpts = karantinaRaflari.map(kod => {
            const kayitlar = karDolulukMap.get(kod) || [];
            const toplamAdet = kayitlar.reduce((a, k) => a + (Number(k.miktar) || 0), 0);
            const aciklama = kayitlar.length > 0
                ? `KARANTİNA DOLU — ${kayitlar.length} Kayıt (${toplamAdet} ad.)`
                : 'BOŞ K-RAFI — Doğrudan Silinebilir';
            return `<option value="${escapeHtml(kod)}">${escapeHtml(aciklama)}</option>`;
        });
        datalist.innerHTML = [...normalOpts, ...karOpts].join('');
    }

    const hizliSel = document.getElementById('sil-raf-hizli-select');
    if (hizliSel) {
        const prev = preserveInput ? hizliSel.value : '';
        const doluRaflar = tumRaflar.filter(r => dolulukMap.has(r));
        const bosRaflar = tumRaflar.filter(r => !dolulukMap.has(r));

        const doluOptHtml = doluRaflar.map(kod => {
            const urunler = dolulukMap.get(kod) || [];
            const toplamAdet = urunler.reduce((a, u) => a + (Number(u.mevcut_stok) || 0), 0);
            return `<option value="${escapeHtml(kod)}">${escapeHtml(kod)} — DOLU (${escapeHtml(getBaseUrunKodu(urunler[0]))} • ${urunler.length} Beden / ${toplamAdet} ad.)</option>`;
        }).join('');
        const bosOptHtml = bosRaflar.map(kod =>
            `<option value="${escapeHtml(kod)}">${escapeHtml(kod)} — BOŞ RAF</option>`
        ).join('');
        const karOptHtml = karantinaRaflari.map(kod => {
            const kayitlar = karDolulukMap.get(kod) || [];
            const toplamAdet = kayitlar.reduce((a, k) => a + (Number(k.miktar) || 0), 0);
            return `<option value="${escapeHtml(kod)}">${escapeHtml(kod)} — ${kayitlar.length > 0 ? `KARANTİNA DOLU (${toplamAdet} ad.)` : 'BOŞ K-RAFI'}</option>`;
        }).join('');

        hizliSel.innerHTML =
            `<option value="">-- Listeden Raf Seçiniz (${tumRaflar.length} Sağlam + ${karantinaRaflari.length} K-Rafı) --</option>` +
            (doluRaflar.length > 0 ? `<optgroup label="Dolu Depo Rafları (Önce Transfer -> Sonra Silme)">${doluOptHtml}</optgroup>` : '') +
            (bosRaflar.length > 0 ? `<optgroup label="Boş Depo Rafları (Doğrudan Silinebilir)">${bosOptHtml}</optgroup>` : '') +
            (karantinaRaflari.length > 0 ? `<optgroup label="Karantina Deposu Rafları (K Bloğu)">${karOptHtml}</optgroup>` : '');

        if (prev && [...hizliSel.options].some(o => o.value === prev)) {
            hizliSel.value = prev;
        }
    }
}

function syncSilTransferHedefSelect(silinecekRaf = '', preserve = true) {
    const sel = document.getElementById('sil-transfer-hedef-raf');
    if (!sel || sel.tagName !== 'SELECT') return;
    const cleanSil = String(silinecekRaf || '').trim().toUpperCase();
    const isKarantina = isKarantinaRafClient(cleanSil);
    const prev = preserve ? sel.value : '';

    if (isKarantina) {
        const karantinaRaflari = getKarantinaRaflari().filter(k => k !== cleanSil);
        const karDolulukMap = getKarantinaRafDolulukHaritasi();
        sel.innerHTML = '<option value="">-- Hedef K-* Karantina Rafı Seçiniz --</option>' + karantinaRaflari.map(kod => {
            const kayitlar = karDolulukMap.get(kod) || [];
            const toplamAdet = kayitlar.reduce((a, k) => a + (Number(k.miktar) || 0), 0);
            const etiket = kayitlar.length === 0
                ? `${kod} — BOŞ (Karantina Rafı)`
                : `${kod} — KARANTİNADA (${toplamAdet} ad. • ${kayitlar[0].urun_kodu})`;
            return `<option value="${escapeHtml(kod)}">${escapeHtml(etiket)}</option>`;
        }).join('');
    } else {
        const tumRaflar = getTumRaflar().filter(r => r !== cleanSil);
        const dolulukMap = getRafDolulukHaritasi();
        sel.innerHTML = '<option value="">-- Ürünlerin Taşınacağı Hedef Rafı Seçiniz --</option>' + tumRaflar.map(kod => {
            const urunler = dolulukMap.get(kod) || [];
            const etiket = urunler.length === 0
                ? `${kod} — BOŞ`
                : `${kod} — DOLU (${getBaseUrunKodu(urunler[0])})`;
            return `<option value="${escapeHtml(kod)}">${escapeHtml(etiket)}</option>`;
        }).join('');
    }

    if (preserve && prev && prev !== cleanSil && [...sel.options].some(o => o.value === prev)) {
        sel.value = prev;
    } else {
        sel.value = '';
    }
    window.refreshSearchableRafDropdowns?.(false);
}

function updateSilRafAdimGosterge(mod) {
    const adim1 = document.getElementById('sil-raf-adim-1');
    const adim2 = document.getElementById('sil-raf-adim-2');
    if (!adim1 || !adim2) return;

    if (mod === 'transfer_gerekli') {
        adim1.className = 'p-2 rounded-xl border-2 border-amber-400 bg-amber-50 text-amber-900 font-bold flex items-center gap-1.5 shadow-sm';
        adim1.innerHTML = '<span class="w-5 h-5 rounded-full bg-amber-600 text-white flex items-center justify-center text-[10px] font-black shrink-0">1</span><span>Önce Raftaki Ürünleri Transfer Edin</span>';
        adim2.className = 'p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-400 font-bold flex items-center gap-1.5';
        adim2.innerHTML = '<span class="w-5 h-5 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center text-[10px] font-black shrink-0">2</span><span>Ardından Rafı Kalıcı Olarak Silin</span>';
    } else if (mod === 'silmeye_hazir') {
        adim1.className = 'p-2 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 font-bold flex items-center gap-1.5';
        adim1.innerHTML = '<span class="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-black shrink-0">✓</span><span>Raf Boş / Ürün Transferi Tamam</span>';
        adim2.className = 'p-2 rounded-xl border-2 border-rose-400 bg-rose-50 text-rose-900 font-bold flex items-center gap-1.5 shadow-sm';
        adim2.innerHTML = '<span class="w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px] font-black shrink-0">2</span><span>Raf Kalıcı Silmeye Hazır</span>';
    } else {
        adim1.className = 'p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 font-bold flex items-center gap-1.5';
        adim1.innerHTML = '<span class="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-black shrink-0">1</span><span>Doluluk Kontrolü & Ürün Transferi</span>';
        adim2.className = 'p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 font-bold flex items-center gap-1.5';
        adim2.innerHTML = '<span class="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-black shrink-0">2</span><span>Rafın Sistemden Kalıcı Silinmesi</span>';
    }
}

function openRafSilModal(prefillRafKodu = '') {
    const modal = document.getElementById('modal-raf-sil');
    if (!modal) {
        return showToast('YETKİ HATASI: Raf silme işlemini sadece Yönetici veya Stok Kontrol Personeli yapabilir!', 'error');
    }
    window.closeGlobalRafPopover?.();
    sonBosaltilanRafBilgisi = null;

    populateSilRafSecimListeleri(false);

    const cleanPrefill = String(prefillRafKodu || '').trim().toUpperCase();
    const input = document.getElementById('sil-raf-kodu-input');
    const hizliSel = document.getElementById('sil-raf-hizli-select');
    if (input) input.value = cleanPrefill;
    if (hizliSel) {
        hizliSel.value = cleanPrefill && [...hizliSel.options].some(o => o.value === cleanPrefill) ? cleanPrefill : '';
    }

    onSilRafKoduInput();
    modal.classList.remove('hidden');
    window.lucide?.createIcons();
    setTimeout(() => input?.focus(), 50);
}

function closeRafSilModal() {
    window.closeGlobalRafPopover?.();
    document.getElementById('modal-raf-sil')?.classList.add('hidden');
    sonBosaltilanRafBilgisi = null;
}

function onSilRafHizliSelectChange(val) {
    const input = document.getElementById('sil-raf-kodu-input');
    if (input) {
        input.value = String(val || '').trim().toUpperCase();
    }
    sonBosaltilanRafBilgisi = null;
    onSilRafKoduInput();
}

function openSilHedefYeniRafEkle() {
    const raw = (document.getElementById('sil-raf-kodu-input')?.value || '').trim().toUpperCase();
    const forceBlok = isKarantinaRafClient(raw) ? KARANTINA_BLOK_CLIENT : null;
    openRafEkleModal('sil-transfer-hedef-raf', forceBlok);
}

function selectSilOneriBosRaf(hedefKod) {
    const sel = document.getElementById('sil-transfer-hedef-raf');
    if (!sel) return;
    sel.dataset.autoSuggested = '0';
    sel.value = hedefKod;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    sel.dispatchEvent(new Event('input', { bubbles: true }));
    window.refreshSearchableRafDropdowns?.(false);
    checkSilTransferRafDurumu();
}

function getOnerilenBosKarantinaRaflari(adet = 8, haricRaf = '') {
    const karDoluluk = getKarantinaRafDolulukHaritasi();
    return getKarantinaRaflari()
        .filter(k => k !== haricRaf && !karDoluluk.has(k))
        .slice(0, adet);
}

function onSilRafKoduInput() {
    const input = document.getElementById('sil-raf-kodu-input');
    const hizliSel = document.getElementById('sil-raf-hizli-select');
    const preview = document.getElementById('sil-raf-onizleme');
    const transferBox = document.getElementById('sil-raf-transfer-bolumu');
    const btnSil = document.getElementById('btn-raf-sil-onayla');
    if (!input || !preview || !btnSil || !transferBox) return;

    const raw = input.value.trim().toUpperCase().replace(/\s+/g, '');
    if (sonBosaltilanRafBilgisi && sonBosaltilanRafBilgisi.rafKodu !== raw) {
        sonBosaltilanRafBilgisi = null;
    }
    if (hizliSel) {
        hizliSel.value = [...hizliSel.options].some(o => o.value === raw) ? raw : '';
    }

    if (!raw) {
        updateSilRafAdimGosterge('bekliyor');
        transferBox.classList.add('hidden');
        preview.innerHTML = '<p class="text-xs text-slate-400 italic text-center py-4">Silinecek raf kodunu yukarıya yazın veya listeden seçin.</p>';
        btnSil.disabled = true;
        btnSil.innerHTML = '<i data-lucide="trash-2" class="w-4 h-4"></i><span>Rafı Kalıcı Olarak Sil</span>';
        window.lucide?.createIcons();
        return;
    }

    const isKarantina = isKarantinaRafClient(raw);
    const havuz = isKarantina ? getKarantinaRaflari() : getTumRaflar();
    if (!havuz.includes(raw)) {
        updateSilRafAdimGosterge('bekliyor');
        transferBox.classList.add('hidden');
        preview.innerHTML = `
            <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs text-center">
                <strong>"${escapeHtml(raw)}"</strong> kodlu raf sistemde kayıtlı değil. Lütfen mevcut kayıtlı raflardan birini seçiniz.
            </div>
        `;
        btnSil.disabled = true;
        btnSil.innerHTML = '<i data-lucide="trash-2" class="w-4 h-4"></i><span>Rafı Kalıcı Olarak Sil</span>';
        window.lucide?.createIcons();
        return;
    }

    if (havuz.length <= 1) {
        updateSilRafAdimGosterge('bekliyor');
        transferBox.classList.add('hidden');
        preview.innerHTML = `
            <div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs text-center">
                Depoda kalan son raf (<strong>${escapeHtml(raw)}</strong>) silinemez. En az 1 aktif raf bulunmalıdır.
            </div>
        `;
        btnSil.disabled = true;
        return;
    }

    const parsed = parseRafKoduClient(raw);
    const konumAciklama = parsed
        ? `${getBlokEtiketiClient(parsed.blok)} • ${parsed.koridor}. Koridor • ${parsed.goz}. Göz`
        : (isKarantina ? 'Karantina Deposu Rafı' : 'Depo Rafı');

    const raftakiKayitlar = isKarantina
        ? (APP_STATE.karantinaKayitlari || []).filter(
            k => k.durum === 'KARANTINADA' && (Number(k.miktar) || 0) > 0 && String(k.karantina_rafi || '').trim().toUpperCase() === raw
        )
        : (APP_STATE.urunler || []).filter(
            u => String(u.raf_konumu || '').trim().toUpperCase() === raw
        ).sort(compareBeden);

    // DURUM 1: RAF BOŞ -> DOĞRUDAN SİLİNEBİLİR
    if (raftakiKayitlar.length === 0) {
        updateSilRafAdimGosterge('silmeye_hazir');
        transferBox.classList.add('hidden');

        const yeniBosaltildi = sonBosaltilanRafBilgisi && sonBosaltilanRafBilgisi.rafKodu === raw;
        const transferBasariKutusu = yeniBosaltildi
            ? `
                <div class="p-3 rounded-xl bg-emerald-100 border-2 border-emerald-400 text-emerald-950 text-xs flex items-start gap-2">
                    <i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"></i>
                    <div>
                        <strong class="block">1. Adım Tamamlandı — Ürün Transferi Başarılı!</strong>
                        <span>Bu raftaki <strong>${Number(sonBosaltilanRafBilgisi.transferredCount)}</strong> kayıt (toplam <strong>${Number(sonBosaltilanRafBilgisi.toplamAdet)} adet</strong>) <strong>${escapeHtml(sonBosaltilanRafBilgisi.hedefRaf)}</strong> rafına taşındı. Şimdi aşağıdaki butonla <strong>${escapeHtml(raw)}</strong> rafını kalıcı olarak silebilirsiniz.</span>
                    </div>
                </div>
            `
            : '';

        preview.innerHTML = `
            <div class="space-y-2.5">
                ${transferBasariKutusu}
                <div class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <div class="flex items-center gap-2">
                            <span class="font-mono font-black text-emerald-900 text-sm">${escapeHtml(raw)}</span>
                            <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-600 text-white">🟢 BOŞ RAF</span>
                        </div>
                        <p class="font-semibold text-slate-700 text-xs mt-1">${escapeHtml(konumAciklama)}</p>
                    </div>
                    <div class="text-right">
                        <span class="text-[11px] text-slate-500 block">Raftaki Ürün</span>
                        <strong class="text-sm font-black text-emerald-700">0 adet</strong>
                    </div>
                </div>
                <div class="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 text-[11px]">
                    ✓ <strong>${escapeHtml(raw)}</strong> rafında herhangi bir ürün bulunmuyor. Raf doğrudan ve güvenli şekilde sistemden silinebilir.
                </div>
            </div>
        `;

        btnSil.disabled = false;
        btnSil.innerHTML = `<i data-lucide="trash-2" class="w-4 h-4"></i><span>${yeniBosaltildi ? `2. Adım: Boşalan ${escapeHtml(raw)} Rafını Kalıcı Olarak Sil` : `${escapeHtml(raw)} Rafını Kalıcı Olarak Sil`}</span>`;
        window.lucide?.createIcons();
        return;
    }

    // DURUM 2: RAFTA ÜRÜN VAR -> ÖNCE TRANSFER ZORUNLU
    updateSilRafAdimGosterge('transfer_gerekli');
    const toplamStok = isKarantina
        ? raftakiKayitlar.reduce((a, k) => a + (Number(k.miktar) || 0), 0)
        : raftakiKayitlar.reduce((a, u) => a + (Number(u.mevcut_stok) || 0), 0);

    const satirlarHtml = isKarantina
        ? raftakiKayitlar.map(k => `
            <tr class="hover:bg-purple-50/40">
                <td class="p-2 font-mono font-bold text-purple-900">${escapeHtml(k.urun_kodu)}</td>
                <td class="p-2 text-slate-800 font-semibold">${escapeHtml(k.urun_adi)} <span class="text-[10px] text-slate-500">(${escapeHtml(k.kaynak_magaza)})</span></td>
                <td class="p-2 font-black text-slate-800">${escapeHtml(k.beden)}</td>
                <td class="p-2 font-bold text-purple-800">${Number(k.miktar)} ad.</td>
            </tr>
        `).join('')
        : raftakiKayitlar.map(u => `
            <tr class="hover:bg-amber-50/40">
                <td class="p-2 font-mono font-bold text-godeer-blue">${escapeHtml(getBaseUrunKodu(u))}</td>
                <td class="p-2 text-slate-800 font-semibold">${escapeHtml(getBaseUrunAdi(u))}</td>
                <td class="p-2 font-black text-slate-800">${escapeHtml(u.beden)}</td>
                <td class="p-2 font-bold text-slate-700">${Number(u.mevcut_stok)} ad.</td>
            </tr>
        `).join('');

    preview.innerHTML = `
        <div class="space-y-2.5">
            <div class="p-3 rounded-xl bg-amber-50 border-2 border-amber-300 flex flex-wrap items-center justify-between gap-2">
                <div>
                    <div class="flex items-center gap-2">
                        <span class="font-mono font-black text-amber-950 text-sm">${escapeHtml(raw)}</span>
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-600 text-white">${isKarantina ? `KARANTİNA DOLU (${raftakiKayitlar.length} Kayıt)` : `DOLU RAF (${raftakiKayitlar.length} Beden)`}</span>
                    </div>
                    <p class="text-[11px] font-semibold text-amber-900 mt-0.5">${escapeHtml(konumAciklama)}</p>
                </div>
                <div class="text-right">
                    <span class="text-[11px] text-amber-800 block">Taşınacak Toplam Ürün</span>
                    <strong class="text-sm font-black text-amber-950">${toplamStok} adet</strong>
                </div>
            </div>

            <div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-[11px] leading-relaxed">
                <strong>⚠️ Önce Ürün Transferi Zorunlu:</strong> <strong>${escapeHtml(raw)}</strong> rafında mevcut ürünler bulunduğu için raf doğrudan silinemez. Aşağıdan bir hedef raf seçerek önce ürünleri transfer edin, ardından rafı silin.
            </div>

            <div class="border border-slate-200 rounded-xl overflow-hidden bg-white max-h-40 overflow-y-auto terminal-scroll">
                <table class="w-full text-left text-xs">
                    <thead class="bg-slate-100 text-slate-600 border-b sticky top-0">
                        <tr>
                            <th class="p-2">Ürün Kodu</th>
                            <th class="p-2">Ürün Adı</th>
                            <th class="p-2">Beden</th>
                            <th class="p-2">Mevcut Stok</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">${satirlarHtml}</tbody>
                </table>
            </div>
        </div>
    `;

    transferBox.classList.remove('hidden');
    syncSilTransferHedefSelect(raw, true);

    const oneriBox = document.getElementById('sil-oneri-bos-raflar');
    if (oneriBox) {
        const boslar = isKarantina
            ? getOnerilenBosKarantinaRaflari(8, raw)
            : getOnerilenBosRaflar(9, parsed ? parsed.blok : '').filter(r => r !== raw).slice(0, 8);
        oneriBox.innerHTML = boslar.length > 0
            ? boslar.map(r => `
                <button type="button" onclick="selectSilOneriBosRaf('${escapeJsAttr(r)}')" class="px-2 py-1 rounded-lg bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-800 font-mono font-bold text-[11px] shadow-sm transition">
                    ${escapeHtml(r)}
                </button>
            `).join('')
            : '<span class="text-[11px] text-amber-800">Boş raf kalmadı. "+ Yeni Raf Ekle" butonuyla yeni hedef raf açabilirsiniz.</span>';
    }

    checkSilTransferRafDurumu();
    window.lucide?.createIcons();
}

function checkSilTransferRafDurumu() {
    const silRaf = (document.getElementById('sil-raf-kodu-input')?.value || '').trim().toUpperCase();
    const hedefRaf = (document.getElementById('sil-transfer-hedef-raf')?.value || '').trim().toUpperCase();
    const durumEl = document.getElementById('sil-transfer-raf-durum');
    const btnOnceTransfer = document.getElementById('btn-raf-once-transfer');
    const btnSil = document.getElementById('btn-raf-sil-onayla');
    if (!btnSil) return;

    if (!hedefRaf || hedefRaf === silRaf) {
        if (durumEl) durumEl.innerHTML = '<span class="text-amber-800">Lütfen raftaki ürünlerin taşınacağı hedef rafı seçiniz.</span>';
        if (btnOnceTransfer) {
            btnOnceTransfer.disabled = true;
            btnOnceTransfer.innerHTML = '<i data-lucide="arrow-right-circle" class="w-4 h-4"></i><span>1. Adım: Ürünleri Seçili Rafa Transfer Et (Rafı Boşalt)</span>';
        }
        btnSil.disabled = true;
        btnSil.innerHTML = '<i data-lucide="lock" class="w-4 h-4"></i><span>Önce Hedef Transfer Rafı Seçiniz</span>';
        window.lucide?.createIcons();
        return;
    }

    const isKarantina = isKarantinaRafClient(silRaf);
    if (isKarantina) {
        const karDoluluk = getKarantinaRafDolulukHaritasi();
        const hedeftekiler = karDoluluk.get(hedefRaf) || [];
        if (durumEl) {
            durumEl.innerHTML = hedeftekiler.length === 0
                ? `<span class="text-emerald-700">✅ ${escapeHtml(hedefRaf)} karantina rafı şu an BOŞ, güvenle transfer edebilirsiniz.</span>`
                : `<span class="text-purple-800">ℹ️ ${escapeHtml(hedefRaf)} karantina rafında ${hedeftekiler.length} kayıt mevcut; ürünler bu rafa birlikte aktarılır.</span>`;
        }
    } else {
        const raftakiUrunler = APP_STATE.urunler.filter(u => String(u.raf_konumu || '').trim().toUpperCase() === silRaf);
        const tasinanAnaKodlar = new Set(raftakiUrunler.map(u => getBaseUrunKodu(u)));
        const hedeftekiBaskaUrunler = APP_STATE.urunler.filter(
            u => String(u.raf_konumu || '').trim().toUpperCase() === hedefRaf && !tasinanAnaKodlar.has(getBaseUrunKodu(u))
        );
        if (durumEl) {
            if (hedeftekiBaskaUrunler.length === 0) {
                durumEl.innerHTML = `<span class="text-emerald-700">✅ ${escapeHtml(hedefRaf)} rafı BOŞ / uygun. Ürünler güvenle bu rafa transfer edilebilir.</span>`;
            } else {
                const ilk = hedeftekiBaskaUrunler[0];
                durumEl.innerHTML = `<span class="text-amber-700">⚠️ ${escapeHtml(hedefRaf)} rafında şu an başka ürün var (${escapeHtml(getBaseUrunKodu(ilk))} - ${escapeHtml(getBaseUrunAdi(ilk))}). Boş raf seçmeniz önerilir; devam ederseniz hedefteki önceki ürün BOŞTA durumuna alınır.</span>`;
            }
        }
    }

    if (btnOnceTransfer) {
        btnOnceTransfer.disabled = false;
        btnOnceTransfer.innerHTML = `<i data-lucide="arrow-right-circle" class="w-4 h-4"></i><span>1. Adım: Ürünleri ${escapeHtml(hedefRaf)} Rafına Transfer Et</span>`;
    }
    btnSil.disabled = false;
    btnSil.innerHTML = `<i data-lucide="trash-2" class="w-4 h-4"></i><span>Önce ${escapeHtml(hedefRaf)} Rafına Transfer Et &amp; Rafı Sil</span>`;
    window.lucide?.createIcons();
}

async function handleRafBosaltTransfer() {
    const silRaf = (document.getElementById('sil-raf-kodu-input')?.value || '').trim().toUpperCase();
    const hedefRaf = (document.getElementById('sil-transfer-hedef-raf')?.value || '').trim().toUpperCase();
    const btnOnceTransfer = document.getElementById('btn-raf-once-transfer');

    if (!silRaf) return showToast('HATA: Boşaltılacak raf kodunu seçiniz!', 'error');
    if (!hedefRaf || hedefRaf === silRaf) {
        return showToast('HATA: Ürünlerin aktarılacağı geçerli bir hedef raf seçiniz!', 'error');
    }

    let confirmDisplace = false;
    if (!isKarantinaRafClient(silRaf)) {
        const raftakiUrunler = APP_STATE.urunler.filter(u => String(u.raf_konumu || '').trim().toUpperCase() === silRaf);
        const tasinanAnaKodlar = new Set(raftakiUrunler.map(u => getBaseUrunKodu(u)));
        const hedeftekiBaskaUrunler = APP_STATE.urunler.filter(
            u => String(u.raf_konumu || '').trim().toUpperCase() === hedefRaf && !tasinanAnaKodlar.has(getBaseUrunKodu(u))
        );
        if (hedeftekiBaskaUrunler.length > 0) {
            const ilk = hedeftekiBaskaUrunler[0];
            const onay = window.confirm(
                `DİKKAT: ${hedefRaf} hedef rafında şu an ${hedeftekiBaskaUrunler.length} beden başka ürün bulunuyor (${getBaseUrunKodu(ilk)} - ${getBaseUrunAdi(ilk)}).\n\n` +
                `Devam ederseniz ${hedefRaf} rafındaki önceki ürünler "BOŞTA" durumuna çıkarılacaktır. Onaylıyor musunuz?`
            );
            if (!onay) return;
            confirmDisplace = true;
        }
    }

    if (btnOnceTransfer) {
        btnOnceTransfer.disabled = true;
        btnOnceTransfer.textContent = 'Ürünler Transfer Ediliyor...';
    }

    try {
        const res = await apiFetch('/api/raflar', {
            method: 'PATCH',
            body: { rafKodu: silRaf, hedefRaf, confirmDisplace }
        });
        if (res?.queued) {
            closeRafSilModal();
            return;
        }

        sonBosaltilanRafBilgisi = {
            rafKodu: silRaf,
            hedefRaf,
            transferredCount: res.transferredCount || 0,
            toplamAdet: res.toplamAdet || 0
        };

        await syncFromServer(true);
        populateSilRafSecimListeleri(true);
        const input = document.getElementById('sil-raf-kodu-input');
        if (input) input.value = silRaf;
        onSilRafKoduInput();

        showToast(
            `1. ADIM TAMAMLANDI: ${silRaf} rafındaki ${res.transferredCount} kayıt (${res.toplamAdet} ad.) ${hedefRaf} rafına transfer edildi. Şimdi rafı silebilirsiniz.`,
            'success'
        );
    } catch (err) {
        showToast(`Transfer Hatası: ${err.message || err}`, 'error');
        checkSilTransferRafDurumu();
    }
}

async function handleRafSil(event) {
    event.preventDefault();
    const silRaf = (document.getElementById('sil-raf-kodu-input')?.value || '').trim().toUpperCase();
    const hedefRaf = (document.getElementById('sil-transfer-hedef-raf')?.value || '').trim().toUpperCase();
    const btnSil = document.getElementById('btn-raf-sil-onayla');

    if (!silRaf) {
        return showToast('HATA: Silinecek raf kodunu giriniz!', 'error');
    }

    const isKarantina = isKarantinaRafClient(silRaf);
    const havuz = isKarantina ? getKarantinaRaflari() : getTumRaflar();
    if (!havuz.includes(silRaf)) {
        return showToast(`HATA: "${silRaf}" rafı sistemde kayıtlı değil!`, 'error');
    }

    const raftakiKayitlar = isKarantina
        ? (APP_STATE.karantinaKayitlari || []).filter(
            k => k.durum === 'KARANTINADA' && (Number(k.miktar) || 0) > 0 && String(k.karantina_rafi || '').trim().toUpperCase() === silRaf
        )
        : (APP_STATE.urunler || []).filter(
            u => String(u.raf_konumu || '').trim().toUpperCase() === silRaf
        );

    const doluMu = raftakiKayitlar.length > 0;
    if (doluMu && (!hedefRaf || hedefRaf === silRaf)) {
        return showToast(`HATA: ${silRaf} rafında ürün bulunuyor! Önce ürünlerin aktarılacağı hedef rafı seçmelisiniz.`, 'error');
    }

    let confirmDisplace = false;
    if (doluMu && !isKarantina) {
        const tasinanAnaKodlar = new Set(raftakiKayitlar.map(u => getBaseUrunKodu(u)));
        const hedeftekiBaskaUrunler = APP_STATE.urunler.filter(
            u => String(u.raf_konumu || '').trim().toUpperCase() === hedefRaf && !tasinanAnaKodlar.has(getBaseUrunKodu(u))
        );
        if (hedeftekiBaskaUrunler.length > 0) {
            const ilk = hedeftekiBaskaUrunler[0];
            const displaceOnay = window.confirm(
                `DİKKAT: ${hedefRaf} hedef rafında şu an ${hedeftekiBaskaUrunler.length} beden başka ürün bulunuyor (${getBaseUrunKodu(ilk)} - ${getBaseUrunAdi(ilk)}).\n\n` +
                `Devam ederseniz hedefteki önceki ürünler "BOŞTA" durumuna çıkarılacaktır. Onaylıyor musunuz?`
            );
            if (!displaceOnay) return;
            confirmDisplace = true;
        }
    }

    const toplamAdet = doluMu
        ? (isKarantina
            ? raftakiKayitlar.reduce((a, k) => a + (Number(k.miktar) || 0), 0)
            : raftakiKayitlar.reduce((a, u) => a + (Number(u.mevcut_stok) || 0), 0))
        : 0;

    const onayMesaji = doluMu
        ? `ÖNCE TRANSFER & SONRA KALICI RAF SİLME ONAYI:\n\n` +
          `Silinecek Raf: ${silRaf}\n` +
          `1. Adım (Ürün Transferi): ${raftakiKayitlar.length} kayıt (${toplamAdet} adet) -> ${hedefRaf} rafına transfer edilecek.\n` +
          `2. Adım (Raf Silme): Ürünler aktarıldıktan hemen sonra ${silRaf} rafı sistemden kalıcı olarak silinecek.\n\n` +
          `Devam etmek istiyor musunuz?`
        : `KALICI RAF SİLME ONAYI:\n\n` +
          `Silinecek Raf: ${silRaf} (Boş Raf)\n\n` +
          `Bu raf sistemden kalıcı olarak kaldırılacaktır. Devam etmek istiyor musunuz?`;

    if (!window.confirm(onayMesaji)) return;

    if (btnSil) {
        btnSil.disabled = true;
        btnSil.textContent = doluMu ? 'Transfer Ediliyor & Raf Siliniyor...' : 'Raf Siliniyor...';
    }

    try {
        const res = await apiFetch('/api/raflar', {
            method: 'DELETE',
            body: {
                rafKodu: silRaf,
                hedefRaf: doluMu ? hedefRaf : '',
                confirmDisplace
            }
        });
        if (res?.queued) {
            closeRafSilModal();
            return;
        }

        if (Array.isArray(res.raflar)) {
            APP_STATE.raflar = normalizeRafListesi(res.raflar, APP_STATE.urunler);
        }
        if (Array.isArray(res.karantinaRaflari)) {
            APP_STATE.karantinaRaflari = normalizeKarantinaRafListesi(res.karantinaRaflari, APP_STATE.karantinaKayitlari);
        }

        closeRafSilModal();
        await syncFromServer(true);

        if (res.transferredCount > 0) {
            showToast(
                `TRANSFER & RAF SİLME TAMAMLANDI: ${silRaf} rafındaki ${res.transferredCount} kayıt (${res.toplamAdet} ad.) önce ${res.hedefRaf} rafına taşındı, ardından ${silRaf} rafı silindi.`,
                'success'
            );
        } else {
            showToast(`RAF SİLİNDİ: ${silRaf} rafı sistemden kalıcı olarak kaldırıldı.`, 'success');
        }

        if (res.displacedCount > 0) {
            openRafYerlestirModal(res.firstDisplacedKod || null);
        }
    } catch (err) {
        showToast(`Raf Silme Hatası: ${err.message || err}`, 'error');
        onSilRafKoduInput();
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
    },
    karantina_giris: {
        selectId: 'karantina-giris-urun-select',
        badge: 'Karantina Girişi (Defolu Ürün • Stoğa Eklenmez)',
        badgeClass: 'bg-purple-100 text-purple-800',
        kolonBaslik: 'Defolu Adet',
        butonYazi: 'Seçilen Bedenleri Karantina Kabul Listesine Ekle',
        butonClass: 'bg-purple-700 hover:bg-purple-800'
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
        } else if (mode === 'karantina_giris') {
            const ex = karantinaGirisSepeti.find(i => i.urunId === u.id);
            if (ex) { checked = true; val = ex.adet; }
        }

        const stokYetersiz = mode === 'cikis' && u.mevcut_stok <= 0;
        const maxAttr = (mode === 'cikis' || mode === 'transfer') ? `max="${u.mevcut_stok}"` : '';
        const minAttr = (mode === 'sayim' || mode === 'transfer') ? 'min="0"' : 'min="1"';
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
        } else if (mode === 'transfer') {
            if (isNaN(val) || val < 0) {
                hataMesaji = `${u.beden} bedeni için geçerli transfer adedi giriniz (0 veya daha büyük)!`;
                return;
            }
            if (val > u.mevcut_stok) {
                hataMesaji = `${u.beden} bedeni için mevcut stok (${u.mevcut_stok} ad.) aşılamaz!`;
                return;
            }
            secilenler.push({ urunId, adet: val });
        } else {
            if (isNaN(val) || val <= 0) {
                hataMesaji = `${u.beden} bedeni için 0'dan büyük adet giriniz!`;
                return;
            }
            if (mode === 'cikis' && val > u.mevcut_stok) {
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
    } else if (mode === 'karantina_giris') {
        const ayniAnaKodIds = new Set(getVaryantlarByAnaKod(aktifBedenModalAnaKod).map(v => v.id));
        karantinaGirisSepeti = karantinaGirisSepeti.filter(i => !ayniAnaKodIds.has(i.urunId));
        secilenler.forEach(s => {
            const u = APP_STATE.urunler.find(x => x.id === s.urunId);
            if (u) karantinaGirisSepeti.push({ urunId: u.id, adet: s.adet });
        });
        suggestKarantinaRafForAnaKod(aktifBedenModalAnaKod);
        renderKarantinaGirisSepeti();
        showToast(`${secilenler.length} beden Karantina Kabul listesine eklendi (mevcut stoğa eklenmez).`, 'success');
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

function secGirisEmri(emirId) {
    const t = APP_STATE.onayTalepleri.find(x => Number(x.id) === Number(emirId) && x.tip === 'FABRIKA_TALEBI');
    if (!t || (t.durum !== 'ONAYLANDI' && t.durum !== 'ILETILDI')) {
        return showToast('Bu giriş emri artık aktif değil (başka bir personel tamamlamış veya iptal etmiş olabilir).', 'warning');
    }
    const hid = document.getElementById('giris-secili-emir-id');
    const bar = document.getElementById('giris-secili-emir-bar');
    const txt = document.getElementById('giris-secili-emir-text');
    const uyari = document.getElementById('giris-secili-emir-uyari');
    if (hid) hid.value = String(t.id);
    if (txt) txt.textContent = `Aktif İş Emri #${t.id}: ${t.urun} (+${Number(t.miktar)} ad.)`;
    if (uyari) { uyari.textContent = ''; uyari.classList.add('hidden'); }
    if (bar) bar.classList.remove('hidden');
    renderBekleyenGirisler();
    showToast(`İş Emri #${t.id} forma bağlandı. Ürün, beden ve adedi aşağıdan elle girip onaylayabilirsiniz.`, 'info');
}

function temizleSeciliGirisEmri() {
    const hid = document.getElementById('giris-secili-emir-id');
    const uyari = document.getElementById('giris-secili-emir-uyari');
    if (hid) hid.value = '';
    if (uyari) { uyari.textContent = ''; uyari.classList.add('hidden'); }
    document.getElementById('giris-secili-emir-bar')?.classList.add('hidden');
    renderBekleyenGirisler();
}

function secCikisEmri(emirId) {
    const t = APP_STATE.onayTalepleri.find(x => Number(x.id) === Number(emirId) && (x.tip === 'MAGAZA_TALEBI' || x.tip === 'FABRIKA_IADE'));
    if (!t || t.durum !== 'ONAYLANDI') {
        return showToast('Bu sevkiyat emri artık aktif değil (başka bir personel tamamlamış olabilir).', 'warning');
    }
    const anaBaslik = String(t.baslik || '').split(' | ')[0];
    const hid = document.getElementById('cikis-secili-emir-id');
    const hidMiktar = document.getElementById('cikis-secili-emir-miktar');
    const bar = document.getElementById('cikis-secili-emir-bar');
    const txt = document.getElementById('cikis-secili-emir-text');
    const uyari = document.getElementById('cikis-secili-emir-uyari');
    if (hid) hid.value = String(t.id);
    if (hidMiktar) hidMiktar.value = String(Number(t.miktar) || 0);
    if (txt) txt.textContent = `Aktif İş Emri #${t.id}: ${t.urun} (${Number(t.miktar)} ad. • ${anaBaslik})`;
    if (uyari) { uyari.textContent = ''; uyari.classList.add('hidden'); }
    if (bar) bar.classList.remove('hidden');
    renderBekleyenCikislar();
    showToast(`İş Emri #${t.id} forma bağlandı. Ürün, beden, adet ve mağazayı aşağıdan elle girip onaylayabilirsiniz.`, 'info');
}

function temizleSeciliCikisEmri() {
    const hid = document.getElementById('cikis-secili-emir-id');
    const hidMiktar = document.getElementById('cikis-secili-emir-miktar');
    const uyari = document.getElementById('cikis-secili-emir-uyari');
    if (hid) hid.value = '';
    if (hidMiktar) hidMiktar.value = '';
    if (uyari) { uyari.textContent = ''; uyari.classList.add('hidden'); }
    document.getElementById('cikis-secili-emir-bar')?.classList.add('hidden');
    renderBekleyenCikislar();
}

function syncSelectedEmirBanners() {
    if (ilkVeriDurumu !== 'hazir') return;

    const girisEmirId = Number(document.getElementById('giris-secili-emir-id')?.value || 0);
    const girisUyari = document.getElementById('giris-secili-emir-uyari');
    if (girisEmirId > 0 && girisUyari) {
        const emir = APP_STATE.onayTalepleri.find(t => Number(t.id) === girisEmirId && t.tip === 'FABRIKA_TALEBI');
        if (!emir || (emir.durum !== 'ONAYLANDI' && emir.durum !== 'ILETILDI')) {
            girisUyari.textContent = '⚠️ Bu iş emri başka bir personel tarafından tamamlandı veya iptal edildi. Gönderim engellenecektir.';
            girisUyari.classList.remove('hidden');
        } else {
            girisUyari.textContent = '';
            girisUyari.classList.add('hidden');
        }
    }

    const cikisEmirId = Number(document.getElementById('cikis-secili-emir-id')?.value || 0);
    const cikisBeklenenMiktar = Number(document.getElementById('cikis-secili-emir-miktar')?.value || 0);
    const cikisUyari = document.getElementById('cikis-secili-emir-uyari');
    if (cikisEmirId > 0 && cikisUyari) {
        const emir = APP_STATE.onayTalepleri.find(t => Number(t.id) === cikisEmirId && (t.tip === 'MAGAZA_TALEBI' || t.tip === 'FABRIKA_IADE'));
        if (!emir || emir.durum !== 'ONAYLANDI') {
            cikisUyari.textContent = '⚠️ Bu iş emri başka bir personel tarafından tamamlandı veya iptal edildi. Gönderim engellenecektir.';
            cikisUyari.classList.remove('hidden');
        } else if (cikisBeklenenMiktar > 0 && Number(emir.miktar) !== cikisBeklenenMiktar) {
            cikisUyari.textContent = `⚠️ Bu iş emrinde kısmi sevkiyat yapıldı (Güncel kalan: ${Number(emir.miktar)} ad.). Lütfen bağlantıyı yenileyin.`;
            cikisUyari.classList.remove('hidden');
        } else {
            cikisUyari.textContent = '';
            cikisUyari.classList.add('hidden');
        }
    }

    const karantinaBildirimId = Number(document.getElementById('karantina-giris-bildirim-id')?.value || 0);
    const karantinaUyari = document.getElementById('karantina-secili-bildirim-uyari');
    if (karantinaBildirimId > 0 && karantinaUyari) {
        const b = (APP_STATE.karantinaBildirimleri || []).find(x => Number(x.id) === karantinaBildirimId);
        if (!b || b.durum !== 'BEKLEMEDE') {
            karantinaUyari.textContent = '⚠️ Bu mağaza defolu bildirimi başka bir personel tarafından karantinaya alındı. Gönderim engellenecektir.';
            karantinaUyari.classList.remove('hidden');
        } else {
            karantinaUyari.textContent = '';
            karantinaUyari.classList.add('hidden');
        }
    }
}

function findMatchingOpenGirisEmriClient(items) {
    const adaylar = APP_STATE.onayTalepleri
        .filter(t => t.tip === 'FABRIKA_TALEBI' && (t.durum === 'ONAYLANDI' || t.durum === 'ILETILDI'))
        .slice()
        .reverse();
    for (const it of items || []) {
        const matched = adaylar.find(t => {
            const u = findUrunFromTalep(t);
            return u && Number(u.id) === Number(it.urunId) && Number(it.adet) >= (Number(t.miktar) || 0);
        });
        if (matched) return matched;
    }
    return null;
}

function findMatchingOpenCikisEmriClient(items, magaza) {
    const normalizeWords = s => String(s || '').toLocaleLowerCase('tr').split(/[^a-z0-9çğıöşüâîû]+/).filter(w => w.length > 2 && !['godeer', 'mağazası', 'mağaza', 'şube', 'acil', 'sevkiyat', 'sevk', 'talebi', 'talep', 'sipariş', 'siparişi'].includes(w));
    const magWords = new Set(normalizeWords(magaza));
    const emirMagScore = t => {
        const ana = String(t.baslik || '').split(' | ')[0];
        return normalizeWords(ana).filter(w => magWords.has(w)).length;
    };
    const adaylar = APP_STATE.onayTalepleri
        .filter(t => t.durum === 'ONAYLANDI' && (t.tip === 'MAGAZA_TALEBI' || t.tip === 'FABRIKA_IADE'))
        .slice()
        .sort((a, b) => (emirMagScore(b) - emirMagScore(a)) || (Number(a.id) - Number(b.id)));
    for (const it of items || []) {
        const matched = adaylar.find(t => {
            const u = findUrunFromTalep(t);
            if (!u || Number(u.id) !== Number(it.urunId)) return false;
            return emirMagScore(t) > 0 || !String(t.baslik || '').includes('GODEER');
        });
        if (matched) return matched;
    }
    return null;
}

function renderBekleyenGirisler() {
    const listEl = document.getElementById('giris-bekleyen-listesi');
    const tamamlananEl = document.getElementById('giris-tamamlanan-listesi');
    const rozetEl = document.getElementById('giris-bekleyen-rozet');
    const bekleyenSayacEl = document.getElementById('giris-bekleyen-sutun-sayac');
    const tamamlananSayacEl = document.getElementById('giris-tamamlanan-sutun-sayac');
    if (!listEl) return;

    if (ilkVeriDurumu !== 'hazir') {
        if (rozetEl) rozetEl.classList.add('hidden');
        const placeholder = ilkVeriDurumu === 'hata' ? '—' : '…';
        if (bekleyenSayacEl) bekleyenSayacEl.textContent = placeholder;
        if (tamamlananSayacEl) tamamlananSayacEl.textContent = placeholder;
        const blockHtml = ilkVeriDurumu === 'hata' ? getBlockErrorHtml() : getBlockLoadingHtml();
        listEl.innerHTML = blockHtml;
        if (tamamlananEl) tamamlananEl.innerHTML = blockHtml;
        return;
    }

    const tumEmirler = APP_STATE.onayTalepleri.filter(t => t.tip === 'FABRIKA_TALEBI' && !isLegacyOrOrphanTalepClient(t));
    const bekleyen = tumEmirler
        .filter(t => t.durum === 'ONAYLANDI' || t.durum === 'ILETILDI')
        .sort((a, b) => (b.sortTs - a.sortTs) || (b.id - a.id));
    const tumBiten = tumEmirler
        .filter(t => t.durum === 'TAMAMLANDI')
        .sort((a, b) => (b.sortTs - a.sortTs) || (b.id - a.id));
    const biten = tumBiten.slice(0, 15);

    if (rozetEl) {
        if (bekleyen.length > 0) {
            rozetEl.textContent = `${bekleyen.length} Bekleyen`;
            rozetEl.classList.remove('hidden');
        } else {
            rozetEl.classList.add('hidden');
        }
    }
    if (bekleyenSayacEl) bekleyenSayacEl.textContent = bekleyen.length;
    if (tamamlananSayacEl) tamamlananSayacEl.textContent = tumBiten.length;

    const seciliGirisEmirId = Number(document.getElementById('giris-secili-emir-id')?.value || 0);
    const queuedStatusMap = getQueuedOrderStatusMap().mal_kabul || {};

    const kart = (t, bitti) => {
        const u = findUrunFromTalep(t);
        const hedefRaf = u ? u.raf_konumu : 'Belirlenecek';
        const seciliMi = !bitti && seciliGirisEmirId === Number(t.id);
        const queueState = !bitti ? queuedStatusMap[Number(t.id)] : null;
        const queueBadge = queueState === 'conflict'
            ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-600 text-white">⚠️ Kuyruk Çakışması</span>'
            : (queueState === 'pending' || queueState === 'syncing')
                ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-200 text-amber-950">⏳ Kuyruğunuzda</span>'
                : '';
        const tutanaklar = bitti ? [] : getEmirUyusmazlikTutanaklari(t.id);
        const acikTutanak = tutanaklar.find(x => x.durum === 'BEKLEMEDE');
        const sonKarar = !acikTutanak ? tutanaklar.find(x => x.durum === 'TAMAMLANDI') : null;
        let uyusmazlikAlani = '';
        if (!bitti) {
            if (acikTutanak) {
                const p = parseUyusmazlikTutanak(acikTutanak);
                uyusmazlikAlani = `<div class="mt-1.5 pt-1.5 border-t border-rose-200 flex items-center justify-between gap-2">
                    <span class="text-[11px] font-bold text-rose-700">📝 ${escapeHtml(p.tur || 'Uyuşmazlık')} • Gelen: ${Number(acikTutanak.miktar)} ad.${p.gelenBeden ? ` (${escapeHtml(p.gelenBeden)})` : ''}</span>
                    <span class="shrink-0 text-[10px] font-bold px-2 py-1 rounded-lg bg-amber-100 text-amber-800 border border-amber-200">⏳ Tutanak Yöneticide</span>
                </div>`;
            } else if (currentAllowedViews.includes('giris')) {
                const kararTxt = sonKarar ? parseTalepBaslik(sonKarar.baslik) : null;
                uyusmazlikAlani = `<div class="mt-1.5 pt-1.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <span class="text-[10px] ${sonKarar ? 'font-bold text-emerald-700' : 'text-slate-400'} truncate">${sonKarar && kararTxt ? `✔ Yönetici kararı: ${escapeHtml(kararTxt.yapanEtiket)} (${escapeHtml(kararTxt.yapan)})` : 'Gelen mal emirle uyuşmuyor mu?'}</span>
                    <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="${seciliMi ? 'temizleSeciliGirisEmri()' : `secGirisEmri(${Number(t.id)})`}" class="text-[10px] font-bold px-2.5 py-1 rounded-lg ${seciliMi ? 'bg-indigo-700 text-white' : 'bg-indigo-100 hover:bg-indigo-200 text-indigo-900'} shadow-sm transition">${seciliMi ? '✔ Seçili Emir' : '📌 İş Emrini Seç'}</button>
                        <button type="button" onclick="openGirisUyusmazlikModal(${Number(t.id)})" class="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition">⚠️ Uyuşmazlık Bildir</button>
                    </div>
                </div>`;
            }
        }
        return `
        <div class="p-3 bg-white rounded-xl border ${bitti ? 'border-emerald-300' : (seciliMi ? 'border-2 border-indigo-600 bg-indigo-50/40' : (acikTutanak ? 'border-rose-400 bg-rose-50/30' : 'border-indigo-300'))} shadow-sm flex flex-col gap-1 text-xs">
            <div class="flex items-center justify-between gap-1 text-[10px] font-bold ${bitti ? 'text-emerald-800' : 'text-indigo-800'}">
                <span class="truncate" title="${escapeHtml(t.baslik)}">${escapeHtml(t.baslik)}</span>
                <span class="${bitti ? 'bg-emerald-100' : 'bg-indigo-100'} px-1.5 py-0.5 rounded shrink-0">${escapeHtml(t.islemTarihi || t.tarih)}</span>
            </div>
            <h5 class="font-bold text-slate-800">${escapeHtml(t.urun)}</h5>
            <div class="flex items-center justify-between gap-2 pt-0.5">
                <p class="text-slate-600">Giriş Adedi: <strong class="text-emerald-700 font-black">+${Number(t.miktar)} Adet</strong> <span class="text-slate-400 font-mono">(${escapeHtml(hedefRaf)})</span></p>
                <div class="flex items-center gap-1 shrink-0">
                    ${queueBadge}
                    ${!bitti && currentAllowedViews.includes('yonetici') ? `<button type="button" onclick="iptalGirisEmri(${Number(t.id)})" class="font-bold text-[10px] px-2 py-0.5 rounded bg-red-100 text-red-700 hover:bg-red-200">✖ İptal</button>` : ''}
                    <span class="font-bold text-[10px] px-2 py-0.5 rounded ${bitti ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-100 text-indigo-800'}">
                        ${bitti ? '✔ Giriş Tamamlandı' : '⏳ Giriş Bekliyor'}
                    </span>
                </div>
            </div>
            ${uyusmazlikAlani}
        </div>`;
    };

    listEl.innerHTML = bekleyen.length === 0
        ? '<div class="p-3 text-center text-xs text-indigo-800 italic bg-white/80 rounded-xl border border-indigo-200/60">Bekleyen mal kabul iş emri bulunmuyor.</div>'
        : bekleyen.map(t => kart(t, false)).join('');
    if (tamamlananEl) {
        tamamlananEl.innerHTML = biten.length === 0
            ? '<div class="p-3 text-center text-xs text-emerald-800 italic bg-white/80 rounded-xl border border-emerald-200/60">Henüz girişi tamamlanan iş emri bulunmuyor.</div>'
            : biten.map(t => kart(t, true)).join('');
    }
}

// ==========================================
// SEVKİYAT UYUŞMAZLIK TUTANAĞI (STOK GİRİŞ -> YÖNETİCİ)
// ==========================================
function parseUyusmazlikTutanak(t) {
    const raw = String(t?.baslik || '').split(' | ')[0];
    const m = raw.match(/Emir #(\d+) • (.+?) • Beklenen: (\d+) ad\.(?: \(([^)]*)\))? • Gelen: (\d+) ad\.(?: \(([^)]*)\))? • Not: (.*)$/);
    const acanM = raw.match(/\(([^)]+)\):/);
    if (!m) return { emirId: null, tur: '', beklenen: null, beklenenBeden: '', gelen: Number(t?.miktar) || 0, gelenBeden: '', not: raw, acan: acanM ? acanM[1] : '' };
    return {
        emirId: Number(m[1]),
        tur: m[2],
        beklenen: Number(m[3]),
        beklenenBeden: m[4] || '',
        gelen: Number(m[5]),
        gelenBeden: m[6] || '',
        not: m[7] || '',
        acan: acanM ? acanM[1] : ''
    };
}

function getEmirUyusmazlikTutanaklari(emirId) {
    return APP_STATE.onayTalepleri
        .filter(x => x.tip === 'GIRIS_UYUSMAZLIK' && parseUyusmazlikTutanak(x).emirId === Number(emirId))
        .sort((a, b) => (b.sortTs - a.sortTs) || (b.id - a.id));
}

function openGirisUyusmazlikModal(emirId) {
    const emir = APP_STATE.onayTalepleri.find(t => t.id === Number(emirId) && t.tip === 'FABRIKA_TALEBI');
    if (!emir) return showToast('Giriş emri bulunamadı.', 'error');
    if (getEmirUyusmazlikTutanaklari(emir.id).some(x => x.durum === 'BEKLEMEDE')) {
        return showToast('Bu emir için yöneticide bekleyen bir tutanak zaten var.', 'warning');
    }
    const u = findUrunFromTalep(emir);
    document.getElementById('uyusmazlik-emir-id').value = String(emir.id);
    document.getElementById('uyusmazlik-tur').value = 'EKSIK';
    document.getElementById('uyusmazlik-gelen-adet').value = '';
    document.getElementById('uyusmazlik-aciklama').value = '';

    const ozet = document.getElementById('uyusmazlik-emir-ozet');
    if (ozet) {
        ozet.innerHTML = `<div class="font-bold text-[10px] uppercase text-indigo-700">Giriş Emri #${Number(emir.id)} • ${escapeHtml(emir.tarih)}</div>
            <div class="font-bold text-slate-800 mt-0.5">${escapeHtml(emir.urun)}</div>
            <div class="mt-0.5">Emirdeki Adet: <strong class="text-indigo-900">${Number(emir.miktar)} ad.</strong>${u ? ` • Beden: <strong>${escapeHtml(u.beden)}</strong> • Raf: <span class="font-mono">${escapeHtml(u.raf_konumu)}</span>` : ''}</div>`;
    }

    const bedenSel = document.getElementById('uyusmazlik-gelen-beden');
    if (bedenSel) {
        const varyantlar = u ? APP_STATE.urunler.filter(x => getBaseUrunKodu(x) === getBaseUrunKodu(u) && x.id !== u.id) : [];
        bedenSel.innerHTML = '<option value="">-- Gelen Bedeni Seçiniz --</option>' +
            varyantlar.map(x => `<option value="${escapeHtml(x.beden)}">${escapeHtml(x.beden)}</option>`).join('') +
            '<option value="DIGER">Listede Yok / Diğer</option>';
    }

    onUyusmazlikTurDegisti();
    document.getElementById('modal-giris-uyusmazlik')?.classList.remove('hidden');
    if (window.lucide) window.lucide.createIcons();
}

function closeGirisUyusmazlikModal() {
    document.getElementById('modal-giris-uyusmazlik')?.classList.add('hidden');
}

function onUyusmazlikTurDegisti() {
    const tur = document.getElementById('uyusmazlik-tur')?.value;
    document.getElementById('uyusmazlik-gelen-beden-box')?.classList.toggle('hidden', tur !== 'YANLIS_BEDEN');
    guncelleUyusmazlikFarkBilgi();
}

function guncelleUyusmazlikFarkBilgi() {
    const el = document.getElementById('uyusmazlik-fark-bilgi');
    if (!el) return;
    const emir = APP_STATE.onayTalepleri.find(t => t.id === Number(document.getElementById('uyusmazlik-emir-id')?.value));
    const raw = document.getElementById('uyusmazlik-gelen-adet')?.value;
    if (!emir || raw === '' || raw == null) { el.innerHTML = ''; return; }
    const fark = Number(raw) - Number(emir.miktar);
    el.innerHTML = fark === 0
        ? '<span class="text-slate-500">Adet emirle aynı.</span>'
        : fark < 0
            ? `<span class="text-rose-700">▼ ${Math.abs(fark)} adet EKSİK (Emir: ${Number(emir.miktar)} • Gelen: ${Number(raw)})</span>`
            : `<span class="text-amber-700">▲ ${fark} adet FAZLA (Emir: ${Number(emir.miktar)} • Gelen: ${Number(raw)})</span>`;
}

document.addEventListener('input', e => {
    if (e.target && e.target.id === 'uyusmazlik-gelen-adet') guncelleUyusmazlikFarkBilgi();
});

async function handleGirisUyusmazlikGonder(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-uyusmazlik-gonder');
    if (btn && btn.disabled) return;

    const emirId = Number(document.getElementById('uyusmazlik-emir-id')?.value);
    const emir = APP_STATE.onayTalepleri.find(t => t.id === emirId);
    const tur = document.getElementById('uyusmazlik-tur')?.value || '';
    const gelenRaw = (document.getElementById('uyusmazlik-gelen-adet')?.value || '').trim();
    const gelenBeden = (document.getElementById('uyusmazlik-gelen-beden')?.value || '').trim();
    const aciklama = (document.getElementById('uyusmazlik-aciklama')?.value || '').trim();
    const gelenAdet = Number(gelenRaw);

    if (!emir) return showToast('Giriş emri bulunamadı.', 'error');
    if (gelenRaw === '' || !Number.isInteger(gelenAdet) || gelenAdet < 0) return showToast('HATA: Fiilen gelen adedi (0 veya daha büyük tam sayı) giriniz.', 'error');
    if (tur === 'EKSIK' && gelenAdet >= emir.miktar) return showToast(`HATA: Eksik adet için gelen adet ${emir.miktar} adetten az olmalı.`, 'error');
    if (tur === 'FAZLA' && gelenAdet <= emir.miktar) return showToast(`HATA: Fazla adet için gelen adet ${emir.miktar} adetten fazla olmalı.`, 'error');
    if (tur === 'YANLIS_BEDEN' && !gelenBeden) return showToast('HATA: Gelen bedeni seçiniz.', 'error');
    if (aciklama.length < 3) return showToast('HATA: Tutanak açıklaması zorunludur.', 'error');

    if (btn) btn.disabled = true;
    try {
        const res = await apiFetch('/api/talepler', {
            method: 'POST',
            body: { action: 'giris_uyusmazlik_bildir', emirId, tur, gelenAdet, gelenBeden: tur === 'YANLIS_BEDEN' ? gelenBeden : '', aciklama }
        });
        closeGirisUyusmazlikModal();
        if (res?.queued) return;
        await syncFromServer(true);
        showToast('Sevkiyat uyuşmazlık tutanağı yöneticiye iletildi.', 'warning');
    } catch (err) {
        showToast(`Tutanak Hatası: ${err.message}`, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function cozUyusmazlikTutanagi(id, cozum) {
    const t = APP_STATE.onayTalepleri.find(x => x.id === Number(id));
    const p = t ? parseUyusmazlikTutanak(t) : null;
    const mesajlar = {
        emri_guncelle: `Giriş emri gelen adede göre güncellensin mi?\n\nEmir #${p?.emirId}: ${p?.beklenen} ad. → ${t?.miktar} ad.\nStok giriş personeli gelen adedi girdiğinde emir otomatik tamamlanır.`,
        emri_iptal: `Bağlı giriş emri (#${p?.emirId}) İPTAL edilsin mi?\n\nÜrün iade/ret edilecekse bu seçeneği kullanın.`,
        kapat: 'Tutanak "Bilgi Alındı" olarak kapatılsın mı? (Emirde değişiklik yapılmaz)'
    };
    if (!confirm(mesajlar[cozum] || 'Emin misiniz?')) return;
    try {
        const res = await apiFetch('/api/talepler', { method: 'PATCH', body: { id: Number(id), action: 'uyusmazlik_coz', cozum } });
        if (res?.queued) return;
        await syncFromServer(true);
        showToast('Uyuşmazlık tutanağı karara bağlandı.', 'success');
    } catch (err) {
        showToast(`Tutanak Hatası: ${err.message}`, 'error');
    }
}

async function iptalGirisEmri(id) {
    const talep = APP_STATE.onayTalepleri.find(t => t.id === id);
    if (!confirm(`Bu giriş emri iptal edilsin mi?\n\n${talep ? talep.urun + ' (+' + talep.miktar + ' adet)' : '#' + id}`)) return;
    try {
        const res = await apiFetch('/api/talepler', {
            method: 'PATCH',
            body: { id, action: 'iptal_giris_emri' }
        });
        if (res?.queued) return;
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
    if (!tedarikci) return showToast('HATA: Lütfen malın nereden geldiğini (Tedarikçi / Kaynak) listeden seçiniz!', 'error');

    const items = girisSepeti.map(i => ({ urunId: i.urunId, adet: i.adet }));
    const seciliRaw = (document.getElementById('giris-secili-emir-id')?.value || '').trim();
    let emirId = seciliRaw ? parseInt(seciliRaw, 10) : null;
    if (!emirId) {
        const autoEmir = findMatchingOpenGirisEmriClient(items);
        if (autoEmir) emirId = Number(autoEmir.id);
    }

    if (emirId) {
        const emir = APP_STATE.onayTalepleri.find(t => Number(t.id) === emirId && t.tip === 'FABRIKA_TALEBI');
        if (emir && (emir.durum === 'ONAYLANDI' || emir.durum === 'ILETILDI')) {
            const emirUrun = findUrunFromTalep(emir);
            if (emirUrun) {
                const match = items.find(it => Number(it.urunId) === Number(emirUrun.id));
                if (!match) {
                    return showToast(`HATA: Seçili Giriş Emri #${emirId} için ${emir.urun} ürün/bedenini eklemelisiniz (veya bağlantıyı kaldırın).`, 'error');
                }
                if (Number(match.adet) < (Number(emir.miktar) || 0)) {
                    return showToast(`HATA: Seçili Giriş Emri #${emirId} için ${emir.miktar} adet bekleniyor. Eksikse "Uyuşmazlık Bildir" kullanın.`, 'error');
                }
            }
        }
    }

    if (btn) btn.disabled = true;
    try {
        const payload = {
            operation: 'mal_kabul',
            tedarikci,
            items,
            requestId: createClientRequestId('mk')
        };
        if (emirId) payload.emirId = emirId;

        const res = await apiFetch('/api/stok', {
            method: 'POST',
            body: payload
        });

        girisSepeti = [];
        temizleSeciliGirisEmri();
        e.target.reset();
        renderGirisSepeti();
        if (res?.queued) return;
        await syncFromServer(true);

        showToast(
            `MAL KABUL: ${res.itemCount} beden, toplam ${res.toplamAdet} adet (${tedarikci}) rafına eklendi.` +
            (res.matchedOrders ? ` ${res.matchedOrders} fabrika tedarik görevi otomatik "Giriş Tamamlandı" oldu.` : ''),
            'success'
        );
    } catch (err) {
        if (err && (err.status === 409 || err.data?.conflict === true)) {
            girisSepeti = [];
            temizleSeciliGirisEmri();
            e.target.reset();
            renderGirisSepeti();
            await syncFromServer(true);
            showToast(err.message || 'İş emri çakışması: Bu iş emri daha önce başka bir personel tarafından tamamlandı.', 'error');
            return;
        }
        showToast(`İşlem Hatası: ${err.message}`, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

function isBugunTs(ts) {
    if (!ts) return false;
    const d = new Date(ts);
    if (isNaN(d.getTime())) return false;
    const now = new Date();
    return d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate();
}

function renderGirisHareketleri() {
    let bugunToplam = 0;
    const el = document.getElementById('giris-hareket-tablo');
    if (!el) return;

    const topEl = document.getElementById('bugun-giris-toplam');
    if (ilkVeriDurumu !== 'hazir') {
        if (topEl) topEl.textContent = ilkVeriDurumu === 'hata' ? '—' : '…';
        el.innerHTML = ilkVeriDurumu === 'hata'
            ? getBlockErrorHtml()
            : getBlockLoadingHtml();
        return;
    }

    const arama = (document.getElementById('giris-log-arama')?.value || '').trim().toLowerCase();
    const tarihF = (document.getElementById('giris-log-tarih')?.value || '').trim().toLowerCase();
    const depoF = (document.getElementById('giris-log-depo')?.value || '').trim().toUpperCase();

    const filtered = APP_STATE.girisHareketleri.filter(h => {
        if (isBugunTs(h.ts)) {
            bugunToplam += Number(h.miktar) || 0;
        }
        const matchArama = !arama ||
            (h.urunAdi || '').toLowerCase().includes(arama) ||
            (h.urunKodu || '').toLowerCase().includes(arama) ||
            (h.tedarikci || '').toLowerCase().includes(arama);
        const matchTarih = !tarihF || (h.saat || '').toLowerCase().includes(tarihF);
        const matchDepo = !depoF || (h.raf || '').toUpperCase().startsWith(depoF);
        return matchArama && matchTarih && matchDepo;
    });

    if (topEl) topEl.textContent = `${bugunToplam.toLocaleString('tr-TR')} adet`;

    if (filtered.length === 0) {
        el.innerHTML = '<div class="p-4 text-center text-xs text-slate-400 bg-white/80 rounded-xl border border-emerald-200/70">Filtreye uygun mal kabul kaydı bulunamadı.</div>';
        return;
    }

    el.innerHTML = filtered.map(h => `
        <div class="p-3 rounded-xl border border-emerald-200/75 bg-white/90 hover:bg-white transition flex flex-col gap-1.5 text-xs">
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

function checkTransferRafDurumu() {
    const raf = (document.getElementById('transfer-hedef-raf')?.value || '').trim().toUpperCase();
    const durumEl = document.getElementById('transfer-raf-durum');
    if (!durumEl) return;
    if (!raf) { durumEl.innerHTML = ''; return; }
    const seciliIdSet = new Set(transferSecimi.map(i => i.urunId));
    const seciliAnaKodlar = new Set(
        transferSecimi
            .map(i => APP_STATE.urunler.find(x => x.id === i.urunId))
            .filter(Boolean)
            .map(u => getBaseUrunKodu(u))
    );
    const baskaUrunler = APP_STATE.urunler.filter(
        u => !seciliIdSet.has(u.id) && u.raf_konumu === raf && !seciliAnaKodlar.has(getBaseUrunKodu(u))
    );
    if (baskaUrunler.length === 0) {
        durumEl.innerHTML = `<span class="text-emerald-700">✅ ${escapeHtml(raf)} rafı uygun / boş.</span>`;
    } else {
        durumEl.innerHTML = `<span class="text-amber-700">⚠️ ${escapeHtml(raf)} rafında ${baskaUrunler.length} beden ürün var (${escapeHtml(getBaseUrunKodu(baskaUrunler[0]))}). Transfer edilirse onlar BOŞTA durumuna çıkar.</span>`;
    }
}

async function handleRafTransfer(e) {
    e.preventDefault();
    if (transferSecimi.length === 0) return showToast('HATA: Transfer edilecek en az 1 beden seçiniz!', 'error');

    const hedefRaf = (document.getElementById('transfer-hedef-raf')?.value || '').trim().toUpperCase();
    if (!hedefRaf || hedefRaf === 'BOŞTA') return showToast('HATA: Lütfen mevcut raflardan bir hedef raf seçiniz!', 'error');
    if (!getTumRaflar().includes(hedefRaf)) {
        return showToast('HATA: Seçilen raf sistemde kayıtlı değil! Mevcut raflardan seçin veya "+ Raf Ekle" ile raf ekleyin.', 'error');
    }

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
        const durumEl = document.getElementById('transfer-raf-durum');
        if (durumEl) durumEl.innerHTML = '';
        renderTransferSecimOzeti();
        if (res?.queued) return;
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

    if (ilkVeriDurumu !== 'hazir') {
        if (tabRozet) tabRozet.classList.add('hidden');
        if (panel) panel.classList.add('hidden');
        if (listEl) listEl.innerHTML = '';
        return;
    }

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

function getOnerilenBosRaflar(adet = 8, tercihBlok = '') {
    const doluRaflar = new Set(APP_STATE.urunler.map(u => (u.raf_konumu || '').toUpperCase()));
    const tumRaflar = getTumRaflar();
    const boslar = tumRaflar.filter(kod => !doluRaflar.has(kod));
    if (tercihBlok) {
        const oncelikli = boslar.filter(k => k.startsWith(`${tercihBlok}-`));
        const diger = boslar.filter(k => !k.startsWith(`${tercihBlok}-`));
        return [...oncelikli, ...diger].slice(0, adet);
    }
    return boslar.slice(0, adet);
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

    renderRafSeciciler(false);
    const rafInput = document.getElementById('yerlestir-hedef-raf');
    if (rafInput) {
        rafInput.value = '';
        rafInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const durumEl = document.getElementById('yerlestir-raf-durum');
    if (durumEl) durumEl.innerHTML = '';

    const bosRaflarEl = document.getElementById('yerlestir-bos-raflar');
    if (bosRaflarEl) {
        const boslar = getOnerilenBosRaflar(8);
        bosRaflarEl.innerHTML = boslar.length > 0
            ? boslar.map(r => `
                <button type="button" onclick="selectOneriBosRaf('${escapeJsAttr(r)}')" class="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-mono font-bold text-[11px] transition">
                    ${escapeHtml(r)}
                </button>
            `).join('')
            : '<span class="text-[11px] text-amber-700">Boş raf kalmadı. "+ Raf Ekle" butonuyla yeni raf ekleyebilirsiniz.</span>';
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
        input.dispatchEvent(new Event('change', { bubbles: true }));
        checkYerlestirRafDurumu();
    }
}

// ==========================================
// SİSTEME YENİ RAF EKLEME & HIZLI RAF DEĞİŞTİRME MODALLARI
// ==========================================
let rafEkleHedefSelectId = null;

function openRafEkleModal(targetSelectId = null, forceBlok = null) {
    const modal = document.getElementById('modal-raf-ekle');
    if (!modal) {
        return showToast('YETKİ HATASI: Yeni raf ekleme yetkiniz bulunmuyor!', 'error');
    }
    rafEkleHedefSelectId = targetSelectId || null;
    window.closeGlobalRafPopover?.();

    const isKarantinaTarget = forceBlok === 'K' || targetSelectId === 'karantina-giris-raf';
    const tumRaflar = isKarantinaTarget ? getKarantinaRaflari() : getTumRaflar();
    const doluluk = isKarantinaTarget ? getKarantinaRafDolulukHaritasi() : getRafDolulukHaritasi();
    const doluSayisi = [...doluluk.keys()].filter(k => tumRaflar.includes(k)).length;
    const bosSayisi = Math.max(0, tumRaflar.length - doluSayisi);

    const ozetEl = document.getElementById('raf-ekle-mevcut-ozet');
    if (ozetEl) {
        ozetEl.textContent = isKarantinaTarget
            ? `Karantina: ${tumRaflar.length} K-Rafı (${bosSayisi} Boş / ${doluSayisi} Dolu)`
            : `Mevcut: ${tumRaflar.length} Raf (${bosSayisi} Boş / ${doluSayisi} Dolu)`;
    }

    const blokSel = document.getElementById('raf-ekle-blok');
    if (blokSel) {
        const mevcutBloklar = [...new Set([
            ...VARSAYILAN_RAF_BLOKLARI,
            ...getTumRaflar().map(r => parseRafKoduClient(r)?.blok).filter(Boolean),
            KARANTINA_BLOK_CLIENT
        ])];
        blokSel.innerHTML =
            `<option value="AUTO">Otomatik Sıradaki Blok Düzeni (Önerilen — K hariç sıradaki normal depo rafı)</option>` +
            mevcutBloklar.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(getBlokEtiketiClient(b))} — Bloğa ek koridor/raf ekle</option>`).join('');
        blokSel.value = isKarantinaTarget ? KARANTINA_BLOK_CLIENT : 'AUTO';
    }

    const adetInput = document.getElementById('raf-ekle-adet');
    if (adetInput) adetInput.value = '1';

    updateRafEkleOnizleme();
    modal.classList.remove('hidden');
    window.lucide?.createIcons();
}

function closeRafEkleModal() {
    document.getElementById('modal-raf-ekle')?.classList.add('hidden');
    rafEkleHedefSelectId = null;
}

function setRafEkleAdet(adet) {
    const input = document.getElementById('raf-ekle-adet');
    if (input) {
        input.value = String(adet);
        updateRafEkleOnizleme();
    }
}

function updateRafEkleOnizleme() {
    const onizlemeEl = document.getElementById('raf-ekle-onizleme');
    if (!onizlemeEl) return;
    const blok = document.getElementById('raf-ekle-blok')?.value || 'AUTO';
    const rawAdet = parseInt(document.getElementById('raf-ekle-adet')?.value || '1', 10);
    const adet = isNaN(rawAdet) ? 1 : Math.max(1, Math.min(50, rawAdet));

    const bazListe = blok === KARANTINA_BLOK_CLIENT ? getKarantinaRaflari() : getTumRaflar();
    const uretilen = generateNextShelfCodesClient(bazListe, { blok, adet });
    const gosterilen = uretilen.slice(0, 12);
    const kalan = uretilen.length - gosterilen.length;

    onizlemeEl.innerHTML = gosterilen.map(kod =>
        `<span class="px-2 py-0.5 rounded-lg bg-white border ${blok === KARANTINA_BLOK_CLIENT ? 'border-purple-300 text-purple-800' : 'border-emerald-300 text-emerald-800'} font-mono font-bold text-[11px] shadow-sm">${escapeHtml(kod)}</span>`
    ).join('') + (kalan > 0 ? `<span class="px-2 py-0.5 text-[11px] font-bold text-emerald-700">+${kalan} raf daha (Son: ${escapeHtml(uretilen[uretilen.length - 1])})</span>` : '');
}

async function handleYeniRafEkle(event) {
    event.preventDefault();
    const btn = document.getElementById('btn-raf-ekle-kaydet');
    if (btn && btn.disabled) return;

    const blok = document.getElementById('raf-ekle-blok')?.value || 'AUTO';
    const adet = parseInt(document.getElementById('raf-ekle-adet')?.value || '1', 10);
    if (isNaN(adet) || adet < 1 || adet > 50) {
        return showToast('HATA: Eklenecek raf adedi 1 ile 50 arasında olmalıdır!', 'error');
    }

    const hedefSelectId = rafEkleHedefSelectId;
    if (btn) btn.disabled = true;

    try {
        const res = await apiFetch('/api/raflar', {
            method: 'POST',
            body: { blok, adet }
        });
        if (res?.queued) {
            closeRafEkleModal();
            return;
        }

        const eklenenler = Array.isArray(res.added) ? res.added : [];
        if (Array.isArray(res.raflar)) {
            APP_STATE.raflar = normalizeRafListesi(res.raflar, APP_STATE.urunler);
        }
        if (Array.isArray(res.karantinaRaflari)) {
            APP_STATE.karantinaRaflari = normalizeKarantinaRafListesi(res.karantinaRaflari, APP_STATE.karantinaKayitlari);
        }

        closeRafEkleModal();
        renderRafSeciciler(true);
        if (!document.getElementById('modal-raf-sil')?.classList.contains('hidden')) {
            populateSilRafSecimListeleri(true);
            syncSilTransferHedefSelect(document.getElementById('sil-raf-kodu-input')?.value || '', true);
        }

        if (hedefSelectId && eklenenler[0]) {
            const sel = document.getElementById(hedefSelectId);
            if (sel) {
                sel.dataset.autoSuggested = '0';
                sel.value = eklenenler[0];
                sel.dispatchEvent(new Event('change', { bubbles: true }));
                sel.dispatchEvent(new Event('input', { bubbles: true }));
            }
        }

        await syncFromServer(true);

        if (!document.getElementById('modal-raf-sil')?.classList.contains('hidden')) {
            populateSilRafSecimListeleri(true);
            onSilRafKoduInput();
        }

        if (hedefSelectId && eklenenler[0]) {
            const sel = document.getElementById(hedefSelectId);
            if (sel && sel.value !== eklenenler[0]) {
                sel.dataset.autoSuggested = '0';
                sel.value = eklenenler[0];
                sel.dispatchEvent(new Event('change', { bubbles: true }));
                sel.dispatchEvent(new Event('input', { bubbles: true }));
            }
        }

        const ilkSon = eklenenler.length === 1
            ? eklenenler[0]
            : `${eklenenler[0]} ... ${eklenenler[eklenenler.length - 1]}`;
        const toplamSayi = blok === KARANTINA_BLOK_CLIENT ? APP_STATE.karantinaRaflari.length : APP_STATE.raflar.length;
        showToast(
            `YENİ RAF EKLENDİ: ${eklenenler.length} adet raf (${ilkSon}) sisteme kaydedildi. Toplam: ${toplamSayi} raf.`,
            'success'
        );
    } catch (err) {
        showToast(`Raf Ekleme Hatası: ${err.message}`, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

let aktifRafDegistirAnaKod = '';

function openRafDegistirModal(anaKod, odakUrunId = null) {
    const modal = document.getElementById('modal-raf-degistir');
    if (!modal) {
        return showToast('YETKİ HATASI: Ürün rafı değiştirme yetkiniz bulunmuyor!', 'error');
    }

    const cleanKod = getBaseUrunKodu(anaKod);
    const varyantlar = getVaryantlarByAnaKod(cleanKod);
    if (varyantlar.length === 0) {
        return showToast('Seçilen ürüne ait kayıt bulunamadı.', 'error');
    }

    aktifRafDegistirAnaKod = cleanKod;
    const mevcutRaflar = [...new Set(varyantlar.map(v => v.raf_konumu))];
    const bilgiEl = document.getElementById('degistir-urun-bilgi');
    if (bilgiEl) {
        bilgiEl.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <span class="font-mono font-black text-godeer-blue text-sm">${escapeHtml(cleanKod)}</span>
                    <span class="ml-1.5 text-[10px] font-bold px-2 py-0.5 rounded bg-white border text-slate-600">${escapeHtml(varyantlar[0].kategori)}</span>
                </div>
                <span class="font-mono font-bold text-xs px-2 py-0.5 rounded bg-amber-100 text-amber-800">Mevcut Raf: ${escapeHtml(mevcutRaflar.join(', '))}</span>
            </div>
            <p class="font-bold text-slate-800">${escapeHtml(getBaseUrunAdi(varyantlar[0]))}</p>
        `;
    }

    const bedenEl = document.getElementById('degistir-beden-listesi');
    if (bedenEl) {
        bedenEl.innerHTML = varyantlar.map(v => `
            <label class="flex items-center justify-between gap-1.5 p-2 rounded-lg bg-white border border-slate-200 cursor-pointer hover:border-amber-400">
                <span class="flex items-center gap-1.5">
                    <input type="checkbox" class="degistir-beden-chk rounded text-amber-600" data-urun-id="${v.id}" checked onchange="checkDegistirRafDurumu()">
                    <strong class="text-slate-800">${escapeHtml(v.beden)}</strong>
                </span>
                <span class="text-[10px] font-mono text-slate-500">${v.mevcut_stok} ad.</span>
            </label>
        `).join('');
    }

    renderRafSeciciler(false);
    const sel = document.getElementById('degistir-hedef-raf');
    if (sel) {
        sel.value = '';
        sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const durumEl = document.getElementById('degistir-raf-durum');
    if (durumEl) durumEl.innerHTML = '';

    modal.classList.remove('hidden');
    window.lucide?.createIcons();
}

function closeRafDegistirModal() {
    document.getElementById('modal-raf-degistir')?.classList.add('hidden');
    aktifRafDegistirAnaKod = '';
}

function toggleRafDegistirBedenler(secili) {
    document.querySelectorAll('.degistir-beden-chk').forEach(chk => {
        chk.checked = secili;
    });
    checkDegistirRafDurumu();
}

function checkDegistirRafDurumu() {
    const raf = (document.getElementById('degistir-hedef-raf')?.value || '').trim().toUpperCase();
    const durumEl = document.getElementById('degistir-raf-durum');
    if (!durumEl) return;
    if (!raf) { durumEl.innerHTML = ''; return; }

    const seciliIds = new Set(
        [...document.querySelectorAll('.degistir-beden-chk:checked')].map(c => parseInt(c.dataset.urunId, 10))
    );
    const baskaUrunler = APP_STATE.urunler.filter(
        u => !seciliIds.has(u.id) && u.raf_konumu === raf && getBaseUrunKodu(u) !== aktifRafDegistirAnaKod
    );
    if (baskaUrunler.length === 0) {
        durumEl.innerHTML = `<span class="text-emerald-700">✅ ${escapeHtml(raf)} rafı boş / uygun, güvenle atayabilirsiniz.</span>`;
    } else {
        durumEl.innerHTML = `<span class="text-amber-700">⚠️ ${escapeHtml(raf)} rafında şu an ${baskaUrunler.length} beden ürün var (${escapeHtml(getBaseUrunKodu(baskaUrunler[0]))} - ${escapeHtml(getBaseUrunAdi(baskaUrunler[0]))}). Atarsanız onlar BOŞTA durumuna çıkar.</span>`;
    }
}

async function handleHizliRafDegistir(event) {
    event.preventDefault();
    const btn = document.getElementById('btn-raf-degistir-kaydet');
    if (btn && btn.disabled) return;

    const hedefRaf = (document.getElementById('degistir-hedef-raf')?.value || '').trim().toUpperCase();
    if (!hedefRaf || hedefRaf === 'BOŞTA') {
        return showToast('HATA: Lütfen mevcut raflardan bir hedef raf seçiniz!', 'error');
    }

    const seciliIds = [...document.querySelectorAll('.degistir-beden-chk:checked')].map(c => parseInt(c.dataset.urunId, 10));
    if (seciliIds.length === 0) {
        return showToast('HATA: Rafı değiştirilecek en az 1 beden seçiniz!', 'error');
    }

    const seciliUrunler = APP_STATE.urunler.filter(u => seciliIds.includes(u.id) && u.raf_konumu !== hedefRaf);
    if (seciliUrunler.length === 0) {
        return showToast(`Seçilen bedenler zaten ${hedefRaf} rafında bulunuyor.`, 'warning');
    }

    const bostaOlanlar = seciliUrunler.filter(u => u.raf_konumu === 'BOŞTA');
    const normalOlanlar = seciliUrunler.filter(u => u.raf_konumu !== 'BOŞTA');

    const seciliIdSet = new Set(seciliUrunler.map(u => u.id));
    const seciliAnaKodlar = new Set(seciliUrunler.map(u => getBaseUrunKodu(u)));
    const raftakiBaskaUrunler = APP_STATE.urunler.filter(
        x => !seciliIdSet.has(x.id) && x.raf_konumu === hedefRaf && !seciliAnaKodlar.has(getBaseUrunKodu(x))
    );

    let confirmDisplace = false;
    if (raftakiBaskaUrunler.length > 0) {
        const onay = window.confirm(
            `DİKKAT: ${hedefRaf} rafında şu an ${raftakiBaskaUrunler.length} beden ürün bulunuyor (${getBaseUrunKodu(raftakiBaskaUrunler[0])} - ${getBaseUrunAdi(raftakiBaskaUrunler[0])}).\n\n` +
            `Devam ederseniz mevcut ürünler "BOŞTA" durumuna çıkarılacaktır. Onaylıyor musunuz?`
        );
        if (!onay) return;
        confirmDisplace = true;
    }

    if (btn) btn.disabled = true;
    try {
        let displacedCount = 0;
        let firstDisplacedKod = null;
        let anyQueued = false;

        if (normalOlanlar.length > 0) {
            const res = await apiFetch('/api/stok', {
                method: 'POST',
                body: {
                    operation: 'transfer',
                    hedefRaf,
                    items: normalOlanlar.map(u => ({ urunId: u.id, adet: Number(u.mevcut_stok) || 0 })),
                    confirmDisplace
                }
            });
            if (res?.queued) anyQueued = true;
            displacedCount += Number(res.displacedCount) || 0;
            if (res.firstDisplacedKod) firstDisplacedKod = res.firstDisplacedKod;
        }

        if (bostaOlanlar.length > 0) {
            const resBosta = await apiFetch('/api/stok', {
                method: 'POST',
                body: {
                    operation: 'bosta_yerlestir',
                    ids: bostaOlanlar.map(u => u.id),
                    yeniRaf: hedefRaf,
                    confirmDisplace: true
                }
            });
            if (resBosta?.queued) anyQueued = true;
            displacedCount += Number(resBosta.displacedCount) || 0;
        }

        closeRafDegistirModal();
        if (anyQueued) return;
        await syncFromServer(true);

        if (displacedCount > 0) {
            showToast(`RAF DEĞİŞTİRİLDİ! ${hedefRaf} rafındaki önceki ürün BOŞTA durumuna alındı.`, 'warning');
            openRafYerlestirModal(firstDisplacedKod || null);
        } else {
            showToast(`RAF GÜNCELLENDİ: ${aktifRafDegistirAnaKod || 'Ürün'} (${seciliUrunler.length} beden) -> ${hedefRaf} rafına atandı.`, 'success');
        }
    } catch (err) {
        showToast(`Raf Değiştirme Hatası: ${err.message}`, 'error');
    } finally {
        if (btn) btn.disabled = false;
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
        if (res?.queued) {
            closeRafYerlestirModal();
            return;
        }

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
        renderSayimSecimOzeti();
        if (res?.queued) return;
        await syncFromServer(true);
        showToast(`SAYIM GÜNCELLENDİ: ${res.updatedCount} beden için fiziki stoklar işlendi.`, 'info');
    } catch (err) {
        showToast(`Sayım Hatası: ${err.message}`, 'error');
    }
}

function renderTransferHareketleri() {
    const el = document.getElementById('transfer-log-tablo');
    if (!el) return;
    if (ilkVeriDurumu !== 'hazir') {
        el.innerHTML = ilkVeriDurumu === 'hata' ? getTableErrorRowHtml(5) : getTableLoadingRowHtml(5);
        return;
    }
    const list = APP_STATE.transferHareketleri || [];
    if (list.length === 0) {
        el.innerHTML = '<tr><td colspan="5" class="p-3 text-center text-slate-400">Henüz transfer hareketi yok</td></tr>';
        return;
    }
    el.innerHTML = list.map(t =>
        `<tr class="odd:bg-white/85 even:bg-[#FFFDF5] hover:bg-amber-100/40">` +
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
    if (ilkVeriDurumu !== 'hazir') {
        el.innerHTML = ilkVeriDurumu === 'hata' ? getTableErrorRowHtml(6) : getTableLoadingRowHtml(6);
        return;
    }
    el.innerHTML = APP_STATE.sayimHareketleri.map(s =>
        `<tr class="odd:bg-white/85 even:bg-[#F5F7FF] hover:bg-indigo-100/40">` +
        `<td class="p-2 font-mono text-[11px] text-slate-500">${escapeHtml(s.tarih)}</td>` +
        `<td class="p-2 font-semibold">${escapeHtml(s.urun)}</td>` +
        `<td class="p-2">${escapeHtml(s.eski)} &rarr; <strong>${escapeHtml(s.yeni)}</strong></td>` +
        `<td class="p-2 font-bold ${s.fark < 0 ? 'text-rose-600' : 'text-blue-600'}">${s.fark > 0 ? '+' : ''}${Number(s.fark)}</td>` +
        `<td class="p-2 italic text-slate-500">${escapeHtml(s.gerekce)}</td>` +
        `<td class="p-2 text-slate-600">${escapeHtml(s.personel || '-')}</td>` +
        `</tr>`
    ).join('');
}

function onRafSadeceBostaChk() {
    const chk = document.getElementById('raf-sadece-bosta-filtre');
    const durumSel = document.getElementById('raf-durum-filtre');
    if (chk && durumSel) {
        durumSel.value = chk.checked ? 'bosta' : 'tumu';
    }
    filterRafListesi();
}

function renderRafHaritasi(filtre = '') {
    const el = document.getElementById('raf-kartlari-grid');
    const topEl = document.getElementById('raf-ozet-toplam');
    const bosEl = document.getElementById('raf-ozet-bos');
    const doluEl = document.getElementById('raf-ozet-dolu');

    if (ilkVeriDurumu !== 'hazir') {
        const placeholder = ilkVeriDurumu === 'hata' ? '—' : '…';
        if (topEl) topEl.textContent = placeholder;
        if (bosEl) bosEl.textContent = placeholder;
        if (doluEl) doluEl.textContent = placeholder;
        if (el) {
            el.innerHTML = ilkVeriDurumu === 'hata'
                ? getBlockErrorHtml('col-span-full')
                : getBlockLoadingHtml('col-span-full');
        }
        return;
    }

    const tumRaflar = getTumRaflar();
    const dolulukMap = getRafDolulukHaritasi();
    const bostaUrunler = APP_STATE.urunler.filter(u => u.raf_konumu === 'BOŞTA');

    const doluRafSayisi = tumRaflar.filter(r => dolulukMap.has(r)).length;
    const bosRafSayisi = Math.max(0, tumRaflar.length - doluRafSayisi);

    if (topEl) topEl.textContent = tumRaflar.length;
    if (bosEl) bosEl.textContent = bosRafSayisi;
    if (doluEl) doluEl.textContent = doluRafSayisi;

    const blokSel = document.getElementById('raf-blok-filtre');
    if (blokSel) {
        const mevcutBloklar = [...new Set([
            ...tumRaflar.map(r => parseRafKoduClient(r)?.blok).filter(Boolean),
            KARANTINA_BLOK_CLIENT
        ])];
        const blokOpts = '<option value="">Tüm Sağlam Depo Blokları (' + mevcutBloklar.filter(b => b !== KARANTINA_BLOK_CLIENT).join(', ') + ')</option>' +
            mevcutBloklar.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(getBlokEtiketiClient(b))}</option>`).join('');
        if (blokSel._lastOpts !== blokOpts) {
            const prev = blokSel.value;
            blokSel.innerHTML = blokOpts;
            blokSel._lastOpts = blokOpts;
            if ([...blokSel.options].some(o => o.value === prev)) blokSel.value = prev;
        }
    }

    if (!el) return;

    const durumFiltre = document.getElementById('raf-durum-filtre')?.value || 'tumu';
    const chkBosta = document.getElementById('raf-sadece-bosta-filtre');
    if (chkBosta && chkBosta.checked !== (durumFiltre === 'bosta')) {
        chkBosta.checked = durumFiltre === 'bosta';
    }

    const blokFiltre = (document.getElementById('raf-blok-filtre')?.value || '').trim().toUpperCase();
    const q = (filtre || '').trim().toLocaleLowerCase('tr');

    const kartlar = [];

    // 1. Boşta kalan ürünler (en üstte uyarıyla)
    if (durumFiltre === 'tumu' || durumFiltre === 'bosta') {
        bostaUrunler.forEach(u => {
            if (blokFiltre) return;
            const metin = `boşta ${getBaseUrunKodu(u)} ${u.urun_adi || ''} ${u.beden || ''}`.toLocaleLowerCase('tr');
            if (q && !metin.includes(q)) return;
            kartlar.push(`
                <div class="p-3 rounded-xl border-2 border-orange-300 bg-orange-50/80 flex flex-col justify-between">
                    <div>
                        <div class="flex justify-between items-center text-xs mb-1">
                            <span class="font-mono font-bold px-2 py-0.5 rounded bg-orange-600 text-white animate-pulse">⚠️ BOŞTA</span>
                            <span class="font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-800">${escapeHtml(u.beden)}</span>
                        </div>
                        <p class="font-mono text-[10px] text-slate-500">${escapeHtml(getBaseUrunKodu(u))}</p>
                        <h5 class="font-bold text-xs line-clamp-1 text-slate-800">${escapeHtml(getBaseUrunAdi(u))}</h5>
                    </div>
                    <div class="mt-2 flex justify-between items-center text-xs pt-1.5 border-t border-orange-200">
                        <span>Stok: <strong class="text-slate-800">${u.mevcut_stok} ad.</strong></span>
                        <button type="button" onclick="openRafYerlestirModal(${u.id})" class="bg-orange-600 hover:bg-orange-700 text-white text-[10px] font-bold px-2 py-0.5 rounded">Rafa Yerleştir</button>
                    </div>
                </div>
            `);
        });
    }

    // 2. Sistemdeki tüm kayıtlı raflar (200 + sonradan eklenenler)
    if (durumFiltre !== 'bosta') {
        tumRaflar.forEach(rafKodu => {
            const parsed = parseRafKoduClient(rafKodu);
            if (blokFiltre && (!parsed || parsed.blok !== blokFiltre)) return;

            const urunler = dolulukMap.get(rafKodu) || [];
            const doluMu = urunler.length > 0;
            if (durumFiltre === 'bos' && doluMu) return;
            if (durumFiltre === 'dolu' && !doluMu) return;

            if (q) {
                const urunMetin = urunler.map(u => `${getBaseUrunKodu(u)} ${u.urun_adi || ''} ${u.beden || ''}`).join(' ');
                const blokAciklama = parsed ? getBlokEtiketiClient(parsed.blok) : '';
                const aramaMetin = `${rafKodu} ${blokAciklama} ${doluMu ? 'dolu' : 'boş bos'} ${urunMetin}`.toLocaleLowerCase('tr');
                if (!aramaMetin.includes(q)) return;
            }

            const canDeleteShelfUI = Boolean(document.getElementById('modal-raf-sil'));
            if (doluMu) {
                const anaKodlar = [...new Set(urunler.map(u => getBaseUrunKodu(u)))];
                const ilkUrun = urunler[0];
                const toplamStok = urunler.reduce((a, u) => a + (Number(u.mevcut_stok) || 0), 0);
                const bedenOzet = urunler.slice().sort(compareBeden).map(u => `${u.beden}:${u.mevcut_stok}`).join(' • ');
                kartlar.push(`
                    <div class="p-3 rounded-xl border border-blue-200 bg-blue-50/40 hover:bg-blue-50/80 transition flex flex-col justify-between">
                        <div>
                            <div class="flex justify-between items-center text-xs mb-1">
                                <span class="font-mono font-bold px-2 py-0.5 rounded text-godeer-blue bg-blue-100">${escapeHtml(rafKodu)}</span>
                                <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-600 text-white">DOLU (${urunler.length} Beden)</span>
                            </div>
                            <p class="font-mono text-[10px] font-bold text-slate-600 truncate" title="${escapeHtml(anaKodlar.join(', '))}">${escapeHtml(anaKodlar.join(', '))}</p>
                            <h5 class="font-bold text-xs text-slate-800 line-clamp-1" title="${escapeHtml(getBaseUrunAdi(ilkUrun))}">${escapeHtml(getBaseUrunAdi(ilkUrun))}${anaKodlar.length > 1 ? ` (+${anaKodlar.length - 1} renk)` : ''}</h5>
                            <p class="text-[10px] text-slate-500 font-mono truncate mt-0.5" title="${escapeHtml(bedenOzet)}">${escapeHtml(bedenOzet)}</p>
                        </div>
                        <div class="mt-2 flex flex-wrap justify-between items-center gap-1 text-xs pt-1.5 border-t border-blue-200/70">
                            <span>Toplam: <strong class="text-slate-800">${toplamStok} ad.</strong></span>
                            <div class="flex items-center gap-1">
                                <button type="button" onclick="openRafDegistirModal('${escapeJsAttr(anaKodlar[0])}')" class="bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-[10px] font-bold px-2 py-0.5 rounded transition">Raf Değiştir</button>
                                ${canDeleteShelfUI ? `<button type="button" onclick="openRafSilModal('${escapeJsAttr(rafKodu)}')" title="Önce ürünleri transfer et, sonra rafı sil" class="bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-300 text-[10px] font-bold px-2 py-0.5 rounded transition">Raf Sil</button>` : ''}
                            </div>
                        </div>
                    </div>
                `);
            } else {
                const konumAciklama = parsed
                    ? `${getBlokEtiketiClient(parsed.blok)} • ${parsed.koridor}. Koridor • ${parsed.goz}. Göz`
                    : 'Depo Rafı';
                kartlar.push(`
                    <div class="p-3 rounded-xl border border-emerald-200 bg-emerald-50/30 hover:bg-emerald-50/70 transition flex flex-col justify-between">
                        <div>
                            <div class="flex justify-between items-center text-xs mb-1">
                                <span class="font-mono font-bold px-2 py-0.5 rounded text-emerald-900 bg-emerald-100">${escapeHtml(rafKodu)}</span>
                                <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-600 text-white">BOŞ RAF</span>
                            </div>
                            <p class="text-[11px] font-semibold text-slate-600 mt-1">${escapeHtml(konumAciklama)}</p>
                        </div>
                        <div class="mt-2 pt-1.5 border-t border-emerald-200/60 flex items-center justify-between gap-1">
                            <span class="text-[10px] text-emerald-700 font-semibold">✓ Ürün atamasına müsait</span>
                            ${canDeleteShelfUI ? `<button type="button" onclick="openRafSilModal('${escapeJsAttr(rafKodu)}')" class="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold px-2 py-0.5 rounded transition">Raf Sil</button>` : ''}
                        </div>
                    </div>
                `);
            }
        });

        // 3. Karantina Deposu K-* rafları (K bloğu seçildiğinde veya K-* arandığında izole gösterim)
        if (blokFiltre === KARANTINA_BLOK_CLIENT || (q && q.startsWith('k-'))) {
            const canDeleteShelfUI = Boolean(document.getElementById('modal-raf-sil'));
            const karantinaRaflari = getKarantinaRaflari();
            const karDolulukMap = getKarantinaRafDolulukHaritasi();
            karantinaRaflari.forEach(rafKodu => {
                const parsed = parseRafKoduClient(rafKodu);
                const kayitlar = karDolulukMap.get(rafKodu) || [];
                const doluMu = kayitlar.length > 0;
                if (durumFiltre === 'bos' && doluMu) return;
                if (durumFiltre === 'dolu' && !doluMu) return;

                if (q) {
                    const urunMetin = kayitlar.map(k => `${k.urun_kodu} ${k.urun_adi || ''} ${k.beden || ''} ${k.kusur_aciklamasi || ''}`).join(' ');
                    const aramaMetin = `${rafKodu} karantina deposu ${doluMu ? 'dolu' : 'boş bos'} ${urunMetin}`.toLocaleLowerCase('tr');
                    if (!aramaMetin.includes(q)) return;
                }

                if (doluMu) {
                    const toplamAdet = kayitlar.reduce((a, k) => a + (Number(k.miktar) || 0), 0);
                    const kodlar = [...new Set(kayitlar.map(k => getBaseUrunKodu(k.urun_kodu)))];
                    kartlar.push(`
                        <div class="p-3 rounded-xl border-2 border-purple-300 bg-purple-50/60 flex flex-col justify-between">
                            <div>
                                <div class="flex justify-between items-center text-xs mb-1">
                                    <span class="font-mono font-bold px-2 py-0.5 rounded text-purple-950 bg-purple-200">🔒 ${escapeHtml(rafKodu)}</span>
                                    <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-700 text-white">KARANTİNA (${kayitlar.length} Kayıt)</span>
                                </div>
                                <p class="font-mono text-[10px] font-bold text-purple-900 truncate">${escapeHtml(kodlar.join(', '))}</p>
                                <h5 class="font-bold text-xs text-slate-800 line-clamp-1">${escapeHtml(kayitlar[0].urun_adi)}</h5>
                                <p class="text-[10px] text-amber-900 truncate mt-0.5" title="${escapeHtml(kayitlar[0].kusur_aciklamasi)}">Kusur: ${escapeHtml(kayitlar[0].kusur_aciklamasi)}</p>
                            </div>
                            <div class="mt-2 flex flex-wrap justify-between items-center gap-1 text-xs pt-1.5 border-t border-purple-200">
                                <span>Defolu: <strong class="text-purple-900">${toplamAdet} ad.</strong></span>
                                <div class="flex items-center gap-1">
                                    <span class="text-[10px] font-semibold text-purple-700">Stoğa Dahil Değil</span>
                                    ${canDeleteShelfUI ? `<button type="button" onclick="openRafSilModal('${escapeJsAttr(rafKodu)}')" class="bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-300 text-[10px] font-bold px-2 py-0.5 rounded transition">Raf Sil</button>` : ''}
                                </div>
                            </div>
                        </div>
                    `);
                } else {
                    const konumAciklama = parsed
                        ? `K Blok (Karantina) • ${parsed.koridor}. Koridor • ${parsed.goz}. Göz`
                        : 'Karantina Rafı';
                    kartlar.push(`
                        <div class="p-3 rounded-xl border border-purple-200 bg-purple-50/20 flex flex-col justify-between">
                            <div>
                                <div class="flex justify-between items-center text-xs mb-1">
                                    <span class="font-mono font-bold px-2 py-0.5 rounded text-purple-900 bg-purple-100">🔒 ${escapeHtml(rafKodu)}</span>
                                    <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-600 text-white">BOŞ K-RAFI</span>
                                </div>
                                <p class="text-[11px] font-semibold text-slate-600 mt-1">${escapeHtml(konumAciklama)}</p>
                            </div>
                            <div class="mt-2 pt-1.5 border-t border-purple-100 flex items-center justify-between gap-1">
                                <span class="text-[10px] text-purple-700 font-semibold">✓ Defolu ürün kabulüne müsait</span>
                                ${canDeleteShelfUI ? `<button type="button" onclick="openRafSilModal('${escapeJsAttr(rafKodu)}')" class="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold px-2 py-0.5 rounded transition">Raf Sil</button>` : ''}
                            </div>
                        </div>
                    `);
                }
            });
        }
    }

    if (kartlar.length === 0) {
        el.innerHTML = '<div class="col-span-full p-6 text-center text-xs text-slate-400">Filtreye uygun raf veya ürün kaydı bulunamadı.</div>';
        return;
    }

    el.innerHTML = kartlar.join('');
}
const filterRafListesi = () => renderRafHaritasi(document.getElementById('raf-filtre-input')?.value || '');

function renderMinStokYonetimi() {
    const tbody = document.getElementById('min-stok-tablo-body');
    if (!tbody) return;
    if (ilkVeriDurumu !== 'hazir') {
        tbody.innerHTML = ilkVeriDurumu === 'hata' ? getTableErrorRowHtml(8) : getTableLoadingRowHtml(8);
        return;
    }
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
            <tr class="odd:bg-white/85 even:bg-[#FFF5F6] hover:bg-rose-100/45 ${kritikMi ? '!bg-rose-100/65' : ''}">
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
        const res = await apiFetch('/api/urunler', {
            method: 'PATCH',
            body: { id: urunId, kritik_stok: yeniMin }
        });
        if (res?.queued) return;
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

    const items = cikisSepeti.map(i => ({ urunId: i.urunId, adet: i.adet }));
    const seciliRaw = (document.getElementById('cikis-secili-emir-id')?.value || '').trim();
    const seciliMiktarRaw = (document.getElementById('cikis-secili-emir-miktar')?.value || '').trim();
    let emirId = seciliRaw ? parseInt(seciliRaw, 10) : null;
    let expectedEmirMiktar = seciliMiktarRaw ? parseInt(seciliMiktarRaw, 10) : null;

    if (!emirId) {
        const autoEmir = findMatchingOpenCikisEmriClient(items, magaza);
        if (autoEmir) {
            emirId = Number(autoEmir.id);
            expectedEmirMiktar = Number(autoEmir.miktar) || null;
        }
    }

    if (emirId) {
        const emir = APP_STATE.onayTalepleri.find(t => Number(t.id) === emirId && (t.tip === 'MAGAZA_TALEBI' || t.tip === 'FABRIKA_IADE'));
        if (emir && emir.durum === 'ONAYLANDI') {
            const emirUrun = findUrunFromTalep(emir);
            if (emirUrun) {
                const match = items.find(it => Number(it.urunId) === Number(emirUrun.id));
                if (!match) {
                    return showToast(`HATA: Seçili Sevkiyat Emri #${emirId} için ${emir.urun} ürün/bedenini seçmelisiniz (veya bağlantıyı kaldırın).`, 'error');
                }
                if (Number(match.adet) > (Number(emir.miktar) || 0)) {
                    return showToast(`HATA: Seçili Sevkiyat Emri #${emirId} için en fazla ${emir.miktar} adet çıkış yapılabilir.`, 'error');
                }
            }
        }
    }

    if (btn) btn.disabled = true;
    try {
        const payload = {
            operation: 'cikis',
            magaza,
            items,
            requestId: createClientRequestId('ck')
        };
        if (emirId) payload.emirId = emirId;
        if (emirId && expectedEmirMiktar) payload.expectedEmirMiktar = expectedEmirMiktar;

        const res = await apiFetch('/api/stok', {
            method: 'POST',
            body: payload
        });

        cikisSepeti = [];
        temizleSeciliCikisEmri();
        e.target.reset();
        renderCikisSepeti();
        if (res?.queued) return;
        await syncFromServer(true);

        showToast(
            `SEVKİYAT: ${res.itemCount} beden, toplam ${res.toplamAdet} adet ${magaza} için çıkış yapıldı.` +
            (res.matchedOrders ? ` ${res.matchedOrders} yönetici emri "Çıkışı Yapıldı" oldu.` : '') +
            (res.partialOrders
                ? ` ${res.partialOrders} yönetici emrinde kısmi sevkiyat düşüldü, kalan miktar iş emrinde güncellendi` +
                  (res.notifiedPartialCount ? ' ve yöneticiye bildirildi.' : '.')
                : ''),
            'success'
        );
    } catch (err) {
        if (err && (err.status === 409 || err.data?.conflict === true)) {
            cikisSepeti = [];
            temizleSeciliCikisEmri();
            e.target.reset();
            renderCikisSepeti();
            await syncFromServer(true);
            showToast(err.message || 'İş emri çakışması: Bu sevkiyat emri daha önce başka bir personel tarafından tamamlandı.', 'error');
            return;
        }
        showToast(`İşlem Hatası: ${err.message}`, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

function renderCikisHareketleri() {
    let bugunToplam = 0;
    const el = document.getElementById('cikis-hareket-tablo');
    if (!el) return;
    const topEl = document.getElementById('bugun-cikis-toplam');
    if (ilkVeriDurumu !== 'hazir') {
        if (topEl) topEl.textContent = ilkVeriDurumu === 'hata' ? '—' : '…';
        el.innerHTML = ilkVeriDurumu === 'hata' ? getTableErrorRowHtml(6) : getTableLoadingRowHtml(6);
        return;
    }
    el.innerHTML = APP_STATE.cikisHareketleri.map(c => {
        if (isBugunTs(c.ts)) {
            bugunToplam += Number(c.miktar) || 0;
        }
        return `<tr class="odd:bg-white/85 even:bg-[#F5FFFD] hover:bg-teal-100/40">` +
            `<td class="p-2.5 font-mono text-slate-500">${escapeHtml(c.saat)}</td>` +
            `<td class="p-2.5"><span class="font-mono font-bold block">${escapeHtml(c.urunKodu)}</span><span>${escapeHtml(c.urunAdi)}</span></td>` +
            `<td class="p-2.5 text-rose-600 font-bold">-${Number(c.miktar)}</td>` +
            `<td class="p-2.5 font-mono text-godeer-blue">${escapeHtml(c.raf)}</td>` +
            `<td class="p-2.5 font-medium">${escapeHtml(c.magaza)}</td>` +
            `<td class="p-2.5 text-slate-500">${escapeHtml(c.personel)}</td>` +
            `</tr>`;
    }).join('');
    if (topEl) topEl.textContent = `${bugunToplam.toLocaleString('tr-TR')} adet`;
}

function parseKismiSevkBilgisi(baslik) {
    const m = String(baslik || '').match(/Kısmi Sevk \((\d+) ad\. gönderildi(?:,\s*(\d+) ad\. kaldı)?\)(?::\s*([^|]+))?/i);
    if (!m) return null;
    return {
        gonderilen: Number(m[1]) || 0,
        kalan: m[2] != null ? Number(m[2]) : null,
        personel: (m[3] || '').trim()
    };
}

function renderBekleyenCikislar() {
    const listEl = document.getElementById('cikis-bekleyen-listesi');
    const tamamlananEl = document.getElementById('cikis-tamamlanan-listesi');
    const rozetEl = document.getElementById('cikis-bekleyen-rozet');
    const bekleyenSayacEl = document.getElementById('cikis-bekleyen-sutun-sayac');
    const tamamlananSayacEl = document.getElementById('cikis-tamamlanan-sutun-sayac');
    if (!listEl) return;

    if (ilkVeriDurumu !== 'hazir') {
        if (rozetEl) rozetEl.classList.add('hidden');
        const placeholder = ilkVeriDurumu === 'hata' ? '—' : '…';
        if (bekleyenSayacEl) bekleyenSayacEl.textContent = placeholder;
        if (tamamlananSayacEl) tamamlananSayacEl.textContent = placeholder;
        const blockHtml = ilkVeriDurumu === 'hata' ? getBlockErrorHtml() : getBlockLoadingHtml();
        listEl.innerHTML = blockHtml;
        if (tamamlananEl) tamamlananEl.innerHTML = blockHtml;
        return;
    }

    const emirler = APP_STATE.onayTalepleri.filter(t => t.tip === 'MAGAZA_TALEBI' || t.tip === 'FABRIKA_IADE');
    const bekleyen = emirler
        .filter(t => t.durum === 'ONAYLANDI')
        .sort((a, b) => (b.sortTs - a.sortTs) || (b.id - a.id));
    const tumBiten = emirler
        .filter(t => t.durum === 'TAMAMLANDI')
        .sort((a, b) => (b.sortTs - a.sortTs) || (b.id - a.id));
    const biten = tumBiten.slice(0, 15);

    if (rozetEl) {
        if (bekleyen.length > 0) {
            rozetEl.textContent = `${bekleyen.length} Bekleyen`;
            rozetEl.classList.remove('hidden');
        } else {
            rozetEl.classList.add('hidden');
        }
    }
    if (bekleyenSayacEl) bekleyenSayacEl.textContent = bekleyen.length;
    if (tamamlananSayacEl) tamamlananSayacEl.textContent = tumBiten.length;

    const seciliCikisEmirId = Number(document.getElementById('cikis-secili-emir-id')?.value || 0);
    const queuedCikisMap = getQueuedOrderStatusMap().cikis || {};

    const kart = (t, bitti) => {
        const u = findUrunFromTalep(t);
        const mevcutStok = u ? (Number(u.mevcut_stok) || 0) : null;
        const emirMiktar = Number(t.miktar) || 0;
        const stokYetersiz = !bitti && u !== null && emirMiktar > mevcutStok;
        const eldekiGonderilebilir = stokYetersiz && mevcutStok > 0;
        const eksikAdet = stokYetersiz ? (emirMiktar - mevcutStok) : 0;
        const kismi = parseKismiSevkBilgisi(t.baslik);
        const seciliMi = !bitti && seciliCikisEmirId === Number(t.id);
        const queueState = !bitti ? queuedCikisMap[Number(t.id)] : null;
        const queueBadge = queueState === 'conflict'
            ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-600 text-white">⚠️ Kuyruk Çakışması</span>'
            : (queueState === 'pending' || queueState === 'syncing')
                ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-200 text-amber-950">⏳ Kuyruğunuzda</span>'
                : '';
        const talepRe = new RegExp(`Talep #${Number(t.id)}\\b`);
        const zatenBildirildi = stokYetersiz && APP_STATE.onayTalepleri.some(
            b => b.tip === 'TEDARIK_TALEBI' && (b.durum === 'BEKLEMEDE' || b.durum === 'ONAYLANDI') && talepRe.test(String(b.baslik || ''))
        );

        let uyariAlani = '';
        if (stokYetersiz) {
            uyariAlani = `<div class="mt-1.5 pt-1.5 border-t border-rose-200 flex flex-col gap-1">
                <div class="flex items-center justify-between gap-2">
                    <span class="text-[11px] font-bold text-rose-700">⚠️ ${kismi && mevcutStok === 0 ? `Kalan ${emirMiktar} ad. için stok bekleniyor` : `Yetersiz Stok (Mevcut: ${mevcutStok} ad. • Eksik: ${eksikAdet} ad.)`}</span>
                    ${zatenBildirildi
                        ? '<span class="shrink-0 text-[10px] font-bold px-2 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-200">✔ Yöneticiye Bildirildi</span>'
                        : `<button type="button" onclick="bildirYetersizStok(${Number(t.id)})" class="shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition">⚠️ Yetersiz Stok Bildir</button>`
                    }
                </div>
                ${eldekiGonderilebilir
                    ? `<p class="text-[10px] text-slate-600 leading-snug">ℹ️ Eldeki <strong>${mevcutStok} adedi</strong> aşağıdaki <strong>Sevkiyat Çıkış Emri</strong> formundan elle girerek düşebilirsiniz; kalan miktar iş emrinde ve yönetici bildiriminde otomatik güncellenir.</p>`
                    : ''
                }
            </div>`;
        }

        const kismiBilgiSatiri = kismi && kismi.gonderilen > 0
            ? (!bitti
                ? `<div class="text-[10px] font-bold px-2 py-1 rounded-lg bg-amber-100/80 text-amber-900 border border-amber-300 flex items-center justify-between gap-1">
                        <span>📦 Kısmi Sevk: <strong>${kismi.gonderilen} ad.</strong> gönderildi</span>
                        <span class="text-amber-700">İlk Emir: ${kismi.gonderilen + emirMiktar} ad.</span>
                   </div>`
                : `<div class="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                        📦 Önceki kısmi sevk (${kismi.gonderilen} ad.) ile toplam ${kismi.gonderilen + emirMiktar} ad. tamamlandı
                   </div>`)
            : '';

        const secimSatiri = !bitti && currentAllowedViews.includes('cikis')
            ? `<div class="mt-1.5 pt-1.5 border-t border-slate-200 flex items-center justify-between gap-2">
                <span class="text-[10px] text-slate-400 truncate">Bu iş emriyle çıkış yapmak için bağlayın</span>
                <button type="button" onclick="${seciliMi ? 'temizleSeciliCikisEmri()' : `secCikisEmri(${Number(t.id)})`}" class="shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-lg ${seciliMi ? 'bg-amber-600 text-white' : 'bg-amber-100 hover:bg-amber-200 text-amber-950'} shadow-sm transition">${seciliMi ? '✔ Seçili Emir' : '📌 İş Emrini Seç'}</button>
            </div>`
            : '';

        const anaBaslik = String(t.baslik || '').split(' | ')[0];
        return `
        <div class="p-3 bg-white rounded-xl border ${bitti ? 'border-emerald-300' : (seciliMi ? 'border-2 border-amber-600 bg-amber-50/40' : (stokYetersiz ? 'border-rose-400 bg-rose-50/30' : 'border-amber-300'))} shadow-sm flex flex-col gap-1 text-xs">
            <div class="flex items-center justify-between gap-1 text-[10px] font-bold ${bitti ? 'text-emerald-800' : 'text-amber-800'}">
                <span class="truncate" title="${escapeHtml(t.baslik)}">${escapeHtml(anaBaslik)}</span>
                <span class="${bitti ? 'bg-emerald-100' : 'bg-amber-100'} px-1.5 py-0.5 rounded shrink-0">${escapeHtml(t.islemTarihi || t.tarih)}</span>
            </div>
            <h5 class="font-bold text-slate-800">${escapeHtml(t.urun)}</h5>
            ${kismiBilgiSatiri}
            <div class="flex items-center justify-between gap-2">
                <p class="text-slate-600">${!bitti && kismi ? 'Kalan Sevk:' : 'Sevk Adedi:'} <strong class="text-rose-600 font-black">${emirMiktar} Adet</strong>${mevcutStok !== null && !bitti ? ` <span class="text-slate-400">(Stok: ${mevcutStok})</span>` : ''}</p>
                <div class="flex items-center gap-1 shrink-0">
                    ${queueBadge}
                    <span class="font-bold text-[10px] px-2 py-0.5 rounded ${bitti ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                        ${bitti ? '✔ Çıkışı Yapıldı' : (kismi ? '⏳ Kalan Bekliyor' : '⏳ Çıkış Bekliyor')}
                    </span>
                </div>
            </div>
            ${uyariAlani}
            ${secimSatiri}
        </div>`;
    };

    listEl.innerHTML = bekleyen.length === 0
        ? '<div class="p-3 text-center text-xs text-amber-800 italic bg-white/80 rounded-xl border border-amber-200/60">Bekleyen çıkış / sevkiyat iş emri bulunmuyor.</div>'
        : bekleyen.map(t => kart(t, false)).join('');
    if (tamamlananEl) {
        tamamlananEl.innerHTML = biten.length === 0
            ? '<div class="p-3 text-center text-xs text-teal-800 italic bg-white/80 rounded-xl border border-teal-200/60">Henüz çıkışı tamamlanan iş emri bulunmuyor.</div>'
            : biten.map(t => kart(t, true)).join('');
    }
}

async function bildirYetersizStok(talepId) {
    try {
        const res = await apiFetch('/api/talepler', {
            method: 'POST',
            body: { action: 'yetersiz_stok_bildir', talepId }
        });
        if (res?.queued) return;
        await syncFromServer(true);
        showToast('Yetersiz stok geri bildirimi yöneticiye iletildi.', 'warning');
    } catch (err) {
        showToast(`Bildirim Hatası: ${err.message}`, 'error');
    }
}

// ==========================================
// 9. YÖNETİCİ KPI, ONAY MASASI & ÇOKLU BEDEN TEDARİK
// ==========================================
function canCurrentUserTedarik() {
    return currentAllowedViews.includes('kontrol') || currentAllowedViews.includes('yonetici');
}

function getAktifTedarikIstekleriMap() {
    const map = new Map();
    (APP_STATE.onayTalepleri || []).forEach(t => {
        if (t.tip !== 'FABRIKA_TALEBI') return;
        if (t.durum !== 'ONAYLANDI' && t.durum !== 'ILETILDI') return;
        const u = findUrunFromTalep(t);
        if (!u) return;
        map.set(u.id, (map.get(u.id) || 0) + (Number(t.miktar) || 0));
    });
    return map;
}

function updateYoneticiKPI() {
    const kCesit = document.getElementById('kpi-toplam-cesit');
    const kVaryantAlt = document.getElementById('kpi-toplam-varyant-alt');
    const kStok = document.getElementById('kpi-toplam-stok');
    const kKritik = document.getElementById('kpi-kritik-stok');
    const kOnay = document.getElementById('kpi-bekleyen-onay');
    const kTablo = document.getElementById('kritik-stok-tablo');

    if (ilkVeriDurumu !== 'hazir') {
        const placeholder = ilkVeriDurumu === 'hata' ? '—' : '…';
        if (kCesit) kCesit.textContent = placeholder;
        if (kVaryantAlt) kVaryantAlt.textContent = ilkVeriDurumu === 'hata' ? 'Veri alınamadı' : 'Yükleniyor…';
        if (kStok) kStok.textContent = placeholder;
        if (kKritik) kKritik.textContent = placeholder;
        if (kOnay) kOnay.textContent = placeholder;
        if (kTablo) {
            kTablo.innerHTML = ilkVeriDurumu === 'hata' ? getTableErrorRowHtml(6) : getTableLoadingRowHtml(6);
        }
        return;
    }

    const kritik = APP_STATE.urunler.filter(u => u.mevcut_stok <= u.kritik_stok);
    const gruplar = getAnaUrunGruplari();

    if (kCesit) kCesit.textContent = gruplar.length;
    if (kVaryantAlt) kVaryantAlt.textContent = `${gruplar.length} Ana Model / ${APP_STATE.urunler.length} Beden`;
    if (kStok) kStok.textContent = APP_STATE.urunler.reduce((a, u) => a + u.mevcut_stok, 0).toLocaleString('tr-TR');
    if (kKritik) kKritik.textContent = kritik.length;
    if (kOnay) kOnay.textContent = APP_STATE.onayTalepleri.filter(t => t.durum === 'BEKLEMEDE' && t.tip !== 'FABRIKA_TALEBI').length;
    if (kTablo) {
        const aktifTedarikMap = getAktifTedarikIstekleriMap();
        kTablo.innerHTML = kritik.map(u => {
            const baseKod = getBaseUrunKodu(u);
            const istenenToplam = aktifTedarikMap.get(u.id) || 0;
            return `<tr class="odd:bg-white/85 even:bg-[#FFF5F6] hover:bg-rose-100/50 ${istenenToplam > 0 ? '!bg-indigo-50/80' : ''}">
                <td class="p-2 font-mono font-bold text-slate-700">${escapeHtml(baseKod)}</td>
                <td class="p-2 font-semibold text-slate-800">${escapeHtml(getBaseUrunAdi(u))}</td>
                <td class="p-2 font-black text-slate-700">${escapeHtml(u.beden)}</td>
                <td class="p-2 font-black text-rose-600">${u.mevcut_stok} ad.</td>
                <td class="p-2 font-mono text-blue-700">${escapeHtml(u.raf_konumu)}</td>
                <td class="p-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <button onclick="tetikleSiparis('${escapeJsAttr(baseKod)}', ${u.id})" class="bg-rose-600 hover:bg-rose-700 text-white px-2 py-1 rounded text-[10px] font-semibold whitespace-nowrap">Tedarik İste</button>
                        ${istenenToplam > 0
                            ? `<span class="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded bg-indigo-100 text-indigo-800 border border-indigo-200 whitespace-nowrap" title="Bekleyen tedarik talebi: +${istenenToplam} adet">✔ Tedarik İstendi</span>`
                            : ''
                        }
                    </div>
                </td>
            </tr>`;
        }).join('');
    }
}

function renderOnayTalepleri() {
    const container = document.getElementById('onay-talepleri-listesi');
    const gecmisEl = document.getElementById('onay-gecmis-listesi');
    if (ilkVeriDurumu !== 'hazir') {
        const html = ilkVeriDurumu === 'hata' ? getBlockErrorHtml() : getBlockLoadingHtml();
        if (container) container.innerHTML = html;
        if (gecmisEl) gecmisEl.innerHTML = html;
        return;
    }
    if (container) {
        const bekleyenler = APP_STATE.onayTalepleri.filter(t => t.durum === 'BEKLEMEDE' && t.tip !== 'FABRIKA_TALEBI');

        if (bekleyenler.length === 0) {
            container.innerHTML = '<p class="text-xs text-slate-400 italic py-3 text-center">Bekleyen mağaza sevkiyat veya fabrika iade onayı bulunmuyor.</p>';
        } else {
            container.innerHTML = bekleyenler.map(t => {
                if (t.tip === 'GIRIS_UYUSMAZLIK') {
                    const p = parseUyusmazlikTutanak(t);
                    const u = findUrunFromTalep(t);
                    const baseKod = u ? getBaseUrunKodu(u) : '';
                    const emir = p.emirId ? APP_STATE.onayTalepleri.find(x => x.id === p.emirId) : null;
                    const emirAktif = !!emir && (emir.durum === 'ONAYLANDI' || emir.durum === 'ILETILDI');
                    const fark = p.beklenen !== null ? Number(t.miktar) - p.beklenen : 0;
                    const farkTxt = fark < 0 ? `▼ ${Math.abs(fark)} ad. eksik` : (fark > 0 ? `▲ ${fark} ad. fazla` : 'adet aynı');
                    const guncellenebilir = emirAktif && Number(t.miktar) > 0 && fark !== 0;
                    return `
                    <div class="p-3 rounded-xl border-2 border-rose-300 bg-rose-50/70 flex flex-col gap-2 transition">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-700 text-white">📝 Sevkiyat Uyuşmazlık Tutanağı</span>
                            <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-white text-rose-800 border border-rose-200">${escapeHtml(p.tur || 'Uyuşmazlık')}</span>
                            <span class="text-[10px] text-slate-500 font-mono">Emir #${Number(p.emirId) || '-'} • ${escapeHtml(t.tarih)}</span>
                            ${!emirAktif ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-600">Emir artık aktif değil</span>' : ''}
                        </div>
                        <h5 class="font-bold text-xs text-slate-800">${escapeHtml(t.urun)}</h5>
                        <div class="grid grid-cols-3 gap-1.5 text-[11px]">
                            <div class="p-1.5 rounded-lg bg-white border border-slate-200">Emirdeki: <strong>${p.beklenen ?? '-'} ad.</strong>${p.beklenenBeden ? ` (${escapeHtml(p.beklenenBeden)})` : ''}</div>
                            <div class="p-1.5 rounded-lg bg-white border border-rose-200">Gelen: <strong class="text-rose-700">${Number(t.miktar)} ad.</strong>${p.gelenBeden ? ` (${escapeHtml(p.gelenBeden)})` : ''}</div>
                            <div class="p-1.5 rounded-lg bg-white border border-slate-200 font-bold ${fark < 0 ? 'text-rose-700' : (fark > 0 ? 'text-amber-700' : 'text-slate-500')}">${farkTxt}</div>
                        </div>
                        <p class="text-[11px] text-slate-700 break-words">📝 ${escapeHtml(p.not)} <span class="text-slate-400">— 👤 ${escapeHtml(p.acan || '-')}</span></p>
                        <div class="flex flex-wrap items-center gap-1.5">
                            ${guncellenebilir ? `<button onclick="cozUyusmazlikTutanagi(${t.id}, 'emri_guncelle')" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-2.5 py-1.5 rounded-lg font-semibold">✔ Emri ${Number(t.miktar)} Adede Güncelle</button>` : ''}
                            ${fark < 0 && baseKod ? `<button onclick="tetikleSiparis('${escapeJsAttr(baseKod)}', ${u.id})" class="bg-rose-600 hover:bg-rose-700 text-white text-xs px-2.5 py-1.5 rounded-lg font-semibold">Eksik İçin Tedarik İste</button>` : ''}
                            ${emirAktif ? `<button onclick="cozUyusmazlikTutanagi(${t.id}, 'emri_iptal')" class="bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs px-2.5 py-1.5 rounded-lg font-semibold">✖ Emri İptal Et</button>` : ''}
                            <button onclick="cozUyusmazlikTutanagi(${t.id}, 'kapat')" class="bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs px-2.5 py-1.5 rounded-lg font-semibold">Bilgi Alındı / Kapat</button>
                        </div>
                    </div>`;
                }
                if (t.tip === 'TEDARIK_TALEBI') {
                    const u = findUrunFromTalep(t);
                    const baseKod = u ? getBaseUrunKodu(u) : '';
                    const uId = u ? u.id : 'null';
                    const kismiMi = /^Kısmi Sevkiyat/i.test(String(t.baslik || ''));
                    return `
                    <div class="p-3 rounded-xl border ${kismiMi ? 'border-amber-400 bg-amber-50/70' : 'border-rose-300 bg-rose-50/70'} flex flex-col md:flex-row md:items-center justify-between gap-2 transition">
                        <div>
                            <span class="text-[10px] font-bold px-2 py-0.5 rounded ${kismiMi ? 'bg-amber-600' : 'bg-rose-600'} text-white">
                                ${kismiMi ? '📦 Kısmi Sevkiyat &amp; Kalan Eksik Stok Bildirimi' : '⚠️ Yetersiz Stok Bildirimi'}
                            </span>
                            <h5 class="font-bold text-xs text-slate-800 mt-1">${escapeHtml(t.baslik)}</h5>
                            <p class="text-[11px] text-slate-600">${escapeHtml(t.urun)} &bull; <strong class="text-rose-700">Kalan Eksik: ${Number(t.miktar)} Adet</strong> &bull; <span class="text-slate-400 font-mono">${escapeHtml(t.tarih)}</span></p>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            ${baseKod ? `<button onclick="tetikleSiparis('${escapeJsAttr(baseKod)}', ${uId}, ${Number(t.miktar)})" class="bg-rose-600 hover:bg-rose-700 text-white text-xs px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1">Tedarik İste</button>` : ''}
                            <button onclick="reddetTalep(${t.id})" class="bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs px-2.5 py-1.5 rounded-lg font-semibold">Kapat</button>
                        </div>
                    </div>`;
                }

                return `
                <div class="p-3 rounded-xl border border-amber-200/80 bg-white/90 hover:bg-white flex flex-col md:flex-row md:items-center justify-between gap-2 transition">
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

    if (gecmisEl) {
        const gecmis = APP_STATE.onayTalepleri.filter(t => t.durum !== 'BEKLEMEDE' || t.tip === 'FABRIKA_TALEBI')
            .sort((a, b) => (b.sortTs - a.sortTs) || (b.id - a.id));

        const kartlar = gecmis.map(t => {
            let badgeClass = 'bg-slate-100 text-slate-700';
            let durumText = t.durum;
            if (t.tip === 'GIRIS_UYUSMAZLIK') {
                badgeClass = 'bg-rose-700 text-white shadow-sm';
                durumText = '📝 UYUŞMAZLIK TUTANAĞI • KARARA BAĞLANDI';
            } else if (t.tip === 'FABRIKA_TALEBI') {
                if (t.durum === 'TAMAMLANDI') {
                    badgeClass = 'bg-emerald-600 text-white shadow-sm';
                    durumText = '✔ GİRİŞ TAMAMLANDI';
                } else if (t.durum === 'REDDEDILDI') {
                    badgeClass = 'bg-rose-100 text-rose-700';
                    durumText = '✖ GİRİŞ EMRİ İPTAL EDİLDİ';
                } else {
                    badgeClass = 'bg-indigo-100 text-indigo-800';
                    durumText = 'TEDARİK İSTENDİ';
                }
            } else if (t.tip === 'TEDARIK_TALEBI') {
                if (t.durum === 'TAMAMLANDI') {
                    badgeClass = 'bg-emerald-100 text-emerald-800';
                    durumText = '✔ EKSİK STOK BİLDİRİMİ • SEVKİYAT TAMAMLANDI';
                } else {
                    badgeClass = 'bg-amber-100 text-amber-800';
                    durumText = '📋 EKSİK STOK BİLDİRİMİ • İNCELENDİ';
                }
            } else if (t.durum === 'ONAYLANDI') {
                const kismi = parseKismiSevkBilgisi(t.baslik);
                if (kismi && kismi.gonderilen > 0) {
                    badgeClass = 'bg-amber-100 text-amber-900 border border-amber-300';
                    durumText = `📦 KISMİ SEVK (${kismi.gonderilen} AD.) • KALAN ${Number(t.miktar)} AD. BEKLİYOR`;
                } else {
                    badgeClass = 'bg-blue-100 text-blue-700';
                    durumText = 'ONAYLANDI • SEVK BEKLİYOR';
                }
            } else if (t.durum === 'REDDEDILDI') {
                badgeClass = 'bg-rose-100 text-rose-700';
                durumText = 'REDDEDİLDİ';
            } else if (t.durum === 'TAMAMLANDI') {
                const kismi = parseKismiSevkBilgisi(t.baslik);
                badgeClass = 'bg-teal-100 text-teal-800';
                durumText = kismi && kismi.gonderilen > 0
                    ? `✔ SEVK EDİLDİ (TOPLAM ${kismi.gonderilen + Number(t.miktar)} AD.)`
                    : '✔ SEVK EDİLDİ';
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
                <div class="p-2.5 rounded-lg border ${t.tip === 'FABRIKA_TALEBI' && t.durum === 'TAMAMLANDI' ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-white/90'} flex flex-col gap-1">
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
                    ? `<div class="sticky top-0 z-10 bg-[#F4F6FA]/95 backdrop-blur text-[10px] font-black uppercase tracking-wider text-indigo-700 pt-2 pb-1 border-b border-indigo-100">── ${escapeHtml(gun)} ──</div>`
                    : '';
                sonGun = gun;
                return baslik + k.html;
            }).join('');
        }
    }
    window.lucide?.createIcons();
}

async function indirOnayGecmisExcel() {
    if (!currentAllowedViews.includes('yonetici')) {
        return showToast('YETKİ HATASI: Onay ve işlem geçmişi Excel raporu yalnızca Yönetici tarafından indirilebilir!', 'error');
    }

    const butonlar = Array.from(document.querySelectorAll('.onay-rapor-btn'));
    if (butonlar.some(b => b.disabled)) return;
    butonlar.forEach(b => { b.disabled = true; });

    try {
        const res = await fetch('/api/rapor', {
            method: 'GET',
            credentials: 'same-origin'
        });

        if (!res.ok) {
            let errMsg = `Rapor oluşturulamadı (HTTP ${res.status})`;
            try {
                const errJson = await res.json();
                if (errJson && errJson.error) errMsg = errJson.error;
            } catch {}
            throw new Error(errMsg);
        }

        const blob = await res.blob();
        const cd = res.headers.get('Content-Disposition') || '';
        const fnMatch = cd.match(/filename="([^"]+)"/i);
        const filename = fnMatch ? fnMatch[1] : `GODEER_Onay_Islem_Gecmisi_Raporu_${new Date().toISOString().slice(0, 10)}.xlsx`;

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);

        showToast('EXCEL RAPORU İNDİRİLDİ: Onay ve işlem geçmişi raporu (.xlsx) bilgisayarınıza kaydedildi.', 'success');
    } catch (err) {
        showToast(`Rapor Hatası: ${err.message}`, 'error');
    } finally {
        butonlar.forEach(b => { b.disabled = false; });
    }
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
            body: { action: 'yapay_talep' },
            skipOfflineQueue: isAuto
        });
        if (res?.queued) return;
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
        const res = await apiFetch('/api/talepler', {
            method: 'PATCH',
            body: { id, action: 'onayla' }
        });
        if (res?.queued) return;
        await syncFromServer(true);
        showToast(`ONAYLANDI: "${talep ? talep.baslik : '#' + id}" onaylandı, Stok Çıkış ekranına sevk emri iletildi.`, 'success');
    } catch (err) {
        showToast(`Onay Hatası: ${err.message}`, 'error');
    }
}

async function reddetTalep(id) {
    const talep = APP_STATE.onayTalepleri.find(t => t.id === id);
    try {
        const res = await apiFetch('/api/talepler', {
            method: 'PATCH',
            body: { id, action: 'reddet' }
        });
        if (res?.queued) return;
        await syncFromServer(true);
        showToast(`REDDEDİLDİ: "${talep ? talep.baslik : '#' + id}" talebi iptal edildi.`, 'info');
    } catch (err) {
        showToast(`Red Hatası: ${err.message}`, 'error');
    }
}

function tetikleSiparis(kod, odakUrunId = null, onerilenAdet = null) {
    if (!canCurrentUserTedarik()) {
        return showToast('YETKİ HATASI: Tedarik talebi yalnızca Yönetici ve Stok Kontrol Personeli tarafından oluşturulabilir!', 'error');
    }
    const cleanKod = getBaseUrunKodu(kod);
    const sel = document.getElementById('tedarik-ana-urun-select');
    if (sel) {
        renderDropdowns(true);
        sel.value = cleanKod;
    }
    renderTedarikBedenTablosu(cleanKod, odakUrunId, onerilenAdet);
    const inputNot = document.getElementById('tedarik-not');
    if (inputNot) inputNot.value = 'Fabrika Tedarik Talebi';
    document.getElementById('modal-tedarik')?.classList.remove('hidden');
}

function onTedarikUrunDegisti() {
    const anaKod = document.getElementById('tedarik-ana-urun-select')?.value || '';
    renderTedarikBedenTablosu(anaKod, null);
}

function renderTedarikBedenTablosu(anaKod, odakUrunId = null, onerilenAdet = null) {
    const tbody = document.getElementById('tedarik-beden-tablo-body');
    if (!tbody) return;
    const varyantlar = getVaryantlarByAnaKod(anaKod);
    if (varyantlar.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="p-3 text-center text-slate-400">Ana ürün seçiniz</td></tr>';
        return;
    }

    const aktifTedarikMap = getAktifTedarikIstekleriMap();
    tbody.innerHTML = varyantlar.map(u => {
        const kritikMi = u.mevcut_stok <= (u.kritik_stok ?? 0);
        const odakMi = !!(odakUrunId && u.id === odakUrunId);
        const secili = odakMi || kritikMi;
        const varsayilanAdet = odakMi && Number(onerilenAdet) > 0 ? Math.max(50, Number(onerilenAdet)) : 50;
        const istenenToplam = aktifTedarikMap.get(u.id) || 0;
        return `
            <tr class="hover:bg-rose-50/40 ${kritikMi ? 'bg-rose-50/20' : ''}">
                <td class="p-2 text-center">
                    <input type="checkbox" class="tedarik-beden-chk rounded text-rose-600 w-4 h-4" data-urun-id="${u.id}" ${secili ? 'checked' : ''} onchange="onTedarikBedenChk(${u.id})">
                </td>
                <td class="p-2 font-black text-slate-800">
                    ${escapeHtml(u.beden)}
                    ${istenenToplam > 0 ? `<span class="ml-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800">✔ Tedarik İstendi (+${istenenToplam})</span>` : ''}
                </td>
                <td class="p-2 font-mono text-godeer-blue font-bold">${escapeHtml(u.raf_konumu)}</td>
                <td class="p-2">
                    <span class="font-bold ${kritikMi ? 'text-rose-600' : 'text-slate-700'}">${u.mevcut_stok}</span>
                    <span class="text-slate-400"> / ${u.kritik_stok ?? 0}</span>
                </td>
                <td class="p-2">
                    <input type="number" class="tedarik-beden-qty w-20 text-xs font-bold border border-slate-300 rounded-lg px-2 py-1 bg-white outline-none focus:ring-2 focus:ring-rose-500"
                        data-urun-id="${u.id}" min="1" value="${secili ? varsayilanAdet : ''}" placeholder="Adet" oninput="onTedarikBedenInput(${u.id})">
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
        if (res?.queued) return;
        await syncFromServer(true);
        showToast(
            `TEDARİK İSTENDİ: ${res.count} beden, toplam ${res.toplamAdet} adet için tedarik talebi oluşturuldu ve Stok Giriş ekranına görev olarak iletildi.`,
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
    if (ilkVeriDurumu !== 'hazir') {
        tbody.innerHTML = ilkVeriDurumu === 'hata' ? getTableErrorRowHtml(6) : getTableLoadingRowHtml(6);
        return;
    }
    tbody.innerHTML = APP_STATE.personeller.map(p => {
        const alanListesi = Array.isArray(p.alanlar) ? p.alanlar.join(', ') : (p.alanlar || '');
        const initial = (p.ad || '-').charAt(0).toUpperCase();
        return `
        <tr class="odd:bg-white/85 even:bg-[#F5F7FF] hover:bg-indigo-100/45 border-b border-indigo-100/70">
            <td class="p-2.5 font-bold text-slate-800">
                <div class="flex items-center gap-2">
                    <div class="w-6 h-6 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-bold">${escapeHtml(initial)}</div>
                    ${escapeHtml(p.ad)}
                </div>
            </td>
            <td class="p-2.5 font-mono font-bold text-godeer-blue">${escapeHtml(p.username)}</td>
            <td class="p-2.5">
                <span class="font-mono font-bold tracking-widest text-slate-600">****</span>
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
        const res = await apiFetch('/api/personeller', {
            method: 'POST',
            body: { ad, username, sifre, rol, alanlar, rolTipi }
        });
        closeYeniPersonelModal();
        if (res?.queued) return;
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
        const res = await apiFetch('/api/personeller', {
            method: 'DELETE',
            body: { id }
        });
        if (res?.queued) return;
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
        const res = await apiFetch('/api/personeller', {
            method: 'PATCH',
            body: { id, sifre }
        });
        closeResetPasswordModal();
        if (res?.queued) return;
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
        const res = await apiFetch('/api/personeller', {
            method: 'PUT',
            body: { id, ad, username, sifre, rol, rolTipi, alanlar }
        });
        closeEditUserModal();
        if (res?.queued) return;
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
        document.getElementById('karantina-giris-urun-select'),
        document.getElementById('magaza-defolu-ana-urun'),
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
    const allowTedarik = canCurrentUserTedarik();
    if (ilkVeriDurumu !== 'hazir') {
        const cols = allowTedarik ? 9 : 8;
        tbody.innerHTML = ilkVeriDurumu === 'hata' ? getTableErrorRowHtml(cols) : getTableLoadingRowHtml(cols);
        return;
    }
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
                <td colspan="${allowTedarik ? 9 : 8}" class="p-8 text-center">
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
    const aktifTedarikMap = allowTedarik ? getAktifTedarikIstekleriMap() : null;

    tbody.innerHTML = filtered.map(u => {
        const minStok = u.kritik_stok ?? 0;
        const baseKod = getBaseUrunKodu(u);
        const isBosta = u.raf_konumu === 'BOŞTA';
        const istenenToplam = aktifTedarikMap ? (aktifTedarikMap.get(u.id) || 0) : 0;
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
            : `<div class="flex items-center gap-1.5">
                   <span class="font-mono font-bold text-orange-600">${escapeHtml(u.raf_konumu)}</span>
                   ${canPlaceShelf ? `<button type="button" onclick="openRafDegistirModal('${escapeJsAttr(baseKod)}', ${u.id})" title="Ürünün rafını mevcut raflardan seçerek değiştir" class="bg-slate-100 hover:bg-amber-100 text-slate-600 hover:text-amber-800 border border-slate-200 hover:border-amber-300 px-1.5 py-0.5 rounded text-[10px] font-semibold transition">Değiştir</button>` : ''}
               </div>`;

        const minStokCell = isYonetici
            ? `<div class="flex items-center gap-1">
                    <input type="number" id="min-stok-input-${u.id}" min="0" value="${minStok}" class="w-14 text-xs font-bold text-center border border-slate-300 rounded-lg px-1.5 py-1 bg-white outline-none focus:ring-2 focus:ring-indigo-500">
                    <button onclick="updateMinStok(${u.id})" title="Min. Stok Kaydet" class="bg-indigo-600 hover:bg-indigo-700 text-white px-2 py-1 rounded-lg text-[10px] font-bold">Kaydet</button>
               </div>`
            : `<span class="font-bold text-slate-600">${minStok}</span>`;

        const islemCell = allowTedarik
            ? `<td class="p-3">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <button onclick="tetikleSiparis('${escapeJsAttr(baseKod)}', ${u.id})" class="bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 rounded-lg text-xs font-semibold shadow-sm transition whitespace-nowrap">
                            Tedarik İste
                        </button>
                        ${istenenToplam > 0
                            ? `<span class="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg bg-indigo-100 text-indigo-800 border border-indigo-200 whitespace-nowrap" title="Bekleyen tedarik talebi: +${istenenToplam} adet">✔ Tedarik İstendi</span>`
                            : ''
                        }
                    </div>
               </td>`
            : '';

        return `
            <tr class="odd:bg-white/85 even:bg-[#F8FCFF] hover:bg-sky-100/50 border-b border-sky-100/70 ${isBosta ? '!bg-orange-50/80' : (u.mevcut_stok <= minStok ? '!bg-rose-50/75' : '')}">
                <td class="p-3 font-mono font-bold text-godeer-blue">${escapeHtml(baseKod)}</td>
                <td class="p-3 font-semibold text-slate-600">${escapeHtml(u.kategori)}</td>
                <td class="p-3 font-bold text-slate-800">${escapeHtml(getBaseUrunAdi(u))}</td>
                <td class="p-3 text-slate-700 font-black">${escapeHtml(u.beden)}</td>
                <td class="p-3">${rafCell}</td>
                <td class="p-3 font-black text-sm text-slate-900">${u.mevcut_stok}</td>
                <td class="p-3">${minStokCell}</td>
                <td class="p-3">${durumBadge}</td>
                ${islemCell}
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
        const res = await apiFetch('/api/urunler', {
            method: 'PATCH',
            body: { id: urunId, kritik_stok: yeniMin }
        });
        if (res?.queued) return;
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
    const IDS = [
        'giris-urun-select',
        'karantina-giris-urun-select',
        'transfer-urun-select',
        'sayim-urun-select',
        'cikis-urun-select',
        'karantina-cikis-urun-select'
    ];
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
    const TARGET_IDS = ['giris-urun-select', 'karantina-giris-urun-select', 'cikis-urun-select', 'karantina-cikis-urun-select'];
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
            const fallbackTxt = sel.id === 'karantina-cikis-urun-select'
                ? '-- Karantinadaki Ürünü Seçiniz --'
                : '-- Ana Ürün Seçiniz --';
            labelSpan.textContent = opt ? opt.textContent : fallbackTxt;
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
// 13C. ARANABİLİR MEVCUT RAF SEÇİCİ (200+ RAF İÇİN AÇILIR LİSTE)
// ==========================================
function renderRafSeciciler(preserve = true) {
    const tumRaflar = getTumRaflar();
    const dolulukMap = getRafDolulukHaritasi();
    const karantinaRaflari = getKarantinaRaflari();
    const karantinaDolulukMap = getKarantinaRafDolulukHaritasi();

    // Toplam raf rozetlerini güncelle
    const rafPlaceholder = ilkVeriDurumu === 'hata' ? '—' : '…';
    document.querySelectorAll('.raf-toplam-badge').forEach(el => {
        el.textContent = ilkVeriDurumu === 'hazir' ? tumRaflar.length : rafPlaceholder;
    });
    document.querySelectorAll('.karantina-raf-toplam-badge').forEach(el => {
        el.textContent = ilkVeriDurumu === 'hazir' ? karantinaRaflari.length : rafPlaceholder;
    });

    // Stok Giriş log depo filtresine yeni bloklar eklendiyse yansıt
    const girisDepoSel = document.getElementById('giris-log-depo');
    if (girisDepoSel) {
        const bloklar = [...new Set(tumRaflar.map(r => parseRafKoduClient(r)?.blok).filter(Boolean))];
        const depoHtml = '<option value="">Tüm Depo / Raflar (' + tumRaflar.length + ' Raf)</option>' +
            bloklar.map(b => `<option value="${escapeHtml(b)}-">${escapeHtml(getBlokEtiketiClient(b))}</option>`).join('');
        if (girisDepoSel._lastOpts !== depoHtml) {
            const prevDepo = girisDepoSel.value;
            girisDepoSel.innerHTML = depoHtml;
            girisDepoSel._lastOpts = depoHtml;
            if (preserve && [...girisDepoSel.options].some(o => o.value === prevDepo)) girisDepoSel.value = prevDepo;
        }
    }

    const selectIds = ['transfer-hedef-raf', 'yerlestir-hedef-raf', 'degistir-hedef-raf', 'yu-raf'];
    const optionsHtml = '<option value="">-- Mevcut Raflardan Seçiniz --</option>' + tumRaflar.map(kod => {
        const urunler = dolulukMap.get(kod) || [];
        const etiket = urunler.length === 0
            ? `${kod} — BOŞ`
            : `${kod} — DOLU (${getBaseUrunKodu(urunler[0])})`;
        return `<option value="${escapeHtml(kod)}">${escapeHtml(etiket)}</option>`;
    }).join('');

    selectIds.forEach(id => {
        const sel = document.getElementById(id);
        if (!sel || sel.tagName !== 'SELECT') return;
        const prev = sel.value;
        if (sel._rafOptionsHtml !== optionsHtml) {
            sel.innerHTML = optionsHtml;
            sel._rafOptionsHtml = optionsHtml;
        }
        if (preserve && prev && [...sel.options].some(o => o.value === prev)) {
            sel.value = prev;
        } else if (!preserve) {
            sel.value = '';
        }
    });

    // Karantina K-* raf seçicisini yalnızca K ile başlayan karantina raflarıyla doldur
    const karSel = document.getElementById('karantina-giris-raf');
    if (karSel && karSel.tagName === 'SELECT') {
        const prevKar = karSel.value;
        const karOptsHtml = '<option value="">-- K-* Karantina Rafı Seçiniz --</option>' + karantinaRaflari.map(kod => {
            const kayitlar = karantinaDolulukMap.get(kod) || [];
            const toplamAdet = kayitlar.reduce((a, k) => a + (Number(k.miktar) || 0), 0);
            const etiket = kayitlar.length === 0
                ? `${kod} — BOŞ (Karantina Rafı)`
                : `${kod} — KARANTİNADA (${toplamAdet} ad. • ${kayitlar[0].urun_kodu})`;
            return `<option value="${escapeHtml(kod)}">${escapeHtml(etiket)}</option>`;
        }).join('');
        if (karSel._rafOptionsHtml !== karOptsHtml) {
            karSel.innerHTML = karOptsHtml;
            karSel._rafOptionsHtml = karOptsHtml;
        }
        if (preserve && prevKar && [...karSel.options].some(o => o.value === prevKar)) {
            karSel.value = prevKar;
        } else if (!preserve) {
            karSel.value = '';
        }
    }

    if (document.getElementById('sil-transfer-hedef-raf')) {
        const silRafAktif = (document.getElementById('sil-raf-kodu-input')?.value || '').trim().toUpperCase();
        syncSilTransferHedefSelect(silRafAktif, preserve);
    }

    window.refreshSearchableRafDropdowns?.(false);
}

(function installSearchableRafDropdowns() {
    const TARGET_IDS = ['transfer-hedef-raf', 'yerlestir-hedef-raf', 'degistir-hedef-raf', 'sil-transfer-hedef-raf', 'yu-raf', 'karantina-giris-raf'];
    const instances = new Map();
    let popover = null;
    let activeInst = null;
    let filterMode = 'tumu'; // 'tumu' | 'bos'
    let filterBlok = '';

    function ensurePopover() {
        if (popover && popover.el.isConnected) return popover;
        const el = document.createElement('div');
        el.id = 'global-raf-picker-popover';
        el.className = 'hidden fixed bg-white border-2 border-slate-300 rounded-2xl shadow-2xl overflow-hidden flex flex-col';
        el.style.zIndex = '9992';
        el.style.maxHeight = '340px';

        el.innerHTML = `
            <div class="p-2 border-b border-slate-200 bg-slate-50 space-y-1.5">
                <input type="text" id="raf-pop-search" placeholder="🔍 Raf kodu (Örn: A-02, C-01-05) veya ürün ara..." class="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white outline-none focus:ring-2 focus:ring-amber-500">
                <div class="flex flex-wrap items-center justify-between gap-1">
                    <div id="raf-pop-bloklar" class="flex flex-wrap items-center gap-1"></div>
                    <div class="flex items-center gap-1">
                        <button type="button" data-mode="bos" class="raf-pop-mode px-2 py-0.5 rounded text-[10px] font-bold border">Sadece Boş</button>
                        <button type="button" data-mode="tumu" class="raf-pop-mode px-2 py-0.5 rounded text-[10px] font-bold border">Tümü</button>
                    </div>
                </div>
            </div>
            <div id="raf-pop-list" class="overflow-y-auto divide-y divide-slate-100 flex-1 terminal-scroll"></div>
            <div class="p-2 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-[11px]">
                <span id="raf-pop-count" class="text-slate-500 font-semibold">200 raf</span>
                <button type="button" id="raf-pop-add-btn" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] shadow-sm transition">+ Yeni Raf Ekle</button>
            </div>
        `;
        document.body.appendChild(el);

        const searchInput = el.querySelector('#raf-pop-search');
        const bloklarBox = el.querySelector('#raf-pop-bloklar');
        const listBox = el.querySelector('#raf-pop-list');
        const countEl = el.querySelector('#raf-pop-count');
        const addBtn = el.querySelector('#raf-pop-add-btn');

        el.addEventListener('mousedown', ev => ev.stopPropagation());
        el.addEventListener('click', ev => ev.stopPropagation());

        searchInput.addEventListener('input', () => renderPopoverList());
        el.querySelectorAll('.raf-pop-mode').forEach(b => {
            b.addEventListener('click', () => {
                filterMode = b.dataset.mode;
                renderPopoverList();
            });
        });
        addBtn.addEventListener('click', () => {
            const targetId = activeInst ? activeInst.sel.id : null;
            const silinenRaf = targetId === 'sil-transfer-hedef-raf'
                ? (document.getElementById('sil-raf-kodu-input')?.value || '').trim().toUpperCase()
                : '';
            const forceBlok = (targetId === 'karantina-giris-raf' || (silinenRaf && isKarantinaRafClient(silinenRaf)))
                ? KARANTINA_BLOK_CLIENT
                : null;
            closePopover();
            openRafEkleModal(targetId, forceBlok);
        });

        popover = { el, searchInput, bloklarBox, listBox, countEl, addBtn };
        return popover;
    }

    function positionPopover(btn) {
        if (!popover || !btn) return;
        const rect = btn.getBoundingClientRect();
        const width = Math.max(rect.width, Math.min(380, window.innerWidth - 24));
        const left = Math.min(Math.max(12, rect.left), window.innerWidth - width - 12);
        const spaceBelow = window.innerHeight - rect.bottom - 12;
        const spaceAbove = rect.top - 12;

        popover.el.style.width = `${width}px`;
        popover.el.style.left = `${left}px`;

        if (spaceBelow >= 260 || spaceBelow >= spaceAbove) {
            popover.el.style.top = `${rect.bottom + 4}px`;
            popover.el.style.bottom = 'auto';
            popover.el.style.maxHeight = `${Math.min(340, Math.max(180, spaceBelow))}px`;
        } else {
            popover.el.style.top = 'auto';
            popover.el.style.bottom = `${window.innerHeight - rect.top + 4}px`;
            popover.el.style.maxHeight = `${Math.min(340, Math.max(180, spaceAbove))}px`;
        }
    }

    function getYeniUrunCurrentKod() {
        const kodEl = document.getElementById('yu-kod');
        const bedenEl = document.getElementById('yu-beden');
        if (!kodEl) return '';
        const raw = kodEl.value.trim().toUpperCase().replace(/\s+/g, '');
        const bdn = bedenEl ? bedenEl.value.trim().toUpperCase() : '';
        return getBaseUrunKodu({ urun_kodu: raw, beden: bdn });
    }

    function renderPopoverList() {
        if (!popover || !activeInst) return;
        const isYeniUrun = activeInst.sel.id === 'yu-raf';
        const silinenRaf = activeInst.sel.id === 'sil-transfer-hedef-raf'
            ? (document.getElementById('sil-raf-kodu-input')?.value || '').trim().toUpperCase()
            : '';
        const isKarantinaSel = activeInst.sel.id === 'karantina-giris-raf' || (Boolean(silinenRaf) && isKarantinaRafClient(silinenRaf));
        const yeniUrunAnaKod = isYeniUrun ? getYeniUrunCurrentKod() : '';

        const rawRaflar = isKarantinaSel ? getKarantinaRaflari() : getTumRaflar();
        const tumRaflar = silinenRaf ? rawRaflar.filter(r => r !== silinenRaf) : rawRaflar;
        const dolulukMap = isKarantinaSel ? getKarantinaRafDolulukHaritasi() : getRafDolulukHaritasi();
        const mevcutBloklar = [...new Set(tumRaflar.map(r => parseRafKoduClient(r)?.blok).filter(Boolean))];
        popover.addBtn.textContent = isKarantinaSel ? '+ Yeni K-Rafı Ekle' : '+ Yeni Raf Ekle';

        // Blok butonları
        popover.bloklarBox.innerHTML =
            (mevcutBloklar.length > 1
                ? `<button type="button" data-blk="" class="raf-blk-pill px-2 py-0.5 rounded text-[10px] font-bold border ${filterBlok === '' ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-300'}">Tümü</button>`
                : '') +
            mevcutBloklar.map(b =>
                `<button type="button" data-blk="${escapeHtml(b)}" class="raf-blk-pill px-2 py-0.5 rounded text-[10px] font-bold border ${(filterBlok === b || mevcutBloklar.length === 1) ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-300'}">${escapeHtml(b)}</button>`
            ).join('');

        popover.bloklarBox.querySelectorAll('.raf-blk-pill').forEach(btn => {
            btn.addEventListener('click', () => {
                filterBlok = btn.dataset.blk || '';
                renderPopoverList();
            });
        });

        popover.el.querySelectorAll('.raf-pop-mode').forEach(b => {
            const active = b.dataset.mode === filterMode;
            b.className = `raf-pop-mode px-2 py-0.5 rounded text-[10px] font-bold border ${
                active ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-600 border-slate-300'
            }`;
        });

        const q = popover.searchInput.value.trim().toLocaleLowerCase('tr');
        const eslesenler = tumRaflar.filter(kod => {
            const parsed = parseRafKoduClient(kod);
            if (filterBlok && (!parsed || parsed.blok !== filterBlok)) return false;
            const urunler = dolulukMap.get(kod) || [];
            const kendiRafi = isYeniUrun && yeniUrunAnaKod && urunler.some(u => getBaseUrunKodu(u) === yeniUrunAnaKod);
            if (filterMode === 'bos' && urunler.length > 0 && !kendiRafi) return false;
            if (!q) return true;
            const urunTxt = urunler.map(u => `${getBaseUrunKodu(u)} ${getBaseUrunAdi(u)} ${u.kusur_aciklamasi || ''}`).join(' ');
            const blkTxt = parsed ? getBlokEtiketiClient(parsed.blok) : '';
            return `${kod} ${blkTxt} ${urunler.length ? 'dolu karantina' : 'boş bos'} ${urunTxt}`.toLocaleLowerCase('tr').includes(q);
        });

        const bosToplam = tumRaflar.filter(k => !dolulukMap.has(k)).length;
        popover.countEl.textContent = `${eslesenler.length} / ${tumRaflar.length} ${isKarantinaSel ? 'K-rafı' : 'raf'} (${bosToplam} boş)`;

        if (eslesenler.length === 0) {
            popover.listBox.innerHTML = '<div class="p-4 text-center text-xs text-slate-400 italic">Filtreye uygun raf bulunamadı. Aşağıdaki butonla yeni raf ekleyebilirsiniz.</div>';
            return;
        }

        popover.listBox.innerHTML = '';
        eslesenler.forEach(kod => {
            const parsed = parseRafKoduClient(kod);
            const urunler = dolulukMap.get(kod) || [];
            const bosMu = urunler.length === 0;
            const kendiRafi = isYeniUrun && yeniUrunAnaKod && urunler.some(u => getBaseUrunKodu(u) === yeniUrunAnaKod);
            const engelli = isYeniUrun && !bosMu && !kendiRafi;
            const secili = activeInst.sel.value === kod;

            const row = document.createElement('button');
            row.type = 'button';
            row.disabled = engelli;
            row.className = `w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 transition ${
                secili
                    ? (isKarantinaSel ? 'bg-purple-700 text-white font-bold' : 'bg-amber-600 text-white font-bold')
                    : engelli
                        ? 'bg-slate-50 text-slate-400 cursor-not-allowed opacity-65'
                        : (isKarantinaSel ? 'text-slate-800 hover:bg-purple-50' : 'text-slate-800 hover:bg-amber-50')
            }`;

            const subTxt = parsed
                ? `${getBlokEtiketiClient(parsed.blok)} • ${parsed.koridor}. Koridor • ${parsed.goz}. Göz`
                : 'Depo Rafı';

            let sagRozet = '';
            if (bosMu) {
                sagRozet = `<span class="shrink-0 px-2 py-0.5 rounded font-bold text-[10px] ${secili ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'}">🟢 BOŞ</span>`;
            } else if (isKarantinaSel) {
                const topAdet = urunler.reduce((a, x) => a + (Number(x.miktar) || 0), 0);
                sagRozet = `<span class="shrink-0 px-2 py-0.5 rounded font-bold text-[10px] ${secili ? 'bg-white/20 text-white' : 'bg-purple-100 text-purple-900'}">🟣 KARANTİNADA (${topAdet} ad.)</span>`;
            } else if (kendiRafi) {
                sagRozet = `<span class="shrink-0 px-2 py-0.5 rounded font-bold text-[10px] ${secili ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-800'}">🔵 Bu Ürünün Rafı</span>`;
            } else {
                const anaKod = getBaseUrunKodu(urunler[0]);
                sagRozet = `<span class="shrink-0 px-2 py-0.5 rounded font-bold text-[10px] ${secili ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'}">🟠 DOLU (${escapeHtml(anaKod)})</span>`;
            }

            row.innerHTML = `
                <div class="min-w-0">
                    <div class="font-mono font-bold text-xs">${escapeHtml(kod)}</div>
                    <div class="text-[10px] truncate ${secili ? 'text-amber-100' : 'text-slate-500'}">${escapeHtml(subTxt)}</div>
                </div>
                ${sagRozet}
            `;

            if (!engelli) {
                row.addEventListener('click', () => {
                    activeInst.sel.dataset.autoSuggested = '0';
                    activeInst.sel.value = kod;
                    activeInst.sel.dispatchEvent(new Event('change', { bubbles: true }));
                    activeInst.sel.dispatchEvent(new Event('input', { bubbles: true }));
                    activeInst.syncLabel();
                    closePopover();
                });
            }
            popover.listBox.appendChild(row);
        });
    }

    function openPopoverFor(inst) {
        const pop = ensurePopover();
        activeInst = inst;
        filterMode = inst.sel.id === 'yu-raf' ? 'bos' : 'tumu';
        filterBlok = '';
        pop.searchInput.value = '';
        pop.el.classList.remove('hidden');
        renderPopoverList();
        positionPopover(inst.btn);
        setTimeout(() => pop.searchInput.focus(), 10);
    }

    function closePopover() {
        if (popover) popover.el.classList.add('hidden');
        activeInst = null;
    }

    window.closeGlobalRafPopover = closePopover;

    function ensureInstance(sel) {
        if (!sel || sel.tagName !== 'SELECT') return null;
        const existing = instances.get(sel.id);
        if (existing) {
            if (existing.sel === sel && existing.wrap.isConnected) return existing;
            instances.delete(sel.id);
        }

        sel.classList.add('hidden');
        const isYu = sel.id === 'yu-raf';
        const isKarantinaSel = sel.id === 'karantina-giris-raf';

        const wrap = document.createElement('div');
        wrap.className = 'relative w-full';

        const btn = document.createElement('button');
        btn.type = 'button';
        if (isYu) {
            btn.style.cssText = 'width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:10px;padding:8px 10px;font-size:13px;background:#fff;color:#0f172a;display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;text-align:left;font-family:ui-monospace,monospace;font-weight:700';
        } else if (isKarantinaSel) {
            btn.className = 'w-full text-left text-xs font-mono font-bold border border-purple-300 rounded-xl px-3 py-2 bg-white hover:bg-purple-50/40 outline-none focus:ring-2 focus:ring-purple-500 flex items-center justify-between gap-2 transition';
        } else {
            btn.className = 'w-full text-left text-xs font-mono font-bold border border-amber-300 rounded-xl px-3 py-2 bg-white hover:bg-amber-50/40 outline-none focus:ring-2 focus:ring-amber-500 flex items-center justify-between gap-2 transition';
        }

        const labelSpan = document.createElement('span');
        labelSpan.className = 'truncate';
        labelSpan.textContent = isKarantinaSel ? '-- K-* Karantina Rafı Seçiniz --' : '-- Mevcut Raflardan Seçiniz --';

        const arrowSpan = document.createElement('span');
        arrowSpan.style.fontSize = '10px';
        arrowSpan.style.color = '#64748b';
        arrowSpan.textContent = '▼';

        btn.appendChild(labelSpan);
        btn.appendChild(arrowSpan);
        wrap.appendChild(btn);
        sel.parentNode.insertBefore(wrap, sel);

        const inst = { sel, wrap, btn, labelSpan };
        instances.set(sel.id, inst);

        function syncLabel() {
            const val = (sel.value || '').trim().toUpperCase();
            if (!val) {
                labelSpan.textContent = isKarantinaSel ? '-- K-* Karantina Rafı Seçiniz --' : '-- Mevcut Raflardan Seçiniz --';
                labelSpan.style.color = '#64748b';
                return;
            }
            const doluluk = isKarantinaSel
                ? (getKarantinaRafDolulukHaritasi().get(val) || [])
                : (getRafDolulukHaritasi().get(val) || []);
            const parsed = parseRafKoduClient(val);
            const blkKisa = parsed ? getBlokEtiketiClient(parsed.blok) : '';
            const durumKisa = doluluk.length === 0
                ? '🟢 BOŞ'
                : (isKarantinaSel
                    ? `🟣 KARANTİNADA (${doluluk.reduce((a, x) => a + (Number(x.miktar) || 0), 0)} ad.)`
                    : `🟠 DOLU (${getBaseUrunKodu(doluluk[0])})`);
            labelSpan.textContent = `${val} — ${durumKisa}${blkKisa ? ' • ' + blkKisa : ''}`;
            labelSpan.style.color = '#0f172a';
        }

        btn.addEventListener('click', ev => {
            ev.stopPropagation();
            if (activeInst === inst && popover && !popover.el.classList.contains('hidden')) {
                closePopover();
            } else {
                openPopoverFor(inst);
            }
        });

        sel.addEventListener('change', syncLabel);
        sel.addEventListener('input', syncLabel);

        inst.syncLabel = syncLabel;
        syncLabel();
        return inst;
    }

    window.refreshSearchableRafDropdowns = (clearOpen = false) => {
        if (clearOpen) closePopover();
        TARGET_IDS.forEach(id => {
            const sel = document.getElementById(id);
            if (!sel) return;
            const inst = ensureInstance(sel);
            if (inst) inst.syncLabel();
        });
        if (activeInst && popover && !popover.el.classList.contains('hidden')) {
            renderPopoverList();
        }
    };

    document.addEventListener('click', e => {
        if (!activeInst) return;
        if (activeInst.wrap.contains(e.target)) return;
        if (popover && popover.el.contains(e.target)) return;
        closePopover();
    });

    window.addEventListener('resize', () => {
        if (activeInst && popover && !popover.el.classList.contains('hidden')) {
            positionPopover(activeInst.btn);
        }
    });

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') closePopover();
    });
})();

// ==========================================
// 14. YENİ ÜRÜN TANIMLAMA ("+ Yeni Ürün Tanımla" butonu)
// ==========================================
(function installYeniUrunModulu() {
    const KATEGORI_ONEK = { 'Kadın': 'W', 'Erkek': 'M', 'Çocuk': 'K', 'Bebek': 'B' };
    const KATEGORI_BLOK = { 'Kadın': 'A', 'Erkek': 'B', 'Çocuk': 'C', 'Bebek': 'D' };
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
      <div class="yu-f yu-full">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:3px">
          <label for="yu-raf" style="margin-bottom:0">Raf Ataması (Mevcut Raflardan Seçin) *</label>
          <button type="button" id="yu-btn-raf-ekle" style="border:1px solid #6ee7b7;background:#ecfdf5;color:#047857;font-size:11px;font-weight:800;padding:2px 8px;border-radius:8px;cursor:pointer">+ Raf Ekle</button>
        </div>
        <select id="yu-raf">
          <option value="">-- Mevcut Raflardan Seçiniz --</option>
        </select>
        <div class="yu-hint">Sistemdeki mevcut boş raflardan seçin; boş raf kalmazsa "+ Raf Ekle" ile yeni raf ekleyin.</div>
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
        <select id="yu-kaynak">
          <option value="">-- Tedarikçi / Kaynak Seçiniz --</option>
          <option value="GODEER Cevahir AVM Mağazası">GODEER Cevahir AVM Mağazası</option>
          <option value="GODEER Zorlu Center Mağazası">GODEER Zorlu Center Mağazası</option>
          <option value="GODEER Mall of Istanbul">GODEER Mall of Istanbul</option>
          <option value="GODEER Denizli Forum Çamlık">GODEER Denizli Forum Çamlık</option>
          <option value="Fabrika">Fabrika</option>
        </select>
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
        $('yu-btn-raf-ekle').addEventListener('click', () => openRafEkleModal('yu-raf'));
        m.addEventListener('mousedown', (e) => { if (e.target === m) closeModal(); });
        $('yu-form').addEventListener('submit', handleSubmit);
        $('yu-kategori').addEventListener('change', () => { applyPrefix(); suggestShelfForCategoryOrKod(true); validateLive(); });
        $('yu-kod').addEventListener('input', () => { suggestShelfForCategoryOrKod(false); validateLive(); });
        ['yu-ad', 'yu-beden', 'yu-renk', 'yu-raf'].forEach(id => {
            $(id).addEventListener('input', validateLive);
            $(id).addEventListener('change', validateLive);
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

    function findRafConflict(raf, baseKod) {
        const urunler = APP_STATE.urunler || [];
        const ayniAnaUrunRafta = baseKod && urunler.some(
            u => String(u.raf_konumu || '').trim().toUpperCase() === raf && getBaseUrunKodu(u) === baseKod
        );
        if (ayniAnaUrunRafta) return null;
        return urunler.find(u => String(u.raf_konumu || '').trim().toUpperCase() === raf) || null;
    }

    function suggestShelfForCategoryOrKod(forceCategoryChange = false) {
        const rafSel = $('yu-raf');
        if (!rafSel) return;
        const beden = $('yu-beden').value.trim().toUpperCase();
        const rawKod = $('yu-kod').value.trim().toUpperCase().replace(/\s+/g, '');
        const baseKod = getBaseUrunKodu({ urun_kodu: rawKod, beden });

        // Mevcut ana ürüne yeni beden ekleniyorsa kendi rafını otomatik seç
        if (baseKod && !/^[WMKB]-?$/.test(baseKod)) {
            const mevcutVaryant = (APP_STATE.urunler || []).find(
                u => getBaseUrunKodu(u) === baseKod && u.raf_konumu && u.raf_konumu !== 'BOŞTA'
            );
            if (mevcutVaryant) {
                if (rafSel.value !== mevcutVaryant.raf_konumu) {
                    rafSel.value = mevcutVaryant.raf_konumu;
                    rafSel.dataset.autoSuggested = '1';
                    rafSel.dispatchEvent(new Event('change', { bubbles: true }));
                }
                return;
            }
        }

        // Yeni ürün ise kategori bloğundaki ilk boş rafı öner (kullanıcı elle seçmediyse)
        if (!rafSel.value || (forceCategoryChange && rafSel.dataset.autoSuggested === '1')) {
            const tercihBlok = KATEGORI_BLOK[$('yu-kategori').value] || 'A';
            const onerilen = getOnerilenBosRaflar(1, tercihBlok)[0] || '';
            rafSel.value = onerilen;
            rafSel.dataset.autoSuggested = '1';
            rafSel.dispatchEvent(new Event('change', { bubbles: true }));
        }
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
            const sahip = findRafConflict(raf, kod);
            if (sahip) {
                msg = `⚠️ ${raf} rafı dolu: ${getBaseUrunKodu(sahip)} (${sahip.beden}) - ${getBaseUrunAdi(sahip)}. Lütfen boş bir raf seçin veya "+ Raf Ekle" ile raf ekleyin.`;
            }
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
        $('yu-alt-list').innerHTML = uniq(urunler.map(u => u.alt_kategori)).map(opt).join('');
        renderRafSeciciler(false);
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
        $('yu-raf').dataset.autoSuggested = '1';
        suggestShelfForCategoryOrKod(true);
        $('yu-raf').addEventListener('change', function markManual(ev) {
            if (ev.isTrusted) $('yu-raf').dataset.autoSuggested = '0';
        }, { once: true });
        m.classList.add('yu-open');
        setTimeout(() => { $('yu-kod').focus(); }, 50);
    }

    function closeModal() {
        window.closeGlobalRafPopover?.();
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
        if (!raf) return setErr('Lütfen mevcut raflardan bir raf seçiniz (boş raf kalmadıysa "+ Raf Ekle" butonunu kullanın).');
        if (isNaN(minStok) || minStok < 0) return setErr('Min. stok eşiği 0 veya daha büyük olmalıdır.');
        if (isNaN(miktar) || miktar < 1) return setErr('İlk kabul miktarı en az 1 olmalıdır.');
        if (!kaynak) return setErr('Lütfen malın nereden geldiğini (Tedarikçi / Kaynak) listeden seçiniz.');

        if (!validateLive()) return;

        btn.disabled = true;
        btn.textContent = 'Kaydediliyor...';
        try {
            const res = await apiFetch('/api/urunler', {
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
            if (res?.queued) return;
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

// =========================================================================
// 15. KARANTİNA DEPOSU (MAĞAZA DEFOLU ÜRÜN GİRİŞ / ÇIKIŞ & AYRI KATALOG)
// =========================================================================
function switchGirisTab(tab) {
    aktifGirisTab = tab === 'karantina' ? 'karantina' : 'normal';
    document.getElementById('giris-tab-normal')?.classList.toggle('hidden', aktifGirisTab !== 'normal');
    document.getElementById('giris-tab-karantina')?.classList.toggle('hidden', aktifGirisTab !== 'karantina');

    const btnNormal = document.getElementById('giris-tab-btn-normal');
    const btnKar = document.getElementById('giris-tab-btn-karantina');
    if (btnNormal) {
        btnNormal.className = aktifGirisTab === 'normal'
            ? 'giris-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-godeer-blue text-white shadow-sm flex items-center gap-1.5 transition'
            : 'giris-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 flex items-center gap-1.5 transition';
    }
    if (btnKar) {
        btnKar.className = aktifGirisTab === 'karantina'
            ? 'giris-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-purple-700 text-white shadow-sm flex items-center gap-1.5 transition'
            : 'giris-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 text-slate-700 hover:bg-purple-100 hover:text-purple-900 flex items-center gap-1.5 transition';
    }
    if (aktifGirisTab === 'karantina') {
        renderBekleyenKarantinaBildirimleri();
        renderKarantinaGirisSepeti();
        renderKarantinaGirisHareketleri();
        renderRafSeciciler(true);
    }
    window.lucide?.createIcons();
}

function switchCikisTab(tab) {
    aktifCikisTab = tab === 'karantina' ? 'karantina' : 'normal';
    document.getElementById('cikis-tab-normal')?.classList.toggle('hidden', aktifCikisTab !== 'normal');
    document.getElementById('cikis-tab-karantina')?.classList.toggle('hidden', aktifCikisTab !== 'karantina');

    const btnNormal = document.getElementById('cikis-tab-btn-normal');
    const btnKar = document.getElementById('cikis-tab-btn-karantina');
    if (btnNormal) {
        btnNormal.className = aktifCikisTab === 'normal'
            ? 'cikis-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-emerald-700 text-white shadow-sm flex items-center gap-1.5 transition'
            : 'cikis-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 flex items-center gap-1.5 transition';
    }
    if (btnKar) {
        btnKar.className = aktifCikisTab === 'karantina'
            ? 'cikis-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-purple-700 text-white shadow-sm flex items-center gap-1.5 transition'
            : 'cikis-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 text-slate-700 hover:bg-purple-100 hover:text-purple-900 flex items-center gap-1.5 transition';
    }
    if (aktifCikisTab === 'karantina') {
        renderKarantinaCikisDropdown(true);
        renderKarantinaCikisSepeti();
        renderKarantinaCikisHareketleri();
    }
    window.lucide?.createIcons();
}

function suggestKarantinaRafForAnaKod(anaKod = '') {
    const rafSel = document.getElementById('karantina-giris-raf');
    if (!rafSel || rafSel.value) return;

    const cleanKod = getBaseUrunKodu(anaKod);
    const karantinaRaflari = getKarantinaRaflari();
    const dolulukMap = getKarantinaRafDolulukHaritasi();

    if (cleanKod) {
        const ayniUrunKaydi = (APP_STATE.karantinaKayitlari || []).find(
            k => k.durum === 'KARANTINADA' && (Number(k.miktar) || 0) > 0 && getBaseUrunKodu(k.urun_kodu) === cleanKod && isKarantinaRafClient(k.karantina_rafi)
        );
        if (ayniUrunKaydi) {
            rafSel.value = ayniUrunKaydi.karantina_rafi;
            rafSel.dispatchEvent(new Event('change', { bubbles: true }));
            return;
        }
    }

    const ilkBos = karantinaRaflari.find(r => !dolulukMap.has(r)) || karantinaRaflari[0] || 'K-01-01';
    rafSel.value = ilkBos;
    rafSel.dispatchEvent(new Event('change', { bubbles: true }));
}

function renderBekleyenKarantinaBildirimleri() {
    const listEl = document.getElementById('karantina-bekleyen-listesi');
    const rozetEl = document.getElementById('karantina-bekleyen-rozet');
    if (!listEl) return;

    if (ilkVeriDurumu !== 'hazir') {
        if (rozetEl) rozetEl.classList.add('hidden');
        listEl.innerHTML = ilkVeriDurumu === 'hata'
            ? getBlockErrorHtml('col-span-full')
            : getBlockLoadingHtml('col-span-full');
        return;
    }

    const tumu = APP_STATE.karantinaBildirimleri || [];
    const bekleyen = tumu.filter(b => b.durum === 'BEKLEMEDE');
    const biten = tumu.filter(b => b.durum === 'TAMAMLANDI').slice(0, 3);

    if (rozetEl) {
        if (bekleyen.length > 0) {
            rozetEl.textContent = `${bekleyen.length} Bekleyen`;
            rozetEl.classList.remove('hidden');
        } else {
            rozetEl.classList.add('hidden');
        }
    }

    if (bekleyen.length + biten.length === 0) {
        listEl.innerHTML = '<div class="col-span-full p-3 text-center text-xs text-purple-900 italic bg-white/75 rounded-xl border border-purple-200/70">Şu an mağazalardan gelen bekleyen defolu ürün bildirimi yok. Doğrudan soldaki formdan giriş yapabilir veya yukarıdan mağaza bildirimi oluşturabilirsiniz.</div>';
        return;
    }

    const queuedKarantinaMap = getQueuedOrderStatusMap().karantina_giris || {};
    const kart = (b, tamamlandi) => {
        const queueState = !tamamlandi ? queuedKarantinaMap[Number(b.id)] : null;
        const queueBadge = queueState === 'conflict'
            ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-600 text-white">⚠️ Kuyruk Çakışması</span>'
            : (queueState === 'pending' || queueState === 'syncing')
                ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-200 text-amber-950">⏳ Kuyruğunuzda</span>'
                : '';
        return `
        <div class="p-3 bg-white rounded-xl border ${tamamlandi ? 'border-emerald-300' : 'border-purple-300'} shadow-sm flex flex-col justify-between gap-1.5 text-xs">
            <div class="space-y-1">
                <div class="flex items-center justify-between gap-1 text-[10px] font-bold ${tamamlandi ? 'text-emerald-800' : 'text-purple-900'}">
                    <span class="truncate">🏪 ${escapeHtml(b.magaza)}</span>
                    <span class="${tamamlandi ? 'bg-emerald-100' : 'bg-purple-100'} px-1.5 py-0.5 rounded shrink-0">${escapeHtml(formatTarihSaat(b.islem_tarihi || b.created_at || new Date()))}</span>
                </div>
                <h5 class="font-bold text-slate-800">${escapeHtml(b.urun)}</h5>
                <div class="p-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-950">
                    <strong>Mağaza Kusur Notu:</strong> ${escapeHtml(b.kusurAciklamasi)}
                </div>
            </div>
            <div class="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                <span class="text-slate-600">Defolu: <strong class="text-purple-800 font-black">${Number(b.miktar)} Adet</strong></span>
                <div class="flex items-center gap-1 shrink-0">
                    ${queueBadge}
                    ${tamamlandi
                        ? `<span class="font-bold text-[10px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">✔ Karantinaya Alındı</span>`
                        : `<button type="button" onclick="aktarMagazaBildirimiForma(${Number(b.id)})" class="px-2.5 py-1 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-bold shadow-sm transition">Forma Aktar & K-Rafına Al</button>`
                    }
                </div>
            </div>
        </div>
    `;
    };

    listEl.innerHTML = bekleyen.map(b => kart(b, false)).join('') + biten.map(b => kart(b, true)).join('');
}

function aktarMagazaBildirimiForma(bildirimId) {
    const b = (APP_STATE.karantinaBildirimleri || []).find(x => Number(x.id) === Number(bildirimId));
    if (!b || !b.urunId) {
        return showToast('Bildirimdeki ürün kaydı bulunamadı.', 'error');
    }
    const u = APP_STATE.urunler.find(x => x.id === Number(b.urunId));
    if (!u) return showToast('Ürün depoda bulunamadı.', 'error');

    const hidEl = document.getElementById('karantina-giris-bildirim-id');
    if (hidEl) hidEl.value = String(b.id);

    const bar = document.getElementById('karantina-secili-bildirim-bar');
    const barTxt = document.getElementById('karantina-secili-bildirim-text');
    if (bar && barTxt) {
        barTxt.textContent = `Mağaza Bildirimi #${b.id}: ${b.magaza} (${b.miktar} ad.)`;
        bar.classList.remove('hidden');
    }

    const magSel = document.getElementById('karantina-giris-magaza');
    if (magSel && [...magSel.options].some(o => o.value === b.magaza)) {
        magSel.value = b.magaza;
    }

    const urunSel = document.getElementById('karantina-giris-urun-select');
    if (urunSel) {
        urunSel.value = getBaseUrunKodu(u);
        window.refreshSearchableUrunDropdowns?.(false);
    }

    karantinaGirisSepeti = [{ urunId: u.id, adet: Number(b.miktar) || 1 }];
    renderKarantinaGirisSepeti();

    const kusurEl = document.getElementById('karantina-giris-kusur');
    if (kusurEl) kusurEl.value = b.kusurAciklamasi || '';

    const rafSel = document.getElementById('karantina-giris-raf');
    if (rafSel) rafSel.value = '';
    suggestKarantinaRafForAnaKod(getBaseUrunKodu(u));

    showToast('Mağazanın yazdığı kusur açıklaması ve ürün bilgileri karantina formuna aktarıldı. K-* rafını kontrol edip onaylayın.', 'info');
}

function temizleSeciliMagazaBildirimi() {
    const hidEl = document.getElementById('karantina-giris-bildirim-id');
    const uyariEl = document.getElementById('karantina-secili-bildirim-uyari');
    if (hidEl) hidEl.value = '';
    if (uyariEl) { uyariEl.textContent = ''; uyariEl.classList.add('hidden'); }
    document.getElementById('karantina-secili-bildirim-bar')?.classList.add('hidden');
}

function openMagazaDefoluModal() {
    const modal = document.getElementById('modal-magaza-defolu');
    if (!modal) return;
    renderDropdowns(true);
    const sel = document.getElementById('magaza-defolu-ana-urun');
    if (sel) sel.value = '';
    const kusur = document.getElementById('magaza-defolu-kusur');
    if (kusur) kusur.value = '';
    renderMagazaDefoluBedenTablosu();
    modal.classList.remove('hidden');
    window.lucide?.createIcons();
}

function closeMagazaDefoluModal() {
    document.getElementById('modal-magaza-defolu')?.classList.add('hidden');
}

function renderMagazaDefoluBedenTablosu() {
    const tbody = document.getElementById('magaza-defolu-beden-tbody');
    if (!tbody) return;
    const anaKod = document.getElementById('magaza-defolu-ana-urun')?.value || '';
    const varyantlar = getVaryantlarByAnaKod(anaKod);
    if (varyantlar.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" class="p-3 text-center text-slate-400 italic">Önce yukarıdan ana ürün seçiniz</td></tr>';
        return;
    }
    tbody.innerHTML = varyantlar.map(u => `
        <tr class="hover:bg-purple-50/40">
            <td class="p-2 text-center">
                <input type="checkbox" class="magaza-defolu-chk rounded text-purple-700 w-4 h-4 cursor-pointer" data-urun-id="${u.id}" onchange="onMagazaDefoluChk(${u.id})">
            </td>
            <td class="p-2 font-black text-slate-800">${escapeHtml(u.beden)}</td>
            <td class="p-2">
                <input type="number" class="magaza-defolu-qty w-24 text-xs font-bold border border-slate-300 rounded-lg px-2 py-1 bg-white outline-none focus:ring-2 focus:ring-purple-500" data-urun-id="${u.id}" min="1" placeholder="Adet" oninput="onMagazaDefoluQty(${u.id})">
            </td>
        </tr>
    `).join('');
}

function onMagazaDefoluChk(urunId) {
    const chk = document.querySelector(`.magaza-defolu-chk[data-urun-id="${urunId}"]`);
    const qty = document.querySelector(`.magaza-defolu-qty[data-urun-id="${urunId}"]`);
    if (!chk || !qty) return;
    if (chk.checked && !qty.value) qty.value = 1;
    if (!chk.checked) qty.value = '';
}

function onMagazaDefoluQty(urunId) {
    const chk = document.querySelector(`.magaza-defolu-chk[data-urun-id="${urunId}"]`);
    const qty = document.querySelector(`.magaza-defolu-qty[data-urun-id="${urunId}"]`);
    if (chk && qty) chk.checked = qty.value !== '';
}

async function handleMagazaDefoluGonder(event) {
    event.preventDefault();
    const btn = document.getElementById('btn-magaza-defolu-kaydet');
    if (btn && btn.disabled) return;

    const magaza = document.getElementById('magaza-defolu-sube')?.value || '';
    const kusurAciklamasi = (document.getElementById('magaza-defolu-kusur')?.value || '').trim();
    if (!magaza) return showToast('HATA: Gönderen mağazayı seçiniz!', 'error');
    if (!kusurAciklamasi) return showToast('HATA: Mağazanın kusur açıklaması boş bırakılamaz!', 'error');

    const items = [];
    let hata = null;
    document.querySelectorAll('.magaza-defolu-chk:checked').forEach(chk => {
        if (hata) return;
        const urunId = parseInt(chk.dataset.urunId, 10);
        const qty = document.querySelector(`.magaza-defolu-qty[data-urun-id="${urunId}"]`);
        const adet = parseInt(qty?.value || '', 10);
        if (isNaN(adet) || adet < 1) {
            hata = 'Seçilen bedenler için en az 1 defolu adet giriniz!';
            return;
        }
        items.push({ urunId, adet });
    });

    if (hata) return showToast(`HATA: ${hata}`, 'error');
    if (items.length === 0) return showToast('HATA: En az 1 beden seçip defolu adet giriniz!', 'error');

    if (btn) btn.disabled = true;
    try {
        const res = await apiFetch('/api/karantina', {
            method: 'POST',
            body: { operation: 'magaza_bildirim', magaza, kusurAciklamasi, items }
        });
        closeMagazaDefoluModal();
        if (res?.queued) return;
        await syncFromServer(true);
        showToast(`MAĞAZA BİLDİRİMİ İLETİLDİ: ${magaza} tarafından ${res.toplamAdet} adet defolu ürün bildirimi Stok Giriş ekranına düştü.`, 'success');
    } catch (err) {
        showToast(`Bildirim Hatası: ${err.message}`, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function tetikleSimuleMagazaDefolu() {
    try {
        const res = await apiFetch('/api/karantina', {
            method: 'POST',
            body: { operation: 'magaza_bildirim', simule: true }
        });
        if (res?.queued) return;
        await syncFromServer(true);
        showToast(`Yeni Mağaza Defolu Ürün Bildirimi geldi (${res.toplamAdet} ad.). "Forma Aktar" ile K-* rafına kabul edebilirsiniz.`, 'warning');
    } catch (err) {
        showToast(`Simülasyon Hatası: ${err.message}`, 'error');
    }
}

function karantinaGirisSepettenSil(urunId) {
    karantinaGirisSepeti = karantinaGirisSepeti.filter(i => i.urunId !== urunId);
    renderKarantinaGirisSepeti();
}

function renderKarantinaGirisSepeti() {
    const el = document.getElementById('karantina-giris-sepet-liste');
    if (!el) return;
    if (karantinaGirisSepeti.length === 0) {
        el.innerHTML = '<p class="text-[11px] text-slate-400 italic">Liste boş. Yukarıdan defolu gelen ürünü seçip beden ve adetleri işaretleyin.</p>';
        return;
    }
    const toplam = karantinaGirisSepeti.reduce((a, i) => a + i.adet, 0);
    el.innerHTML = karantinaGirisSepeti.map(i => {
        const u = APP_STATE.urunler.find(x => x.id === i.urunId);
        return `<div class="flex items-center justify-between gap-2 p-2 bg-white rounded-lg border border-purple-200 text-xs">
            <div class="min-w-0">
                <span class="font-mono font-bold text-purple-900">${escapeHtml(u ? getBaseUrunKodu(u) : '#' + i.urunId)}</span>
                <span class="ml-1 px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 font-black text-[10px]">${escapeHtml(u ? u.beden : '')}</span>
                <span class="text-slate-700 ml-1">${escapeHtml(u ? getBaseUrunAdi(u) : '')}</span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <span class="font-black text-purple-700">+${Number(i.adet)} (Defolu)</span>
                <button type="button" onclick="karantinaGirisSepettenSil(${Number(i.urunId)})" class="text-rose-500 hover:text-rose-700 font-bold">Sil</button>
            </div>
        </div>`;
    }).join('') + `<div class="text-[11px] font-bold text-purple-900 text-right pt-1">Toplam Karantina Kabul: ${karantinaGirisSepeti.length} beden / ${toplam} adet</div>`;
}

async function handleKarantinaGiris(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-karantina-giris-submit');
    if (btn && btn.disabled) return;

    const magaza = (document.getElementById('karantina-giris-magaza')?.value || '').trim();
    const hedefRaf = (document.getElementById('karantina-giris-raf')?.value || '').trim().toUpperCase();
    const kusurAciklamasi = (document.getElementById('karantina-giris-kusur')?.value || '').trim();
    const bildirimIdRaw = (document.getElementById('karantina-giris-bildirim-id')?.value || '').trim();
    const bildirimId = bildirimIdRaw ? parseInt(bildirimIdRaw, 10) : null;

    if (karantinaGirisSepeti.length === 0) {
        return showToast('HATA: Karantina girişi için en az 1 ürün bedeni ve adet seçiniz!', 'error');
    }
    if (!magaza) {
        return showToast('HATA: Defolu ürünün geldiği mağazayı seçiniz!', 'error');
    }
    if (!hedefRaf || !isKarantinaRafClient(hedefRaf)) {
        return showToast('HATA: Lütfen K harfi ile başlayan bir Karantina Rafı seçiniz (Örn: K-01-01)!', 'error');
    }
    if (!kusurAciklamasi) {
        return showToast('HATA: Mağazanın yazdığı kusur açıklaması boş bırakılamaz!', 'error');
    }

    if (btn) btn.disabled = true;
    try {
        const res = await apiFetch('/api/karantina', {
            method: 'POST',
            body: {
                operation: 'giris',
                magaza,
                hedefRaf,
                kusurAciklamasi,
                bildirimId,
                requestId: createClientRequestId('kg'),
                items: karantinaGirisSepeti.map(i => ({ urunId: i.urunId, adet: i.adet }))
            }
        });

        karantinaGirisSepeti = [];
        temizleSeciliMagazaBildirimi();
        e.target.reset();
        const rafSel = document.getElementById('karantina-giris-raf');
        if (rafSel) {
            rafSel.value = '';
            rafSel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        renderKarantinaGirisSepeti();
        if (res?.queued) return;
        await syncFromServer(true);

        showToast(
            `KARANTİNA GİRİŞİ TAMAMLANDI: ${res.toplamAdet} adet defolu ürün ${res.hedefRaf} karantina rafına alındı (Mevcut sağlam stoğa eklenmedi).`,
            'success'
        );
    } catch (err) {
        if (err && (err.status === 409 || err.data?.conflict === true)) {
            karantinaGirisSepeti = [];
            temizleSeciliMagazaBildirimi();
            e.target.reset();
            renderKarantinaGirisSepeti();
            await syncFromServer(true);
            showToast(err.message || 'Çakışma: Bu mağaza defolu bildirimi daha önce başka bir personel tarafından karantinaya alındı.', 'error');
            return;
        }
        showToast(`Karantina Giriş Hatası: ${err.message}`, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

function renderKarantinaGirisHareketleri() {
    let bugunToplam = 0;
    const el = document.getElementById('karantina-giris-hareket-tablo');
    if (!el) return;

    const topEl = document.getElementById('bugun-karantina-giris-toplam');
    if (ilkVeriDurumu !== 'hazir') {
        if (topEl) topEl.textContent = ilkVeriDurumu === 'hata' ? '—' : '…';
        el.innerHTML = ilkVeriDurumu === 'hata'
            ? getBlockErrorHtml()
            : getBlockLoadingHtml();
        return;
    }

    const arama = (document.getElementById('karantina-giris-log-arama')?.value || '').trim().toLocaleLowerCase('tr');
    const tarihF = (document.getElementById('karantina-giris-log-tarih')?.value || '').trim().toLocaleLowerCase('tr');

    const filtered = (APP_STATE.karantinaGirisHareketleri || []).filter(h => {
        if (isBugunTs(h.ts)) {
            bugunToplam += Number(h.miktar) || 0;
        }
        const matchArama = !arama ||
            (h.urunAdi || '').toLocaleLowerCase('tr').includes(arama) ||
            (h.urunKodu || '').toLocaleLowerCase('tr').includes(arama) ||
            (h.raf || '').toLocaleLowerCase('tr').includes(arama) ||
            (h.magaza || '').toLocaleLowerCase('tr').includes(arama) ||
            (h.aciklama || '').toLocaleLowerCase('tr').includes(arama);
        const matchTarih = !tarihF || (h.saat || '').toLocaleLowerCase('tr').includes(tarihF);
        return matchArama && matchTarih;
    });

    if (topEl) topEl.textContent = `${bugunToplam.toLocaleString('tr-TR')} adet`;

    if (filtered.length === 0) {
        el.innerHTML = '<div class="p-4 text-center text-xs text-slate-400 bg-white/80 rounded-xl border border-purple-200/70">Henüz filtreye uygun karantina giriş kaydı bulunmuyor.</div>';
        return;
    }

    el.innerHTML = filtered.map(h => `
        <div class="p-3 rounded-xl border border-purple-200/80 bg-white/90 hover:bg-white transition flex flex-col gap-1.5 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                    <span class="font-mono font-bold text-purple-900 bg-purple-100 border border-purple-200 px-2 py-0.5 rounded shrink-0">🔒 ${escapeHtml(h.raf)}</span>
                    <span class="font-mono font-bold text-slate-700 truncate">${escapeHtml(h.urunKodu)}</span>
                </div>
                <span class="font-bold text-purple-800 bg-purple-100 px-2 py-0.5 rounded shrink-0">+${Number(h.miktar)} ad. (Stoğa Eklenmedi)</span>
            </div>
            <div class="font-semibold text-slate-800">${escapeHtml(h.urunAdi)}</div>
            <div class="text-[11px] text-amber-900 bg-amber-50 border border-amber-200/80 px-2 py-1 rounded-lg">${escapeHtml(h.aciklama)}</div>
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-500 pt-1 border-t border-purple-100">
                <span><strong>Gönderen Mağaza:</strong> ${escapeHtml(h.magaza)}</span>
                <span><strong>Personel:</strong> ${escapeHtml(h.personel)} &bull; <span class="font-mono">${escapeHtml(h.saat)}</span></span>
            </div>
        </div>
    `).join('');
}

// =========================================================================
// KARANTİNA ÇIKIŞ İŞLEMLERİ (STOK ÇIKIŞ PERSONELİ)
// =========================================================================
let aktifKarantinaCikisAnaKod = '';

function getAktifKarantinaGruplari() {
    const map = new Map();
    (APP_STATE.karantinaKayitlari || []).forEach(k => {
        if (k.durum !== 'KARANTINADA' || (Number(k.miktar) || 0) <= 0) return;
        const anaKod = getBaseUrunKodu(k.urun_kodu);
        if (!anaKod) return;
        if (!map.has(anaKod)) {
            map.set(anaKod, {
                anaKod,
                urunAdi: k.urun_adi || 'Ürün',
                kategori: k.kategori || '',
                toplamMiktar: 0,
                kayitSayisi: 0,
                kayitlar: []
            });
        }
        const g = map.get(anaKod);
        g.toplamMiktar += Number(k.miktar) || 0;
        g.kayitSayisi += 1;
        g.kayitlar.push(k);
    });
    return [...map.values()].sort((a, b) => a.anaKod.localeCompare(b.anaKod, 'tr'));
}

function renderKarantinaCikisDropdown(preserve = true) {
    const sel = document.getElementById('karantina-cikis-urun-select');
    if (!sel) return;
    const gruplar = getAktifKarantinaGruplari();
    const options = '<option value="">-- Karantinadaki Ürünü Seçiniz --</option>' + gruplar.map(g =>
        `<option value="${escapeHtml(g.anaKod)}">${escapeHtml(g.anaKod)} - ${escapeHtml(g.urunAdi)} (${g.kayitSayisi} Kayıt | Karantinada: ${g.toplamMiktar} ad.)</option>`
    ).join('');

    const prev = sel.value;
    if (sel._optionsHTML !== options) {
        sel.innerHTML = options;
        sel._optionsHTML = options;
    }
    if (preserve && prev && [...sel.options].some(o => o.value === prev)) {
        sel.value = prev;
    } else if (!preserve) {
        sel.value = '';
    }
    window.refreshSearchableUrunDropdowns?.(false);
}

function onKarantinaCikisUrunSecildi() {
    const sel = document.getElementById('karantina-cikis-urun-select');
    if (!sel || !sel.value) return;
    openKarantinaCikisSecimModal();
}

function openKarantinaCikisSecimModal(anaKodOverride = '') {
    const sel = document.getElementById('karantina-cikis-urun-select');
    const anaKod = String(anaKodOverride || sel?.value || '').trim().toUpperCase();
    if (!anaKod) {
        return showToast('Lütfen önce karantina listesinden çıkış yapılacak ana ürünü seçiniz!', 'warning');
    }

    const kayitlar = (APP_STATE.karantinaKayitlari || [])
        .filter(k => k.durum === 'KARANTINADA' && (Number(k.miktar) || 0) > 0 && getBaseUrunKodu(k.urun_kodu) === anaKod)
        .sort(compareBeden);

    if (kayitlar.length === 0) {
        return showToast('Seçilen ürüne ait aktif karantina stoğu bulunmuyor.', 'warning');
    }

    aktifKarantinaCikisAnaKod = anaKod;
    const toplamAdet = kayitlar.reduce((a, k) => a + (Number(k.miktar) || 0), 0);
    const baslikEl = document.getElementById('karantina-cikis-modal-baslik');
    const altEl = document.getElementById('karantina-cikis-modal-alt');
    if (baslikEl) baslikEl.textContent = `${anaKod} - ${kayitlar[0].urun_adi}`;
    if (altEl) altEl.textContent = `Kategori: ${kayitlar[0].kategori} • ${kayitlar.length} Aktif Karantina Kaydı • Karantinadaki Toplam: ${toplamAdet} adet`;

    const tbody = document.getElementById('karantina-cikis-modal-tbody');
    if (!tbody) return;

    tbody.innerHTML = kayitlar.map(k => {
        const ex = karantinaCikisSepeti.find(i => i.karantinaId === Number(k.id));
        const checked = !!ex;
        const val = ex ? ex.adet : '';
        return `
            <tr class="hover:bg-purple-50/40">
                <td class="p-2.5 text-center">
                    <input type="checkbox" class="karantina-cikis-chk rounded text-purple-700 w-4 h-4 cursor-pointer"
                        data-karantina-id="${Number(k.id)}" ${checked ? 'checked' : ''}
                        onchange="onKarantinaCikisModalChk(${Number(k.id)})">
                </td>
                <td class="p-2.5">
                    <span class="font-black text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200">${escapeHtml(k.beden)}</span>
                </td>
                <td class="p-2.5 font-mono font-bold text-purple-900">🔒 ${escapeHtml(k.karantina_rafi)}</td>
                <td class="p-2.5">
                    <div class="font-semibold text-slate-700">${escapeHtml(k.kaynak_magaza)}</div>
                    <div class="text-[11px] text-amber-800">${escapeHtml(k.kusur_aciklamasi)}</div>
                </td>
                <td class="p-2.5 font-black text-purple-800">${Number(k.miktar)} ad.</td>
                <td class="p-2.5">
                    <input type="number" class="karantina-cikis-qty w-24 text-xs font-bold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white outline-none focus:ring-2 focus:ring-purple-500"
                        data-karantina-id="${Number(k.id)}" data-max="${Number(k.miktar)}" min="1" max="${Number(k.miktar)}"
                        value="${escapeHtml(val)}" placeholder="Adet"
                        oninput="onKarantinaCikisModalInput(${Number(k.id)})">
                </td>
            </tr>
        `;
    }).join('');

    updateKarantinaCikisModalOzet();
    document.getElementById('modal-karantina-cikis-secim')?.classList.remove('hidden');
    window.lucide?.createIcons();
}

function closeKarantinaCikisSecimModal() {
    document.getElementById('modal-karantina-cikis-secim')?.classList.add('hidden');
    aktifKarantinaCikisAnaKod = '';
}

function onKarantinaCikisModalChk(karantinaId) {
    const chk = document.querySelector(`.karantina-cikis-chk[data-karantina-id="${karantinaId}"]`);
    const qty = document.querySelector(`.karantina-cikis-qty[data-karantina-id="${karantinaId}"]`);
    if (!chk || !qty) return;
    if (chk.checked && qty.value === '') {
        qty.value = qty.dataset.max || '1';
    } else if (!chk.checked) {
        qty.value = '';
    }
    updateKarantinaCikisModalOzet();
}

function onKarantinaCikisModalInput(karantinaId) {
    const chk = document.querySelector(`.karantina-cikis-chk[data-karantina-id="${karantinaId}"]`);
    const qty = document.querySelector(`.karantina-cikis-qty[data-karantina-id="${karantinaId}"]`);
    if (!chk || !qty) return;
    chk.checked = qty.value !== '';
    updateKarantinaCikisModalOzet();
}

function toggleTumKarantinaCikisModal(secili) {
    document.querySelectorAll('.karantina-cikis-chk').forEach(chk => {
        chk.checked = secili;
        onKarantinaCikisModalChk(parseInt(chk.dataset.karantinaId, 10));
    });
}

function updateKarantinaCikisModalOzet() {
    const el = document.getElementById('karantina-cikis-modal-ozet');
    if (!el) return;
    let kayit = 0;
    let adet = 0;
    document.querySelectorAll('.karantina-cikis-chk:checked').forEach(chk => {
        const id = parseInt(chk.dataset.karantinaId, 10);
        const qty = document.querySelector(`.karantina-cikis-qty[data-karantina-id="${id}"]`);
        const v = parseInt(qty?.value || '0', 10);
        kayit += 1;
        if (!isNaN(v)) adet += v;
    });
    el.textContent = `Seçili: ${kayit} Kayıt • Toplam Çıkış: ${adet} Adet`;
}

function confirmKarantinaCikisSecimModal() {
    const secilenler = [];
    let hata = null;

    document.querySelectorAll('.karantina-cikis-chk:checked').forEach(chk => {
        if (hata) return;
        const karantinaId = parseInt(chk.dataset.karantinaId, 10);
        const k = (APP_STATE.karantinaKayitlari || []).find(x => Number(x.id) === karantinaId);
        const qty = document.querySelector(`.karantina-cikis-qty[data-karantina-id="${karantinaId}"]`);
        const val = parseInt(qty?.value || '', 10);
        if (!k) return;
        if (isNaN(val) || val <= 0) {
            hata = `${k.beden} (${k.karantina_rafi}) için 0'dan büyük çıkış adedi giriniz!`;
            return;
        }
        if (val > Number(k.miktar)) {
            hata = `${k.beden} (${k.karantina_rafi}) için karantinadaki mevcut adetten (${k.miktar} ad.) fazla çıkış yapılamaz!`;
            return;
        }
        secilenler.push({ karantinaId, adet: val });
    });

    if (hata) return showToast(`HATA: ${hata}`, 'error');
    if (secilenler.length === 0) return showToast('Lütfen en az 1 karantina kaydı seçip adet giriniz!', 'warning');

    const ayniKodIds = new Set(
        (APP_STATE.karantinaKayitlari || [])
            .filter(k => getBaseUrunKodu(k.urun_kodu) === aktifKarantinaCikisAnaKod)
            .map(k => Number(k.id))
    );
    karantinaCikisSepeti = karantinaCikisSepeti.filter(i => !ayniKodIds.has(i.karantinaId));
    secilenler.forEach(s => karantinaCikisSepeti.push(s));

    renderKarantinaCikisSepeti();
    closeKarantinaCikisSecimModal();
    showToast(`${secilenler.length} karantina kaydı çıkış listesine eklendi.`, 'success');
}

function karantinaCikisSepettenSil(karantinaId) {
    karantinaCikisSepeti = karantinaCikisSepeti.filter(i => i.karantinaId !== karantinaId);
    renderKarantinaCikisSepeti();
}

function renderKarantinaCikisSepeti() {
    const el = document.getElementById('karantina-cikis-sepet-liste');
    if (!el) return;
    if (karantinaCikisSepeti.length === 0) {
        el.innerHTML = '<p class="text-[11px] text-slate-400 italic">Liste boş. Yukarıdan karantinadaki bir ürünü seçerek çıkış yapılacak bedenleri işaretleyin.</p>';
        return;
    }
    const toplam = karantinaCikisSepeti.reduce((a, i) => a + i.adet, 0);
    el.innerHTML = karantinaCikisSepeti.map(i => {
        const k = (APP_STATE.karantinaKayitlari || []).find(x => Number(x.id) === i.karantinaId);
        return `<div class="flex items-center justify-between gap-2 p-2 bg-white rounded-lg border border-purple-200 text-xs">
            <div class="min-w-0">
                <div>
                    <span class="font-mono font-bold text-purple-900">${escapeHtml(k ? getBaseUrunKodu(k.urun_kodu) : '#' + i.karantinaId)}</span>
                    <span class="ml-1 px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 font-black text-[10px]">${escapeHtml(k ? k.beden : '')}</span>
                    <span class="ml-1 font-mono text-[11px] text-slate-500">(${escapeHtml(k ? k.karantina_rafi : '-')})</span>
                </div>
                <div class="text-[10px] text-amber-800 truncate">${escapeHtml(k ? k.kusur_aciklamasi : '')}</div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <span class="font-black text-rose-600">-${Number(i.adet)}</span>
                <button type="button" onclick="karantinaCikisSepettenSil(${Number(i.karantinaId)})" class="text-rose-500 hover:text-rose-700 font-bold">Sil</button>
            </div>
        </div>`;
    }).join('') + `<div class="text-[11px] font-bold text-purple-900 text-right pt-1">Toplam Karantina Çıkış: ${karantinaCikisSepeti.length} kayıt / ${toplam} adet</div>`;
}

async function handleKarantinaCikis(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-karantina-cikis-submit');
    if (btn && btn.disabled) return;

    const hedef = (document.getElementById('karantina-cikis-hedef')?.value || '').trim();
    const not = (document.getElementById('karantina-cikis-not')?.value || '').trim();
    if (!hedef) return showToast('HATA: Çıkış hedefi seçiniz!', 'error');
    if (karantinaCikisSepeti.length === 0) {
        return showToast('HATA: Karantina çıkışı için en az 1 kayıt seçiniz!', 'error');
    }

    for (const it of karantinaCikisSepeti) {
        const k = (APP_STATE.karantinaKayitlari || []).find(x => Number(x.id) === it.karantinaId);
        if (!k || k.durum !== 'KARANTINADA' || it.adet > Number(k.miktar)) {
            return showToast(`HATA: ${k ? `${k.urun_adi} (${k.beden})` : 'Kayıt'} için karantina stoğu yetersiz!`, 'error');
        }
    }

    if (btn) btn.disabled = true;
    try {
        const res = await apiFetch('/api/karantina', {
            method: 'POST',
            body: {
                operation: 'cikis',
                hedef,
                not,
                items: karantinaCikisSepeti.map(i => ({ karantinaId: i.karantinaId, adet: i.adet }))
            }
        });

        karantinaCikisSepeti = [];
        e.target.reset();
        renderKarantinaCikisSepeti();
        if (res?.queued) return;
        await syncFromServer(true);

        showToast(
            `KARANTİNA ÇIKIŞI TAMAMLANDI: ${res.toplamAdet} adet defolu ürün (${hedef}) K-rafından düşüldü.`,
            'success'
        );
    } catch (err) {
        showToast(`Karantina Çıkış Hatası: ${err.message}`, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

function renderKarantinaCikisHareketleri() {
    let bugunToplam = 0;
    const el = document.getElementById('karantina-cikis-hareket-tablo');
    if (!el) return;

    const topEl = document.getElementById('bugun-karantina-cikis-toplam');
    if (ilkVeriDurumu !== 'hazir') {
        if (topEl) topEl.textContent = ilkVeriDurumu === 'hata' ? '—' : '…';
        el.innerHTML = ilkVeriDurumu === 'hata' ? getTableErrorRowHtml(6) : getTableLoadingRowHtml(6);
        return;
    }

    const q = (document.getElementById('karantina-cikis-log-arama')?.value || '').trim().toLocaleLowerCase('tr');
    const filtered = (APP_STATE.karantinaCikisHareketleri || []).filter(c => {
        if (isBugunTs(c.ts)) {
            bugunToplam += Number(c.miktar) || 0;
        }
        if (!q) return true;
        return `${c.urunKodu} ${c.urunAdi} ${c.raf} ${c.hedef} ${c.magaza} ${c.aciklama}`.toLocaleLowerCase('tr').includes(q);
    });

    if (topEl) topEl.textContent = `${bugunToplam.toLocaleString('tr-TR')} adet`;

    if (filtered.length === 0) {
        el.innerHTML = '<tr><td colspan="6" class="p-4 text-center text-slate-400">Henüz karantina çıkış hareketi bulunmuyor.</td></tr>';
        return;
    }

    el.innerHTML = filtered.map(c => `
        <tr class="odd:bg-white/85 even:bg-[#FDF9FF] hover:bg-purple-100/40">
            <td class="p-2.5 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(c.saat)}</td>
            <td class="p-2.5"><span class="font-mono font-bold block text-purple-950">${escapeHtml(c.urunKodu)}</span><span>${escapeHtml(c.urunAdi)}</span></td>
            <td class="p-2.5 text-rose-600 font-bold whitespace-nowrap">-${Number(c.miktar)} ad.</td>
            <td class="p-2.5 font-mono font-bold text-purple-800 whitespace-nowrap">🔒 ${escapeHtml(c.raf)}</td>
            <td class="p-2.5">
                <div class="font-semibold text-slate-800">${escapeHtml(c.hedef)}</div>
                <div class="text-[11px] text-amber-800">${escapeHtml(c.aciklama)}</div>
            </td>
            <td class="p-2.5 text-slate-500">${escapeHtml(c.personel)}</td>
        </tr>
    `).join('');
}

// =========================================================================
// AYRI KARANTİNA DEPOSU ÜRÜN KATALOĞU (TÜM KATALOG YETKİLİ KULLANICILAR İÇİN)
// =========================================================================
function filterKarantinaKatalog(kategori, btnEl = null) {
    aktifKarantinaKategoriFiltre = kategori;
    document.querySelectorAll('.karantina-kat-btn').forEach(b => {
        b.classList.remove('bg-white', 'shadow-sm', 'text-purple-950');
        b.classList.add('text-slate-600');
    });
    const activeBtn = btnEl || document.querySelector(`.karantina-kat-btn[data-kkat="${kategori}"]`);
    if (activeBtn) {
        activeBtn.classList.add('bg-white', 'shadow-sm', 'text-purple-950');
        activeBtn.classList.remove('text-slate-600');
    }
    renderKarantinaKatalog();
}

function renderKarantinaKatalog() {
    const tbody = document.getElementById('karantina-katalog-tablo-body');
    if (!tbody) return;

    const adetEl = document.getElementById('karantina-kat-toplam-adet');
    const kayitEl = document.getElementById('karantina-kat-kayit-sayisi');
    const doluRafEl = document.getElementById('karantina-kat-dolu-raf');

    if (ilkVeriDurumu !== 'hazir') {
        const placeholder = ilkVeriDurumu === 'hata' ? '—' : '…';
        if (adetEl) adetEl.textContent = placeholder;
        if (kayitEl) kayitEl.textContent = placeholder;
        if (doluRafEl) doluRafEl.textContent = placeholder;
        tbody.innerHTML = ilkVeriDurumu === 'hata' ? getTableErrorRowHtml(9) : getTableLoadingRowHtml(9);
        return;
    }

    const tumKayitlar = APP_STATE.karantinaKayitlari || [];
    const aktifKayitlar = tumKayitlar.filter(k => k.durum === 'KARANTINADA' && (Number(k.miktar) || 0) > 0);
    const toplamAktifAdet = aktifKayitlar.reduce((a, k) => a + (Number(k.miktar) || 0), 0);
    const doluKRafSayisi = new Set(aktifKayitlar.map(k => String(k.karantina_rafi || '').toUpperCase())).size;

    if (adetEl) adetEl.textContent = toplamAktifAdet.toLocaleString('tr-TR');
    if (kayitEl) kayitEl.textContent = aktifKayitlar.length;
    if (doluRafEl) doluRafEl.textContent = doluKRafSayisi;

    const gecmisiGoster = document.getElementById('karantina-katalog-gecmis-filtre')?.checked;
    const magazaFiltre = (document.getElementById('karantina-katalog-magaza-filtre')?.value || '').trim();
    const q = (document.getElementById('karantina-katalog-arama-input')?.value || '').trim().toLocaleLowerCase('tr');

    let list = gecmisiGoster ? [...tumKayitlar] : [...aktifKayitlar];

    if (aktifKarantinaKategoriFiltre !== 'hepsi') {
        list = list.filter(k => k.kategori === aktifKarantinaKategoriFiltre);
    }
    if (magazaFiltre) {
        list = list.filter(k => k.kaynak_magaza === magazaFiltre);
    }
    if (q) {
        list = list.filter(k =>
            `${getBaseUrunKodu(k.urun_kodu)} ${k.urun_adi || ''} ${k.kategori || ''} ${k.beden || ''} ${k.karantina_rafi || ''} ${k.kaynak_magaza || ''} ${k.kusur_aciklamasi || ''}`
                .toLocaleLowerCase('tr')
                .includes(q)
        );
    }

    if (list.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" class="p-8 text-center">
                    <div class="inline-flex flex-col items-center gap-1.5 text-purple-900 bg-purple-50 border border-purple-200 px-5 py-3 rounded-2xl">
                        <span class="font-bold text-sm">🔒 Karantina kaydı bulunamadı</span>
                        <span class="text-xs text-slate-600">${q || magazaFiltre || aktifKarantinaKategoriFiltre !== 'hepsi' ? 'Arama veya filtre kriterlerinize uyan defolu karantina ürünü bulunmuyor.' : 'Şu an K-* karantina raflarında bekleyen defolu ürün bulunmuyor.'}</span>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = list.map(k => {
        const aktifMi = k.durum === 'KARANTINADA' && (Number(k.miktar) || 0) > 0;
        const baseKod = getBaseUrunKodu(k.urun_kodu);
        const kabulTarih = formatTarihSaat(k.created_at || new Date());
        const durumHtml = aktifMi
            ? `<span class="inline-flex items-center gap-1 bg-purple-700 text-white px-2.5 py-0.5 rounded-full font-bold text-[10px]">🔒 Karantinada</span>
               <div class="text-[10px] text-slate-500 mt-0.5">${escapeHtml(kabulTarih)} &bull; ${escapeHtml(k.teslim_alan_personel || '')}</div>`
            : `<span class="inline-flex items-center gap-1 bg-slate-200 text-slate-700 px-2.5 py-0.5 rounded-full font-bold text-[10px]">✔ Çıkışı Yapıldı (${escapeHtml(k.cikis_hedefi || '-')})</span>
               <div class="text-[10px] text-slate-500 mt-0.5">${escapeHtml(formatTarihSaat(k.cikis_tarihi || k.created_at))}</div>`;

        return `
            <tr class="odd:bg-white/85 even:bg-[#FDF9FF] hover:bg-purple-100/45 border-b border-purple-100/70 ${aktifMi ? '' : 'opacity-65 !bg-slate-100/70'}">
                <td class="p-3 font-mono font-bold text-purple-950">${escapeHtml(baseKod)}</td>
                <td class="p-3 font-semibold text-slate-600">${escapeHtml(k.kategori || '-')}</td>
                <td class="p-3 font-bold text-slate-800">${escapeHtml(k.urun_adi || '-')}</td>
                <td class="p-3 font-black text-slate-800">${escapeHtml(k.beden || '-')}</td>
                <td class="p-3">
                    <span class="font-mono font-bold px-2.5 py-1 rounded-lg bg-purple-100 text-purple-900 border border-purple-200 whitespace-nowrap">🔒 ${escapeHtml(k.karantina_rafi)}</span>
                </td>
                <td class="p-3 font-black text-sm ${aktifMi ? 'text-purple-800' : 'text-slate-500'}">${aktifMi ? `${Number(k.miktar)} ad.` : `0 / ${Number(k.ilk_miktar || 0)} ad.`}</td>
                <td class="p-3 font-semibold text-slate-700">${escapeHtml(k.kaynak_magaza)}</td>
                <td class="p-3">
                    <div class="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-medium leading-snug max-w-xs">
                        ${escapeHtml(k.kusur_aciklamasi)}
                    </div>
                </td>
                <td class="p-3">${durumHtml}</td>
            </tr>
        `;
    }).join('');
}
