@echo off
rem Double-click to start Podium (Windows)
cd /d "%~dp0"
where node >nul 2>nul || (echo Podium needs Node.js. Install it from https://nodejs.org then run this again. & pause & exit /b 1)
node server.js --open
