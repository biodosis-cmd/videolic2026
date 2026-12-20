@echo off
chcp 65001 >nul
title Proyeccion Gimnasio (Sin Internet) - Licenciatura 8 Basico
cd /d "%~dp0"
echo Actualizando lista de archivos antes de iniciar...
node scripts\actualizar-historia.mjs
echo Abriendo navegador en http://localhost:4173 ...
start "" "http://localhost:4173/?modo=ceremonia"
node scripts\servidor-local.mjs
