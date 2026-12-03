@echo off
chcp 65001 >nul
title Q-Dir AI 추가기능 자동 설치 (HWP/Excel/PDF/AI누끼)

echo ============================================================
echo   Q-Dir AI 추가기능 자동 설치를 시작합니다.
echo   (HWP/Excel/PDF 미리보기 및 편집, MD변환, AI 누끼 지원)
echo ============================================================
echo.

set "PY_EXE="

:: 1. 이미 설치된 Python 자동 탐색
for /f "delims=" %%i in ('where python 2^>nul') do (
    echo %%i | find /i "WindowsApps" >nul
    if errorlevel 1 (
        if not defined PY_EXE set "PY_EXE=%%i"
    )
)

if not defined PY_EXE (
    for /f "delims=" %%i in ('py -3 -c "import sys; print(sys.executable)" 2^>nul') do (
        if not defined PY_EXE set "PY_EXE=%%i"
    )
)

if not defined PY_EXE (
    for %%v in (313 312 311 310) do (
        if not defined PY_EXE if exist "%LOCALAPPDATA%\Programs\Python\Python%%v\python.exe" (
            set "PY_EXE=%LOCALAPPDATA%\Programs\Python\Python%%v\python.exe"
        )
    )
)

:: 2. Python이 없으면 winget으로 자동 설치
if not defined PY_EXE (
    echo [1/2] Python이 감지되지 않아 Python 3.12를 자동 설치합니다...
    winget install -e --id Python.Python.3.12 --accept-package-agreements --accept-source-agreements
    for %%v in (312 313 311 310) do (
        if not defined PY_EXE if exist "%LOCALAPPDATA%\Programs\Python\Python%%v\python.exe" (
            set "PY_EXE=%LOCALAPPDATA%\Programs\Python\Python%%v\python.exe"
        )
    )
)

if not defined PY_EXE (
    echo.
    echo [오류] Python 자동 설치에 실패했습니다.
    echo https://www.python.org/downloads/ 에서 Python을 설치할 때
    echo "Add python.exe to PATH" 를 체크한 뒤 이 파일을 다시 실행해 주세요.
    echo.
    pause
    exit /b 1
)

echo [확인] 사용할 Python: %PY_EXE%
echo.
echo [2/2] 문서·PDF·AI 누끼 필수 패키지를 설치합니다 (1~3분 소요)...
echo.
"%PY_EXE%" -m pip install --upgrade pip
"%PY_EXE%" -m pip install openpyxl pypdf pdfplumber pypdfium2 reportlab pillow "rembg[cpu]"

if errorlevel 1 (
    echo.
    echo [주의] 일부 패키지 설치 중 오류가 발생했습니다. 위 메시지를 확인해 주세요.
) else (
    echo.
    echo ============================================================
    echo   설치가 모두 완료되었습니다!
    echo   Q-Dir AI를 다시 실행하면 HWP/Excel/PDF/AI누끼가 바로 동작합니다.
    echo ============================================================
)
echo.
pause
