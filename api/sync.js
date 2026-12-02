'use strict';

const { sbSelect, sbSelectAll } = require('./_lib/supabase');
const { isLegacyOrOrphanTalep } = require('./_lib/domain');
const {
    sendJson,
    requireAuth,
    canManagePersonel,
    sanitizeUserRow,
    handleApiError
} = require('./_lib/security');

module.exports = async function handler(req, res) {
    try {
        if ((req.method || 'GET').toUpperCase() !== 'GET') {
            return sendJson(res, 405, { error: 'Desteklenmeyen HTTP metodu.' });
        }

        const user = await requireAuth(req, res);
        if (!user) return;

        const allowPersonel = canManagePersonel(user);

        const [urunler, hareketler, onayTalepleri, rawPersoneller] = await Promise.all([
            sbSelectAll('urunler', 'select=*&order=id.asc'),
            sbSelect('stok_hareketleri', 'select=*&order=created_at.desc&limit=100'),
            sbSelect('onay_talepleri', 'select=*&order=created_at.desc&limit=200'),
            allowPersonel
                ? sbSelect('personeller', 'select=id,ad,username,rol,alanlar,rol_tipi,aktif&order=id.asc')
                : Promise.resolve([])
        ]);

        // Şifre sütunu hiçbir koşulda API'den dönmez
        const personeller = allowPersonel
            ? (rawPersoneller || []).filter(p => p.aktif !== false).map(sanitizeUserRow)
            : [];

        const temizTalepler = (onayTalepleri || []).filter(t => !isLegacyOrOrphanTalep(t, urunler || []));

        return sendJson(res, 200, {
            user,
            urunler: urunler || [],
            hareketler: hareketler || [],
            onayTalepleri: temizTalepler,
            personeller
        });
    } catch (err) {
        return handleApiError(res, err);
    }
};
