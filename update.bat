@echo off
rem Double-click to update Debate Desk to the newest version (Windows).
rem Your tasks, map, tracked time and Google connection are kept.
set REPO=parkerhuynh/debate-desk
cd /d "%~dp0"
set "DDTMP=%TEMP%\debate-desk-update"
if exist "%DDTMP%" rmdir /s /q "%DDTMP%"
mkdir "%DDTMP%"
echo Downloading the newest Debate Desk...
curl -fsSL "https://codeload.github.com/%REPO%/zip/refs/heads/main" -o "%DDTMP%\dd.zip" || (echo Download failed. Check your internet connection. & pause & exit /b 1)
tar -xf "%DDTMP%\dd.zip" -C "%DDTMP%" || (echo Could not unzip the download. & pause & exit /b 1)
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":4317" ^| findstr "LISTENING"') do taskkill /PID %%p /F >nul 2>nul
for /d %%D in ("%DDTMP%\debate-desk-*") do robocopy "%%D" "%~dp0." /E /XD data /XF google-credentials.json /NFL /NDL /NJH /NJS >nul
rmdir /s /q "%DDTMP%"
echo Updated. Starting Debate Desk...
node server.js --open
