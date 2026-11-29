@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ===================================================
echo      GODEER WMS - YEREL TEST SUNUCUSU (LOCALHOST)
echo ===================================================
echo.

where node >nul 2>&1
if %errorlevel% neq 0 (
    echo HATA: Bilgisayarinizda Node.js kurulu degil.
    echo Yerelde test etmek icin https://nodejs.org adresinden LTS surumunu kurabilirsiniz.
    echo (Not: Canli site Vercel uzerinde Node.js kurmadan zaten otomatik calisir.)
    echo.
    pause
    exit /b 1
)

if not exist ".env.local" (
    echo UYARI: ".env.local" dosyasi bulunamadi!
    echo ".env.example" dosyasini ".env.local" olarak kopyalayip Supabase bilgilerinizi girin.
    echo.
    pause
    exit /b 1
)

start "" "http://localhost:3000"
node dev-server.js
pause
