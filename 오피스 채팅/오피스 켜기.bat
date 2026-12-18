@echo off
rem 하쿠 AI OFFICE 오피스 채팅 켜기: 채팅 서버와 직원 6명을 각각 작은 창으로 켜고 브라우저를 열어요.
rem 끄려면 두 창을 닫으면 돼요.
chcp 65001 >nul
cd /d "%~dp0"
start "office chat server" /min cmd /k node server.js
timeout /t 2 /nobreak >nul
start "office staff" /min cmd /k node staff.js
timeout /t 2 /nobreak >nul
start "" http://localhost:3300
