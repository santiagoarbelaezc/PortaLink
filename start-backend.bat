@echo off
setlocal
title PortaLink Backend Laravel - Puerto 8081
color 0A

echo ========================================================
echo   PORTALINK BACKEND - SERVIDOR LARAVEL 12 LOCAL
echo ========================================================
echo   Puerto fijado : 8081
echo   URL Base      : http://localhost:8081
echo   API Base      : http://localhost:8081/api
echo   Health Check  : http://localhost:8081/api/health
echo ========================================================
echo.

cd /d "%~dp0backend-laravel"

where php >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] PHP no se encontro en el PATH del sistema.
    echo Por favor verifique que PHP 8.2+ este instalado y en su PATH.
    pause
    exit /b 1
)

echo Iniciando servidor Laravel en http://localhost:8081 ...
echo Presione Ctrl+C para detener el servidor.
echo.

php artisan serve --host=localhost --port=8081
if %errorlevel% neq 0 (
    echo.
    echo [AVISO] El servidor se ha detenido o ha ocurrido un error.
    pause
)
