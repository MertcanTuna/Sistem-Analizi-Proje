@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ===================================================
echo      GODEER WMS - YEREL TEST SUNUCUSU (LOCALHOST)
echo ===================================================
echo.

set "NODE_EXE=node"
where node >nul 2>&1
if %errorlevel% neq 0 (
    if exist "C:\Program Files\nodejs\node.exe" (
        set "NODE_EXE=C:\Program Files\nodejs\node.exe"
    ) else (
        echo HATA: Bilgisayarinizda Node.js kurulu degil.
        echo Yerelde test etmek icin https://nodejs.org adresinden LTS surumunu kurabilirsiniz.
        echo.
        pause
        exit /b 1
    )
)

if not exist ".env.local" (
    echo UYARI: ".env.local" dosyasi bulunamadi!
    echo ".env.example" dosyasini ".env.local" olarak kopyalayip Supabase bilgilerinizi girin.
    echo.
    pause
    exit /b 1
)

findstr /C:"BURAYA_SUPABASE_SERVICE_ROLE_KEY" ".env.local" >nul 2>&1
if %errorlevel% equ 0 (
    echo UYARI: ".env.local" icindeki SUPABASE_SERVICE_ROLE_KEY alanina gercek anahtarinizi yapistirin!
    echo.
    pause
    exit /b 1
)

start "" "http://localhost:3000"
"%NODE_EXE%" dev-server.js
pause
