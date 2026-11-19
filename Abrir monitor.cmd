@echo off
rem Doble clic: Abrir monitor. El detalle esta en scripts\lanzador\prototipo.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\lanzador\prototipo.ps1" -Accion Monitor
