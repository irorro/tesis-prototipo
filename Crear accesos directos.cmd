@echo off
rem Doble clic una vez: crea en el escritorio los accesos directos con icono del prototipo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\lanzador\crear-accesos-directos.ps1"
