#!/bin/bash

# ChatExchange Server Startup Script
# This script sets the required environment variables and starts the server

export SENDGRID_API_KEY="${SENDGRID_API_KEY:-your-sendgrid-api-key-here}"
export JWT_SECRET="${JWT_SECRET:-your-super-secret-jwt-key-change-in-production}"
export NODE_ENV="development"
export PORT="4000"
export BASE_URL="http://localhost:4000"
export FROM_EMAIL="noreply@chatexchange.net"

echo "🚀 Starting ChatExchange Server..."
echo "📧 SendGrid API Key: Set"
echo "🔑 JWT Secret: Set"
echo "🌍 Environment: $NODE_ENV"
echo "📍 Port: $PORT"
echo ""

node server.js
