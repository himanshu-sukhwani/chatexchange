#!/bin/bash

# ChatExchange Backup Script
# Creates backups of database and application files

set -e

APP_DIR="/var/www/chatexchange.net"
BACKUP_DIR="/var/backups/chatexchange"
DATE=$(date +%Y%m%d-%H%M%S)
BACKUP_NAME="chatexchange-backup-$DATE"

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

# Create backup directory if it doesn't exist
mkdir -p "$BACKUP_DIR"

log "Starting backup: $BACKUP_NAME"

# Create database backup
if [ -f "$APP_DIR/data/chatexchange.db" ]; then
    log "Backing up database..."
    cp "$APP_DIR/data/chatexchange.db" "$BACKUP_DIR/chatexchange-db-$DATE.db"
    success "Database backup created"
else
    log "No database file found, skipping database backup"
fi

# Create application backup (excluding unnecessary files)
log "Creating application backup..."
tar -czf "$BACKUP_DIR/$BACKUP_NAME.tar.gz" \
    --exclude='node_modules' \
    --exclude='logs' \
    --exclude='.git' \
    --exclude='*.log' \
    --exclude='.env' \
    --exclude='data/chatexchange.db' \
    -C "$(dirname $APP_DIR)" \
    "$(basename $APP_DIR)"

success "Application backup created: $BACKUP_NAME.tar.gz"

# Create registry backup
if [ -d "$APP_DIR/public/registry" ] && [ "$(ls -A $APP_DIR/public/registry)" ]; then
    log "Backing up registry files..."
    tar -czf "$BACKUP_DIR/chatexchange-registry-$DATE.tar.gz" -C "$APP_DIR/public" registry/
    success "Registry backup created"
fi

# Clean up old backups (keep last 30 days)
log "Cleaning up old backups..."
find "$BACKUP_DIR" -name "chatexchange-backup-*.tar.gz" -mtime +30 -delete
find "$BACKUP_DIR" -name "chatexchange-db-*.db" -mtime +30 -delete
find "$BACKUP_DIR" -name "chatexchange-registry-*.tar.gz" -mtime +30 -delete

success "Backup completed successfully!"
log "Backup location: $BACKUP_DIR/$BACKUP_NAME.tar.gz"

# Show backup sizes
echo ""
echo "Backup Summary:"
ls -lh "$BACKUP_DIR"/*$DATE* 2>/dev/null || echo "No files found for $DATE"
echo ""
echo "Total backup directory size:"
du -sh "$BACKUP_DIR"
