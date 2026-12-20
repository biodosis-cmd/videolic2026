@echo off
chcp 65001 >nul
title Limpiar archivos de demostracion
cd /d "%~dp0"
echo Esto eliminara solo los archivos de ejemplo (demo-*) sin tocar tus fotos ni musica reales.
echo.
pause
node scripts\limpiar-demo.mjs
node scripts\actualizar-historia.mjs
echo.
echo Listo. Ahora puedes copiar tus fotos, videos y MP3 en la carpeta "contenido" y ejecutar "actualizar-pelicula.bat".
pause >nul
