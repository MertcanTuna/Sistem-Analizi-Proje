'use strict';

const { sbSelectAll } = require('./_lib/supabase');
const {
    sendJson,
    verifySameOrigin,
    readJsonBody,
    requireAuth,
    canManageRaf,
    handleApiError
} = require('./_lib/security');
const { parsePositiveInt, sanitizeText } = require('./_lib/domain');
const {
    KARANTINA_BLOK,
    generateNextShelfCodes,
    loadAllShelves,
    loadKarantinaShelves,
    addShelvesToDb
} = require('./_lib/shelves');

module.exports = async function handler(req, res) {
    try {
        const method = (req.method || 'GET').toUpperCase();
        if (!verifySameOrigin(req, res)) return;

        const user = await requireAuth(req, res);
        if (!user) return;

        if (method === 'GET') {
            const urunler = await sbSelectAll('urunler', 'select=raf_konumu');
            const [raflar, karantinaRaflari] = await Promise.all([
                loadAllShelves(urunler),
                loadKarantinaShelves([])
            ]);
            return sendJson(res, 200, { ok: true, raflar, karantinaRaflari });
        }

        if (method === 'POST') {
            if (!canManageRaf(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Sisteme yeni raf ekleme yetkiniz bulunmuyor.' });
            }

            const body = await readJsonBody(req);
            const rawBlok = sanitizeText(body.blok || 'AUTO', 10).toUpperCase();
            const blok = rawBlok === 'AUTO' || !rawBlok ? 'AUTO' : rawBlok;
            if (blok !== 'AUTO' && !/^[A-Z]{1,2}$/.test(blok)) {
                return sendJson(res, 400, { error: 'Geçersiz raf bloğu seçimi.' });
            }

            const adet = body.adet === undefined || body.adet === ''
                ? 1
                : parsePositiveInt(body.adet, { min: 1, max: 50 });
            if (adet === null) {
                return sendJson(res, 400, { error: 'Tek seferde 1 ile 50 arasında tam sayı raf eklenebilir.' });
            }

            const urunler = await sbSelectAll('urunler', 'select=raf_konumu');
            const isKarantina = blok === KARANTINA_BLOK;
            const bazRaflar = isKarantina
                ? await loadKarantinaShelves([])
                : await loadAllShelves(urunler);
            const added = generateNextShelfCodes(bazRaflar, { blok, adet });

            if (added.length === 0) {
                return sendJson(res, 400, { error: 'Yeni raf kodu üretilemedi.' });
            }

            await addShelvesToDb(added, user);
            const [guncelRaflar, guncelKarantinaRaflari] = await Promise.all([
                loadAllShelves(urunler),
                loadKarantinaShelves([])
            ]);

            return sendJson(res, 201, {
                ok: true,
                added,
                isKarantina,
                raflar: guncelRaflar,
                karantinaRaflari: guncelKarantinaRaflari
            });
        }

        return sendJson(res, 405, { error: 'Desteklenmeyen HTTP metodu.' });
    } catch (err) {
        return handleApiError(res, err);
    }
};
