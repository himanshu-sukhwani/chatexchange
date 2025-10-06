# ChatExchange Deployment Guide

This guide will help you deploy ChatExchange to a production server.

## Prerequisites

- Ubuntu 20.04+ or similar Linux distribution
- Node.js 18+ installed
- Nginx installed
- Domain name pointing to your server
- SSL certificate (Let's Encrypt recommended)

## Quick Deployment

1. **Upload your code to the server:**
   ```bash
   scp -r . user@your-server:/var/www/chatexchange.net/
   ```

2. **SSH into your server:**
   ```bash
   ssh user@your-server
   ```

3. **Run the deployment script:**
   ```bash
   cd /var/www/chatexchange.net
   ./deploy.sh production
   ```

## Manual Deployment Steps

### 1. Server Setup

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install Nginx
sudo apt install nginx -y

# Install PM2 globally
sudo npm install -g pm2

# Create application directory
sudo mkdir -p /var/www/chatexchange.net
sudo chown -R $USER:www-data /var/www/chatexchange.net
```

### 2. Application Deployment

```bash
# Copy files to server
cd /var/www/chatexchange.net

# Install dependencies
npm ci --production

# Set up environment
cp env.example .env
# Edit .env with your production values

# Initialize database
node -e "const db = require('./database.js'); db.init().then(() => process.exit(0));"
```

### 3. PM2 Configuration

```bash
# Start application with PM2
pm2 start ecosystem.config.js --env production

# Save PM2 configuration
pm2 save

# Set up PM2 to start on boot
pm2 startup
sudo env PATH=$PATH:/usr/bin /usr/lib/node_modules/pm2/bin/pm2 startup systemd -u $USER --hp $HOME
```

### 4. Nginx Configuration

```bash
# Copy Nginx configuration
sudo cp nginx.conf /etc/nginx/sites-available/chatexchange.net

# Enable the site
sudo ln -s /etc/nginx/sites-available/chatexchange.net /etc/nginx/sites-enabled/

# Remove default site
sudo rm -f /etc/nginx/sites-enabled/default

# Test and reload Nginx
sudo nginx -t
sudo systemctl reload nginx
```

### 5. SSL Certificate (Let's Encrypt)

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx -y

# Get SSL certificate
sudo certbot --nginx -d chatexchange.net -d www.chatexchange.net

# Test auto-renewal
sudo certbot renew --dry-run
```

## Environment Variables

Create a `.env` file with the following variables:

```bash
# Server Configuration
NODE_ENV=production
PORT=80

# Database
DATABASE_PATH=./data/chatexchange.db

# Authentication (generate secure secrets)
JWT_SECRET=your-secure-jwt-secret-here
CX_SECRET=your-secure-cx-secret-here

# Email Configuration
SENDGRID_API_KEY=your-sendgrid-api-key

# Security
CORS_ORIGIN=https://chatexchange.net
RATE_LIMIT_MAX=100
RATE_LIMIT_WINDOW=900000
```

## Security Considerations

1. **Generate secure secrets:**
   ```bash
   # Generate JWT secret
   openssl rand -base64 64
   
   # Generate CX secret
   openssl rand -base64 64
   ```

2. **Firewall configuration:**
   ```bash
   sudo ufw allow 22    # SSH
   sudo ufw allow 80    # HTTP
   sudo ufw allow 443   # HTTPS
   sudo ufw enable
   ```

3. **Regular updates:**
   ```bash
   # Update system packages
   sudo apt update && sudo apt upgrade -y
   
   # Update Node.js dependencies
   npm audit fix
   ```

## Monitoring and Maintenance

### Health Checks

```bash
# Check application status
pm2 status

# View logs
pm2 logs chatexchange

# Check API health
curl https://yourdomain.com/api/health
```

### Backup Strategy

```bash
# Database backup
cp /var/www/chatexchange.net/data/chatexchange.db /var/backups/

# Full application backup
tar -czf /var/backups/chatexchange-$(date +%Y%m%d).tar.gz /var/www/chatexchange.net/
```

### Log Rotation

The deployment script sets up automatic log rotation. Logs are rotated daily and kept for 30 days.

## API Endpoints

Once deployed, your API will be available at:

- **Public Registry API:** `GET https://yourdomain.com/api/resolve?domain=example.com`
- **Health Check:** `GET https://yourdomain.com/api/health`
- **Authentication APIs:** `POST https://yourdomain.com/api/auth/*`

## Troubleshooting

### Application won't start
```bash
# Check logs
pm2 logs chatexchange

# Check environment variables
cat .env

# Test database connection
node -e "const db = require('./database.js'); db.init().then(() => console.log('OK')).catch(console.error);"
```

### Nginx issues
```bash
# Test configuration
sudo nginx -t

# Check error logs
sudo tail -f /var/log/nginx/error.log

# Reload configuration
sudo systemctl reload nginx
```

### SSL issues
```bash
# Check certificate status
sudo certbot certificates

# Renew certificate
sudo certbot renew
```

## Scaling

For high-traffic deployments:

1. **Load balancing:** Set up multiple PM2 instances behind a load balancer
2. **Database:** Consider migrating to PostgreSQL for better performance
3. **Caching:** Add Redis for session storage and caching
4. **CDN:** Use CloudFlare or similar for static asset delivery

## Support

For deployment issues:
1. Check the logs: `pm2 logs chatexchange`
2. Verify environment variables in `.env`
3. Test individual components (database, email, DNS)
4. Check server resources (CPU, memory, disk space)
