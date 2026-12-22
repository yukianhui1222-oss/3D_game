@echo off
cd /d "%~dp0"
start "NeonRush Matchmaking Server" cmd /k "npm.cmd run server"
start "NeonRush Web Server" cmd /k "npm.cmd run dev -- --port 5184 --host 127.0.0.1"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:5184/"
