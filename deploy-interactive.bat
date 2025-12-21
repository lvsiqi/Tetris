@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

:: ==================== Configuration ====================
:: Server Configuration
set SERVER_HOST=39.106.156.91
set SERVER_USER=root

:: Server Path Configuration
set SERVER_BACKEND_PATH=/root/java-project
set SERVER_FRONTEND_PATH=/root/nginx/static-content/tetris
set NGINX_CONTAINER_NAME=game-nginx

:: Project Path Configuration
set FRONTEND_PATH=D:\devlopData\Tetris
set BACKEND_PATH=D:\devlopData\idea_project\game-server

:: JAR Package Name
set JAR_NAME=game-server-0.0.1-SNAPSHOT.jar
:: ==================== Configuration End ====================

echo ========================================
echo    Game Project Auto Deploy Script
echo ========================================
echo.

:: Check necessary tools
echo [1/7] Checking environment...
where mvn >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Maven not found, please install Maven first
    goto :error
)

where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] npm not found, please install Node.js first
    goto :error
)

where ssh >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] ssh not found, please install OpenSSH or Git Bash
    echo Note: Windows 10+ can install OpenSSH via Settings - Apps - Optional Features
    goto :error
)

where scp >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] scp not found, please install OpenSSH or Git Bash
    goto :error
)

echo [OK] Environment check passed
echo.

:: Build backend project
echo [2/7] Building backend project...
cd /d "%BACKEND_PATH%"
if %errorlevel% neq 0 (
    echo [ERROR] Cannot enter backend directory: %BACKEND_PATH%
    goto :error
)

echo Running Maven package...
call mvn clean package -DskipTests
if %errorlevel% neq 0 (
    echo [ERROR] Backend build failed
    goto :error
)

if not exist "target\%JAR_NAME%" (
    echo [ERROR] JAR file not found: target\%JAR_NAME%
    goto :error
)

echo [OK] Backend build completed: %JAR_NAME%
echo.

:: Build frontend project
echo [3/7] Building frontend project...
cd /d "%FRONTEND_PATH%"
if %errorlevel% neq 0 (
    echo [ERROR] Cannot enter frontend directory: %FRONTEND_PATH%
    goto :error
)

echo Running frontend build...
call npm run build
if %errorlevel% neq 0 (
    echo [ERROR] Frontend build failed
    goto :error
)

if not exist "dist" (
    echo [ERROR] dist directory not found
    goto :error
)

echo [OK] Frontend build completed
echo.

:: Upload backend JAR
echo [4/7] Uploading backend JAR to server...
echo Uploading %JAR_NAME% to %SERVER_HOST%:%SERVER_BACKEND_PATH%/
cd /d "%BACKEND_PATH%"

scp -o StrictHostKeyChecking=no -o ConnectTimeout=10 target\%JAR_NAME% %SERVER_USER%@%SERVER_HOST%:%SERVER_BACKEND_PATH%/
if %errorlevel% neq 0 (
    echo [ERROR] Backend JAR upload failed
    goto :error
)

echo [OK] Backend JAR uploaded
echo.

:: Restart backend service
echo [5/7] Restarting backend service...
echo Executing restart.sh on server...
ssh -o StrictHostKeyChecking=no -o ConnectTimeout=10 %SERVER_USER%@%SERVER_HOST% "cd %SERVER_BACKEND_PATH% && bash restart.sh"
if %errorlevel% neq 0 (
    echo [ERROR] Backend service restart failed
    goto :error
)

echo [OK] Backend service restarted
echo.

:: Upload frontend files
echo [6/7] Uploading frontend files to server...
cd /d "%FRONTEND_PATH%"

echo Cleaning server directory and uploading files...
ssh -o StrictHostKeyChecking=no -o ConnectTimeout=10 %SERVER_USER%@%SERVER_HOST% "rm -rf %SERVER_FRONTEND_PATH%/* && mkdir -p %SERVER_FRONTEND_PATH%"
if %errorlevel% neq 0 (
    echo [ERROR] Server directory cleanup failed
    goto :error
)

echo Uploading dist contents...
scp -o StrictHostKeyChecking=no -o ConnectTimeout=10 -r dist/* %SERVER_USER%@%SERVER_HOST%:%SERVER_FRONTEND_PATH%/
if %errorlevel% neq 0 (
    echo [ERROR] Frontend files upload failed
    goto :error
)

echo [OK] Frontend files uploaded
echo.

:: Restart nginx container
echo [7/7] Restarting Nginx container...
ssh -o StrictHostKeyChecking=no -o ConnectTimeout=10 %SERVER_USER%@%SERVER_HOST% "docker restart %NGINX_CONTAINER_NAME%"
if %errorlevel% neq 0 (
    echo [ERROR] Nginx container restart failed
    goto :error
)

echo [OK] Nginx container restarted
echo.

echo ========================================
echo      Deployment Completed Successfully!
echo ========================================
echo Backend JAR: %SERVER_HOST%:%SERVER_BACKEND_PATH%/%JAR_NAME%
echo Backend Service: Restarted via restart.sh
echo Frontend Files: %SERVER_HOST%:%SERVER_FRONTEND_PATH%/
echo Nginx Container: %NGINX_CONTAINER_NAME% (restarted)
echo ========================================
goto :end

:error
echo.
echo ========================================
echo    Deployment Failed! Check errors above
echo ========================================
pause
exit /b 1

:end
pause
exit /b 0
