@echo off
rem Builds RehabXR, runs it for this laptop only and opens it. Close this window to stop it.
cd /d "%~dp0"
set OPEN_BROWSER=1
call npm run demo
pause
