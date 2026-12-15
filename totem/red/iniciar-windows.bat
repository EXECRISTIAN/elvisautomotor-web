@echo off
rem Programa central de Elvis para Windows. Dejá esta ventana abierta (o poné un acceso directo en Inicio > Programas > Inicio).
cd /d "%~dp0"
where node >nul 2>nul || (echo Falta Node.js 22 o mas nuevo: https://nodejs.org & pause & exit /b 1)
echo Abriendo el tótem en http://localhost:8787 ...
start "" http://localhost:8787
:otra
node elvis-central.mjs
echo Se cerro. Vuelve a arrancar en 3 segundos...
timeout /t 3 >nul
goto otra
