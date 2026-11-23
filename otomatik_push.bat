@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ===================================================
echo           GODEER WMS - GITHUB VE VERCEL GUNCELLEME
echo ===================================================
echo.

echo [1/4] E-posta ve kullanici bilgileri dogrulaniyor...
git config user.name "Mertcan Tuna"
git config user.email "mertcantuna222@gmail.com"

echo [2/4] Degisiklikler taranip hazirlaniyor...
git add -A

echo [3/4] Dogru e-posta ile kaydediliyor...
git commit --amend --reset-author --no-edit
if %errorlevel% neq 0 (
    git commit -m "GODEER sistemi guncellendi (mertcantuna222@gmail.com)"
)

echo [4/4] GitHub ve Vercel'e gonderiliyor...
git push -f origin main

echo.
if %errorlevel% equ 0 (
    echo ===================================================
    echo   ISLEM BASARILI: Vercel guncellemesi baslatildi!
    echo ===================================================
) else (
    echo ===================================================
    echo   HATA: Yukleme sirasinda bir sorun olustu.
    echo ===================================================
)

echo.
pause
