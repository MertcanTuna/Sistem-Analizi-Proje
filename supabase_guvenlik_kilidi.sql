-- ============================================================================
-- GODEER WMS - SUPABASE GÜVENLİK KİLİDİ (RLS + YETKİ KISITLAMA + RATE-LIMIT)
-- Bu betiği Supabase Dashboard -> SQL Editor kısmında BİR KEZ çalıştırın.
-- ============================================================================
-- Amaç:
-- 1) Tarayıcıdan (anon / authenticated / eski publishable key ile) doğrudan
--    veritabanına okuma, yazma, silme ve Realtime dinleme erişimini TAMAMEN kapatmak.
-- 2) Sadece Vercel sunucu tarafındaki backend API'nin (SUPABASE_SERVICE_ROLE_KEY)
--    veritabanına erişebilmesini sağlamak.
-- 3) Brute-force giriş saldırılarına karşı hız sınırlama tablosunu oluşturmak.
-- ============================================================================

-- 1. BRUTE-FORCE / GİRİŞ DENEME TAKİP TABLOSU
CREATE TABLE IF NOT EXISTS public.giris_denemeleri (
    anahtar TEXT PRIMARY KEY,
    deneme_sayisi INT NOT NULL DEFAULT 0,
    son_deneme TIMESTAMPTZ NOT NULL DEFAULT now(),
    kilit_bitis TIMESTAMPTZ
);

-- 2. TÜM TABLOLARDA ROW LEVEL SECURITY (RLS) ZORUNLU KIL
ALTER TABLE public.urunler ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stok_hareketleri ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personeller ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.onay_talepleri ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.giris_denemeleri ENABLE ROW LEVEL SECURITY;

-- 3. ESKİ HERKESE AÇIK (USING true) POLİTİKALARIN TAMAMINI SİL
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename IN ('urunler', 'stok_hareketleri', 'personeller', 'onay_talepleri', 'giris_denemeleri')
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I;', pol.policyname, pol.schemaname, pol.tablename);
    END LOOP;
END $$;

-- 4. ANON VE AUTHENTICATED ROLLERİNİN TÜM DOĞRUDAN ERİŞİMİNİ İPTAL ET
REVOKE ALL ON TABLE public.urunler FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.stok_hareketleri FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.personeller FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.onay_talepleri FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.giris_denemeleri FROM PUBLIC, anon, authenticated;

REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- Backend (service_role) tam erişimini garanti altına al
GRANT ALL ON TABLE public.urunler TO service_role;
GRANT ALL ON TABLE public.stok_hareketleri TO service_role;
GRANT ALL ON TABLE public.personeller TO service_role;
GRANT ALL ON TABLE public.onay_talepleri TO service_role;
GRANT ALL ON TABLE public.giris_denemeleri TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- 5. REALTIME YAYININDAN TABLOLARI ÇIKAR (Tarayıcıdan WebSocket sızıntısını önler)
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['urunler', 'stok_hareketleri', 'personeller', 'onay_talepleri']
    LOOP
        BEGIN
            EXECUTE format('ALTER PUBLICATION supabase_realtime DROP TABLE public.%I;', tbl);
        EXCEPTION WHEN OTHERS THEN
            -- Tablo yayında değilse sessizce geç
            NULL;
        END;
    END LOOP;
END $$;

-- 6. DOĞRULAMA: RLS DURUMU VE AKTİF POLİTİKALAR (0 açık politika olmalı)
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('urunler', 'stok_hareketleri', 'personeller', 'onay_talepleri', 'giris_denemeleri')
ORDER BY tablename;
