const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const database = require('./database');

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
const JWT_EXPIRES_IN = '7d';

class AuthService {
  // Generate JWT token
  generateToken(userId) {
    return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
  }

  // Verify JWT token
  verifyToken(token) {
    try {
      return jwt.verify(token, JWT_SECRET);
    } catch (error) {
      return null;
    }
  }

  // Hash password
  async hashPassword(password) {
    return bcrypt.hash(password, 12);
  }

  // Compare password
  async comparePassword(password, hash) {
    return bcrypt.compare(password, hash);
  }

  // Authentication middleware
  async authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({ error: 'Access token required' });
    }

    try {
      // Verify JWT token
      const decoded = this.verifyToken(token);
      if (!decoded) {
        return res.status(403).json({ error: 'Invalid or expired token' });
      }

      // Check if session exists in database
      const session = await database.getSession(token);
      if (!session) {
        return res.status(403).json({ error: 'Session not found or expired' });
      }

      // Get user data
      const user = await database.getUserById(decoded.userId);
      if (!user) {
        return res.status(403).json({ error: 'User not found' });
      }

      // Check if email is verified
      if (!user.email_verified) {
        return res.status(403).json({ error: 'Email not verified' });
      }

      req.user = user;
      req.session = session;
      next();
    } catch (error) {
      console.error('Authentication error:', error);
      return res.status(403).json({ error: 'Invalid token' });
    }
  }

  // Optional authentication middleware (for pages that work with or without auth)
  async optionalAuth(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      req.user = null;
      return next();
    }

    try {
      const decoded = this.verifyToken(token);
      if (decoded) {
        const session = await database.getSession(token);
        if (session) {
          const user = await database.getUserById(decoded.userId);
          if (user && user.email_verified) {
            req.user = user;
            req.session = session;
          }
        }
      }
    } catch (error) {
      console.error('Optional auth error:', error);
    }

    next();
  }

  // Check if user is authenticated (for template rendering)
  isAuthenticated(req) {
    return req.user && req.user.email_verified;
  }

  // Generate verification token
  generateVerificationToken() {
    return require('crypto').randomBytes(32).toString('hex');
  }

  // Clean up expired sessions and tokens
  async cleanup() {
    try {
      await database.cleanupExpiredSessions();
      await database.cleanupExpiredVerificationTokens();
      console.log('✅ Auth cleanup completed');
    } catch (error) {
      console.error('Auth cleanup error:', error);
    }
  }
}

// Export singleton instance
const authService = new AuthService();
module.exports = authService;
