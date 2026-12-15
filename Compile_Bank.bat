@echo off
cd /d "%~dp0"
setlocal
set PYTHONUTF8=1
choice /C 12345678 /M "1 CC1 | 2 IP1 | 3 PC1 | 4 Y1 | 5 Y2 | 6 Y3 | 7 Y4 | 8 Y5"
set "id=%errorlevel%"
set bank1=CC1
set bank2=IP1
set bank3=PC1
set bank4=Y1
set bank5=Y2
set bank6=Y3
set bank7=Y4
set bank8=Y5
call set "QUIZ_BANK=%%bank%id%%%"
set "QUIZ_COURSE="
set /p "QUIZ_COURSE=Course code (CC1 track or keyword), blank for entire bank: "
choice /C CS /M "C check only | S save locally"
if errorlevel 2 (set "CHECK=") else (set "CHECK=--check")
python -c "import os,sys,subprocess;sys.exit(subprocess.call([sys.executable,'compile_bank.py','--bank',os.environ['QUIZ_BANK'],'--course='+os.getenv('QUIZ_COURSE','')]+sys.argv[1:]))" %CHECK%
pause
