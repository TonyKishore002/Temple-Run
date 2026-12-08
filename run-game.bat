@echo off
title TEMPLE RUN: CURSE OF THE LOST KINGDOM
echo ===============================================================
echo       TEMPLE RUN: CURSE OF THE LOST KINGDOM
echo          AAA 3D Endless Runner Game
echo ===============================================================
echo.
echo Launching game server at http://localhost:3000/ ...
start "" "http://localhost:3000/"
npx vite preview --port 3000 --host 0.0.0.0
pause
