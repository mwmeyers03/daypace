@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Please install the Node.js LTS runtime from https://nodejs.org/ and try again.
  pause
  exit /b 1
)
node.exe desktop.cjs
if errorlevel 1 pause
