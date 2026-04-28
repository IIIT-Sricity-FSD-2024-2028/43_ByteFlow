#!/bin/bash

# ByteFlow Startup Script
# This script starts both the NestJS backend and the Python frontend server.

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 Starting ByteFlow Farm Management Platform...${NC}"

# Check for dependencies
if ! command -v node &> /dev/null; then
    echo "❌ Error: Node.js is not installed."
    exit 1
fi

if ! command -v python3 &> /dev/null; then
    echo "❌ Error: Python3 is not installed (required for frontend server)."
    exit 1
fi

# Function to cleanup background processes on exit
cleanup() {
    echo -e "\n${BLUE}🛑 Stopping services...${NC}"
    kill $BACKEND_PID $FRONTEND_PID 2>/dev/null
    exit
}

trap cleanup SIGINT

# Start Backend
echo -e "${GREEN}📦 Starting Backend API...${NC}"
cd backend
if [ ! -d "node_modules" ]; then
    echo "Installing backend dependencies..."
    npm install --silent
fi
npm start > ../backend.log 2>&1 &
BACKEND_PID=$!
cd ..

# Start Frontend
echo -e "${GREEN}🖥️  Starting Frontend Server on port 8080...${NC}"
cd frontend
python3 -m http.server 8080 > ../frontend.log 2>&1 &
FRONTEND_PID=$!
cd ..

echo -e "${BLUE}✅ System is up and running!${NC}"
echo -e "   - ${GREEN}Frontend:${NC} http://localhost:8080/getting-started/index.html"
echo -e "   - ${GREEN}Backend API:${NC} http://localhost:3000/api"
echo -e "   - ${GREEN}Swagger Docs:${NC} http://localhost:3000/api/docs"
echo ""
echo -e "Logs are being written to ${BLUE}backend.log${NC} and ${BLUE}frontend.log${NC}"
echo "Press Ctrl+C to stop both services."

# Wait for background processes
wait
