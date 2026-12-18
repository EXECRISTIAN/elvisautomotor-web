@echo off
title Sitio - detener
cd /d "%~dp0"
docker compose down
echo   Detenido. Los datos quedan guardados en esta PC.
pause
