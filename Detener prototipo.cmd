@echo off
rem Doble clic: Detener prototipo. El detalle esta en scripts\lanzador\prototipo.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\lanzador\prototipo.ps1" -Accion Detener
