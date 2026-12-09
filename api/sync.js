'use strict';

const { sbSelect, sbSelectAll } = require('./_lib/supabase');
const { isLegacyOrOrphanTalep } = require('./_lib/domain');
const {
    loadAllShelves,
    loadKarantinaShelves,
    mergeShelvesWithUrunler,
    mergeKarantinaShelves
} = require('./_lib/shelves');
const { loadKarantinaKayitlari, parseMagazaDefoluTalep } = require('./_lib/quarantine');
const {
    sendJson,
    requireAuth,
    canManagePersonel,
    canViewKatalog,
    canGiris,
    canCikis,
    canKontrol,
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
        const allowKarantina = canViewKatalog(user) || canGiris(user) || canCikis(user) || canKontrol(user);

        const [urunler, hareketler, onayTalepleri, rawPersoneller, kayitliRaflar] = await Promise.all([
            sbSelectAll('urunler', 'select=*&order=id.asc'),
            sbSelect('stok_hareketleri', 'select=*&order=created_at.desc&limit=150'),
            sbSelect('onay_talepleri', 'select=*&order=created_at.desc&limit=250'),
            allowPersonel
                ? sbSelect('personeller', 'select=id,ad,username,rol,alanlar,rol_tipi,aktif&order=id.asc')
                : Promise.resolve([]),
            loadAllShelves([])
        ]);

        const [rawKarantinaKayitlari, kayitliKarantinaRaflari] = allowKarantina
            ? await Promise.all([loadKarantinaKayitlari(urunler || []), loadKarantinaShelves([])])
            : [[], []];

        // Şifre sütunu hiçbir koşulda API'den dönmez
        const personeller = allowPersonel
            ? (rawPersoneller || []).filter(p => p.aktif !== false).map(sanitizeUserRow)
            : [];

        const temizTalepler = (onayTalepleri || []).filter(
            t =>
                t.tip !== 'RAF_TANIMI' &&
                t.tip !== 'RAF_SILINDI' &&
                t.tip !== 'KARANTINA_KAYDI' &&
                t.tip !== 'MAGAZA_DEFOLU_IADE' &&
                !isLegacyOrOrphanTalep(t, urunler || [])
        );

        const karantinaBildirimleri = (onayTalepleri || [])
            .filter(t => t.tip === 'MAGAZA_DEFOLU_IADE' && !isLegacyOrOrphanTalep(t, urunler || []))
            .map(t => parseMagazaDefoluTalep(t, urunler || []));

        const karantinaKayitlari = (rawKarantinaKayitlari || []).map(({ _source, ...rest }) => rest);
        const raflar = mergeShelvesWithUrunler(kayitliRaflar, urunler || []);
        const karantinaRaflari = mergeKarantinaShelves(kayitliKarantinaRaflari, karantinaKayitlari);

        return sendJson(res, 200, {
            user,
            urunler: urunler || [],
            raflar,
            karantinaRaflari,
            karantinaKayitlari,
            karantinaBildirimleri,
            hareketler: hareketler || [],
            onayTalepleri: temizTalepler,
            personeller
        });
    } catch (err) {
        return handleApiError(res, err);
    }
};
