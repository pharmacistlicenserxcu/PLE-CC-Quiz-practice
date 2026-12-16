@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
title PLE-CC Quiz Practice -- Compiler ^& GitHub Deploy
cd /d "%~dp0"

echo ================================================================
echo   [PLE-CC Quiz Practice] Compiler ^& GitHub Deploy
echo   Target Repo  : pharmacistlicenserxcu/PLE-CC-Quiz-practice (main)
echo   Google Sheet : 1CaIHXpiiAi8tFFX2IGXwXp2rXUv6JaOMiKBAiVpAV0w
echo ================================================================
echo.

if not "%~1"=="" (
    git rebase --abort 2>nul
    git merge --abort 2>nul
    git pull --rebase --autostash origin main
    python compile_offline_db.py %*
    if errorlevel 1 exit /b 1
    goto :GIT_DEPLOY
)

echo เลือกโหมดการทำงาน:
echo   [1] Cloud Sync Compile (ดึงสดจาก Google Sheets) และ Push ขึ้น GitHub [แนะนำ]
echo   [2] Rebuild เฉพาะหมวดวิชา (Selective Category)
echo   [3] Git Push ข้อมูลข้อสอบที่ Compile ไว้แล้ว
echo   [4] Top Tag - Category - Course (check or save locally)
echo   [9] Fast Local Compile (ใช้ไฟล์ Excel ในเครื่อง)
echo.
set "CHOICE=1"
set /p "CHOICE=กรุณาเลือก [1-4, 9] (กด Enter เลือก [1]): "

if "%CHOICE%"=="4" (
    call Compile_Bank.bat
    exit /b
)
if "%CHOICE%"=="1" goto :MODE_CLOUD
if "%CHOICE%"=="2" goto :MODE_CATEGORY
if "%CHOICE%"=="3" goto :MODE_PUSH_ONLY
if "%CHOICE%"=="9" goto :MODE_LOCAL
goto :MODE_CLOUD

:MODE_CLOUD
echo.
echo ================================================================
echo   ยืนยันการดึงข้อมูลสดจาก Google Sheets และ Push ขึ้น GitHub
echo ================================================================
set "CONFIRM="
set /p "CONFIRM=กด Y เพื่อเริ่ม (หรือ N เพื่อยกเลิก) [Y/N]: "
if /i not "!CONFIRM!"=="Y" (
    echo [CANCELLED] ยกเลิกการทำงาน
    pause
    exit /b 0
)
echo.
echo [0/3] กำลังซิงก์โค้ดล่าสุดจาก GitHub (pull --rebase)...
git rebase --abort 2>nul
git merge --abort 2>nul
git pull --rebase --autostash origin main
echo.
echo [1/3] กำลังดึงข้อมูลสดและ Recompile จาก Google Sheets...
python compile_offline_db.py --source sheets
goto :CHECK_COMPILE

:MODE_CATEGORY
echo.
set /p "CAT_QUERY=พิมพ์ชื่อหมวดวิชา (เช่น Musculo, Cardio, Calc, Titration): "
echo [0/3] กำลังซิงก์โค้ดล่าสุดจาก GitHub (pull --rebase)...
git rebase --abort 2>nul
git merge --abort 2>nul
git pull --rebase --autostash origin main
echo.
echo [1/3] กำลัง Recompile เฉพาะหมวด !CAT_QUERY!...
python compile_offline_db.py --mode category --query "!CAT_QUERY!"
goto :CHECK_COMPILE

:MODE_PUSH_ONLY
echo.
echo [INFO] ข้ามขั้นตอน Compile...
goto :GIT_DEPLOY

:MODE_LOCAL
echo.
echo ================================================================
echo   [คำเตือน] โหมด Fast Local ใช้ไฟล์ PLE CC QUIZ.xlsx บนเครื่อง
echo   ข้อสอบที่เพิ่งแก้บน Google Sheets จะไม่ถูกนำมาประมวลผล!
echo ================================================================
set "CONFIRM_LOCAL="
set /p "CONFIRM_LOCAL=หากต้องการใช้ไฟล์เก่าบนเครื่องจริง ให้พิมพ์ YES: "
if not "!CONFIRM_LOCAL!"=="YES" (
    echo [CANCELLED] ยกเลิกโหมด Local แนะนำให้ใช้โหมด [1]
    pause
    exit /b 0
)
echo.
echo [1/3] กำลัง Recompile จากไฟล์ Excel ในเครื่อง...
python compile_offline_db.py --source excel --allow-local

:CHECK_COMPILE
if errorlevel 1 (
    echo.
    echo ================================================================
    echo   [ERROR] การ Compile ข้อมูลไม่สำเร็จ ยกเลิกการ Push ขึ้น GitHub
    echo ================================================================
    pause
    exit /b 1
)

:GIT_DEPLOY
echo.
echo [2/3] กำลังเตรียม Push เฉพาะไฟล์ฐานข้อมูลข้อสอบขึ้น GitHub...
git add quiz-data-offline.js sw.js "PLE CC QUIZ.xlsx"
if exist images git add images

git diff --staged --quiet
if not errorlevel 1 (
    echo [INFO] ไม่พบการเปลี่ยนแปลงของไฟล์ฐานข้อมูลข้อสอบ ข้ามการ Commit/Push
    echo.
    pause
    exit /b 0
)

for /f "tokens=2 delims==" %%I in ('wmic os get localdatetime /value 2^>nul') do set "dt=%%I"
if defined dt (
    set "YYYY=!dt:~0,4!"
    set "MM=!dt:~4,2!"
    set "DD=!dt:~6,2!"
    set "HH=!dt:~8,2!"
    set "MIN=!dt:~10,2!"
    set "COMMIT_MSG=update: sync quiz database from Google Sheets (!YYYY!-!MM!-!DD! !HH!:!MIN!)"
) else (
    set "COMMIT_MSG=update: sync quiz database from Google Sheets (%date% %time%)"
)

git commit -m "!COMMIT_MSG!"
echo.
echo [3/3] กำลัง Push ขึ้น GitHub origin main...
git push origin main
if errorlevel 1 (
    echo.
    echo [INFO] Remote มีการอัปเดตใหม่ กำลังซิงก์ (pull --rebase) และ Push ซ้ำ...
    git pull --rebase --autostash origin main
    git push origin main
)

if errorlevel 1 (
    echo.
    echo ================================================================
    echo   [WARNING] Git Push ไม่สำเร็จ กรุณาตรวจสอบ Git / อินเทอร์เน็ต
    echo ================================================================
) else (
    echo.
    echo ================================================================
    echo   [SUCCESS] Deploy สำเร็จเรียบร้อยแล้ว!
    echo   เว็บไซต์: https://pharmacistlicenserxcu.github.io/PLE-CC-Quiz-practice/
    echo ================================================================
)
echo.
pause
