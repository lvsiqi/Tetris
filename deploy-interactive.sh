#!/bin/bash

# ==================== Configuration ====================
# Server Configuration
SERVER_HOST="39.106.156.91"
SERVER_USER="root"

# Server Path Configuration
SERVER_BACKEND_PATH="/root/java-project"
SERVER_FRONTEND_PATH="/root/nginx/static-content/tetris"
NGINX_CONTAINER_NAME="game-nginx"

# Project Path Configuration
FRONTEND_PATH="/Users/xmppbj/Desktop/Tetris"
BACKEND_PATH="/Users/xmppbj/IdeaProjects/game-server"  # 请根据实际路径修改

# JAR Package Name
JAR_NAME="game-server-0.0.1-SNAPSHOT.jar"
# ==================== Configuration End ====================

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored messages
print_info() {
    echo -e "${BLUE}$1${NC}"
}

print_success() {
    echo -e "${GREEN}$1${NC}"
}

print_error() {
    echo -e "${RED}$1${NC}"
}

print_warning() {
    echo -e "${YELLOW}$1${NC}"
}

# Function to handle errors
handle_error() {
    print_error ""
    print_error "========================================"
    print_error "  Deployment Failed! Check errors above"
    print_error "========================================"
    exit 1
}

echo "========================================"
print_info "   Game Project Auto Deploy Script"
echo "========================================"
echo ""

# Check necessary tools
print_info "[1/7] Checking environment..."

if ! command -v mvn &> /dev/null; then
    print_error "[ERROR] Maven not found, please install Maven first"
    print_warning "Install via: brew install maven"
    handle_error
fi

if ! command -v npm &> /dev/null; then
    print_error "[ERROR] npm not found, please install Node.js first"
    print_warning "Install via: brew install node"
    handle_error
fi

if ! command -v ssh &> /dev/null; then
    print_error "[ERROR] ssh not found, please install OpenSSH"
    handle_error
fi

if ! command -v scp &> /dev/null; then
    print_error "[ERROR] scp not found, please install OpenSSH"
    handle_error
fi

print_success "[OK] Environment check passed"
echo ""

# Build backend project
print_info "[2/7] Building backend project..."
if [ ! -d "$BACKEND_PATH" ]; then
    print_error "[ERROR] Backend directory not found: $BACKEND_PATH"
    print_warning "Please update BACKEND_PATH in the script"
    handle_error
fi

cd "$BACKEND_PATH" || handle_error

print_info "Running Maven package..."
mvn clean package -DskipTests
if [ $? -ne 0 ]; then
    print_error "[ERROR] Backend build failed"
    handle_error
fi

if [ ! -f "target/$JAR_NAME" ]; then
    print_error "[ERROR] JAR file not found: target/$JAR_NAME"
    handle_error
fi

print_success "[OK] Backend build completed: $JAR_NAME"
echo ""

# Build frontend project
print_info "[3/7] Building frontend project..."
cd "$FRONTEND_PATH" || handle_error

print_info "Running frontend build..."
npm run build
if [ $? -ne 0 ]; then
    print_error "[ERROR] Frontend build failed"
    handle_error
fi

if [ ! -d "dist" ]; then
    print_error "[ERROR] dist directory not found"
    handle_error
fi

print_success "[OK] Frontend build completed"
echo ""

# Upload backend JAR
print_info "[4/7] Uploading backend JAR to server..."
print_info "Uploading $JAR_NAME to $SERVER_HOST:$SERVER_BACKEND_PATH/"
cd "$BACKEND_PATH" || handle_error

scp -o StrictHostKeyChecking=no -o ConnectTimeout=10 "target/$JAR_NAME" "$SERVER_USER@$SERVER_HOST:$SERVER_BACKEND_PATH/"
if [ $? -ne 0 ]; then
    print_error "[ERROR] Backend JAR upload failed"
    handle_error
fi

print_success "[OK] Backend JAR uploaded"
echo ""

# Restart backend service
print_info "[5/7] Restarting backend service..."
print_info "Executing restart.sh on server..."
ssh -o StrictHostKeyChecking=no -o ConnectTimeout=10 "$SERVER_USER@$SERVER_HOST" "cd $SERVER_BACKEND_PATH && bash restart.sh"
if [ $? -ne 0 ]; then
    print_error "[ERROR] Backend service restart failed"
    handle_error
fi

print_success "[OK] Backend service restarted"
echo ""

# Upload frontend files
print_info "[6/7] Uploading frontend files to server..."
cd "$FRONTEND_PATH" || handle_error

print_info "Cleaning server directory and uploading files..."
ssh -o StrictHostKeyChecking=no -o ConnectTimeout=10 "$SERVER_USER@$SERVER_HOST" "rm -rf $SERVER_FRONTEND_PATH/* && mkdir -p $SERVER_FRONTEND_PATH"
if [ $? -ne 0 ]; then
    print_error "[ERROR] Server directory cleanup failed"
    handle_error
fi

print_info "Uploading dist contents..."
scp -o StrictHostKeyChecking=no -o ConnectTimeout=10 -r dist/* "$SERVER_USER@$SERVER_HOST:$SERVER_FRONTEND_PATH/"
if [ $? -ne 0 ]; then
    print_error "[ERROR] Frontend files upload failed"
    handle_error
fi

print_success "[OK] Frontend files uploaded"
echo ""

# Restart nginx container
print_info "[7/7] Restarting Nginx container..."
ssh -o StrictHostKeyChecking=no -o ConnectTimeout=10 "$SERVER_USER@$SERVER_HOST" "docker restart $NGINX_CONTAINER_NAME"
if [ $? -ne 0 ]; then
    print_error "[ERROR] Nginx container restart failed"
    handle_error
fi

print_success "[OK] Nginx container restarted"
echo ""

echo "========================================"
print_success "    Deployment Completed Successfully!"
echo "========================================"
echo "Backend JAR: $SERVER_HOST:$SERVER_BACKEND_PATH/$JAR_NAME"
echo "Backend Service: Restarted via restart.sh"
echo "Frontend Files: $SERVER_HOST:$SERVER_FRONTEND_PATH/"
echo "Nginx Container: $NGINX_CONTAINER_NAME (restarted)"
echo "========================================"
