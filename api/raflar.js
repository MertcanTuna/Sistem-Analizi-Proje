'use strict';

const { sbSelectAll, sbInsert, sbUpdate, pgInInts } = require('./_lib/supabase');
const {
    sendJson,
    verifySameOrigin,
    readJsonBody,
    requireAuth,
    canManageRaf,
    canDeleteRaf,
    handleApiError
} = require('./_lib/security');
const { getBaseUrunKodu, getBaseUrunAdi, parsePositiveInt, sanitizeText } = require('./_lib/domain');
const {
    KARANTINA_BLOK,
    isKarantinaRaf,
    generateNextShelfCodes,
    loadAllShelves,
    loadKarantinaShelves,
    mergeShelvesWithUrunler,
    mergeKarantinaShelves,
    addShelvesToDb,
    deleteShelfFromDb
} = require('./_lib/shelves');
const { loadKarantinaKayitlari, transferKarantinaKayitlariRaf } = require('./_lib/quarantine');

async function evacuateShelfProducts({
    rafKodu,
    hedefRaf,
    confirmDisplace,
    user,
    urunler,
    karantinaKayitlari,
    raflar,
    karantinaRaflari
}) {
    const personelAd = `${user.ad} (${user.rol})`;

    if (isKarantinaRaf(rafKodu)) {
        const aktifKayitlar = (karantinaKayitlari || []).filter(
            k =>
                k &&
                k.durum === 'KARANTINADA' &&
                (Number(k.miktar) || 0) > 0 &&
                String(k.karantina_rafi || '').trim().toUpperCase() === rafKodu
        );

        if (aktifKayitlar.length === 0) {
            return { transferredCount: 0, toplamAdet: 0, displacedCount: 0, firstDisplacedKod: null };
        }

        if (!hedefRaf) {
            return {
                blocked: true,
                status: 409,
                payload: {
                    needsTransfer: true,
                    isKarantina: true,
                    itemCount: aktifKayitlar.length,
                    error: `${rafKodu} karantina rafında ${aktifKayitlar.length} aktif kayıt bulunuyor. Rafı silmeden önce bu ürünleri başka bir K-* karantina rafına transfer etmelisiniz.`
                }
            };
        }

        if (hedefRaf === rafKodu) {
            return {
                blocked: true,
                status: 400,
                payload: { error: 'Silinecek raf ile transfer edilecek hedef raf aynı olamaz.' }
            };
        }

        if (!isKarantinaRaf(hedefRaf)) {
            return {
                blocked: true,
                status: 400,
                payload: { error: 'K-* karantina rafındaki defolu ürünler yalnızca başka bir K-* karantina rafına transfer edilebilir.' }
            };
        }

        const karantinaRafSet = new Set(karantinaRaflari);
        if (!karantinaRafSet.has(hedefRaf)) {
            return {
                blocked: true,
                status: 400,
                payload: { error: `${hedefRaf} karantina rafı sistemde kayıtlı değil. Lütfen kayıtlı K-* raflarından birini seçin.` }
            };
        }

        await transferKarantinaKayitlariRaf(aktifKayitlar, hedefRaf);

        const toplamAdet = aktifKayitlar.reduce((a, k) => a + (Number(k.miktar) || 0), 0);
        const dbHareketler = aktifKayitlar.map(k => ({
            urun_id: k.urun_id || null,
            islem_turu: 'TRANSFER',
            miktar: Number(k.miktar) || 0,
            aciklama: `${rafKodu} (Karantina Raf Silme)`,
            hedef_raf: hedefRaf,
            personel: personelAd
        }));
        if (dbHareketler.length > 0) {
            await sbInsert('stok_hareketleri', dbHareketler, { returning: false });
        }

        return {
            transferredCount: aktifKayitlar.length,
            toplamAdet,
            displacedCount: 0,
            firstDisplacedKod: null
        };
    }

    const raftakiUrunler = (urunler || []).filter(
        u => String(u && u.raf_konumu ? u.raf_konumu : '').trim().toUpperCase() === rafKodu
    );

    if (raftakiUrunler.length === 0) {
        return { transferredCount: 0, toplamAdet: 0, displacedCount: 0, firstDisplacedKod: null };
    }

    if (!hedefRaf) {
        return {
            blocked: true,
            status: 409,
            payload: {
                needsTransfer: true,
                isKarantina: false,
                itemCount: raftakiUrunler.length,
                error: `${rafKodu} rafında şu an ${raftakiUrunler.length} beden ürün bulunuyor. Rafı silmeden önce bu ürünleri başka bir rafa transfer etmelisiniz.`
            }
        };
    }

    if (hedefRaf === rafKodu) {
        return {
            blocked: true,
            status: 400,
            payload: { error: 'Silinecek raf ile transfer edilecek hedef raf aynı olamaz.' }
        };
    }

    if (hedefRaf === 'BOŞTA' || isKarantinaRaf(hedefRaf)) {
        return {
            blocked: true,
            status: 400,
            payload: { error: 'Sağlam stok ürünleri yalnızca sistemdeki mevcut normal depo raflarına transfer edilebilir (K-* veya BOŞTA seçilemez).' }
        };
    }

    const rafSet = new Set(raflar);
    if (!rafSet.has(hedefRaf)) {
        return {
            blocked: true,
            status: 400,
            payload: { error: `${hedefRaf} hedef rafı sistemde kayıtlı değil. Lütfen mevcut raflardan birini seçin veya "+ Raf Ekle" ile yeni raf ekleyin.` }
        };
    }

    const tasinanIdSet = new Set(raftakiUrunler.map(u => Number(u.id)));
    const tasinanAnaKodlar = new Set(raftakiUrunler.map(u => getBaseUrunKodu(u)));

    const hedeftekiBaskaUrunler = (urunler || []).filter(
        x =>
            !tasinanIdSet.has(Number(x.id)) &&
            String(x && x.raf_konumu ? x.raf_konumu : '').trim().toUpperCase() === hedefRaf &&
            !tasinanAnaKodlar.has(getBaseUrunKodu(x))
    );

    if (hedeftekiBaskaUrunler.length > 0 && !confirmDisplace) {
        const ilk = hedeftekiBaskaUrunler[0];
        return {
            blocked: true,
            status: 409,
            payload: {
                needsConfirmDisplace: true,
                displacedCount: hedeftekiBaskaUrunler.length,
                sample: `${getBaseUrunKodu(ilk)} (${ilk.beden}) - ${getBaseUrunAdi(ilk)}`,
                error: `${hedefRaf} hedef rafında başka ürün bulunuyor. Boş bir raf seçin veya boşa çıkarma onayı verin.`
            }
        };
    }

    const bosaCikanIds = hedeftekiBaskaUrunler.map(d => Number(d.id));
    const toplamAdet = raftakiUrunler.reduce((a, u) => a + (Number(u.mevcut_stok) || 0), 0);
    const dbHareketler = raftakiUrunler.map(u => ({
        urun_id: u.id,
        islem_turu: 'TRANSFER',
        miktar: Number(u.mevcut_stok) || 0,
        aciklama: rafKodu,
        hedef_raf: hedefRaf,
        personel: personelAd
    }));

    const ops = [
        sbUpdate('urunler', `id=${pgInInts([...tasinanIdSet])}`, { raf_konumu: hedefRaf }),
        sbInsert('stok_hareketleri', dbHareketler, { returning: false })
    ];
    if (bosaCikanIds.length > 0) {
        ops.push(sbUpdate('urunler', `id=${pgInInts(bosaCikanIds)}`, { raf_konumu: 'BOŞTA' }));
    }
    await Promise.all(ops);

    return {
        transferredCount: raftakiUrunler.length,
        toplamAdet,
        displacedCount: bosaCikanIds.length,
        firstDisplacedKod: hedeftekiBaskaUrunler.length > 0 ? getBaseUrunKodu(hedeftekiBaskaUrunler[0]) : null
    };
}

module.exports = async function handler(req, res) {
    try {
        const method = (req.method || 'GET').toUpperCase();
        if (!verifySameOrigin(req, res)) return;

        const user = await requireAuth(req, res);
        if (!user) return;

        if (method === 'GET') {
            const urunler = await sbSelectAll('urunler', 'select=id,raf_konumu');
            const karantinaKayitlari = await loadKarantinaKayitlari([]);
            const [raflar, karantinaRaflari] = await Promise.all([
                loadAllShelves(urunler),
                loadKarantinaShelves(karantinaKayitlari)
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

            const [urunler, karantinaKayitlari] = await Promise.all([
                sbSelectAll('urunler', 'select=id,raf_konumu'),
                loadKarantinaKayitlari([])
            ]);
            const isKarantina = blok === KARANTINA_BLOK;
            const bazRaflar = isKarantina
                ? await loadKarantinaShelves(karantinaKayitlari)
                : await loadAllShelves(urunler);
            const added = generateNextShelfCodes(bazRaflar, { blok, adet });

            if (added.length === 0) {
                return sendJson(res, 400, { error: 'Yeni raf kodu üretilemedi.' });
            }

            await addShelvesToDb(added, user);
            const [guncelRaflar, guncelKarantinaRaflari] = await Promise.all([
                loadAllShelves(urunler),
                loadKarantinaShelves(karantinaKayitlari)
            ]);

            return sendJson(res, 201, {
                ok: true,
                added,
                isKarantina,
                raflar: guncelRaflar,
                karantinaRaflari: guncelKarantinaRaflari
            });
        }

        // 1. ADIM: SİLİNECEK RAFTAKİ TÜM ÜRÜNLERİ HEDEF RAFA TRANSFER ETME (RAF SİLME ÖNCESİ BOŞALTMA)
        if (method === 'PATCH') {
            if (!canDeleteRaf(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Raf boşaltma ve silme işlemini sadece Yönetici veya Stok Kontrol Personeli yapabilir!' });
            }

            const body = await readJsonBody(req);
            const rafKodu = sanitizeText(body.rafKodu, 40).toUpperCase();
            const hedefRaf = sanitizeText(body.hedefRaf, 40).toUpperCase();
            const confirmDisplace = Boolean(body.confirmDisplace);

            if (!rafKodu || rafKodu === 'BOŞTA') {
                return sendJson(res, 400, { error: 'Boşaltılacak geçerli bir raf kodu seçiniz.' });
            }
            if (!hedefRaf || hedefRaf === 'BOŞTA') {
                return sendJson(res, 400, { error: 'Ürünlerin aktarılacağı hedef rafı seçiniz.' });
            }

            const [urunler, kayitliRaflar] = await Promise.all([
                sbSelectAll('urunler', 'select=*&order=id.asc'),
                loadAllShelves([])
            ]);
            const [karantinaKayitlari, kayitliKarantinaRaflari] = await Promise.all([
                loadKarantinaKayitlari(urunler),
                loadKarantinaShelves([])
            ]);

            const raflar = mergeShelvesWithUrunler(kayitliRaflar, urunler);
            const karantinaRaflari = mergeKarantinaShelves(kayitliKarantinaRaflari, karantinaKayitlari);
            const isKarantina = isKarantinaRaf(rafKodu);
            const mevcutHavuz = isKarantina ? karantinaRaflari : raflar;

            if (!mevcutHavuz.includes(rafKodu)) {
                return sendJson(res, 404, { error: `${rafKodu} rafı sistemde kayıtlı değil.` });
            }

            const evac = await evacuateShelfProducts({
                rafKodu,
                hedefRaf,
                confirmDisplace,
                user,
                urunler,
                karantinaKayitlari,
                raflar,
                karantinaRaflari
            });

            if (evac.blocked) {
                return sendJson(res, evac.status, evac.payload);
            }
            if (evac.transferredCount === 0) {
                return sendJson(res, 400, { error: `${rafKodu} rafında transfer edilecek ürün bulunmuyor; raf zaten boş.` });
            }

            return sendJson(res, 200, {
                ok: true,
                rafKodu,
                hedefRaf,
                isKarantina,
                transferredCount: evac.transferredCount,
                toplamAdet: evac.toplamAdet,
                displacedCount: evac.displacedCount,
                firstDisplacedKod: evac.firstDisplacedKod
            });
        }

        // 2. ADIM (VEYA TRANSFER + SİLME): YÖNETİCİ & STOK KONTROL KALICI RAF SİLME
        if (method === 'DELETE') {
            if (!canDeleteRaf(user)) {
                return sendJson(res, 403, { error: 'Yetki hatası: Raf silme işlemini sadece Yönetici veya Stok Kontrol Personeli yapabilir!' });
            }

            const body = await readJsonBody(req);
            const rafKodu = sanitizeText(body.rafKodu, 40).toUpperCase();
            const hedefRaf = sanitizeText(body.hedefRaf, 40).toUpperCase();
            const confirmDisplace = Boolean(body.confirmDisplace);

            if (!rafKodu || rafKodu === 'BOŞTA') {
                return sendJson(res, 400, { error: 'Silinecek geçerli bir raf kodu giriniz.' });
            }

            const [urunler, kayitliRaflar] = await Promise.all([
                sbSelectAll('urunler', 'select=*&order=id.asc'),
                loadAllShelves([])
            ]);
            const [karantinaKayitlari, kayitliKarantinaRaflari] = await Promise.all([
                loadKarantinaKayitlari(urunler),
                loadKarantinaShelves([])
            ]);

            const raflar = mergeShelvesWithUrunler(kayitliRaflar, urunler);
            const karantinaRaflari = mergeKarantinaShelves(kayitliKarantinaRaflari, karantinaKayitlari);
            const isKarantina = isKarantinaRaf(rafKodu);
            const mevcutHavuz = isKarantina ? karantinaRaflari : raflar;

            if (!mevcutHavuz.includes(rafKodu)) {
                return sendJson(res, 404, { error: `${rafKodu} rafı sistemde kayıtlı değil veya zaten silinmiş.` });
            }

            if (mevcutHavuz.length <= 1) {
                return sendJson(res, 400, {
                    error: isKarantina
                        ? 'Karantina deposunda en az 1 adet K-* rafı bulunmalıdır; son kalan raf silinemez.'
                        : 'Depoda en az 1 adet aktif raf bulunmalıdır; son kalan raf silinemez.'
                });
            }

            // Rafta ürün varsa önce transfer zorunludur (hedefRaf verilmemişse 409 döner, verilmişse önce transferi tamamlar)
            const evac = await evacuateShelfProducts({
                rafKodu,
                hedefRaf,
                confirmDisplace,
                user,
                urunler,
                karantinaKayitlari,
                raflar,
                karantinaRaflari
            });

            if (evac.blocked) {
                return sendJson(res, evac.status, evac.payload);
            }

            // Ürünler taşındıktan (veya raf zaten boşsa) rafı kalıcı olarak sil
            await deleteShelfFromDb(rafKodu, user);

            const guncelUrunler = evac.transferredCount > 0 && !isKarantina
                ? urunler.map(u =>
                    String(u.raf_konumu || '').trim().toUpperCase() === rafKodu
                        ? { ...u, raf_konumu: hedefRaf }
                        : u
                )
                : urunler;
            const guncelKarantina = evac.transferredCount > 0 && isKarantina
                ? karantinaKayitlari.map(k =>
                    k.durum === 'KARANTINADA' && String(k.karantina_rafi || '').trim().toUpperCase() === rafKodu
                        ? { ...k, karantina_rafi: hedefRaf }
                        : k
                )
                : karantinaKayitlari;

            const [guncelRaflar, guncelKarantinaRaflari] = await Promise.all([
                loadAllShelves(guncelUrunler),
                loadKarantinaShelves(guncelKarantina)
            ]);

            return sendJson(res, 200, {
                ok: true,
                deletedRaf: rafKodu,
                isKarantina,
                hedefRaf: evac.transferredCount > 0 ? hedefRaf : null,
                transferredCount: evac.transferredCount,
                toplamAdet: evac.toplamAdet,
                displacedCount: evac.displacedCount,
                firstDisplacedKod: evac.firstDisplacedKod,
                raflar: guncelRaflar,
                karantinaRaflari: guncelKarantinaRaflari
            });
        }

        return sendJson(res, 405, { error: 'Desteklenmeyen HTTP metodu.' });
    } catch (err) {
        return handleApiError(res, err);
    }
};
