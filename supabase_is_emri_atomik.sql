-- ============================================================================
-- GODEER WMS - ATOMİK İŞ EMRİ İŞLEME (FOR UPDATE RPC) & IDEMPOTENCY
-- Bu betiği Supabase Dashboard -> SQL Editor kısmında BİR KEZ çalıştırın.
-- Tekrar çalıştırılabilir (idempotent). Mevcut tablo kolonlarına DOKUNULMAZ.
-- ============================================================================
-- Amaç:
-- 1) Aynı iş emrinin (mal kabul, sevkiyat çıkışı, kısmi sevkiyat veya
--    mağaza defolu karantina kabulü) 2 ayrı kullanıcı tarafından aynı anda
--    veya çevrimdışı kuyruktan gecikmeli olarak iki kez işlenmesini
--    veritabanı seviyesinde (FOR UPDATE satır kilidi ile) KESİN olarak önlemek.
-- 2) Stok güncelleme + stok_hareketleri kaydı + iş emri kapatma işlemlerini
--    tek bir PostgreSQL transaction içinde atomik yürütmek.
-- 3) request_id (idempotency) tablosuyla ağ tekrarı / çift tıklamaya karşı
--    aynı isteğin iki kez uygulanmasını önlemek.
-- ============================================================================

-- 1. stok_hareketleri için güvenli kolon kontrolü
ALTER TABLE public.stok_hareketleri ADD COLUMN IF NOT EXISTS onceki_stok INT;
ALTER TABLE public.stok_hareketleri ADD COLUMN IF NOT EXISTS sonraki_stok INT;

-- 2. İstek tekilliği (Idempotency) tablosu
CREATE TABLE IF NOT EXISTS public.islem_istekleri (
    request_id TEXT PRIMARY KEY,
    islem_turu TEXT NOT NULL,
    emir_id BIGINT,
    personel_id BIGINT,
    sonuc JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS islem_istekleri_created_idx ON public.islem_istekleri (created_at DESC);

ALTER TABLE public.islem_istekleri ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.islem_istekleri FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.islem_istekleri TO service_role;

-- 3. Yardımcı: Başlıktan işlemi yapan kişi / durum çakışma metni çıkarma
CREATE OR REPLACE FUNCTION public._godeer_format_conflict_msg(
    p_emir_id BIGINT,
    p_durum TEXT,
    p_baslik TEXT,
    p_context TEXT DEFAULT 'İşlem'
) RETURNS TEXT
LANGUAGE plpgsql IMMUTABLE
AS $$
DECLARE
    v_kisi TEXT;
    v_m TEXT[];
BEGIN
    IF p_durum = 'TAMAMLANDI' THEN
        v_m := regexp_match(COALESCE(p_baslik, ''), '\|\s*(?:Giriş Tamamlandı|Sevkiyatı Yapan|Kabul Eden|Tamamlayan):\s*([^|]+)');
        IF v_m IS NOT NULL AND length(trim(v_m[1])) > 0 THEN
            v_kisi := trim(v_m[1]);
            RETURN format(
                '%s çakışması: İş Emri #%s daha önce %s tarafından tamamlandı. Mükerrer stok işlemi engellendi.',
                p_context, p_emir_id, v_kisi
            );
        END IF;
        RETURN format(
            '%s çakışması: İş Emri #%s daha önce başka bir personel tarafından tamamlandı. Mükerrer stok işlemi engellendi.',
            p_context, p_emir_id
        );
    ELSIF p_durum = 'REDDEDILDI' THEN
        RETURN format(
            '%s çakışması: İş Emri #%s daha önce iptal edildi veya reddedildi. İşlem engellendi.',
            p_context, p_emir_id
        );
    END IF;
    RETURN format(
        '%s çakışması: İş Emri #%s artık aktif değil (Durum: %s). İşlem engellendi.',
        p_context, p_emir_id, COALESCE(p_durum, '-')
    );
END;
$$;

REVOKE ALL ON FUNCTION public._godeer_format_conflict_msg(BIGINT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._godeer_format_conflict_msg(BIGINT, TEXT, TEXT, TEXT) TO service_role;

-- 4. RPC: İŞ EMRİNE BAĞLI ATOMİK MAL KABUL
CREATE OR REPLACE FUNCTION public.rpc_emir_mal_kabul(
    p_emir_id BIGINT,
    p_emir_urun_id BIGINT,
    p_tedarikci TEXT,
    p_items JSONB,
    p_personel_ad TEXT,
    p_personel_label TEXT,
    p_personel_id BIGINT,
    p_request_id TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    v_req_id TEXT := NULLIF(trim(COALESCE(p_request_id, '')), '');
    v_prev JSONB;
    v_emir public.onay_talepleri%ROWTYPE;
    v_items JSONB;
    v_item_count INT := 0;
    v_toplam_adet INT := 0;
    v_emir_adet INT := 0;
    v_missing_count INT := 0;
    v_rec RECORD;
    v_urun public.urunler%ROWTYPE;
    v_yeni_stok INT;
    v_tedarikci_yazi TEXT;
    v_yeni_baslik TEXT;
    v_result JSONB;
BEGIN
    IF v_req_id IS NOT NULL THEN
        PERFORM pg_advisory_xact_lock(hashtext('godeer_req:' || v_req_id));
        SELECT sonuc INTO v_prev FROM public.islem_istekleri WHERE request_id = v_req_id;
        IF FOUND THEN
            RETURN v_prev || jsonb_build_object('idempotentReplay', true);
        END IF;
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RETURN jsonb_build_object('ok', false, 'status', 400, 'code', 'INVALID_ITEMS', 'error', 'En az 1 ürün bedeni seçiniz.');
    END IF;

    SELECT jsonb_agg(jsonb_build_object('urunId', urun_id, 'adet', toplam) ORDER BY urun_id ASC)
    INTO v_items
    FROM (
        SELECT (el->>'urunId')::BIGINT AS urun_id, SUM((el->>'adet')::INT)::INT AS toplam
        FROM jsonb_array_elements(p_items) AS el
        GROUP BY (el->>'urunId')::BIGINT
    ) s
    WHERE urun_id > 0 AND toplam > 0;

    IF v_items IS NULL OR jsonb_array_length(v_items) = 0 THEN
        RETURN jsonb_build_object('ok', false, 'status', 400, 'code', 'INVALID_ITEMS', 'error', 'Geçersiz ürün veya adet.');
    END IF;

    -- İş emri satırını kilitle
    SELECT * INTO v_emir
    FROM public.onay_talepleri
    WHERE id = p_emir_id
    FOR UPDATE;

    IF NOT FOUND OR v_emir.tip <> 'FABRIKA_TALEBI' THEN
        RETURN jsonb_build_object('ok', false, 'status', 404, 'code', 'ORDER_NOT_FOUND', 'error', format('Giriş Emri #%s bulunamadı.', p_emir_id));
    END IF;

    IF v_emir.durum NOT IN ('ONAYLANDI', 'ILETILDI') THEN
        RETURN jsonb_build_object(
            'ok', false,
            'status', 409,
            'code', 'ORDER_CONFLICT',
            'durum', v_emir.durum,
            'baslik', v_emir.baslik,
            'error', public._godeer_format_conflict_msg(p_emir_id, v_emir.durum, v_emir.baslik, 'Mal kabul')
        );
    END IF;

    IF p_emir_urun_id IS NOT NULL THEN
        SELECT COALESCE(SUM((el->>'adet')::INT), 0)::INT
        INTO v_emir_adet
        FROM jsonb_array_elements(v_items) AS el
        WHERE (el->>'urunId')::BIGINT = p_emir_urun_id;

        IF v_emir_adet <= 0 THEN
            RETURN jsonb_build_object(
                'ok', false,
                'status', 400,
                'code', 'ORDER_ITEM_MISMATCH',
                'error', format('Seçili Giriş Emri #%s için %s ürün/bedenini eklemelisiniz (veya emir bağlantısını kaldırın).', p_emir_id, COALESCE(v_emir.urun, 'ilgili ürünü'))
            );
        END IF;

        IF v_emir_adet < COALESCE(v_emir.miktar, 0) THEN
            RETURN jsonb_build_object(
                'ok', false,
                'status', 400,
                'code', 'ORDER_QTY_SHORT',
                'error', format('Seçili Giriş Emri #%s için %s adet bekleniyor (girilen: %s ad.). Gelen adet eksikse "Uyuşmazlık Bildir" kullanın.', p_emir_id, v_emir.miktar, v_emir_adet)
            );
        END IF;
    END IF;

    -- Deadlock önlemek için ürün satırlarını artan id sırasıyla kilitle
    PERFORM 1
    FROM public.urunler u
    WHERE u.id IN (SELECT (el->>'urunId')::BIGINT FROM jsonb_array_elements(v_items) AS el)
    ORDER BY u.id ASC
    FOR UPDATE;

    SELECT COUNT(*)::INT INTO v_missing_count
    FROM (
        SELECT (el->>'urunId')::BIGINT AS uid
        FROM jsonb_array_elements(v_items) AS el
    ) req
    LEFT JOIN public.urunler u ON u.id = req.uid
    WHERE u.id IS NULL;

    IF v_missing_count > 0 THEN
        RETURN jsonb_build_object('ok', false, 'status', 404, 'code', 'PRODUCT_NOT_FOUND', 'error', 'Seçilen ürünlerden biri veritabanında bulunamadı.');
    END IF;

    -- Stok güncelleme ve hareket kayıtları (aynı transaction)
    FOR v_rec IN
        SELECT (el->>'urunId')::BIGINT AS uid, (el->>'adet')::INT AS adet
        FROM jsonb_array_elements(v_items) AS el
        ORDER BY (el->>'urunId')::BIGINT ASC
    LOOP
        SELECT * INTO v_urun FROM public.urunler WHERE id = v_rec.uid;
        v_yeni_stok := COALESCE(v_urun.mevcut_stok, 0) + v_rec.adet;
        v_tedarikci_yazi := CASE
            WHEN p_emir_urun_id IS NOT NULL AND v_rec.uid = p_emir_urun_id THEN p_tedarikci || ' (Fabrika Tedarik Emri)'
            ELSE p_tedarikci
        END;

        UPDATE public.urunler
        SET mevcut_stok = v_yeni_stok
        WHERE id = v_rec.uid;

        INSERT INTO public.stok_hareketleri (
            urun_id, islem_turu, miktar, kaynak_tedarikci,
            onceki_stok, sonraki_stok, hedef_raf, personel
        ) VALUES (
            v_rec.uid, 'GIRIS', v_rec.adet, v_tedarikci_yazi,
            COALESCE(v_urun.mevcut_stok, 0), v_yeni_stok, v_urun.raf_konumu, p_personel_label
        );

        v_item_count := v_item_count + 1;
        v_toplam_adet := v_toplam_adet + v_rec.adet;
    END LOOP;

    v_yeni_baslik := left(
        split_part(COALESCE(v_emir.baslik, 'Fabrika Tedarik'), ' | ', 1) || ' | Giriş Tamamlandı: ' || p_personel_ad,
        500
    );

    UPDATE public.onay_talepleri
    SET durum = 'TAMAMLANDI',
        baslik = v_yeni_baslik,
        islem_tarihi = now()
    WHERE id = p_emir_id;

    v_result := jsonb_build_object(
        'ok', true,
        'status', 200,
        'itemCount', v_item_count,
        'toplamAdet', v_toplam_adet,
        'matchedOrders', 1,
        'emirId', p_emir_id
    );

    IF v_req_id IS NOT NULL THEN
        INSERT INTO public.islem_istekleri (request_id, islem_turu, emir_id, personel_id, sonuc)
        VALUES (v_req_id, 'mal_kabul', p_emir_id, p_personel_id, v_result)
        ON CONFLICT (request_id) DO NOTHING;
    END IF;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_emir_mal_kabul(BIGINT, BIGINT, TEXT, JSONB, TEXT, TEXT, BIGINT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_emir_mal_kabul(BIGINT, BIGINT, TEXT, JSONB, TEXT, TEXT, BIGINT, TEXT) TO service_role;

-- 5. RPC: İŞ EMRİNE BAĞLI ATOMİK SEVKİYAT ÇIKIŞI (TAM & KISMİ)
CREATE OR REPLACE FUNCTION public.rpc_emir_cikis(
    p_emir_id BIGINT,
    p_emir_urun_id BIGINT,
    p_expected_miktar INT,
    p_magaza TEXT,
    p_items JSONB,
    p_personel_ad TEXT,
    p_personel_label TEXT,
    p_personel_id BIGINT,
    p_request_id TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    v_req_id TEXT := NULLIF(trim(COALESCE(p_request_id, '')), '');
    v_prev JSONB;
    v_emir public.onay_talepleri%ROWTYPE;
    v_items JSONB;
    v_emir_adet INT := 0;
    v_is_partial BOOLEAN := false;
    v_item_count INT := 0;
    v_toplam_adet INT := 0;
    v_kalan_emir INT := 0;
    v_kalan_stok INT := 0;
    v_eksik_adet INT := 0;
    v_onceki_gonderilen INT := 0;
    v_toplam_gonderilen INT := 0;
    v_kismi_match TEXT[];
    v_temiz_baslik TEXT;
    v_yeni_baslik TEXT;
    v_notified_partial INT := 0;
    v_acik_tedarik public.onay_talepleri%ROWTYPE;
    v_stok_notu TEXT;
    v_bildirim_baslik TEXT;
    v_rec RECORD;
    v_urun public.urunler%ROWTYPE;
    v_yeni_stok INT;
    v_magaza_yazi TEXT;
    v_result JSONB;
BEGIN
    IF v_req_id IS NOT NULL THEN
        PERFORM pg_advisory_xact_lock(hashtext('godeer_req:' || v_req_id));
        SELECT sonuc INTO v_prev FROM public.islem_istekleri WHERE request_id = v_req_id;
        IF FOUND THEN
            RETURN v_prev || jsonb_build_object('idempotentReplay', true);
        END IF;
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RETURN jsonb_build_object('ok', false, 'status', 400, 'code', 'INVALID_ITEMS', 'error', 'Sevkiyat için en az 1 beden seçiniz.');
    END IF;

    SELECT jsonb_agg(jsonb_build_object('urunId', urun_id, 'adet', toplam) ORDER BY urun_id ASC)
    INTO v_items
    FROM (
        SELECT (el->>'urunId')::BIGINT AS urun_id, SUM((el->>'adet')::INT)::INT AS toplam
        FROM jsonb_array_elements(p_items) AS el
        GROUP BY (el->>'urunId')::BIGINT
    ) s
    WHERE urun_id > 0 AND toplam > 0;

    IF v_items IS NULL OR jsonb_array_length(v_items) = 0 THEN
        RETURN jsonb_build_object('ok', false, 'status', 400, 'code', 'INVALID_ITEMS', 'error', 'Geçersiz ürün veya çıkış adedi.');
    END IF;

    -- İş emri satırını kilitle
    SELECT * INTO v_emir
    FROM public.onay_talepleri
    WHERE id = p_emir_id
    FOR UPDATE;

    IF NOT FOUND OR v_emir.tip NOT IN ('MAGAZA_TALEBI', 'FABRIKA_IADE') THEN
        RETURN jsonb_build_object('ok', false, 'status', 404, 'code', 'ORDER_NOT_FOUND', 'error', format('Sevkiyat Emri #%s bulunamadı.', p_emir_id));
    END IF;

    IF v_emir.durum <> 'ONAYLANDI' THEN
        RETURN jsonb_build_object(
            'ok', false,
            'status', 409,
            'code', 'ORDER_CONFLICT',
            'durum', v_emir.durum,
            'baslik', v_emir.baslik,
            'error', public._godeer_format_conflict_msg(p_emir_id, v_emir.durum, v_emir.baslik, 'Sevkiyat')
        );
    END IF;

    IF p_expected_miktar IS NOT NULL AND COALESCE(v_emir.miktar, 0) <> p_expected_miktar THEN
        RETURN jsonb_build_object(
            'ok', false,
            'status', 409,
            'code', 'ORDER_MODIFIED',
            'currentMiktar', v_emir.miktar,
            'baslik', v_emir.baslik,
            'error', format('İş emri çakışması: İş Emri #%s başka bir personel tarafından kısmi olarak güncellendi (Güncel kalan: %s ad.). Lütfen güncel emri kontrol edip tekrar deneyin.', p_emir_id, v_emir.miktar)
        );
    END IF;

    IF p_emir_urun_id IS NOT NULL THEN
        SELECT COALESCE(SUM((el->>'adet')::INT), 0)::INT
        INTO v_emir_adet
        FROM jsonb_array_elements(v_items) AS el
        WHERE (el->>'urunId')::BIGINT = p_emir_urun_id;

        IF v_emir_adet <= 0 THEN
            RETURN jsonb_build_object(
                'ok', false,
                'status', 400,
                'code', 'ORDER_ITEM_MISMATCH',
                'error', format('Seçili Sevkiyat Emri #%s için %s ürün/bedenini seçmelisiniz (veya emir bağlantısını kaldırın).', p_emir_id, COALESCE(v_emir.urun, 'ilgili ürünü'))
            );
        END IF;

        IF v_emir_adet > COALESCE(v_emir.miktar, 0) THEN
            RETURN jsonb_build_object(
                'ok', false,
                'status', 400,
                'code', 'ORDER_QTY_EXCEEDED',
                'error', format('Seçili Sevkiyat Emri #%s için en fazla %s adet çıkış yapılabilir (girilen: %s ad.).', p_emir_id, v_emir.miktar, v_emir_adet)
            );
        END IF;

        v_is_partial := (v_emir_adet < COALESCE(v_emir.miktar, 0));
    END IF;

    -- Ürün satırlarını artan id sırasıyla kilitle
    PERFORM 1
    FROM public.urunler u
    WHERE u.id IN (SELECT (el->>'urunId')::BIGINT FROM jsonb_array_elements(v_items) AS el)
    ORDER BY u.id ASC
    FOR UPDATE;

    -- Yazma öncesinde tüm ürünler için varlık ve stok yeterlilik kontrolü
    FOR v_rec IN
        SELECT (el->>'urunId')::BIGINT AS uid, (el->>'adet')::INT AS adet
        FROM jsonb_array_elements(v_items) AS el
        ORDER BY (el->>'urunId')::BIGINT ASC
    LOOP
        SELECT * INTO v_urun FROM public.urunler WHERE id = v_rec.uid;
        IF NOT FOUND THEN
            RETURN jsonb_build_object('ok', false, 'status', 404, 'code', 'PRODUCT_NOT_FOUND', 'error', format('Ürün bulunamadı (#%s).', v_rec.uid));
        END IF;
        IF v_rec.adet > COALESCE(v_urun.mevcut_stok, 0) THEN
            RETURN jsonb_build_object(
                'ok', false,
                'status', 400,
                'code', 'INSUFFICIENT_STOCK',
                'error', format('%s (%s) için yetersiz stok! Mevcut: %s ad.', v_urun.urun_adi, v_urun.beden, COALESCE(v_urun.mevcut_stok, 0))
            );
        END IF;
    END LOOP;

    -- Atomik stok düşümü ve hareket kaydı
    FOR v_rec IN
        SELECT (el->>'urunId')::BIGINT AS uid, (el->>'adet')::INT AS adet
        FROM jsonb_array_elements(v_items) AS el
        ORDER BY (el->>'urunId')::BIGINT ASC
    LOOP
        SELECT * INTO v_urun FROM public.urunler WHERE id = v_rec.uid;
        v_yeni_stok := COALESCE(v_urun.mevcut_stok, 0) - v_rec.adet;

        IF p_emir_urun_id IS NOT NULL AND v_rec.uid = p_emir_urun_id THEN
            v_kalan_stok := v_yeni_stok;
            v_magaza_yazi := CASE
                WHEN v_is_partial THEN p_magaza || ' (Kısmi Sevkiyat • Yönetici Emri)'
                ELSE p_magaza || ' (Yönetici Emri)'
            END;
        ELSE
            v_magaza_yazi := p_magaza;
        END IF;

        UPDATE public.urunler
        SET mevcut_stok = v_yeni_stok
        WHERE id = v_rec.uid;

        INSERT INTO public.stok_hareketleri (
            urun_id, islem_turu, miktar, onceki_stok, sonraki_stok,
            hedef_magaza, hedef_raf, personel
        ) VALUES (
            v_rec.uid, 'CIKIS', v_rec.adet, COALESCE(v_urun.mevcut_stok, 0), v_yeni_stok,
            v_magaza_yazi, v_urun.raf_konumu, p_personel_label
        );

        v_item_count := v_item_count + 1;
        v_toplam_adet := v_toplam_adet + v_rec.adet;
    END LOOP;

    IF NOT v_is_partial THEN
        UPDATE public.onay_talepleri
        SET durum = 'TAMAMLANDI',
            baslik = left(COALESCE(v_emir.baslik, '') || ' | Sevkiyatı Yapan: ' || p_personel_ad, 500),
            islem_tarihi = now()
        WHERE id = p_emir_id;

        UPDATE public.onay_talepleri
        SET durum = 'TAMAMLANDI',
            baslik = left(COALESCE(baslik, '') || ' | Sevkiyat Tamamlandı: ' || p_personel_ad, 320),
            islem_tarihi = now()
        WHERE tip = 'TEDARIK_TALEBI'
          AND durum = 'BEKLEMEDE'
          AND baslik ~ ('Talep #' || p_emir_id::TEXT || '\y');
    ELSE
        v_kalan_emir := COALESCE(v_emir.miktar, 0) - v_emir_adet;
        v_kismi_match := regexp_match(COALESCE(v_emir.baslik, ''), 'Kısmi Sevk \((\d+) ad\. gönderildi', 'i');
        v_onceki_gonderilen := CASE WHEN v_kismi_match IS NOT NULL THEN (v_kismi_match[1])::INT ELSE 0 END;
        v_toplam_gonderilen := v_onceki_gonderilen + v_emir_adet;

        SELECT string_agg(part, ' | ')
        INTO v_temiz_baslik
        FROM (
            SELECT trim(p) AS part
            FROM unnest(string_to_array(COALESCE(v_emir.baslik, ''), ' | ')) AS p
            WHERE trim(p) <> '' AND trim(p) !~* '^Kısmi Sevk \('
        ) t;

        v_yeni_baslik := left(
            COALESCE(NULLIF(v_temiz_baslik, '') || ' | ', '') ||
            format('Kısmi Sevk (%s ad. gönderildi, %s ad. kaldı): %s', v_toplam_gonderilen, v_kalan_emir, p_personel_ad),
            500
        );

        UPDATE public.onay_talepleri
        SET miktar = v_kalan_emir,
            baslik = v_yeni_baslik,
            islem_tarihi = now()
        WHERE id = p_emir_id;

        IF v_kalan_stok < v_kalan_emir THEN
            v_eksik_adet := GREATEST(1, v_kalan_emir - GREATEST(0, v_kalan_stok));
            v_stok_notu := CASE
                WHEN v_kalan_stok > 0 THEN format('Depoda kalan: %s ad., Eksik: %s ad.', v_kalan_stok, v_eksik_adet)
                ELSE format('%s ad. eksik', v_eksik_adet)
            END;
            v_bildirim_baslik := left(
                format('Kısmi Sevkiyat & Eksik Stok (%s): Talep #%s için %s ad. gönderildi, iş emrinde kalan %s ad. (%s)',
                    p_personel_ad, p_emir_id, v_toplam_gonderilen, v_kalan_emir, v_stok_notu),
                260
            );

            SELECT * INTO v_acik_tedarik
            FROM public.onay_talepleri
            WHERE tip = 'TEDARIK_TALEBI'
              AND durum = 'BEKLEMEDE'
              AND baslik ~ ('Talep #' || p_emir_id::TEXT || '\y')
            ORDER BY id DESC
            LIMIT 1
            FOR UPDATE;

            IF FOUND THEN
                UPDATE public.onay_talepleri
                SET baslik = v_bildirim_baslik,
                    miktar = v_eksik_adet,
                    islem_tarihi = now()
                WHERE id = v_acik_tedarik.id;
            ELSE
                INSERT INTO public.onay_talepleri (tip, baslik, urun, miktar, durum)
                VALUES ('TEDARIK_TALEBI', v_bildirim_baslik, v_emir.urun, v_eksik_adet, 'BEKLEMEDE');
            END IF;
            v_notified_partial := 1;
        END IF;
    END IF;

    v_result := jsonb_build_object(
        'ok', true,
        'status', 200,
        'itemCount', v_item_count,
        'toplamAdet', v_toplam_adet,
        'matchedOrders', CASE WHEN v_is_partial THEN 0 ELSE 1 END,
        'partialOrders', CASE WHEN v_is_partial THEN 1 ELSE 0 END,
        'notifiedPartialCount', v_notified_partial,
        'emirId', p_emir_id
    );

    IF v_req_id IS NOT NULL THEN
        INSERT INTO public.islem_istekleri (request_id, islem_turu, emir_id, personel_id, sonuc)
        VALUES (v_req_id, 'cikis', p_emir_id, p_personel_id, v_result)
        ON CONFLICT (request_id) DO NOTHING;
    END IF;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_emir_cikis(BIGINT, BIGINT, INT, TEXT, JSONB, TEXT, TEXT, BIGINT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_emir_cikis(BIGINT, BIGINT, INT, TEXT, JSONB, TEXT, TEXT, BIGINT, TEXT) TO service_role;

-- 6. RPC: MAĞAZA DEFOLU BİLDİRİMİNE BAĞLI ATOMİK KARANTİNA GİRİŞİ
CREATE OR REPLACE FUNCTION public.rpc_emir_karantina_giris(
    p_bildirim_id BIGINT,
    p_magaza TEXT,
    p_kusur_aciklamasi TEXT,
    p_hedef_raf TEXT,
    p_items JSONB,
    p_personel_ad TEXT,
    p_personel_label TEXT,
    p_personel_id BIGINT,
    p_request_id TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    v_req_id TEXT := NULLIF(trim(COALESCE(p_request_id, '')), '');
    v_prev JSONB;
    v_bildirim public.onay_talepleri%ROWTYPE;
    v_items JSONB;
    v_has_table BOOLEAN := (to_regclass('public.karantina_kayitlari') IS NOT NULL);
    v_missing_count INT := 0;
    v_item_count INT := 0;
    v_toplam_adet INT := 0;
    v_rec RECORD;
    v_urun public.urunler%ROWTYPE;
    v_existing_id BIGINT;
    v_existing_meta JSONB;
    v_existing_miktar INT;
    v_existing_ilk INT;
    v_base_kod TEXT;
    v_base_ad TEXT;
    v_meta JSONB;
    v_result JSONB;
BEGIN
    IF v_req_id IS NOT NULL THEN
        PERFORM pg_advisory_xact_lock(hashtext('godeer_req:' || v_req_id));
        SELECT sonuc INTO v_prev FROM public.islem_istekleri WHERE request_id = v_req_id;
        IF FOUND THEN
            RETURN v_prev || jsonb_build_object('idempotentReplay', true);
        END IF;
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RETURN jsonb_build_object('ok', false, 'status', 400, 'code', 'INVALID_ITEMS', 'error', 'Karantina girişi için en az 1 ürün bedeni seçiniz.');
    END IF;

    SELECT jsonb_agg(jsonb_build_object('urunId', urun_id, 'adet', toplam) ORDER BY urun_id ASC)
    INTO v_items
    FROM (
        SELECT (el->>'urunId')::BIGINT AS urun_id, SUM((el->>'adet')::INT)::INT AS toplam
        FROM jsonb_array_elements(p_items) AS el
        GROUP BY (el->>'urunId')::BIGINT
    ) s
    WHERE urun_id > 0 AND toplam > 0;

    IF v_items IS NULL OR jsonb_array_length(v_items) = 0 THEN
        RETURN jsonb_build_object('ok', false, 'status', 400, 'code', 'INVALID_ITEMS', 'error', 'Geçersiz ürün veya karantina adedi.');
    END IF;

    SELECT * INTO v_bildirim
    FROM public.onay_talepleri
    WHERE id = p_bildirim_id
    FOR UPDATE;

    IF NOT FOUND OR v_bildirim.tip <> 'MAGAZA_DEFOLU_IADE' THEN
        RETURN jsonb_build_object('ok', false, 'status', 404, 'code', 'ORDER_NOT_FOUND', 'error', format('Mağaza defolu bildirimi #%s bulunamadı.', p_bildirim_id));
    END IF;

    IF v_bildirim.durum <> 'BEKLEMEDE' THEN
        RETURN jsonb_build_object(
            'ok', false,
            'status', 409,
            'code', 'ORDER_CONFLICT',
            'durum', v_bildirim.durum,
            'baslik', v_bildirim.baslik,
            'error', public._godeer_format_conflict_msg(p_bildirim_id, v_bildirim.durum, v_bildirim.baslik, 'Karantina kabul')
        );
    END IF;

    SELECT COUNT(*)::INT INTO v_missing_count
    FROM (
        SELECT (el->>'urunId')::BIGINT AS uid
        FROM jsonb_array_elements(v_items) AS el
    ) req
    LEFT JOIN public.urunler u ON u.id = req.uid
    WHERE u.id IS NULL;

    IF v_missing_count > 0 THEN
        RETURN jsonb_build_object('ok', false, 'status', 404, 'code', 'PRODUCT_NOT_FOUND', 'error', 'Seçilen ürünlerden biri veritabanında bulunamadı.');
    END IF;

    UPDATE public.onay_talepleri
    SET durum = 'TAMAMLANDI',
        baslik = left(split_part(COALESCE(v_bildirim.baslik, ''), ' | Kabul Eden:', 1) || ' | Kabul Eden: ' || p_personel_ad || ' (' || p_hedef_raf || ')', 500),
        islem_tarihi = now()
    WHERE id = p_bildirim_id;

    FOR v_rec IN
        SELECT (el->>'urunId')::BIGINT AS uid, (el->>'adet')::INT AS adet
        FROM jsonb_array_elements(v_items) AS el
        ORDER BY (el->>'urunId')::BIGINT ASC
    LOOP
        SELECT * INTO v_urun FROM public.urunler WHERE id = v_rec.uid;
        v_base_kod := regexp_replace(upper(COALESCE(v_urun.urun_kodu, '')), '[-/]' || regexp_replace(upper(COALESCE(v_urun.beden, '')), '([.*+?^${}()|[\]\\])', '\\\1', 'g') || '$', '');
        v_base_ad := trim(regexp_replace(COALESCE(v_urun.urun_adi, ''), '\s*\(' || regexp_replace(COALESCE(v_urun.beden, ''), '([.*+?^${}()|[\]\\])', '\\\1', 'g') || '\)\s*$', '', 'i'));

        IF v_has_table THEN
            SELECT id, miktar, ilk_miktar
            INTO v_existing_id, v_existing_miktar, v_existing_ilk
            FROM public.karantina_kayitlari
            WHERE durum = 'KARANTINADA'
              AND miktar > 0
              AND urun_id = v_rec.uid
              AND upper(COALESCE(beden, '')) = upper(COALESCE(v_urun.beden, 'STD'))
              AND upper(COALESCE(karantina_rafi, '')) = upper(p_hedef_raf)
              AND lower(regexp_replace(trim(COALESCE(kaynak_magaza, '')), '\s+', ' ', 'g')) = lower(regexp_replace(trim(p_magaza), '\s+', ' ', 'g'))
              AND lower(regexp_replace(trim(COALESCE(kusur_aciklamasi, '')), '\s+', ' ', 'g')) = lower(regexp_replace(trim(p_kusur_aciklamasi), '\s+', ' ', 'g'))
            ORDER BY id DESC
            LIMIT 1
            FOR UPDATE;

            IF FOUND THEN
                UPDATE public.karantina_kayitlari
                SET miktar = v_existing_miktar + v_rec.adet,
                    ilk_miktar = GREATEST(v_existing_ilk, v_existing_miktar) + v_rec.adet,
                    teslim_alan_personel = p_personel_label
                WHERE id = v_existing_id;
            ELSE
                INSERT INTO public.karantina_kayitlari (
                    urun_id, urun_kodu, urun_adi, kategori, renk, beden,
                    miktar, ilk_miktar, karantina_rafi, kaynak_magaza,
                    kusur_aciklamasi, durum, teslim_alan_personel
                ) VALUES (
                    v_rec.uid, v_base_kod, v_base_ad, COALESCE(v_urun.kategori, 'Diğer'), COALESCE(v_urun.renk, ''),
                    upper(COALESCE(v_urun.beden, 'STD')), v_rec.adet, v_rec.adet, upper(p_hedef_raf),
                    p_magaza, p_kusur_aciklamasi, 'KARANTINADA', p_personel_label
                );
            END IF;
        ELSE
            SELECT id, miktar, (urun::jsonb)
            INTO v_existing_id, v_existing_miktar, v_existing_meta
            FROM public.onay_talepleri
            WHERE tip = 'KARANTINA_KAYDI'
              AND durum = 'KARANTINADA'
              AND miktar > 0
              AND ((urun::jsonb)->>'urun_id')::BIGINT = v_rec.uid
              AND upper(COALESCE((urun::jsonb)->>'beden', '')) = upper(COALESCE(v_urun.beden, 'STD'))
              AND upper(COALESCE((urun::jsonb)->>'karantina_rafi', '')) = upper(p_hedef_raf)
              AND lower(regexp_replace(trim(COALESCE((urun::jsonb)->>'kaynak_magaza', '')), '\s+', ' ', 'g')) = lower(regexp_replace(trim(p_magaza), '\s+', ' ', 'g'))
              AND lower(regexp_replace(trim(COALESCE((urun::jsonb)->>'kusur_aciklamasi', '')), '\s+', ' ', 'g')) = lower(regexp_replace(trim(p_kusur_aciklamasi), '\s+', ' ', 'g'))
            ORDER BY id DESC
            LIMIT 1
            FOR UPDATE;

            IF FOUND THEN
                v_existing_ilk := GREATEST(v_existing_miktar, COALESCE(NULLIF(v_existing_meta->>'ilk_miktar', '')::INT, v_existing_miktar));
                v_meta := v_existing_meta || jsonb_build_object(
                    'ilk_miktar', v_existing_ilk + v_rec.adet,
                    'teslim_alan_personel', p_personel_label
                );
                UPDATE public.onay_talepleri
                SET urun = v_meta::TEXT,
                    miktar = v_existing_miktar + v_rec.adet,
                    islem_tarihi = now()
                WHERE id = v_existing_id;
            ELSE
                v_meta := jsonb_build_object(
                    'urun_id', v_rec.uid,
                    'urun_kodu', v_base_kod,
                    'urun_adi', v_base_ad,
                    'kategori', COALESCE(v_urun.kategori, 'Diğer'),
                    'renk', COALESCE(v_urun.renk, ''),
                    'beden', upper(COALESCE(v_urun.beden, 'STD')),
                    'ilk_miktar', v_rec.adet,
                    'karantina_rafi', upper(p_hedef_raf),
                    'kaynak_magaza', p_magaza,
                    'kusur_aciklamasi', p_kusur_aciklamasi,
                    'teslim_alan_personel', p_personel_label,
                    'cikis_hedefi', NULL,
                    'cikis_notu', NULL,
                    'cikis_personeli', NULL,
                    'cikis_tarihi', NULL
                );
                INSERT INTO public.onay_talepleri (tip, baslik, urun, miktar, durum, islem_tarihi)
                VALUES ('KARANTINA_KAYDI', format('KARANTİNA (%s) | %s', upper(p_hedef_raf), p_magaza), v_meta::TEXT, v_rec.adet, 'KARANTINADA', now());
            END IF;
        END IF;

        -- Sağlam stoğa (urunler.mevcut_stok) kesinlikle dokunulmaz!
        INSERT INTO public.stok_hareketleri (
            urun_id, islem_turu, miktar, kaynak_tedarikci,
            onceki_stok, sonraki_stok, hedef_raf, aciklama, personel
        ) VALUES (
            v_rec.uid, 'KARANTINA_GIRIS', v_rec.adet, p_magaza,
            COALESCE(v_urun.mevcut_stok, 0), COALESCE(v_urun.mevcut_stok, 0), upper(p_hedef_raf),
            'Mağaza Kusur Notu: ' || p_kusur_aciklamasi, p_personel_label
        );

        v_item_count := v_item_count + 1;
        v_toplam_adet := v_toplam_adet + v_rec.adet;
    END LOOP;

    v_result := jsonb_build_object(
        'ok', true,
        'status', 200,
        'itemCount', v_item_count,
        'toplamAdet', v_toplam_adet,
        'hedefRaf', upper(p_hedef_raf),
        'closedNotifications', 1,
        'bildirimId', p_bildirim_id
    );

    IF v_req_id IS NOT NULL THEN
        INSERT INTO public.islem_istekleri (request_id, islem_turu, emir_id, personel_id, sonuc)
        VALUES (v_req_id, 'karantina_giris', p_bildirim_id, p_personel_id, v_result)
        ON CONFLICT (request_id) DO NOTHING;
    END IF;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_emir_karantina_giris(BIGINT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, BIGINT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_emir_karantina_giris(BIGINT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, BIGINT, TEXT) TO service_role;

-- 7. RPC: EMİRSİZ SERBEST MAL KABUL / SEVKİYAT İÇİN ATOMİK STOK İŞLEMİ (LOST UPDATE ENGELİ)
CREATE OR REPLACE FUNCTION public.rpc_stok_serbest_islem(
    p_operation TEXT,
    p_kaynak_veya_magaza TEXT,
    p_items JSONB,
    p_personel_label TEXT,
    p_personel_id BIGINT,
    p_request_id TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    v_req_id TEXT := NULLIF(trim(COALESCE(p_request_id, '')), '');
    v_prev JSONB;
    v_op TEXT := lower(trim(COALESCE(p_operation, '')));
    v_items JSONB;
    v_item_count INT := 0;
    v_toplam_adet INT := 0;
    v_rec RECORD;
    v_urun public.urunler%ROWTYPE;
    v_yeni_stok INT;
    v_result JSONB;
BEGIN
    IF v_req_id IS NOT NULL THEN
        PERFORM pg_advisory_xact_lock(hashtext('godeer_req:' || v_req_id));
        SELECT sonuc INTO v_prev FROM public.islem_istekleri WHERE request_id = v_req_id;
        IF FOUND THEN
            RETURN v_prev || jsonb_build_object('idempotentReplay', true);
        END IF;
    END IF;

    IF v_op NOT IN ('mal_kabul', 'cikis') THEN
        RETURN jsonb_build_object('ok', false, 'status', 400, 'code', 'INVALID_OP', 'error', 'Geçersiz işlem türü.');
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RETURN jsonb_build_object('ok', false, 'status', 400, 'code', 'INVALID_ITEMS', 'error', 'En az 1 ürün bedeni seçiniz.');
    END IF;

    SELECT jsonb_agg(jsonb_build_object('urunId', urun_id, 'adet', toplam) ORDER BY urun_id ASC)
    INTO v_items
    FROM (
        SELECT (el->>'urunId')::BIGINT AS urun_id, SUM((el->>'adet')::INT)::INT AS toplam
        FROM jsonb_array_elements(p_items) AS el
        GROUP BY (el->>'urunId')::BIGINT
    ) s
    WHERE urun_id > 0 AND toplam > 0;

    PERFORM 1
    FROM public.urunler u
    WHERE u.id IN (SELECT (el->>'urunId')::BIGINT FROM jsonb_array_elements(v_items) AS el)
    ORDER BY u.id ASC
    FOR UPDATE;

    FOR v_rec IN
        SELECT (el->>'urunId')::BIGINT AS uid, (el->>'adet')::INT AS adet
        FROM jsonb_array_elements(v_items) AS el
        ORDER BY (el->>'urunId')::BIGINT ASC
    LOOP
        SELECT * INTO v_urun FROM public.urunler WHERE id = v_rec.uid;
        IF NOT FOUND THEN
            RETURN jsonb_build_object('ok', false, 'status', 404, 'code', 'PRODUCT_NOT_FOUND', 'error', format('Ürün bulunamadı (#%s).', v_rec.uid));
        END IF;
        IF v_op = 'cikis' AND v_rec.adet > COALESCE(v_urun.mevcut_stok, 0) THEN
            RETURN jsonb_build_object(
                'ok', false,
                'status', 400,
                'code', 'INSUFFICIENT_STOCK',
                'error', format('%s (%s) için yetersiz stok! Mevcut: %s ad.', v_urun.urun_adi, v_urun.beden, COALESCE(v_urun.mevcut_stok, 0))
            );
        END IF;
    END LOOP;

    FOR v_rec IN
        SELECT (el->>'urunId')::BIGINT AS uid, (el->>'adet')::INT AS adet
        FROM jsonb_array_elements(v_items) AS el
        ORDER BY (el->>'urunId')::BIGINT ASC
    LOOP
        SELECT * INTO v_urun FROM public.urunler WHERE id = v_rec.uid;
        v_yeni_stok := CASE
            WHEN v_op = 'mal_kabul' THEN COALESCE(v_urun.mevcut_stok, 0) + v_rec.adet
            ELSE COALESCE(v_urun.mevcut_stok, 0) - v_rec.adet
        END;

        UPDATE public.urunler SET mevcut_stok = v_yeni_stok WHERE id = v_rec.uid;

        IF v_op = 'mal_kabul' THEN
            INSERT INTO public.stok_hareketleri (
                urun_id, islem_turu, miktar, kaynak_tedarikci,
                onceki_stok, sonraki_stok, hedef_raf, personel
            ) VALUES (
                v_rec.uid, 'GIRIS', v_rec.adet, p_kaynak_veya_magaza,
                COALESCE(v_urun.mevcut_stok, 0), v_yeni_stok, v_urun.raf_konumu, p_personel_label
            );
        ELSE
            INSERT INTO public.stok_hareketleri (
                urun_id, islem_turu, miktar, onceki_stok, sonraki_stok,
                hedef_magaza, hedef_raf, personel
            ) VALUES (
                v_rec.uid, 'CIKIS', v_rec.adet, COALESCE(v_urun.mevcut_stok, 0), v_yeni_stok,
                p_kaynak_veya_magaza, v_urun.raf_konumu, p_personel_label
            );
        END IF;

        v_item_count := v_item_count + 1;
        v_toplam_adet := v_toplam_adet + v_rec.adet;
    END LOOP;

    v_result := jsonb_build_object(
        'ok', true,
        'status', 200,
        'itemCount', v_item_count,
        'toplamAdet', v_toplam_adet,
        'matchedOrders', 0,
        'partialOrders', 0,
        'notifiedPartialCount', 0
    );

    IF v_req_id IS NOT NULL THEN
        INSERT INTO public.islem_istekleri (request_id, islem_turu, emir_id, personel_id, sonuc)
        VALUES (v_req_id, v_op, NULL, p_personel_id, v_result)
        ON CONFLICT (request_id) DO NOTHING;
    END IF;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_stok_serbest_islem(TEXT, TEXT, JSONB, TEXT, BIGINT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_stok_serbest_islem(TEXT, TEXT, JSONB, TEXT, BIGINT, TEXT) TO service_role;
