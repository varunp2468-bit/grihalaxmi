@echo off
cd /d "%~dp0"
if not exist backend\.env copy backend\.env.example backend\.env >nul
if not exist backend\node_modules call npm install --prefix backend
if errorlevel 1 goto end
if not exist frontend\node_modules call npm install --prefix frontend
if errorlevel 1 goto end
if not exist frontend\dist call npm run build --prefix frontend
if errorlevel 1 goto end
start "" cmd /c "timeout /t 3 >nul & start http://127.0.0.1:5000"
call npm start
:end
pause
