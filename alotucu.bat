@echo off
setlocal
cd /d "%~dp0"
title A Lo Tucu - Pedidos
if /I "%~1"=="local" goto local
set "ALOTUCU_RECONFIGURAR=0"
if /I "%~1"=="configurar" set "ALOTUCU_RECONFIGURAR=1"
powershell -NoProfile -Command "$p=Join-Path $env:LOCALAPPDATA 'A Lo Tucu\enlace.txt'; $u=''; if((Test-Path -LiteralPath $p) -and $env:ALOTUCU_RECONFIGURAR -ne '1'){$u=(Get-Content -LiteralPath $p -Raw).Trim()}; if(-not $u){Write-Host 'Ingresa el enlace HTTPS publicado en Netlify o Vercel. Si todavia no lo publicaste, usa alotucu.bat local.'; $u=Read-Host 'Enlace del local'}; $parsed=$null; if(-not [Uri]::TryCreate($u,[UriKind]::Absolute,[ref]$parsed) -or $parsed.Scheme -ne 'https' -or $parsed.UserInfo -or $parsed.IsLoopback -or $parsed.HostNameType -ne [UriHostNameType]::Dns){Write-Host 'Se necesita el enlace HTTPS publico del sistema.'; exit 1}; $base=$parsed.GetLeftPart([UriPartial]::Authority); New-Item -ItemType Directory -Force -Path (Split-Path -Parent $p) | Out-Null; Set-Content -LiteralPath $p -Value $base -Encoding UTF8; Start-Process ($base+'/?admin=1')"
if errorlevel 1 pause
exit /b

:local
where node >nul 2>nul
if errorlevel 1 (
  echo Necesitas instalar Node.js 22 o superior: https://nodejs.org/
  pause
  exit /b 1
)
echo Iniciando A Lo Tucu localmente. Los datos locales no se comparten por Internet.
start "A Lo Tucu - Servidor local" cmd /k "node server/local.mjs"
timeout /t 2 /nobreak >nul
start "" "http://localhost:5173/"
echo Panel del local: http://localhost:5173/?admin=1
echo Mantene abierta la ventana del servidor mientras usas el modo local.
pause
