# ChatExchange

**The CX Entry for the Internet** - A standardized way for domains to declare their official conversational endpoints (WhatsApp, RCS, Apple Business Chat, etc.) in a discoverable, verifiable format.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)](https://nodejs.org/)
[![npm](https://img.shields.io/badge/npm-%3E%3D8.0.0-red)](https://www.npmjs.com/)

## 🚀 Quick Start

```bash
# Clone the repository
git clone https://github.com/your-username/chatexchange.git
cd chatexchange

# Install dependencies
npm install

# Copy environment template
cp env.example .env

# Configure your environment variables
nano .env

# Start development server
npm run dev
```

## 📖 What is ChatExchange?

ChatExchange defines an open, interoperable method for internet domains to declare their official conversational endpoints. Think of it as DNS for chat - just like `A` records point to IP addresses and `MX` records point to mail servers, **CX records** point to chat endpoints.

### Key Features

- **DNS-based Discovery**: Uses `_cx` TXT records for universal compatibility
- **Multi-platform Support**: WhatsApp, RCS, Apple Business Chat, Telegram, and more
- **Verification & Attestation**: Cryptographic verification of domain ownership
- **JSON API**: Optional `/.well-known/cx.json` for programmatic access
- **Open Standard**: Community-driven specification with transparent governance

## 🏗️ Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Domain Owner  │───▶│  ChatExchange    │───▶│   End Users     │
│                 │    │   Platform       │    │                 │
│ • Add domains   │    │ • Verification   │    │ • Discover chat │
│ • Manage CX     │    │ • Attestation    │    │ • Deep links    │
│ • View status   │    │ • API serving    │    │ • Multi-app     │
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

### Core Components

- **Web Dashboard**: Domain management interface
- **Verification Engine**: DNS-based domain ownership verification
- **Attestation Service**: Cryptographic signing of verified records
- **Resolver API**: Public API for CX record resolution
- **Database**: SQLite for user accounts and domain tracking

## 📋 CX Record Format

```dns
_cx.example.com. IN TXT "v=CX1; app=whatsapp; id=+14155550101; intent=support; meta=hours:10-18,locale:en-US"
```

| Field | Description | Example |
|-------|-------------|---------|
| `v` | Specification version | `CX1` |
| `app` | Messaging platform | `whatsapp`, `rcs`, `apple`, `telegram` |
| `id` | Endpoint identifier | `+14155550101` (WhatsApp), `rcs:business_id` (RCS) |
| `intent` | Purpose of endpoint | `support`, `sales`, `info`, `hr` |
| `meta` | Additional metadata | `hours:9-17,locale:en-US` |

## 🛠️ API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/verify-email` - Email verification

### Domain Management
- `GET /api/domains` - List user domains
- `POST /api/domains` - Add new domain
- `GET /api/domains/:id` - Get domain details
- `PUT /api/domains/:id` - Update domain
- `DELETE /api/domains/:id` - Remove domain
- `POST /api/domains/:id/verify` - Verify domain ownership

### Attestation
- `GET /api/attestation/:domain` - Get domain attestation
- `POST /api/attestation/:domain/regenerate` - Regenerate attestation

## 🔧 Environment Configuration

Copy `env.example` to `.env` and configure:

```env
# Server Configuration
NODE_ENV=production
PORT=80

# Database
DATABASE_PATH=./data/chatexchange.db

# Authentication
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production

# Email (SendGrid)
SENDGRID_API_KEY=your-sendgrid-api-key-here

# Attestation
CX_SECRET=your-attestation-secret-key-change-this-in-production

# Security
CORS_ORIGIN=https://chatexchange.net
RATE_LIMIT_MAX=100
RATE_LIMIT_WINDOW=900000
```

## 📚 Documentation

- **[Charter](charter.md)** - Project mission and scope
- **[RFC-001: Core Specification](spec.md)** - Technical specification
- **[API Documentation](API.md)** - Complete API reference
- **[Deployment Guide](DEPLOYMENT.md)** - Production deployment
- **[Implementation Plan](IMPLEMENTATION_PLAN.md)** - Development roadmap

## 🚀 Deployment

### Production Setup

```bash
# Install PM2 globally
npm install -g pm2

# Start the application
npm run deploy

# Monitor logs
npm run logs

# Restart application
npm run restart
```

### Docker (Optional)

```bash
# Build image
docker build -t chatexchange .

# Run container
docker run -p 80:80 --env-file .env chatexchange
```

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guidelines](CONTRIBUTING.md) for details.

### Development Setup

```bash
# Install dependencies
npm install

# Start development server with hot reload
npm run dev

# Run tests (when available)
npm test
```

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🔗 Links

- **Website**: [chatexchange.net](https://chatexchange.net)
- **Documentation**: [chatexchange.net/docs](https://chatexchange.net/docs)
- **Charter**: [chatexchange.net/rfc](https://chatexchange.net/rfc)
- **Specification**: [chatexchange.net/spec](https://chatexchange.net/spec)
- **Community**: [himanshu@edgecx.com](mailto:himanshu@edgecx.com)

## 🙏 Acknowledgments

- Inspired by DNS, SPF, DKIM, and Let's Encrypt as open identity layers
- Initial stewardship by EdgeCX Pvt Ltd
- Community contributions and feedback

---

**ChatExchange** - Making chat identity as universal as web and email identity.
