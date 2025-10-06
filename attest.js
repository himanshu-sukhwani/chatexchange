#!/usr/bin/env node

/**
 * ChatExchange Attestation Generator
 * 
 * Verifies CX DNS TXT records for a given domain and generates signed attestations.
 * Saves attestation JSON files under ./public/registry/{domain}.json
 */

// Load environment variables if dotenv is available
try {
  require('dotenv/config');
} catch (error) {
  // dotenv not available, continue without it
}
const dns = require('dns/promises');
const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');

class CXAttestationGenerator {
  constructor() {
    this.secretKey = process.env.CX_SECRET || 'default-secret-key-change-in-production';
    this.registryDir = './public/registry';
  }

  /**
   * Main function to generate attestation for a domain
   */
  async generateAttestation(domain) {
    try {
      console.log(`🔍 Generating attestation for domain: ${domain}`);

      // 1. DNS Resolution
      const cxDomain = `_cx.${domain}`;
      console.log(`📡 Querying DNS TXT records for: ${cxDomain}`);
      
      const records = await dns.resolveTxt(cxDomain);
      
      if (!records || records.length === 0) {
        console.log(`❌ No CX record found for domain: ${domain}`);
        return null;
      }

      // 2. Flatten and combine records
      const flattenedRecords = records.map(recordArray => recordArray.join(''));
      console.log(`📋 Found ${flattenedRecords.length} TXT record(s)`);

      // 3. Validate and parse records
      const validEntries = [];
      
      for (const record of flattenedRecords) {
        console.log(`🔍 Processing record: ${record}`);
        
        if (!record.includes('v=CX1')) {
          console.log(`⚠️  Record missing v=CX1: ${record}`);
          continue;
        }

        const entry = this.parseCXRecord(record);
        if (entry) {
          validEntries.push(entry);
          console.log(`✅ Found CX record: v=CX1; app=${entry.app}; id=${entry.id}; intent=${entry.intent}`);
        }
      }

      if (validEntries.length === 0) {
        console.log(`❌ No valid CX records found for domain: ${domain}`);
        return null;
      }

      // 4. Create attestation object
      const verifiedAt = new Date().toISOString();
      const attestation = {
        version: "CX1",
        domain: domain,
        verified: true,
        verified_at: verifiedAt,
        entries: validEntries,
        signature: this.generateSignature(domain, verifiedAt)
      };

      // 5. Save attestation
      await this.saveAttestation(domain, attestation);

      console.log(`✅ Attestation written to /public/registry/${domain}.json`);
      console.log(`🔐 Signature: ${attestation.signature.substring(0, 12)}...`);

      return attestation;

    } catch (error) {
      if (error.code === 'ENOTFOUND' || error.code === 'NXDOMAIN') {
        console.log(`❌ No CX record found for domain: ${domain}`);
      } else {
        console.error(`❌ Error generating attestation for ${domain}:`, error.message);
      }
      return null;
    }
  }

  /**
   * Parse a CX record string into an entry object
   */
  parseCXRecord(record) {
    try {
      // Remove quotes if present
      const cleanRecord = record.replace(/^["']|["']$/g, '');
      
      // Split by semicolon and parse key-value pairs
      const parts = cleanRecord.split(';').map(p => p.trim());
      const entry = {};
      
      for (const part of parts) {
        const equalIndex = part.indexOf('=');
        if (equalIndex === -1) continue;
        
        const key = part.substring(0, equalIndex).trim();
        const value = part.substring(equalIndex + 1).trim();
        
        if (key && value) {
          entry[key] = value;
        }
      }

      // Validate required fields
      if (entry.v === 'CX1' && entry.app && entry.id && entry.intent) {
        return {
          app: entry.app,
          id: entry.id,
          intent: entry.intent,
          meta: entry.meta || null
        };
      }

      return null;
    } catch (error) {
      console.error(`❌ Error parsing CX record: ${record}`, error.message);
      return null;
    }
  }

  /**
   * Generate HMAC signature for the attestation
   */
  generateSignature(domain, verifiedAt) {
    const input = `${domain}${verifiedAt}`;
    const signature = crypto
      .createHmac('sha256', this.secretKey)
      .update(input)
      .digest('hex');
    
    return signature;
  }

  /**
   * Save attestation to file system
   */
  async saveAttestation(domain, attestation) {
    // Ensure registry directory exists
    await fs.mkdir(this.registryDir, { recursive: true });
    
    // Create file path
    const filePath = path.join(this.registryDir, `${domain}.json`);
    
    // Write pretty-printed JSON
    const jsonContent = JSON.stringify(attestation, null, 2);
    await fs.writeFile(filePath, jsonContent, 'utf8');
    
    return filePath;
  }

  /**
   * Verify an existing attestation signature
   */
  verifyAttestation(attestation) {
    const { domain, verified_at, signature } = attestation;
    const expectedSignature = this.generateSignature(domain, verified_at);
    
    return signature === expectedSignature;
  }
}

// CLI usage
async function main() {
  const domain = process.argv[2];
  
  if (!domain) {
    console.log('Usage: node attest.js <domain>');
    console.log('Example: node attest.js edgecx.com');
    process.exit(1);
  }

  const generator = new CXAttestationGenerator();
  const result = await generator.generateAttestation(domain);
  
  if (result) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

// Export for use as a module
module.exports = CXAttestationGenerator;

// Run CLI if called directly
if (require.main === module) {
  main().catch(error => {
    console.error('❌ Fatal error:', error.message);
    process.exit(1);
  });
}
