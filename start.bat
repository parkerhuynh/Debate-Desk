@echo off
rem Double-click to start Debate Desk (Windows)
cd /d "%~dp0"
where node >nul 2>nul || (echo Debate Desk needs Node.js. Install it from https://nodejs.org then run this again. & pause & exit /b 1)
node server.js --open
