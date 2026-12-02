-- ========================================================
-- GODEER WMS - ESKİ SAYISAL ÜRÜN KODU VE YETİM TALEP TEMİZLİĞİ
-- Supabase Dashboard > SQL Editor üzerinden çalıştırın.
-- ========================================================

-- 1. Önce etkilenecek kayıtları kontrol etmek isterseniz (opsiyonel):
-- SELECT id, urun_kodu, urun_adi, raf_konumu FROM public.urunler
-- WHERE urun_kodu ~* '^[WMKBE]-[0-9]+-[0-9]+' OR urun_adi ~* '\mSeri-[0-9]+\M';
--
-- SELECT id, tip, baslik, urun, durum, created_at FROM public.onay_talepleri
-- WHERE urun ~* '^[WMKBE]-[0-9]+-[0-9]+' OR urun ~* '\mSeri-[0-9]+\M';

-- 2. Eski sayısal kodlu / Seri-X onay ve tedarik taleplerini sil
DELETE FROM public.onay_talepleri
WHERE urun ~* '^[WMKBE]-[0-9]+-[0-9]+'
   OR urun ~* '\mSeri-[0-9]+\M';

-- 3. Eğer urunler tablosunda hâlâ eski sayısal kodlu ürün kaldıysa sil
-- (stok_hareketleri tablosundaki ilişkili hareketler ON DELETE CASCADE ile otomatik temizlenir)
DELETE FROM public.urunler
WHERE urun_kodu ~* '^[WMKBE]-[0-9]+-[0-9]+'
   OR urun_adi ~* '\mSeri-[0-9]+\M';
