@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ========================================
echo   Cat Island - 猫咪小岛
echo   正在启动，请稍等几秒...
echo ========================================
echo.

start "Cat Island Server" cmd /k "cd /d ""%~dp0"" && npm run dev"

timeout /t 6 /nobreak >nul

start "" http://localhost:5173

echo 浏览器即将自动打开。
echo.
echo 请注意：刚才弹出的黑色窗口是游戏服务器，不要关闭它。
echo 关闭那个窗口，游戏就会断开。
echo.
pause
