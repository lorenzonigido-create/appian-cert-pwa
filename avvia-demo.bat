@echo off
rem KP Academy - prova in locale in MODALITA DEMO (persone e dati di esempio, nessun Microsoft 365).
rem Doppio click su questo file: si apre il browser con l app. Lascia aperta la finestra nera finche la usi.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\server-locale.ps1" -Port 3456 -Open "?demo"
if errorlevel 1 pause
