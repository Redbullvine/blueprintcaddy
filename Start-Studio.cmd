@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install an LTS release from https://nodejs.org and try again.
  pause
  exit /b 1
)
echo Open http://127.0.0.1:5187/studio.html in your browser.
echo Keep this window open while using the app. Press Ctrl+C to stop it.
node scripts/serve.mjs
pause
