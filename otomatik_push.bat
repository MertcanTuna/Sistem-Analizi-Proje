@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ===================================================
echo        GODEER WMS - GITHUB VE VERCEL GUNCELLEME
echo ===================================================
echo.

git config user.name "Mertcan Tuna"
git config user.email "mertcantuna222@gmail.com"

echo Degisiklikler hazirlaniyor...
git add -A

echo.
set /p COMMIT_MSG="Commit mesajini girin (ornek: 'Stok giris formu guncellendi'): "

if "%COMMIT_MSG%"=="" (
    echo HATA: Commit mesaji bos olamaz!
    pause
    exit /b 1
)

git commit -m "%COMMIT_MSG%"

if %errorlevel% neq 0 (
    echo Commit yapilacak degisiklik yok veya hata olustu.
    pause
    exit /b 1
)

echo.
echo GitHub ve Vercel'e gonderiliyor...
git push origin main

echo.
if %errorlevel% equ 0 (
    echo ===================================================
    echo   BASARILI: GitHub ve Vercel guncellendi!
    echo ===================================================
) else (
    echo ===================================================
    echo   HATA: Push sirasinda sorun olustu.
    echo ===================================================
)

echo.
pause
