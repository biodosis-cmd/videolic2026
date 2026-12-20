@echo off
chcp 65001 >nul
title Actualizar Pelicula - Escuela Roberto Ojeda Torres
cd /d "%~dp0"
node scripts\actualizar-historia.mjs
echo.
echo Presiona cualquier tecla para cerrar esta ventana...
pause >nul
