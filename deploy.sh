#!/bin/bash

# ChatExchange Deployment Script
# Usage: ./deploy.sh [production|staging]

set -e

ENVIRONMENT=${1:-production}
APP_DIR="/var/www/chatexchange.net"
BACKUP_DIR="/var/backups/chatexchange"
LOG_FILE="/var/log/chatexchange/deploy.log"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1" | tee -a "$LOG_FILE"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1" | tee -a "$LOG_FILE"
    exit 1
}

success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1" | tee -a "$LOG_FILE"
}

warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1" | tee -a "$LOG_FILE"
}

# Check if running as root
if [[ $EUID -eq 0 ]]; then
   error "This script should not be run as root for security reasons"
fi

log "Starting ChatExchange deployment for environment: $ENVIRONMENT"

# Create necessary directories
log "Creating directories..."
sudo mkdir -p "$APP_DIR"
sudo mkdir -p "$BACKUP_DIR"
sudo mkdir -p "/var/log/chatexchange"
sudo mkdir -p "/var/www/chatexchange.net/data"
sudo mkdir -p "/var/www/chatexchange.net/logs"
sudo mkdir -p "/var/www/chatexchange.net/public/registry"

# Set permissions
log "Setting permissions..."
sudo chown -R $USER:www-data "$APP_DIR"
sudo chmod -R 755 "$APP_DIR"
sudo chmod -R 777 "$APP_DIR/data"
sudo chmod -R 777 "$APP_DIR/logs"
sudo chmod -R 777 "$APP_DIR/public/registry"

# Backup current deployment if it exists
if [ -d "$APP_DIR" ] && [ "$(ls -A $APP_DIR)" ]; then
    log "Creating backup of current deployment..."
    BACKUP_NAME="chatexchange-backup-$(date +%Y%m%d-%H%M%S)"
    sudo cp -r "$APP_DIR" "$BACKUP_DIR/$BACKUP_NAME"
    success "Backup created: $BACKUP_DIR/$BACKUP_NAME"
fi

# Copy application files (excluding .git and other unnecessary files)
log "Copying application files..."
rsync -av --exclude-from='.rsyncignore' . "$APP_DIR/"
cd "$APP_DIR"

# Install dependencies
log "Installing Node.js dependencies..."
npm ci --production

# Install PM2 globally if not installed
if ! command -v pm2 &> /dev/null; then
    log "Installing PM2..."
    sudo npm install -g pm2
fi

# Set up environment
log "Setting up environment..."
if [ ! -f ".env" ]; then
    if [ -f "env.example" ]; then
        cp env.example .env
        warning "Created .env from example. Please update with your actual values!"
        warning "IMPORTANT: Update SENDGRID_API_KEY in .env with your actual API key!"
    else
        error "No .env file found and no env.example available"
    fi
else
    log "Using existing .env file"
    warning "Please verify SENDGRID_API_KEY is set correctly in .env"
fi

# Update environment-specific settings
if [ "$ENVIRONMENT" = "production" ]; then
    log "Configuring for production..."
    sed -i 's/NODE_ENV=development/NODE_ENV=production/' .env
    sed -i 's/PORT=4000/PORT=80/' .env
elif [ "$ENVIRONMENT" = "staging" ]; then
    log "Configuring for staging..."
    sed -i 's/NODE_ENV=development/NODE_ENV=staging/' .env
    sed -i 's/PORT=4000/PORT=3000/' .env
fi

# Generate secure secrets if not set
log "Generating secure secrets..."
if ! grep -q "JWT_SECRET=" .env || grep -q "your-super-secret-jwt-key-change-this-in-production" .env; then
    JWT_SECRET=$(openssl rand -base64 64)
    sed -i "s/JWT_SECRET=.*/JWT_SECRET=$JWT_SECRET/" .env
    success "Generated new JWT secret"
fi

if ! grep -q "CX_SECRET=" .env || grep -q "your-attestation-secret-key-change-this-in-production" .env; then
    CX_SECRET=$(openssl rand -base64 64)
    sed -i "s/CX_SECRET=.*/CX_SECRET=$CX_SECRET/" .env
    success "Generated new CX secret"
fi

# Initialize database
log "Initializing database..."
node -e "
const database = require('./database.js');
// Database initializes itself in constructor
console.log('Database initialized successfully');
process.exit(0);
"

# Set up systemd service for PM2
log "Setting up PM2 startup script..."
pm2 startup systemd -u $USER --hp $HOME
pm2 save

# Deploy with PM2
log "Deploying application with PM2..."
pm2 delete chatexchange 2>/dev/null || true
pm2 start ecosystem.config.js --env "$ENVIRONMENT"

# Wait for application to start
log "Waiting for application to start..."
sleep 5

# Health check
log "Performing health check..."
if curl -f http://localhost:4000/api/health > /dev/null 2>&1; then
    success "Application is running and healthy"
else
    error "Application failed health check"
fi

# Set up log rotation
log "Setting up log rotation..."
sudo tee /etc/logrotate.d/chatexchange > /dev/null <<EOF
/var/www/chatexchange.net/logs/*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 644 $USER www-data
    postrotate
        pm2 reloadLogs
    endscript
}
EOF

success "Deployment completed successfully!"
log "Application is running at: http://localhost:4000"
log "PM2 status:"
pm2 status

echo ""
echo "Next steps:"
echo "1. Update your .env file with production values (SendGrid API key, etc.)"
echo "2. Configure your domain DNS to point to this server"
echo "3. Set up SSL certificates with Let's Encrypt"
echo "4. Configure Nginx using the provided nginx.conf"
echo "5. Test the public API: curl https://yourdomain.com/api/resolve?domain=example.com"
echo ""
echo "Useful commands:"
echo "  pm2 status          - Check application status"
echo "  pm2 logs chatexchange - View application logs"
echo "  pm2 restart chatexchange - Restart application"
echo "  pm2 stop chatexchange - Stop application"
