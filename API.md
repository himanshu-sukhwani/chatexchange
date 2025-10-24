# API Documentation

Complete API reference for the ChatExchange platform.

## Base URL

- **Development**: `http://localhost:4000`
- **Production**: `https://chatexchange.net`

## Authentication

Most endpoints require JWT authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

## Endpoints

### Authentication

#### Register User
```http
POST /api/auth/register
```

**Request Body:**
```json
{
  "name": "John Doe",
  "company": "Acme Corp",
  "country": "US",
  "email": "john@example.com",
  "password": "securepassword123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "User registered successfully. Please check your email for verification.",
  "user": {
    "id": 1,
    "name": "John Doe",
    "email": "john@example.com",
    "email_verified": false
  }
}
```

#### Login User
```http
POST /api/auth/login
```

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "securepassword123"
}
```

**Response:**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "name": "John Doe",
    "email": "john@example.com",
    "email_verified": true
  }
}
```

#### Logout User
```http
POST /api/auth/logout
```

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

#### Verify Email
```http
GET /api/auth/verify-email?token=<verification_token>
```

**Response:**
```json
{
  "success": true,
  "message": "Email verified successfully"
}
```

### Domain Management

#### List User Domains
```http
GET /api/domains
```

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "domains": [
    {
      "id": 1,
      "domain_name": "example.com",
      "verification_status": "verified",
      "verification_method": "dns",
      "verified_at": "2024-01-15T10:30:00Z",
      "created_at": "2024-01-15T09:00:00Z"
    }
  ]
}
```

#### Add Domain
```http
POST /api/domains
```

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "domain_name": "example.com"
}
```

**Response:**
```json
{
  "success": true,
  "domain": {
    "id": 1,
    "domain_name": "example.com",
    "verification_token": "abc123def456",
    "verification_status": "pending",
    "created_at": "2024-01-15T09:00:00Z"
  },
  "verification_instructions": {
    "method": "dns",
    "record": "_cx.example.com",
    "value": "verify=abc123def456"
  }
}
```

#### Get Domain Details
```http
GET /api/domains/:id
```

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "domain": {
    "id": 1,
    "domain_name": "example.com",
    "verification_status": "verified",
    "verification_method": "dns",
    "verified_at": "2024-01-15T10:30:00Z",
    "created_at": "2024-01-15T09:00:00Z"
  }
}
```

#### Update Domain
```http
PUT /api/domains/:id
```

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "domain_name": "newexample.com"
}
```

#### Delete Domain
```http
DELETE /api/domains/:id
```

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "message": "Domain deleted successfully"
}
```

#### Verify Domain
```http
POST /api/domains/:id/verify
```

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "verified": true,
  "status": "verified"
}
```

### CX Records

#### Get CX Records for Domain
```http
GET /api/domains/:id/records
```

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "records": [
    {
      "id": 1,
      "app": "whatsapp",
      "identifier": "+14155550101",
      "intent": "support",
      "meta": "hours:9-17,locale:en-US",
      "record_id": "rec_abc123",
      "created_at": "2024-01-15T10:00:00Z"
    }
  ]
}
```

#### Create CX Record
```http
POST /api/domains/:id/records
```

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "app": "whatsapp",
  "identifier": "+14155550101",
  "intent": "support",
  "meta": "hours:9-17,locale:en-US"
}
```

**Response:**
```json
{
  "success": true,
  "record": {
    "id": 1,
    "app": "whatsapp",
    "identifier": "+14155550101",
    "intent": "support",
    "meta": "hours:9-17,locale:en-US",
    "record_id": "rec_abc123",
    "created_at": "2024-01-15T10:00:00Z"
  },
  "dns_record": "_cx.example.com IN TXT \"v=CX1; app=whatsapp; id=+14155550101; intent=support; meta=hours:9-17,locale:en-US\""
}
```

#### Update CX Record
```http
PUT /api/records/:id
```

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "app": "whatsapp",
  "identifier": "+14155550102",
  "intent": "sales",
  "meta": "hours:9-18,locale:en-US"
}
```

#### Delete CX Record
```http
DELETE /api/records/:id
```

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "message": "CX record deleted successfully"
}
```

### Public API

#### Resolve Domain
```http
GET /api/resolve/:domain
```

**Response:**
```json
{
  "domain": "example.com",
  "verified": true,
  "entries": [
    {
      "app": "whatsapp",
      "id": "+14155550101",
      "intent": "support",
      "meta": {
        "hours": "9-17",
        "locale": "en-US"
      }
    }
  ],
  "dnsRecords": [
    "_cx.example.com IN TXT \"v=CX1; app=whatsapp; id=+14155550101; intent=support; meta=hours:9-17,locale:en-US\""
  ],
  "dnsLookup": "_cx.example.com",
  "lastChecked": "2024-01-15T10:30:00Z"
}
```

#### Generate CX Record
```http
POST /api/generate-cx
```

**Request Body:**
```json
{
  "domain": "example.com",
  "app": "whatsapp",
  "id": "+14155550101",
  "intent": "support",
  "meta": "hours:9-17,locale:en-US"
}
```

**Response:**
```json
{
  "success": true,
  "record": "_cx.example.com IN TXT \"v=CX1; app=whatsapp; id=+14155550101; intent=support; meta=hours:9-17,locale:en-US\"",
  "formatted": {
    "domain": "example.com",
    "app": "whatsapp",
    "id": "+14155550101",
    "intent": "support",
    "meta": {
      "hours": "9-17",
      "locale": "en-US"
    }
  }
}
```

#### Get Attestation
```http
GET /api/attestation/:domain
```

**Response:**
```json
{
  "domain": "example.com",
  "verified": true,
  "attestation": {
    "version": "CX1",
    "domain": "example.com",
    "timestamp": "2024-01-15T10:30:00Z",
    "signature": "sha256:abc123def456...",
    "entries": [
      {
        "app": "whatsapp",
        "id": "+14155550101",
        "intent": "support",
        "meta": {
          "hours": "9-17",
          "locale": "en-US"
        }
      }
    ]
  }
}
```

#### Regenerate Attestation
```http
POST /api/attestation/:domain/regenerate
```

**Response:**
```json
{
  "success": true,
  "attestation": {
    "domain": "example.com",
    "verified": true,
    "timestamp": "2024-01-15T10:30:00Z",
    "signature": "sha256:new123signature..."
  }
}
```

## Error Responses

All endpoints may return error responses in the following format:

```json
{
  "success": false,
  "error": "Error message",
  "code": "ERROR_CODE"
}
```

### Common HTTP Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict
- `422` - Validation Error
- `500` - Internal Server Error

### Common Error Codes

- `VALIDATION_ERROR` - Input validation failed
- `AUTHENTICATION_REQUIRED` - Missing or invalid authentication
- `DOMAIN_NOT_FOUND` - Domain does not exist
- `VERIFICATION_FAILED` - Domain verification failed
- `DUPLICATE_RECORD` - CX record already exists
- `INVALID_TOKEN` - Invalid or expired token

## Rate Limiting

API endpoints are rate-limited to prevent abuse:

- **Authentication endpoints**: 5 requests per minute per IP
- **General API**: 100 requests per 15 minutes per IP
- **Domain verification**: 10 requests per hour per IP

Rate limit headers are included in responses:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1642248000
```

## Webhooks

Webhook notifications are sent for domain verification status changes:

**Endpoint**: `POST /webhooks/domain-verification`

**Headers:**
```
Content-Type: application/json
X-Webhook-Signature: sha256=<signature>
```

**Payload:**
```json
{
  "event": "domain.verified",
  "domain": "example.com",
  "user_id": 1,
  "timestamp": "2024-01-15T10:30:00Z",
  "verification_method": "dns"
}
```
