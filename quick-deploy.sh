#!/bin/bash

# ChatExchange Quick Deploy Script
# For rapid deployment to a fresh Ubuntu server

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1"
    exit 1
}

success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

echo "=== ChatExchange Quick Deploy ==="
echo "This script will set up ChatExchange on a fresh Ubuntu server"
echo ""

# Check if running as root
if [[ $EUID -eq 0 ]]; then
   error "This script should not be run as root. Please run as a regular user with sudo access."
fi

# Check Ubuntu version
if ! lsb_release -d | grep -q "Ubuntu"; then
    warning "This script is designed for Ubuntu. Other distributions may require modifications."
fi

log "Starting quick deployment..."

# Update system
log "Updating system packages..."
sudo apt update && sudo apt upgrade -y

# Install Node.js 18
log "Installing Node.js 18..."
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install Nginx
log "Installing Nginx..."
sudo apt install nginx -y

# Install PM2
log "Installing PM2..."
sudo npm install -g pm2

# Install Certbot for SSL
log "Installing Certbot..."
sudo apt install certbot python3-certbot-nginx -y

# Create application directory
log "Setting up application directory..."
sudo mkdir -p /var/www/chatexchange.net
sudo chown -R $USER:www-data /var/www/chatexchange.net

# Copy application files (excluding .git and other unnecessary files)
log "Copying application files..."
rsync -av --exclude-from='.rsyncignore' . /var/www/chatexchange.net/
cd /var/www/chatexchange.net

# Install dependencies
log "Installing Node.js dependencies..."
npm ci --production

# Set up environment
log "Setting up environment..."
if [ ! -f ".env" ]; then
    cp env.example .env
    
    # Generate secure secrets
    JWT_SECRET=$(openssl rand -base64 64)
    CX_SECRET=$(openssl rand -base64 64)
    
    sed -i "s/JWT_SECRET=.*/JWT_SECRET=$JWT_SECRET/" .env
    sed -i "s/CX_SECRET=.*/CX_SECRET=$CX_SECRET/" .env
    sed -i 's/NODE_ENV=development/NODE_ENV=production/' .env
    sed -i 's/PORT=4000/PORT=4000/' .env
    
    success "Environment configured with secure secrets"
    warning "⚠️  IMPORTANT: Update SENDGRID_API_KEY in .env with your actual API key!"
    warning "⚠️  The email verification will not work without a valid SendGrid API key!"
else
    log "Using existing .env file"
    warning "⚠️  Please verify SENDGRID_API_KEY is set correctly in .env"
fi

# Initialize database
log "Initializing database..."
mkdir -p data logs public/registry
node -e "
const database = require('./database.js');
// Database initializes itself in constructor
console.log('Database initialized successfully');
process.exit(0);
"

# Set up PM2
log "Setting up PM2..."
pm2 start ecosystem.config.js --env production
pm2 save
pm2 startup

# Set up Nginx
log "Configuring Nginx..."
sudo cp nginx.conf /etc/nginx/sites-available/chatexchange.net
sudo ln -sf /etc/nginx/sites-available/chatexchange.net /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

# Set up firewall
log "Configuring firewall..."
sudo ufw allow 22    # SSH
sudo ufw allow 80    # HTTP
sudo ufw allow 443   # HTTPS
sudo ufw --force enable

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

# Set up backup cron job
log "Setting up automated backups..."
(crontab -l 2>/dev/null; echo "0 2 * * * /var/www/chatexchange.net/backup.sh >> /var/log/chatexchange/backup.log 2>&1") | crontab -

# Health check
log "Performing health check..."
sleep 5
if curl -f http://localhost:4000/api/health > /dev/null 2>&1; then
    success "Application is running and healthy"
else
    error "Application failed health check"
fi

success "Quick deployment completed!"
echo ""
echo "=== Next Steps ==="
echo "1. Update your .env file with production values:"
echo "   - SENDGRID_API_KEY=your-actual-api-key"
echo "   - CORS_ORIGIN=https://yourdomain.com"
echo ""
echo "2. Set up your domain DNS to point to this server"
echo ""
echo "3. Get SSL certificate:"
echo "   sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com"
echo ""
echo "4. Test your deployment:"
echo "   curl https://yourdomain.com/api/resolve?domain=example.com"
echo ""
echo "=== Useful Commands ==="
echo "pm2 status                    - Check application status"
echo "pm2 logs chatexchange         - View application logs"
echo "pm2 restart chatexchange      - Restart application"
echo "./health-check.sh             - Run health check"
echo "./backup.sh                   - Create backup"
echo ""
echo "Application is running at: http://localhost:4000"
echo "Check PM2 status with: pm2 status"
