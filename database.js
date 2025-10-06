const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

class Database {
  constructor() {
    const dbPath = process.env.DATABASE_PATH || path.join(__dirname, 'data', 'chatexchange.db');
    // Ensure directory exists
    const dbDir = path.dirname(dbPath);
    require('fs').mkdirSync(dbDir, { recursive: true });
    
    this.db = new sqlite3.Database(dbPath);
    this.initializeDatabase();
  }

  initializeDatabase() {
    // Create users table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS users (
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
      )
    `);

    // Create domains table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS domains (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        domain_name TEXT NOT NULL,
        verification_token TEXT UNIQUE NOT NULL,
        verification_status TEXT DEFAULT 'pending',
        verification_method TEXT,
        verified_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )
    `);

    // Create cx_records table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS cx_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        domain_id INTEGER NOT NULL,
        app TEXT NOT NULL,
        identifier TEXT NOT NULL,
        intent TEXT NOT NULL,
        meta TEXT,
        record_id TEXT UNIQUE NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (domain_id) REFERENCES domains (id) ON DELETE CASCADE
      )
    `);

    // Create user_sessions table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS user_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        token TEXT UNIQUE NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )
    `);

    console.log('✅ Database initialized successfully');
  }

  // User management methods
  async createUser(userData) {
    return new Promise((resolve, reject) => {
      const { name, company, country, email, password } = userData;
      const verificationToken = crypto.randomBytes(32).toString('hex');
      const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

      bcrypt.hash(password, 12, (err, hash) => {
        if (err) return reject(err);

        this.db.run(
          `INSERT INTO users (name, company, country, email, password_hash, verification_token, verification_token_expires)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [name, company, country, email, hash, verificationToken, verificationExpires.toISOString()],
          function(err) {
            if (err) return reject(err);
            resolve({
              id: this.lastID,
              email,
              verificationToken
            });
          }
        );
      });
    });
  }

  async getUserByEmail(email) {
    return new Promise((resolve, reject) => {
      this.db.get(
        'SELECT * FROM users WHERE email = ?',
        [email],
        (err, row) => {
          if (err) return reject(err);
          resolve(row);
        }
      );
    });
  }

  async getUserById(id) {
    return new Promise((resolve, reject) => {
      this.db.get(
        'SELECT id, name, company, country, email, email_verified, created_at FROM users WHERE id = ?',
        [id],
        (err, row) => {
          if (err) return reject(err);
          resolve(row);
        }
      );
    });
  }

  async verifyUserEmail(token) {
    return new Promise((resolve, reject) => {
      this.db.run(
        'UPDATE users SET email_verified = TRUE, verification_token = NULL, verification_token_expires = NULL WHERE verification_token = ? AND verification_token_expires > ?',
        [token, new Date().toISOString()],
        function(err) {
          if (err) return reject(err);
          resolve(this.changes > 0);
        }
      );
    });
  }

  // Session management
  async createSession(userId, token, expiresAt) {
    return new Promise((resolve, reject) => {
      this.db.run(
        'INSERT INTO user_sessions (user_id, token, expires_at) VALUES (?, ?, ?)',
        [userId, token, expiresAt.toISOString()],
        function(err) {
          if (err) return reject(err);
          resolve(this.lastID);
        }
      );
    });
  }

  async getSession(token) {
    return new Promise((resolve, reject) => {
      this.db.get(
        'SELECT * FROM user_sessions WHERE token = ? AND expires_at > ?',
        [token, new Date().toISOString()],
        (err, row) => {
          if (err) return reject(err);
          resolve(row);
        }
      );
    });
  }

  async deleteSession(token) {
    return new Promise((resolve, reject) => {
      this.db.run(
        'DELETE FROM user_sessions WHERE token = ?',
        [token],
        function(err) {
          if (err) return reject(err);
          resolve(this.changes > 0);
        }
      );
    });
  }

  // Domain management methods
  async createDomain(userId, domainName) {
    return new Promise((resolve, reject) => {
      const verificationToken = `CX-VERIFY-${crypto.randomUUID().replace(/-/g, '').toUpperCase()}`;
      
      this.db.run(
        'INSERT INTO domains (user_id, domain_name, verification_token) VALUES (?, ?, ?)',
        [userId, domainName, verificationToken],
        function(err) {
          if (err) return reject(err);
          resolve({
            id: this.lastID,
            domainName,
            verificationToken
          });
        }
      );
    });
  }

  async getDomainsByUserId(userId) {
    return new Promise((resolve, reject) => {
      this.db.all(
        'SELECT * FROM domains WHERE user_id = ? ORDER BY created_at DESC',
        [userId],
        (err, rows) => {
          if (err) return reject(err);
          resolve(rows);
        }
      );
    });
  }

  async getDomainById(domainId, userId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        'SELECT * FROM domains WHERE id = ? AND user_id = ?',
        [domainId, userId],
        (err, row) => {
          if (err) return reject(err);
          resolve(row);
        }
      );
    });
  }

  async updateDomainVerification(domainId, status, method = null) {
    return new Promise((resolve, reject) => {
      const verifiedAt = status === 'verified' ? new Date().toISOString() : null;
      
      this.db.run(
        'UPDATE domains SET verification_status = ?, verification_method = ?, verified_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [status, method, verifiedAt, domainId],
        function(err) {
          if (err) return reject(err);
          resolve(this.changes > 0);
        }
      );
    });
  }

  // CX Record management methods
  async createCXRecord(domainId, recordData) {
    return new Promise((resolve, reject) => {
      const { app, identifier, intent, meta } = recordData;
      const recordId = `CX-REC-${crypto.randomUUID().replace(/-/g, '').toUpperCase()}`;
      
      this.db.run(
        'INSERT INTO cx_records (domain_id, app, identifier, intent, meta, record_id) VALUES (?, ?, ?, ?, ?, ?)',
        [domainId, app, identifier, intent, JSON.stringify(meta || {}), recordId],
        function(err) {
          if (err) return reject(err);
          resolve({
            id: this.lastID,
            recordId
          });
        }
      );
    });
  }

  async getCXRecordsByDomainId(domainId) {
    return new Promise((resolve, reject) => {
      this.db.all(
        'SELECT * FROM cx_records WHERE domain_id = ? ORDER BY created_at DESC',
        [domainId],
        (err, rows) => {
          if (err) return reject(err);
          resolve(rows);
        }
      );
    });
  }

  async updateCXRecord(recordId, recordData) {
    return new Promise((resolve, reject) => {
      const { app, identifier, intent, meta } = recordData;
      
      this.db.run(
        'UPDATE cx_records SET app = ?, identifier = ?, intent = ?, meta = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [app, identifier, intent, JSON.stringify(meta || {}), recordId],
        function(err) {
          if (err) return reject(err);
          resolve(this.changes > 0);
        }
      );
    });
  }

  async deleteCXRecord(recordId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        'DELETE FROM cx_records WHERE id = ?',
        [recordId],
        function(err) {
          if (err) return reject(err);
          resolve(this.changes > 0);
        }
      );
    });
  }

  // Utility methods
  async cleanupExpiredSessions() {
    return new Promise((resolve, reject) => {
      this.db.run(
        'DELETE FROM user_sessions WHERE expires_at <= ?',
        [new Date().toISOString()],
        function(err) {
          if (err) return reject(err);
          resolve(this.changes);
        }
      );
    });
  }

  async cleanupExpiredVerificationTokens() {
    return new Promise((resolve, reject) => {
      this.db.run(
        'UPDATE users SET verification_token = NULL, verification_token_expires = NULL WHERE verification_token_expires <= ?',
        [new Date().toISOString()],
        function(err) {
          if (err) return reject(err);
          resolve(this.changes);
        }
      );
    });
  }

  close() {
    this.db.close((err) => {
      if (err) {
        console.error('Error closing database:', err.message);
      } else {
        console.log('Database connection closed');
      }
    });
  }
}

// Export singleton instance
const database = new Database();
module.exports = database;
