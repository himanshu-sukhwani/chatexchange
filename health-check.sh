#!/bin/bash

# ChatExchange Health Check Script
# This script checks if the application is running and responding correctly

APP_URL="http://localhost:4000"
HEALTH_ENDPOINT="$APP_URL/api/health"
RESOLVE_ENDPOINT="$APP_URL/api/resolve?domain=edgecx.com"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

check_endpoint() {
    local url=$1
    local description=$2
    
    echo -n "Checking $description... "
    
    if curl -f -s --max-time 10 "$url" > /dev/null; then
        echo -e "${GREEN}✓ OK${NC}"
        return 0
    else
        echo -e "${RED}✗ FAILED${NC}"
        return 1
    fi
}

check_process() {
    echo -n "Checking PM2 process... "
    
    if pm2 list | grep -q "chatexchange.*online"; then
        echo -e "${GREEN}✓ RUNNING${NC}"
        return 0
    else
        echo -e "${RED}✗ NOT RUNNING${NC}"
        return 1
    fi
}

check_disk_space() {
    echo -n "Checking disk space... "
    
    local usage=$(df / | awk 'NR==2 {print $5}' | sed 's/%//')
    if [ "$usage" -lt 90 ]; then
        echo -e "${GREEN}✓ OK (${usage}% used)${NC}"
        return 0
    elif [ "$usage" -lt 95 ]; then
        echo -e "${YELLOW}⚠ WARNING (${usage}% used)${NC}"
        return 1
    else
        echo -e "${RED}✗ CRITICAL (${usage}% used)${NC}"
        return 2
    fi
}

check_memory() {
    echo -n "Checking memory usage... "
    
    local usage=$(free | awk 'NR==2{printf "%.0f", $3*100/$2}')
    if [ "$usage" -lt 80 ]; then
        echo -e "${GREEN}✓ OK (${usage}% used)${NC}"
        return 0
    elif [ "$usage" -lt 90 ]; then
        echo -e "${YELLOW}⚠ WARNING (${usage}% used)${NC}"
        return 1
    else
        echo -e "${RED}✗ CRITICAL (${usage}% used)${NC}"
        return 2
    fi
}

# Main health check
echo "=== ChatExchange Health Check ==="
echo "Timestamp: $(date)"
echo ""

# Check PM2 process
check_process
process_status=$?

# Check application endpoints
check_endpoint "$HEALTH_ENDPOINT" "Health endpoint"
health_status=$?

check_endpoint "$RESOLVE_ENDPOINT" "Public API endpoint"
api_status=$?

# Check system resources
check_disk_space
disk_status=$?

check_memory
memory_status=$?

echo ""
echo "=== Summary ==="

# Determine overall status
if [ $process_status -eq 0 ] && [ $health_status -eq 0 ] && [ $api_status -eq 0 ] && [ $disk_status -lt 2 ] && [ $memory_status -lt 2 ]; then
    echo -e "Overall Status: ${GREEN}✓ HEALTHY${NC}"
    exit 0
elif [ $process_status -ne 0 ] || [ $health_status -ne 0 ] || [ $api_status -ne 0 ]; then
    echo -e "Overall Status: ${RED}✗ UNHEALTHY${NC}"
    exit 2
else
    echo -e "Overall Status: ${YELLOW}⚠ WARNING${NC}"
    exit 1
fi
