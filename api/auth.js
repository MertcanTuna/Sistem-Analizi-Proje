'use strict';

const { sbSelect, sbUpdate, pgEq } = require('./_lib/supabase');
const {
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
    checkLoginRateLimit,
    recordFailedLogin,
    clearFailedLogin,
    isDemoLoginEnabled,
    handleApiError
} = require('./_lib/security');

async function upgradeLegacyHashesInBackground(onlyRow = null) {
    try {
        if (onlyRow && onlyRow.id && !isPasswordHashed(onlyRow.sifre)) {
            await sbUpdate('personeller', `id=${pgEq(onlyRow.id)}`, {
                sifre: hashPassword(String(onlyRow.sifre))
            });
            return;
        }
        const all = await sbSelect('personeller', 'select=id,sifre');
        for (const r of all) {
            if (r && r.id && r.sifre && !isPasswordHashed(r.sifre)) {
                await sbUpdate('personeller', `id=${pgEq(r.id)}`, {
                    sifre: hashPassword(String(r.sifre))
                });
            }
        }
    } catch (e) {
        console.warn('[GODEER] Otomatik şifre hash yükseltme uyarısı:', e.message);
    }
}

module.exports = async function handler(req, res) {
    try {
        const method = (req.method || 'GET').toUpperCase();

        if (method === 'GET') {
            const user = await getSessionUser(req, res);
            return sendJson(res, 200, {
                authenticated: !!user,
                user: user || null,
                demoEnabled: isDemoLoginEnabled()
            });
        }

        if (method !== 'POST') {
            return sendJson(res, 405, { error: 'Desteklenmeyen HTTP metodu.' });
        }

        if (!verifySameOrigin(req, res)) return;

        const body = await readJsonBody(req);
        const action = String(body.action || 'login').trim().toLowerCase();

        if (action === 'logout') {
            clearSessionCookie(req, res);
            return sendJson(res, 200, { ok: true });
        }

        if (action === 'demo-login') {
            if (!isDemoLoginEnabled()) {
                return sendJson(res, 403, { error: 'Hızlı test girişleri sunucu tarafından devre dışı bırakılmıştır.' });
            }
            const role = String(body.role || '').trim().toLowerCase();
            if (!['yonetici', 'giris', 'kontrol', 'cikis'].includes(role)) {
                return sendJson(res, 400, { error: 'Geçersiz demo rol seçimi.' });
            }

            let rows = await sbSelect(
                'personeller',
                `select=id,ad,username,sifre,rol,alanlar,rol_tipi,aktif&username=${pgEq(role)}&limit=1`
            );
            if (!rows.length) {
                rows = await sbSelect(
                    'personeller',
                    `select=id,ad,username,sifre,rol,alanlar,rol_tipi,aktif&rol_tipi=${pgEq(role)}&order=id.asc&limit=1`
                );
            }
            if (!rows.length || rows[0].aktif === false) {
                return sendJson(res, 404, { error: 'Bu rol için tanımlı aktif test hesabı bulunamadı.' });
            }

            const row = rows[0];
            if (!isPasswordHashed(row.sifre)) {
                await upgradeLegacyHashesInBackground(row);
            }
            if (row.rol_tipi === 'yonetici') {
                await upgradeLegacyHashesInBackground(null);
            }

            const user = sanitizeUserRow(row);
            const token = signSession(user);
            setSessionCookie(req, res, token);
            return sendJson(res, 200, { ok: true, user });
        }

        if (action === 'login') {
            const username = String(body.username || '').trim().toLowerCase();
            const password = String(body.password || '');

            if (!username || !password) {
                return sendJson(res, 400, { error: 'Kullanıcı adı ve şifre zorunludur.' });
            }

            const limit = await checkLoginRateLimit(req, username);
            if (limit.blocked) {
                const dk = Math.max(1, Math.ceil(limit.retryAfterSec / 60));
                return sendJson(res, 429, {
                    error: `Çok fazla başarısız giriş denemesi. Güvenlik gereği yaklaşık ${dk} dakika sonra tekrar deneyin.`
                });
            }

            const rows = await sbSelect(
                'personeller',
                `select=id,ad,username,sifre,rol,alanlar,rol_tipi,aktif&username=${pgEq(username)}&limit=1`
            );
            let row = rows.length ? rows[0] : null;
            if (!row) {
                // Büyük/küçük harf farkı varsa güvenli tam eşleştirme
                const allUsers = await sbSelect('personeller', 'select=id,ad,username,sifre,rol,alanlar,rol_tipi,aktif');
                row = allUsers.find(r => String(r.username || '').toLowerCase() === username) || null;
            }

            if (!row || row.aktif === false) {
                await recordFailedLogin(req, username);
                return sendJson(res, 401, { error: 'Kullanıcı adı veya şifre hatalı!' });
            }

            const check = verifyPassword(password, row.sifre);
            if (!check.valid) {
                await recordFailedLogin(req, username);
                return sendJson(res, 401, { error: 'Kullanıcı adı veya şifre hatalı!' });
            }

            await clearFailedLogin(req, username);

            if (check.needsUpgrade) {
                await sbUpdate('personeller', `id=${pgEq(row.id)}`, {
                    sifre: hashPassword(password)
                });
            }
            if (row.rol_tipi === 'yonetici') {
                await upgradeLegacyHashesInBackground(null);
            }

            const user = sanitizeUserRow(row);
            const token = signSession(user);
            setSessionCookie(req, res, token);
            return sendJson(res, 200, { ok: true, user });
        }

        return sendJson(res, 400, { error: 'Geçersiz işlem.' });
    } catch (err) {
        return handleApiError(res, err);
    }
};
