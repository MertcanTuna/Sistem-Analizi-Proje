@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ===================================================
echo           GITHUB OTOMATIK GUNCELLEME
echo ===================================================
echo.

echo [1/3] Degisiklikler taranip hazirlaniyor...
git add .

echo [2/3] Degisiklikler kaydediliyor...
git diff-index --quiet HEAD --
if %errorlevel% neq 0 (
    git commit -m "Otomatik guncelleme: %date% %time%"
) else (
    echo Yeni bir degisiklik yok, son durum guncelleniyor...
)

echo [3/3] GitHub'a yukleniyor...
git push -u origin main

echo.
if %errorlevel% equ 0 (
    echo ===================================================
    echo   ISLEM BASARILI: Dosyalar GitHub'a yuklendi!
    echo ===================================================
) else (
    echo ===================================================
    echo   HATA: Yukleme sirasinda bir sorun olustu.
    echo ===================================================
)

echo.
pause
