// Load environment variables first
require('dotenv').config();

const express = require('express');
const path = require('path');
const compression = require('compression');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { body, validationResult } = require('express-validator');

// Import our custom modules
const database = require('./database');
const authService = require('./auth');
const emailService = require('./email');

const app = express();
const NODE_ENV = process.env.NODE_ENV || 'development';
const PORT = process.env.PORT || (NODE_ENV === 'production' ? 80 : 4000);

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// CORS configuration
app.use(cors({
  origin: NODE_ENV === 'production' ? ['https://chatexchange.net'] : true,
  credentials: true
}));

// Compression middleware
app.use(compression());

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // limit each IP to 20 requests per windowMs (increased for testing)
  message: { error: 'Too many authentication attempts, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
});

// Trust proxy (important for deployment)
app.set('trust proxy', 1);

// Production logging
if (NODE_ENV === 'production') {
  const fs = require('fs');
  const path = require('path');
  
  // Ensure logs directory exists
  const logsDir = path.join(__dirname, 'logs');
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }
  
  // Set up request logging
  const morgan = require('morgan');
  const accessLogStream = fs.createWriteStream(path.join(logsDir, 'access.log'), { flags: 'a' });
  app.use(morgan('combined', { stream: accessLogStream }));
}

// Static file serving (excluding HTML files which are handled by routes)
app.use(express.static(path.join(__dirname), {
  maxAge: NODE_ENV === 'production' ? '1y' : '0',
  etag: true,
  lastModified: true,
  setHeaders: (res, filePath) => {
    // Set specific cache headers for different file types
    if (filePath.endsWith('.css') || filePath.endsWith('.js')) {
      res.setHeader('Cache-Control', 'public, max-age=86400'); // 1 day for CSS/JS
    } else if (filePath.endsWith('.svg') || filePath.endsWith('.png') || filePath.endsWith('.jpg')) {
      res.setHeader('Cache-Control', 'public, max-age=2592000'); // 30 days for images
    }
  },
  index: false // Disable automatic index file serving
}));

// Serve static assets but exclude HTML files and API routes
app.use((req, res, next) => {
  if (req.path.endsWith('.html') || req.path.startsWith('/api/')) {
    return next(); // Skip static serving for HTML files and API routes
  }
  express.static(path.join(__dirname))(req, res, next);
});

// API Routes
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: NODE_ENV,
    version: '1.0.0'
  });
});

// Domain verification endpoint (public - no auth required)
app.get('/api/verify-domain/:domain', async (req, res) => {
  const { domain } = req.params;
  
  // Validate domain format
  const domainRegex = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\.([a-zA-Z]{2,}|[a-zA-Z]{2,}\.[a-zA-Z]{2,})$/;
  if (!domainRegex.test(domain)) {
    return res.status(400).json({ 
      error: 'Invalid domain format',
      domain: domain
    });
  }

  try {
    // CRITICAL: Use _cx.<domain> for DNS lookup, not just <domain>
    const dns = require('dns').promises;
    const cxDomain = `_cx.${domain}`;
    
    console.log(`🔍 Checking DNS records for: ${cxDomain}`);
    
    const records = await dns.resolveTxt(cxDomain);
    
    // Parse CX records
    const cxEntries = [];
    const dnsRecords = [];
    
    records.forEach(recordArray => {
      const record = recordArray.join(''); // DNS TXT records can be split across multiple strings
      dnsRecords.push(`${cxDomain}. IN TXT "${record}"`);
      
      // Parse CX record format: v=CX1; app=whatsapp; id=+14155550101; intent=support
      if (record.includes('v=CX1')) {
        const parts = record.split(';').map(p => p.trim());
        const entry = {};
        
        parts.forEach(part => {
          const [key, value] = part.split('=').map(s => s.trim());
          if (key && value) {
            entry[key] = value;
          }
        });
        
        if (entry.v === 'CX1' && entry.app && entry.id && entry.intent) {
          cxEntries.push({
            app: entry.app,
            id: entry.id,
            intent: entry.intent,
            meta: entry.meta ? parseMeta(entry.meta) : null
          });
        }
      }
    });
    
    res.json({
      domain: domain,
      verified: cxEntries.length > 0,
      entries: cxEntries,
      dnsRecords: dnsRecords,
      dnsLookup: cxDomain,
      lastChecked: new Date().toISOString()
    });
    
  } catch (error) {
    if (error.code === 'ENOTFOUND' || error.code === 'NXDOMAIN') {
      // No records found
      res.json({
        domain: domain,
        verified: false,
        entries: [],
        dnsRecords: [],
        dnsLookup: `_cx.${domain}`,
        lastChecked: new Date().toISOString()
      });
    } else {
      console.error('DNS lookup error:', error);
      res.status(500).json({ 
        error: 'DNS lookup failed',
        message: error.message
      });
    }
  }
});

// Helper function to parse meta values
function parseMeta(metaString) {
  const meta = {};
  if (metaString) {
    metaString.split(',').forEach(pair => {
      const [key, value] = pair.split(':').map(s => s.trim());
      if (key && value) {
        meta[key] = value;
      }
    });
  }
  return meta;
}

// Attestation endpoint with automatic regeneration
app.get('/api/attestation/:domain', async (req, res) => {
  const { domain } = req.params;
  
  try {
    // First, try to generate a fresh attestation
    const CXAttestationGenerator = require('./attest.js');
    const generator = new CXAttestationGenerator();
    
    console.log(`🔄 Auto-regenerating attestation for: ${domain}`);
    const freshAttestation = await generator.generateAttestation(domain);
    
    if (freshAttestation) {
      res.json(freshAttestation);
    } else {
      // If no fresh attestation, try to read existing one
      const fs = require('fs').promises;
      const path = require('path');
      const attestationPath = path.join(__dirname, 'public', 'registry', `${domain}.json`);
      
      const attestationData = await fs.readFile(attestationPath, 'utf8');
      const attestation = JSON.parse(attestationData);
      
      res.json(attestation);
    }
  } catch (error) {
    if (error.code === 'ENOENT') {
      res.status(404).json({ 
        error: 'Attestation not found',
        domain: domain
      });
    } else {
      console.error('Error handling attestation:', error);
      res.status(500).json({ 
        error: 'Failed to process attestation',
        message: error.message
      });
    }
  }
});

// Manual attestation regeneration endpoint
app.post('/api/attestation/:domain/regenerate', async (req, res) => {
  const { domain } = req.params;
  
  try {
    console.log(`🔄 Manual attestation regeneration for: ${domain}`);
    const CXAttestationGenerator = require('./attest.js');
    const generator = new CXAttestationGenerator();
    
    const attestation = await generator.generateAttestation(domain);
    
    if (attestation) {
      res.json({
        success: true,
        message: 'Attestation regenerated successfully',
        attestation: attestation
      });
    } else {
      res.status(404).json({
        success: false,
        error: 'No valid CX records found for domain'
      });
    }
  } catch (error) {
    console.error('Error regenerating attestation:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to regenerate attestation',
      message: error.message
    });
  }
});

// Public Registry API - Main resolver endpoint
app.get('/api/resolve', async (req, res) => {
  const { domain } = req.query;
  
  // Validate domain parameter
  if (!domain) {
    return res.status(400).json({
      error: 'Missing required parameter: domain',
      example: '/api/resolve?domain=example.com'
    });
  }
  
  // Validate domain format
  const domainRegex = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\.([a-zA-Z]{2,}|[a-zA-Z]{2,}\.[a-zA-Z]{2,})$/;
  if (!domainRegex.test(domain)) {
    return res.status(400).json({
      error: 'Invalid domain format',
      domain: domain,
      expected: 'Valid domain name (e.g., example.com)'
    });
  }

  try {
    console.log(`🌐 Public registry lookup for: ${domain}`);
    
    // Generate fresh attestation (this ensures we always have current data)
    const CXAttestationGenerator = require('./attest.js');
    const generator = new CXAttestationGenerator();
    
    const attestation = await generator.generateAttestation(domain);
    
    if (attestation) {
      // Return the attested JSON directly
      res.json(attestation);
    } else {
      // Return structured error response
      res.status(404).json({
        version: "CX1",
        domain: domain,
        verified: false,
        entries: [],
        error: "No CX records found",
        message: "No valid ChatExchange records found for this domain"
      });
    }
  } catch (error) {
    console.error('Public registry lookup error:', error);
    
    // Return structured error response
    res.status(500).json({
      version: "CX1", 
      domain: domain,
      verified: false,
      entries: [],
      error: "DNS lookup failed",
      message: error.message
    });
  }
});

// Domain verification API endpoint (placeholder)
app.post('/api/verify', (req, res) => {
  const { domain, method, token } = req.body;
  
  // Basic validation
  if (!domain || !method || !token) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: domain, method, token'
    });
  }
  
  // Simulate verification process
  // In a real implementation, you would check DNS records, HTML tags, or files
  const isValidToken = token.length >= 8;
  
  setTimeout(() => {
    res.json({
      success: isValidToken,
      message: isValidToken 
        ? 'Domain verification successful!' 
        : 'Invalid verification token. Please check your implementation.',
      verified: isValidToken,
      timestamp: new Date().toISOString()
    });
  }, 1000); // Simulate network delay
});

// CX Record generation API endpoint
app.post('/api/generate-cx', (req, res) => {
  const { domain, app, id, intent, meta } = req.body;
  
  // Basic validation
  if (!domain || !app || !id || !intent) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: domain, app, id, intent'
    });
  }
  
  // Generate CX record
  let cxRecord = `_cx.${domain}. IN TXT "v=CX1; app=${app}; id=${id}; intent=${intent}`;
  
  if (meta && typeof meta === 'object') {
    const metaString = Object.entries(meta)
      .map(([key, value]) => `${key}:${value}`)
      .join(',');
    cxRecord += `; meta=${metaString}`;
  }
  
  cxRecord += '"';
  
  res.json({
    success: true,
    record: cxRecord,
    domain: domain,
    app: app,
    id: id,
    intent: intent,
    meta: meta || null
  });
});

// =============================================================================
// AUTHENTICATION ROUTES
// =============================================================================

// User Registration
app.post('/api/auth/register', authLimiter, [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters'),
  body('company').trim().isLength({ min: 2, max: 100 }).withMessage('Company must be between 2 and 100 characters'),
  body('country').trim().isLength({ min: 2, max: 10 }).withMessage('Country is required'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
], async (req, res) => {
  try {
    // Validate input
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { name, company, country, email, password } = req.body;

    // Check if user already exists
    const existingUser = await database.getUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    // Create user
    const userData = await database.createUser({ name, company, country, email, password });

    // Send verification email
    try {
      await emailService.sendVerificationEmail(email, name, userData.verificationToken);
    } catch (emailError) {
      console.error('Failed to send verification email:', emailError);
      // Don't fail registration if email fails
    }

    res.status(201).json({
      success: true,
      message: 'Registration successful. Please check your email for verification.',
      userId: userData.id
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

// User Login
app.post('/api/auth/login', authLimiter, [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),
], async (req, res) => {
  try {
    // Validate input
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { email, password, rememberMe } = req.body;

    // Get user
    const user = await database.getUserByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Check password
    const validPassword = await authService.comparePassword(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Check if email is verified
    if (!user.email_verified) {
      return res.status(401).json({ error: 'Please verify your email before logging in' });
    }

    // Generate token
    const token = authService.generateToken(user.id);
    const expiresAt = new Date(Date.now() + (rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000)); // 30 days or 7 days

    // Store session
    await database.createSession(user.id, token, expiresAt);

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        company: user.company,
        email: user.email
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

// Email Verification
app.get('/api/auth/verify-email', async (req, res) => {
  try {
    const { token } = req.query;
    
    if (!token) {
      return res.status(400).json({ error: 'Verification token is required' });
    }

    const verified = await database.verifyUserEmail(token);
    
    if (verified) {
      res.redirect('/login?verified=true');
    } else {
      res.redirect('/login?verified=false');
    }
  } catch (error) {
    console.error('Email verification error:', error);
    res.redirect('/login?verified=false');
  }
});

// Manual verification endpoint for testing (remove in production)
app.post('/api/auth/manual-verify', async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    // Get user and manually verify
    const user = await database.getUserByEmail(email);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Update user to verified
    await database.db.run(
      'UPDATE users SET email_verified = TRUE, verification_token = NULL, verification_token_expires = NULL WHERE email = ?',
      [email]
    );

    res.json({ success: true, message: 'User manually verified for testing' });
  } catch (error) {
    console.error('Manual verification error:', error);
    res.status(500).json({ error: 'Manual verification failed' });
  }
});

// Resend Verification Email
app.post('/api/auth/resend-verification', authLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const user = await database.getUserByEmail(email);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (user.email_verified) {
      return res.status(400).json({ error: 'Email already verified' });
    }

    // Generate new verification token
    const verificationToken = authService.generateVerificationToken();
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    // Update user with new token
    await database.db.run(
      'UPDATE users SET verification_token = ?, verification_token_expires = ? WHERE id = ?',
      [verificationToken, verificationExpires.toISOString(), user.id]
    );

    // Send verification email
    await emailService.sendVerificationEmail(email, user.name, verificationToken);

    res.json({ success: true, message: 'Verification email sent' });

  } catch (error) {
    console.error('Resend verification error:', error);
    res.status(500).json({ error: 'Failed to resend verification email' });
  }
});

// Check Verification Status
app.get('/api/auth/check-verification', async (req, res) => {
  try {
    const { email } = req.query;
    
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const user = await database.getUserByEmail(email);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ verified: user.email_verified });

  } catch (error) {
    console.error('Check verification error:', error);
    res.status(500).json({ error: 'Failed to check verification status' });
  }
});

// Verify Token (for client-side auth checks)
app.get('/api/auth/verify', authService.authenticateToken.bind(authService), async (req, res) => {
  res.json({
    success: true,
    user: req.user
  });
});

// Logout
app.post('/api/auth/logout', authService.authenticateToken.bind(authService), async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (token) {
      await database.deleteSession(token);
    }

    res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Logout failed' });
  }
});

// =============================================================================
// DOMAIN MANAGEMENT ROUTES (Protected)
// =============================================================================

// Get user's domains
app.get('/api/domains', authService.authenticateToken.bind(authService), async (req, res) => {
  try {
    const domains = await database.getDomainsByUserId(req.user.id);
    res.json({ success: true, domains });
  } catch (error) {
    console.error('Get domains error:', error);
    res.status(500).json({ error: 'Failed to fetch domains' });
  }
});

// Add new domain
app.post('/api/domains', authService.authenticateToken.bind(authService), [
  body('domainName').trim().isLength({ min: 3, max: 255 }).withMessage('Domain name must be between 3 and 255 characters'),
], async (req, res) => {
  try {
    // Validate input
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { domainName } = req.body;
    
    // Basic domain validation
    const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?)*$/;
    if (!domainRegex.test(domainName)) {
      return res.status(400).json({ error: 'Invalid domain name format' });
    }

    // Create domain
    const domainData = await database.createDomain(req.user.id, domainName);
    
    res.status(201).json({
      success: true,
      domain: {
        id: domainData.id,
        domainName: domainData.domainName,
        verificationToken: domainData.verificationToken,
        verificationStatus: 'pending'
      }
    });

  } catch (error) {
    console.error('Add domain error:', error);
    res.status(500).json({ error: 'Failed to add domain' });
  }
});

// Get specific domain
app.get('/api/domains/:id', authService.authenticateToken.bind(authService), async (req, res) => {
  try {
    const domain = await database.getDomainById(req.params.id, req.user.id);
    
    if (!domain) {
      return res.status(404).json({ error: 'Domain not found' });
    }

    // Get CX records for this domain
    const records = await database.getCXRecordsByDomainId(domain.id);

    res.json({
      success: true,
      domain,
      records
    });

  } catch (error) {
    console.error('Get domain error:', error);
    res.status(500).json({ error: 'Failed to fetch domain' });
  }
});

// Verify domain
app.post('/api/domains/:id/verify', authService.authenticateToken.bind(authService), async (req, res) => {
  try {
    const domain = await database.getDomainById(req.params.id, req.user.id);
    
    if (!domain) {
      return res.status(404).json({ error: 'Domain not found' });
    }

    // TODO: Implement actual domain verification logic
    // For now, we'll simulate verification
    const isVerified = Math.random() > 0.3; // 70% success rate for demo
    
    await database.updateDomainVerification(
      domain.id, 
      isVerified ? 'verified' : 'failed',
      'dns'
    );

    // Send notification email
    try {
      await emailService.sendDomainVerificationEmail(
        req.user.email,
        req.user.name,
        domain.domain_name,
        isVerified ? 'verified' : 'failed'
      );
    } catch (emailError) {
      console.error('Failed to send domain verification email:', emailError);
    }

    res.json({
      success: true,
      verified: isVerified,
      status: isVerified ? 'verified' : 'failed'
    });

  } catch (error) {
    console.error('Domain verification error:', error);
    res.status(500).json({ error: 'Domain verification failed' });
  }
});

// =============================================================================
// CX RECORD MANAGEMENT ROUTES (Protected)
// =============================================================================

// Get CX records for a domain
app.get('/api/domains/:id/records', authService.authenticateToken.bind(authService), async (req, res) => {
  try {
    const domain = await database.getDomainById(req.params.id, req.user.id);
    
    if (!domain) {
      return res.status(404).json({ error: 'Domain not found' });
    }

    const records = await database.getCXRecordsByDomainId(domain.id);
    res.json({ success: true, records });

  } catch (error) {
    console.error('Get CX records error:', error);
    res.status(500).json({ error: 'Failed to fetch CX records' });
  }
});

// Create CX record
app.post('/api/domains/:id/records', authService.authenticateToken.bind(authService), [
  body('app').trim().isLength({ min: 2, max: 50 }).withMessage('App must be between 2 and 50 characters'),
  body('identifier').trim().isLength({ min: 1, max: 255 }).withMessage('Identifier is required'),
  body('intent').trim().isLength({ min: 2, max: 50 }).withMessage('Intent must be between 2 and 50 characters'),
], async (req, res) => {
  try {
    // Validate input
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const domain = await database.getDomainById(req.params.id, req.user.id);
    
    if (!domain) {
      return res.status(404).json({ error: 'Domain not found' });
    }

    const { app, identifier, intent, meta } = req.body;

    // Create CX record
    const recordData = await database.createCXRecord(domain.id, { app, identifier, intent, meta });

    res.status(201).json({
      success: true,
      record: {
        id: recordData.id,
        recordId: recordData.recordId,
        app,
        identifier,
        intent,
        meta
      }
    });

  } catch (error) {
    console.error('Create CX record error:', error);
    res.status(500).json({ error: 'Failed to create CX record' });
  }
});

// Update CX record
app.put('/api/records/:id', authService.authenticateToken.bind(authService), [
  body('app').trim().isLength({ min: 2, max: 50 }).withMessage('App must be between 2 and 50 characters'),
  body('identifier').trim().isLength({ min: 1, max: 255 }).withMessage('Identifier is required'),
  body('intent').trim().isLength({ min: 2, max: 50 }).withMessage('Intent must be between 2 and 50 characters'),
], async (req, res) => {
  try {
    // Validate input
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { app, identifier, intent, meta } = req.body;

    // Update CX record
    const updated = await database.updateCXRecord(req.params.id, { app, identifier, intent, meta });

    if (!updated) {
      return res.status(404).json({ error: 'CX record not found' });
    }

    res.json({ success: true, message: 'CX record updated successfully' });

  } catch (error) {
    console.error('Update CX record error:', error);
    res.status(500).json({ error: 'Failed to update CX record' });
  }
});

// Delete CX record
app.delete('/api/records/:id', authService.authenticateToken.bind(authService), async (req, res) => {
  try {
    const deleted = await database.deleteCXRecord(req.params.id);

    if (!deleted) {
      return res.status(404).json({ error: 'CX record not found' });
    }

    res.json({ success: true, message: 'CX record deleted successfully' });

  } catch (error) {
    console.error('Delete CX record error:', error);
    res.status(500).json({ error: 'Failed to delete CX record' });
  }
});

// =============================================================================
// HTML PAGE ROUTES
// =============================================================================

// Route handlers for HTML pages
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/rfc', (req, res) => {
  res.sendFile(path.join(__dirname, 'rfc.html'));
});

app.get('/spec', (req, res) => {
  res.sendFile(path.join(__dirname, 'spec.html'));
});

app.get('/docs', (req, res) => {
  res.sendFile(path.join(__dirname, 'docs.html'));
});

app.get('/verify', (req, res) => {
  res.sendFile(path.join(__dirname, 'verify.html'));
});

// Authentication pages
app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, 'register.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'login.html'));
});

app.get('/verify-email-sent', (req, res) => {
  res.sendFile(path.join(__dirname, 'verify-email-sent.html'));
});

// Dashboard page (protected)
app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'dashboard.html'));
});

app.get('/account/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'dashboard.html'));
});

// Legacy route support (without .html extension)
app.get('/rfc.html', (req, res) => {
  res.redirect('/rfc');
});

app.get('/rfc-01.html', (req, res) => {
  res.redirect('/rfc-01');
});

app.get('/docs.html', (req, res) => {
  res.redirect('/docs');
});

app.get('/verify.html', (req, res) => {
  res.redirect('/verify');
});

// Legacy auth routes
app.get('/register.html', (req, res) => {
  res.redirect('/register');
});

app.get('/login.html', (req, res) => {
  res.redirect('/login');
});

app.get('/verify-email-sent.html', (req, res) => {
  res.redirect('/verify-email-sent');
});

// Sitemap endpoint
app.get('/sitemap.xml', (req, res) => {
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://chatexchange.net/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>https://chatexchange.net/rfc</loc>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>https://chatexchange.net/rfc-01</loc>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>https://chatexchange.net/docs</loc>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>https://chatexchange.net/verify</loc>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
</urlset>`;
  
  res.setHeader('Content-Type', 'application/xml');
  res.send(sitemap);
});

// Robots.txt
app.get('/robots.txt', (req, res) => {
  const robots = `User-agent: *
Allow: /

Sitemap: https://chatexchange.net/sitemap.xml`;
  
  res.setHeader('Content-Type', 'text/plain');
  res.send(robots);
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  
  if (NODE_ENV === 'development') {
    res.status(500).json({
      error: err.message,
      stack: err.stack
    });
  } else {
    res.status(500).json({
      error: 'Something went wrong!'
    });
  }
});

// Cleanup job for expired sessions and tokens
setInterval(async () => {
  try {
    await authService.cleanup();
  } catch (error) {
    console.error('Cleanup job error:', error);
  }
}, 60 * 60 * 1000); // Run every hour

// Error handling middleware (must be last)
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  
  if (NODE_ENV === 'production') {
    res.status(500).json({
      error: 'Internal server error',
      message: 'Something went wrong. Please try again later.'
    });
  } else {
    res.status(500).json({
      error: 'Internal server error',
      message: err.message,
      stack: err.stack
    });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not found',
    message: `Route ${req.method} ${req.path} not found`
  });
});

// Graceful shutdown handling
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('Process terminated');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  server.close(() => {
    console.log('Process terminated');
    process.exit(0);
  });
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`
🚀 ChatExchange Server Running!

📍 Local:   http://localhost:${PORT}
🌍 Network: http://0.0.0.0:${PORT}
🔧 Environment: ${NODE_ENV}
📧 Email:   ${process.env.SENDGRID_API_KEY ? 'Enabled' : 'Disabled (set SENDGRID_API_KEY)'}
🗄️  Database: SQLite initialized

📋 Available Routes:
   • GET  /                    - Landing page
   • GET  /register            - Registration page
   • GET  /login               - Login page
   • GET  /verify-email-sent   - Email verification page
   • GET  /rfc                 - Charter specification
   • GET  /spec                - Technical specification
   • GET  /docs                - Documentation
   • GET  /verify              - Domain verification
   
🌍 Public Registry API:
   • GET  /api/resolve         - Resolve CX records for any domain
   
🔐 Authentication APIs:
   • POST /api/auth/register   - User registration
   • POST /api/auth/login      - User login
   • GET  /api/auth/verify     - Token verification
   • POST /api/auth/logout     - User logout
   
🌐 Domain Management APIs (Auth Required):
   • GET  /api/domains         - Get user domains
   • POST /api/domains         - Add domain
   • GET  /api/domains/:id     - Get domain details
   • POST /api/domains/:id/verify - Verify domain
   
📝 CX Record APIs (Auth Required):
   • GET  /api/domains/:id/records - Get CX records
   • POST /api/domains/:id/records - Create CX record
   • PUT  /api/records/:id     - Update CX record
   • DELETE /api/records/:id   - Delete CX record

🔒 Security Features:
   • Helmet.js security headers
   • CORS protection
   • Rate limiting
   • JWT authentication
   • Input validation
   • Password hashing

⚡ Press Ctrl+C to stop the server
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  process.exit(0);
});

module.exports = app;
