@echo off
title Nysa Biomed Pvt. Ltd. - Controlled BMR/BPR System
echo ========================================================
echo   Launching Nysa Biomed Controlled BMR/BPR Desktop App
echo ========================================================
cd /d "%~dp0"
start "" /b node "%~dp0electron\launch_daemon.cjs"
