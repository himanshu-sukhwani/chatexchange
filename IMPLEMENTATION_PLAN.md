# ChatExchange - User Authentication & Domain Management System

## 📋 Overview

This document outlines the complete implementation plan for transforming ChatExchange from a static documentation site into a full-featured SaaS platform with user authentication, domain management, and CX record generation capabilities.

## 🏗️ System Architecture

### Database Schema (SQLite)
```sql
-- Users table
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    company TEXT NOT NULL,
    country TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    email_verified BOOLEAN DEFAULT FALSE,
    verification_token TEXT,
    verification_token_expires DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Domains table
CREATE TABLE domains (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    domain_name TEXT NOT NULL,
    verification_token TEXT UNIQUE NOT NULL,
    verification_status TEXT DEFAULT 'pending', -- pending, verified, failed
    verification_method TEXT, -- dns, html, file
    verified_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- CX Records table
CREATE TABLE cx_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    domain_id INTEGER NOT NULL,
    app TEXT NOT NULL, -- whatsapp, rcs, apple, etc.
    identifier TEXT NOT NULL,
    intent TEXT NOT NULL, -- support, sales, info, hr, legal
    meta TEXT, -- JSON string for additional metadata
    record_id TEXT UNIQUE NOT NULL, -- unique verifiable ID
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (domain_id) REFERENCES domains (id) ON DELETE CASCADE
);

-- Sessions table (for JWT token management)
CREATE TABLE user_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token TEXT UNIQUE NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
```

## 🔐 Authentication System

### Registration Flow
1. **Registration Page** (`/register`)
   - Form fields: name, company, country, email, password
   - Password strength validation
   - Email format validation
   - Company/country dropdowns

2. **Email Verification**
   - Generate unique verification token
   - Send verification email via SendGrid
   - Store token with expiration (24 hours)
   - Verification page (`/verify-email?token=...`)

3. **Login System**
   - Login page (`/login`)
   - JWT token generation for sessions
   - Password reset functionality
   - Remember me option

### Middleware & Security
- Password hashing with bcrypt
- JWT token authentication
- CSRF protection
- Rate limiting for auth endpoints
- Email verification required for access

## 🏠 Dashboard & Navigation

### Protected Routes Structure
```
/account/
├── dashboard          # Domain overview
├── domains/           # Domain management
│   ├── add           # Add new domain
│   └── /:domain_id   # Domain-specific page
├── profile           # User profile settings
└── logout           # Logout functionality
```

### Navigation Updates
- Add "Account" menu item for authenticated users
- Replace "Get Started" with "Dashboard" when logged in
- Add user dropdown with profile/logout options

## 🌐 Domain Management System

### 1. Add Domain Page (`/account/domains/add`)
**Features:**
- Domain input field with validation
- Real-time domain availability check
- Generate unique verification token for domain
- Choose verification method (DNS, HTML, File)
- Instructions for each verification method

**Verification Token Generation:**
```javascript
const verificationToken = `CX-VERIFY-${crypto.randomUUID().replace(/-/g, '').toUpperCase()}`;
```

### 2. Domain-Specific Page (`/account/domains/:domain_id`)
**Features:**
- Domain status and verification badge
- CX Record Generator with real-time preview
- Verification status checker
- Record management (view/edit/delete)
- Export functionality (DNS records, JSON)

**CX Record Generator:**
- App selection (WhatsApp, RCS, Apple, Telegram, etc.)
- Identifier input with validation
- Intent selection (support, sales, info, hr, legal)
- Metadata fields (hours, locale, etc.)
- Unique record ID generation

### 3. All Domains Dashboard (`/account/domains`)
**Features:**
- List of all user domains with status
- Quick verification status overview
- Add new domain button
- Domain management actions
- Bulk operations

## 📝 CX Record Generation

### Record Format with Verification ID
```
_cx.example.com. IN TXT "v=CX1; app=whatsapp; id=+14155550101; intent=support; record_id=CX-REC-ABC123XYZ; verify_id=CX-VERIFY-DEF456UVW"
```

### Unique ID Generation
- **record_id**: Unique identifier for each CX record
- **verify_id**: Links to domain verification token
- Format: `CX-REC-` + 12-character alphanumeric
- Ensures each record is uniquely verifiable

### Record Management Features
- Real-time DNS record preview
- Copy to clipboard functionality
- Export as DNS zone file
- Export as JSON for well-known endpoint
- Record validation and testing

## ✅ Domain Verification System

### Verification Methods
1. **DNS TXT Record**
   ```
   _cx.verify.example.com. IN TXT "CX-VERIFY-ABC123XYZ"
   ```

2. **HTML Meta Tag**
   ```html
   <meta name="chatexchange-verify" content="CX-VERIFY-ABC123XYZ">
   ```

3. **File Upload**
   ```
   /.well-known/chatexchange-verify.txt
   Content: CX-VERIFY-ABC123XYZ
   ```

### Verification Process
- User adds verification token to their domain
- System checks verification status via API
- Real-time status updates
- Verification badge display
- Email notifications for status changes

## 🎨 UI/UX Design

### Authentication Pages
- **Login/Register**: Clean, professional forms
- **Email Verification**: Clear instructions and status
- **Password Reset**: Secure, user-friendly flow

### Dashboard Design
- **Domain Cards**: Clean cards showing domain status
- **Verification Badges**: Prominent status indicators
- **Quick Actions**: Easy access to common tasks
- **Progress Indicators**: Clear verification steps

### Domain Management
- **Wizard-style**: Step-by-step domain addition
- **Real-time Feedback**: Live validation and status
- **Help Documentation**: Contextual help and examples
- **Mobile Responsive**: Works on all devices

## 🔧 Technical Implementation

### Dependencies to Add
```json
{
  "bcrypt": "^5.1.1",
  "jsonwebtoken": "^9.0.2",
  "sqlite3": "^5.1.6",
  "express-session": "^1.17.3",
  "express-rate-limit": "^7.1.5",
  "helmet": "^7.1.0",
  "cors": "^2.8.5",
  "nodemailer": "^6.9.7",
  "@sendgrid/mail": "^8.1.0",
  "express-validator": "^7.0.1",
  "crypto": "^1.0.1"
}
```

### API Endpoints Structure
```
POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout
GET  /api/auth/verify-email
POST /api/auth/reset-password

GET  /api/domains
POST /api/domains
GET  /api/domains/:id
PUT  /api/domains/:id
DELETE /api/domains/:id
POST /api/domains/:id/verify

GET  /api/domains/:id/records
POST /api/domains/:id/records
PUT  /api/records/:id
DELETE /api/records/:id
```

### Security Features
- Password hashing with salt rounds
- JWT token expiration and refresh
- CSRF protection
- Rate limiting on auth endpoints
- Input validation and sanitization
- SQL injection prevention

## 📧 Email Integration

### SendGrid Configuration
- Use existing DashCX SendGrid credentials
- Email templates for:
  - Account verification
  - Password reset
  - Domain verification status
  - Welcome emails

### Email Templates
1. **Account Verification**
   - Welcome message
   - Verification link
   - Instructions

2. **Domain Verification**
   - Verification methods
   - Status updates
   - Next steps

## 🚀 Deployment Considerations

### Environment Variables
```env
SENDGRID_API_KEY=your_sendgrid_key
JWT_SECRET=your_jwt_secret
DB_PATH=./database.sqlite
NODE_ENV=production
PORT=4000
```

### Database Migration
- SQLite database file
- Migration scripts for schema updates
- Backup and restore procedures

### Production Features
- Database connection pooling
- Error logging and monitoring
- Performance optimization
- Security hardening

## 📊 Analytics & Monitoring

### User Metrics
- Registration and verification rates
- Domain addition patterns
- Record generation statistics
- Verification success rates

### System Monitoring
- API response times
- Database performance
- Email delivery rates
- Error tracking

## 🔄 Future Enhancements

### Phase 2 Features
- Team/Organization accounts
- API key management
- Webhook notifications
- Advanced analytics dashboard
- Bulk domain import
- Domain transfer functionality

### Integration Possibilities
- DNS provider APIs (Cloudflare, AWS Route 53)
- CI/CD pipeline integration
- Third-party chat platform APIs
- Advanced verification methods

## 📝 Implementation Timeline

### Phase 1: Core Authentication (Week 1)
- Database setup and schema
- User registration and login
- Email verification system
- Basic dashboard structure

### Phase 2: Domain Management (Week 2)
- Domain addition and verification
- CX record generation
- Verification status system
- Domain dashboard

### Phase 3: Polish & Testing (Week 3)
- UI/UX refinements
- Security testing
- Performance optimization
- Documentation updates

---

## ✅ Success Criteria

1. **User Experience**: Smooth registration and domain management flow
2. **Security**: Robust authentication and data protection
3. **Functionality**: Complete CX record generation and verification
4. **Performance**: Fast, responsive interface
5. **Reliability**: Stable email delivery and verification system

This implementation will transform ChatExchange into a comprehensive platform for managing CX entries with enterprise-grade security and user experience.
