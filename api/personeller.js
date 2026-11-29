'use strict';

const { sbSelect, sbInsert, sbUpdate, sbDelete, pgEq } = require('./_lib/supabase');
const {
    hashPassword,
    sendJson,
    verifySameOrigin,
    readJsonBody,
    sanitizeUserRow,
    requireAuth,
    canManagePersonel,
    handleApiError
} = require('./_lib/security');
const { sanitizeText, parsePositiveInt } = require('./_lib/domain');

const VALID_ROL_TIPLERI = new Set(['yonetici', 'giris', 'kontrol', 'cikis', 'ozel']);
const USERNAME_RE = /^[a-z0-9_.-]{3,32}$/;

function sanitizeAlanlar(raw) {
    if (!Array.isArray(raw)) return [];
    return [...new Set(raw.map(x => sanitizeText(x, 120)).filter(Boolean))].slice(0, 20);
}

module.exports = async function handler(req, res) {
    try {
        const method = (req.method || 'GET').toUpperCase();
        if (!verifySameOrigin(req, res)) return;

        const user = await requireAuth(req, res);
        if (!user) return;

        if (!canManagePersonel(user)) {
            return sendJson(res, 403, { error: 'Yetki hatası: Personel yönetimi sadece Depo Müdürü / Yönetici yetkisindedir!' });
        }

        const body = await readJsonBody(req);

        // 1. YENİ PERSONEL EKLEME (ŞİFRE HASHLİ KAYDEDİLİR)
        if (method === 'POST') {
            const ad = sanitizeText(body.ad, 80);
            const username = sanitizeText(body.username, 32).toLowerCase();
            const sifre = String(body.sifre || '').trim();
            const rol = sanitizeText(body.rol, 100);
            const rolTipi = VALID_ROL_TIPLERI.has(body.rolTipi) ? body.rolTipi : 'ozel';
            const alanlar = sanitizeAlanlar(body.alanlar);

            if (!ad) return sendJson(res, 400, { error: 'Ad Soyad zorunludur.' });
            if (!USERNAME_RE.test(username)) {
                return sendJson(res, 400, {
                    error: 'Kullanıcı adı 3-32 karakter olmalı ve sadece küçük harf, rakam, ".", "_" veya "-" içermelidir.'
                });
            }
            if (sifre.length < 4 || sifre.length > 128) {
                return sendJson(res, 400, { error: 'Şifre en az 4, en fazla 128 karakter olmalıdır.' });
            }
            if (!rol) return sendJson(res, 400, { error: 'İş tanımı / görev ünvanı zorunludur.' });
            if (alanlar.length === 0) {
                return sendJson(res, 400, { error: 'Personelin sorumlu olduğu en az 1 alan seçiniz.' });
            }

            const existing = await sbSelect('personeller', `select=id&username=${pgEq(username)}&limit=1`);
            if (existing.length > 0) {
                return sendJson(res, 409, { error: 'Bu kullanıcı adı zaten kullanılıyor!' });
            }

            const hashedPassword = hashPassword(sifre);
            const inserted = await sbInsert(
                'personeller',
                [{ ad, username, sifre: hashedPassword, rol, alanlar, rol_tipi: rolTipi, aktif: true }],
                { returning: true }
            );
            const created = Array.isArray(inserted) && inserted[0] ? sanitizeUserRow(inserted[0]) : null;
            return sendJson(res, 201, { ok: true, personel: created });
        }

        // 2. PERSONEL GÜNCELLEME (ŞİFRE BOŞSA ESKİSİ KORUNUR, DOLUYSA HASHLENİR)
        if (method === 'PUT') {
            const id = parsePositiveInt(body.id, { min: 1 });
            if (id === null) return sendJson(res, 400, { error: 'Geçersiz personel ID.' });

            const targets = await sbSelect('personeller', `select=id,username,rol_tipi&id=${pgEq(id)}&limit=1`);
            if (!targets.length) return sendJson(res, 404, { error: 'Personel kaydı bulunamadı.' });
            const target = targets[0];

            const ad = sanitizeText(body.ad, 80);
            const username = sanitizeText(body.username, 32).toLowerCase();
            const newSifre = String(body.sifre || '').trim();
            const rol = sanitizeText(body.rol, 100);
            let rolTipi = VALID_ROL_TIPLERI.has(body.rolTipi) ? body.rolTipi : 'ozel';
            const alanlar = sanitizeAlanlar(body.alanlar);

            if (!ad) return sendJson(res, 400, { error: 'Ad Soyad zorunludur.' });
            if (!USERNAME_RE.test(username)) {
                return sendJson(res, 400, {
                    error: 'Kullanıcı adı 3-32 karakter olmalı ve sadece küçük harf, rakam, ".", "_" veya "-" içermelidir.'
                });
            }
            if (!rol) return sendJson(res, 400, { error: 'İş tanımı / görev ünvanı zorunludur.' });
            if (alanlar.length === 0) return sendJson(res, 400, { error: 'En az 1 sorumlu alan seçiniz.' });

            if (target.username === 'yonetici' && rolTipi !== 'yonetici') {
                return sendJson(res, 400, { error: 'Ana yönetici hesabının yönetici yetkisi kaldırılamaz.' });
            }

            if (username !== String(target.username).toLowerCase()) {
                const dup = await sbSelect('personeller', `select=id&username=${pgEq(username)}&limit=1`);
                if (dup.length > 0 && Number(dup[0].id) !== id) {
                    return sendJson(res, 409, { error: 'Bu kullanıcı adı başka bir personel tarafından kullanılıyor.' });
                }
            }

            const patch = {
                ad,
                username,
                rol,
                rol_tipi: rolTipi,
                alanlar
            };
            if (newSifre.length > 0) {
                if (newSifre.length < 4 || newSifre.length > 128) {
                    return sendJson(res, 400, { error: 'Yeni şifre en az 4, en fazla 128 karakter olmalıdır.' });
                }
                patch.sifre = hashPassword(newSifre);
            }

            const updated = await sbUpdate('personeller', `id=${pgEq(id)}`, patch, { returning: true });
            const safe = Array.isArray(updated) && updated[0] ? sanitizeUserRow(updated[0]) : null;
            return sendJson(res, 200, { ok: true, personel: safe });
        }

        // 2B. HIZLI ŞİFRE SIFIRLAMA (YALNIZCA YÖNETİCİ, SCRYPT HASH)
        if (method === 'PATCH') {
            const id = parsePositiveInt(body.id, { min: 1 });
            const newSifre = String(body.sifre || '').trim();
            if (id === null) return sendJson(res, 400, { error: 'Geçersiz personel ID.' });
            if (newSifre.length < 4 || newSifre.length > 128) {
                return sendJson(res, 400, { error: 'Yeni şifre en az 4, en fazla 128 karakter olmalıdır.' });
            }

            const targets = await sbSelect('personeller', `select=id,ad,username&id=${pgEq(id)}&limit=1`);
            if (!targets.length) return sendJson(res, 404, { error: 'Personel kaydı bulunamadı.' });

            await sbUpdate('personeller', `id=${pgEq(id)}`, { sifre: hashPassword(newSifre) });
            return sendJson(res, 200, { ok: true, id });
        }

        // 3. PERSONEL SİLME
        if (method === 'DELETE') {
            const id = parsePositiveInt(body.id, { min: 1 });
            if (id === null) return sendJson(res, 400, { error: 'Geçersiz personel ID.' });

            const targets = await sbSelect('personeller', `select=id,username&id=${pgEq(id)}&limit=1`);
            if (!targets.length) return sendJson(res, 404, { error: 'Personel kaydı bulunamadı.' });

            if (targets[0].username === 'yonetici') {
                return sendJson(res, 400, { error: 'Ana yönetici hesabı silinemez.' });
            }
            if (Number(targets[0].id) === Number(user.id)) {
                return sendJson(res, 400, { error: 'Kendi aktif oturum hesabınızı silemezsiniz.' });
            }

            await sbDelete('personeller', `id=${pgEq(id)}`);
            return sendJson(res, 200, { ok: true, deletedId: id });
        }

        return sendJson(res, 405, { error: 'Desteklenmeyen HTTP metodu.' });
    } catch (err) {
        return handleApiError(res, err);
    }
};
