'use strict';

const crypto = require('crypto');
const { sbSelect, sbUpsert, sbDelete, pgEq } = require('./supabase');

const COOKIE_NAME = 'godeer_session';
const SESSION_TTL_SEC = 8 * 60 * 60; // 8 saat
const HASH_PREFIX = 'scrypt$';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_WINDOW_MS = 15 * 60 * 1000; // 15 dakika

// Veritabanı tablosu henüz kurulmadıysa devreye giren yedek bellek içi hız sınırlayıcı
const memoryRateLimit = new Map();

// ==========================================
// 1. ŞİFRE HASHLEME (scrypt + salt + timingSafeEqual)
// ==========================================
function hashPassword(plain) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(String(plain), salt, 64).toString('hex');
    return `${HASH_PREFIX}${salt}$${derived}`;
}

function isPasswordHashed(stored) {
    if (typeof stored !== 'string' || !stored.startsWith(HASH_PREFIX)) return false;
    const parts = stored.split('$');
    return parts.length === 3 && parts[1].length === 32 && parts[2].length === 128;
}

function verifyPassword(plain, stored) {
    if (typeof plain !== 'string' || typeof stored !== 'string' || !stored) {
        return { valid: false, needsUpgrade: false };
    }

    if (isPasswordHashed(stored)) {
        const [, salt, hashHex] = stored.split('$');
        const expected = Buffer.from(hashHex, 'hex');
        const actual = crypto.scryptSync(plain, salt, 64);
        if (expected.length !== actual.length) return { valid: false, needsUpgrade: false };
        return { valid: crypto.timingSafeEqual(expected, actual), needsUpgrade: false };
    }

    // Eski düz metin kayıtlar için sabit-süreli doğrulama + otomatik scrypt yükseltme işareti
    const a = crypto.createHash('sha256').update(plain).digest();
    const b = crypto.createHash('sha256').update(stored).digest();
    const ok = crypto.timingSafeEqual(a, b);
    return { valid: ok, needsUpgrade: ok };
}

// ==========================================
// 2. İMZALI HttpOnly OTURUM TOKENI (HMAC-SHA256)
// ==========================================
function getSessionSecret() {
    const explicit = (process.env.SESSION_SECRET || '').trim();
    if (explicit.length >= 16) return explicit;

    const fallbackBase = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    if (!fallbackBase) {
        const err = new Error('Oturum gizli anahtarı (SESSION_SECRET) yapılandırılmamış.');
        err.status = 500;
        throw err;
    }
    return crypto.createHmac('sha256', 'godeer-wms-session-derived-v1').update(fallbackBase).digest('hex');
}

function signSession(user) {
    const now = Math.floor(Date.now() / 1000);
    const payload = {
        uid: Number(user.id),
        u: String(user.username || ''),
        r: String(user.rolTipi || 'ozel'),
        iat: now,
        exp: now + SESSION_TTL_SEC
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
}

function verifySessionToken(token) {
    if (typeof token !== 'string' || !token.includes('.')) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    if (!encoded || !sig) return null;

    try {
        const expected = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
        const sigBuf = Buffer.from(sig, 'utf8');
        const expBuf = Buffer.from(expected, 'utf8');
        if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
            return null;
        }
        const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
        const now = Math.floor(Date.now() / 1000);
        if (!payload || !Number.isInteger(payload.uid) || !payload.exp || payload.exp <= now) {
            return null;
        }
        return payload;
    } catch {
        return null;
    }
}

function parseCookies(req) {
    const header = req.headers && req.headers.cookie;
    const out = {};
    if (!header) return out;
    header.split(';').forEach(part => {
        const idx = part.indexOf('=');
        if (idx === -1) return;
        const k = part.slice(0, idx).trim();
        const v = part.slice(idx + 1).trim();
        if (k) out[k] = decodeURIComponent(v);
    });
    return out;
}

function isHttpsRequest(req) {
    const proto = String((req.headers && req.headers['x-forwarded-proto']) || '').toLowerCase();
    return proto === 'https' || process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
}

function setSessionCookie(req, res, token) {
    const secure = isHttpsRequest(req) ? '; Secure' : '';
    res.setHeader(
        'Set-Cookie',
        `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SEC}${secure}`
    );
}

function clearSessionCookie(req, res) {
    const secure = isHttpsRequest(req) ? '; Secure' : '';
    res.setHeader(
        'Set-Cookie',
        `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`
    );
}

// ==========================================
// 3. GÜVENLİ HTTP YARDIMCILARI & CSRF KORUMASI
// ==========================================
function sendJson(res, status, data) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(JSON.stringify(data));
}

function verifySameOrigin(req, res) {
    const method = (req.method || 'GET').toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;

    const xrw = String((req.headers && req.headers['x-requested-with']) || '');
    if (xrw !== 'GODEER-WMS') {
        sendJson(res, 403, { error: 'Güvenlik reddi: Geçersiz istek başlığı (CSRF koruması).' });
        return false;
    }

    const host = String((req.headers && (req.headers['x-forwarded-host'] || req.headers.host)) || '').toLowerCase();
    const origin = (req.headers && req.headers.origin) || '';
    if (origin && host) {
        try {
            const originHost = new URL(origin).host.toLowerCase();
            if (originHost !== host) {
                sendJson(res, 403, { error: 'Güvenlik reddi: Yetkisiz istek kaynağı (Origin uyuşmazlığı).' });
                return false;
            }
        } catch {
            sendJson(res, 403, { error: 'Güvenlik reddi: Geçersiz Origin başlığı.' });
            return false;
        }
    }
    return true;
}

async function readJsonBody(req) {
    if (req.body && typeof req.body === 'object') return req.body;
    if (typeof req.body === 'string') {
        try { return JSON.parse(req.body); } catch { return {}; }
    }

    const MAX_BYTES = 128 * 1024;
    return new Promise((resolve, reject) => {
        const chunks = [];
        let size = 0;
        req.on('data', chunk => {
            size += chunk.length;
            if (size > MAX_BYTES) {
                const err = new Error('İstek gövdesi çok büyük.');
                err.status = 413;
                reject(err);
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8').trim();
            if (!raw) return resolve({});
            try {
                resolve(JSON.parse(raw));
            } catch {
                const err = new Error('Geçersiz JSON veri formatı.');
                err.status = 400;
                reject(err);
            }
        });
        req.on('error', reject);
    });
}

// ==========================================
// 4. KULLANICI & SUNUCU TARAFLI ROL YETKİLENDİRMESİ (RBAC)
// ==========================================
function sanitizeUserRow(row) {
    return {
        id: Number(row.id),
        ad: String(row.ad || ''),
        username: String(row.username || ''),
        rol: String(row.rol || ''),
        alanlar: Array.isArray(row.alanlar) ? row.alanlar.map(String) : [],
        rolTipi: String(row.rol_tipi || 'ozel')
    };
}

async function getSessionUser(req, res) {
    const cookies = parseCookies(req);
    const token = cookies[COOKIE_NAME];
    if (!token) return null;

    const payload = verifySessionToken(token);
    if (!payload) {
        if (res) clearSessionCookie(req, res);
        return null;
    }

    const rows = await sbSelect(
        'personeller',
        `select=id,ad,username,rol,alanlar,rol_tipi,aktif&id=${pgEq(payload.uid)}&limit=1`
    );
    if (!Array.isArray(rows) || rows.length === 0 || rows[0].aktif === false) {
        if (res) clearSessionCookie(req, res);
        return null;
    }
    return sanitizeUserRow(rows[0]);
}

async function requireAuth(req, res) {
    const user = await getSessionUser(req, res);
    if (!user) {
        sendJson(res, 401, { error: 'Oturum gerekli. Lütfen sisteme giriş yapın.' });
        return null;
    }
    return user;
}

function hasAlan(user, keywords) {
    const alanlar = Array.isArray(user && user.alanlar) ? user.alanlar : [];
    return alanlar.some(a => keywords.some(k => String(a).includes(k)));
}

function canGiris(user) {
    return !!user && (user.rolTipi === 'yonetici' || user.rolTipi === 'giris' || hasAlan(user, ['Giriş', 'Mal Kabul', 'Tüm Sistem']));
}

function canKontrol(user) {
    return !!user && (user.rolTipi === 'yonetici' || user.rolTipi === 'kontrol' || hasAlan(user, ['Transfer', 'Sayım', 'Raf', 'Tüm Sistem']));
}

function canCikis(user) {
    return !!user && (user.rolTipi === 'yonetici' || user.rolTipi === 'cikis' || hasAlan(user, ['Çıkış', 'Sevkiyat', 'Tüm Sistem']));
}

function canManageOnay(user) {
    return !!user && (user.rolTipi === 'yonetici' || hasAlan(user, ['Onay', 'Yönetim', 'Tüm Sistem']));
}

function canManagePersonel(user) {
    return !!user && (user.rolTipi === 'yonetici' || hasAlan(user, ['Personel Ekleme', 'Tüm Sistem']));
}

function canDeleteUrun(user) {
    return !!user && (user.rolTipi === 'yonetici' || canKontrol(user) || hasAlan(user, ['Tüm Sistem']));
}

function canDeleteRaf(user) {
    return !!user && (user.rolTipi === 'yonetici' || canKontrol(user) || hasAlan(user, ['Tüm Sistem']));
}

function canEditMinStok(user) {
    return canManageOnay(user) || canKontrol(user);
}

function canRequestTedarik(user) {
    return canManageOnay(user) || canKontrol(user);
}

function canManageRaf(user) {
    return canGiris(user) || canKontrol(user) || canManageOnay(user);
}

function canViewKatalog(user) {
    if (!user) return false;
    if (['yonetici', 'giris', 'kontrol', 'cikis'].includes(user.rolTipi)) return true;
    return hasAlan(user, ['Kataloğu', 'Katalog', 'Tüm Sistem']);
}

function getAllowedViews(user) {
    if (!user) return [];
    if (user.rolTipi === 'yonetici') {
        return ['yonetici', 'giris', 'kontrol', 'cikis'];
    }
    const views = [];
    if (canGiris(user)) views.push('giris');
    if (canKontrol(user)) views.push('kontrol');
    if (canCikis(user)) views.push('cikis');
    if (canManageOnay(user)) views.push('yonetici');
    if (views.length === 0) views.push('giris');
    return views;
}

// ==========================================
// 5. BRUTE-FORCE HIZ SINIRLAMA (RATE LIMIT)
// ==========================================
function getClientIp(req) {
    const fwd = req.headers && req.headers['x-forwarded-for'];
    if (fwd) return String(fwd).split(',')[0].trim();
    return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function makeRateKey(req, username) {
    const raw = `${getClientIp(req)}|${String(username || '').toLowerCase()}`;
    return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 32);
}

async function checkLoginRateLimit(req, username) {
    const key = makeRateKey(req, username);
    const now = Date.now();

    try {
        const rows = await sbSelect('giris_denemeleri', `select=*&anahtar=${pgEq(key)}&limit=1`);
        if (rows.length > 0 && rows[0].kilit_bitis) {
            const unlockAt = new Date(rows[0].kilit_bitis).getTime();
            if (unlockAt > now) {
                return { blocked: true, retryAfterSec: Math.ceil((unlockAt - now) / 1000) };
            }
        }
        return { blocked: false, retryAfterSec: 0 };
    } catch {
        const mem = memoryRateLimit.get(key);
        if (mem && mem.unlockAt > now) {
            return { blocked: true, retryAfterSec: Math.ceil((mem.unlockAt - now) / 1000) };
        }
        return { blocked: false, retryAfterSec: 0 };
    }
}

async function recordFailedLogin(req, username) {
    const key = makeRateKey(req, username);
    const now = Date.now();

    try {
        const rows = await sbSelect('giris_denemeleri', `select=*&anahtar=${pgEq(key)}&limit=1`);
        let count = 1;
        if (rows.length > 0) {
            const last = new Date(rows[0].son_deneme).getTime();
            count = now - last > LOCK_WINDOW_MS ? 1 : (Number(rows[0].deneme_sayisi) || 0) + 1;
        }
        const kilitBitis = count >= MAX_FAILED_ATTEMPTS ? new Date(now + LOCK_WINDOW_MS).toISOString() : null;
        await sbUpsert(
            'giris_denemeleri',
            [{ anahtar: key, deneme_sayisi: count, son_deneme: new Date(now).toISOString(), kilit_bitis: kilitBitis }],
            'anahtar'
        );
    } catch {
        const prev = memoryRateLimit.get(key);
        const count = !prev || now - prev.last > LOCK_WINDOW_MS ? 1 : prev.count + 1;
        memoryRateLimit.set(key, {
            count,
            last: now,
            unlockAt: count >= MAX_FAILED_ATTEMPTS ? now + LOCK_WINDOW_MS : 0
        });
    }
}

async function clearFailedLogin(req, username) {
    const key = makeRateKey(req, username);
    memoryRateLimit.delete(key);
    try {
        await sbDelete('giris_denemeleri', `anahtar=${pgEq(key)}`);
    } catch {
        // Tablo yoksa sessizce geç
    }
}

function isDemoLoginEnabled() {
    // Varsayılan aktif (kullanıcı talebi). Vercel Env Var'da ENABLE_DEMO_LOGIN=false yapılarak tek ayarla kapatılabilir.
    return String(process.env.ENABLE_DEMO_LOGIN || 'true').trim().toLowerCase() !== 'false';
}

function handleApiError(res, err) {
    const status = err && err.status && Number.isInteger(err.status) ? err.status : 500;
    const isExposedCode = err && (err.code === 'CONFIG_MISSING' || err.code === 'NETWORK_OFFLINE');
    const message =
        status >= 500 && !isExposedCode
            ? 'Sunucu işlemi sırasında bir hata oluştu. Lütfen tekrar deneyin.'
            : (err && err.message) || 'Beklenmeyen hata.';
    if (status >= 500) {
        console.error('[GODEER API ERROR]', err && err.message ? err.message : err);
    }
    const payload = { error: message };
    if (isExposedCode) payload.code = err.code;
    sendJson(res, status, payload);
}

module.exports = {
    hashPassword,
    isPasswordHashed,
    verifyPassword,
    signSession,
    setSessionCookie,
    clearSessionCookie,
    sendJson,
    verifySameOrigin,
    readJsonBody,
    sanitizeUserRow,
    getSessionUser,
    requireAuth,
    canGiris,
    canKontrol,
    canCikis,
    canManageOnay,
    canManagePersonel,
    canDeleteUrun,
    canDeleteRaf,
    canEditMinStok,
    canRequestTedarik,
    canManageRaf,
    canViewKatalog,
    getAllowedViews,
    checkLoginRateLimit,
    recordFailedLogin,
    clearFailedLogin,
    isDemoLoginEnabled,
    handleApiError
};
