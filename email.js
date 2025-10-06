const sgMail = require('@sendgrid/mail');

// Initialize SendGrid with API key from environment
sgMail.setApiKey(process.env.SENDGRID_API_KEY);

class EmailService {
  constructor() {
    this.fromEmail = process.env.FROM_EMAIL || 'noreply@chatexchange.net';
    this.baseUrl = process.env.BASE_URL || 'http://localhost:4000';
  }

  // Send account verification email
  async sendVerificationEmail(email, name, verificationToken) {
    const verificationUrl = `${this.baseUrl}/api/auth/verify-email?token=${verificationToken}`;

    const msg = {
      to: email,
      from: {
        email: this.fromEmail,
        name: 'ChatExchange'
      },
      subject: 'Verify your ChatExchange account',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Verify your ChatExchange account</title>
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 20px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 28px; font-weight: 600;">Welcome to ChatExchange!</h1>
            <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0; font-size: 16px;">Verify your account to get started</p>
          </div>
          
          <div style="background: white; padding: 40px; border-radius: 0 0 8px 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
            <h2 style="color: #333; margin-top: 0; font-size: 24px;">Hi ${name}!</h2>
            
            <p style="font-size: 16px; margin-bottom: 20px;">
              Thank you for registering with ChatExchange. To complete your account setup and start managing your CX entries, please verify your email address.
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${verificationUrl}" 
                 style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 15px 30px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 16px; display: inline-block; box-shadow: 0 4px 6px rgba(102, 126, 234, 0.3);">
                Verify Email Address
              </a>
            </div>
            
            <p style="font-size: 14px; color: #666; margin-top: 30px;">
              If the button doesn't work, you can copy and paste this link into your browser:
            </p>
            <p style="font-size: 14px; color: #667eea; word-break: break-all; background: #f8f9fa; padding: 10px; border-radius: 4px; margin: 10px 0;">
              ${verificationUrl}
            </p>
            
            <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
            
            <p style="font-size: 14px; color: #666; margin-bottom: 0;">
              This verification link will expire in 24 hours. If you didn't create a ChatExchange account, you can safely ignore this email.
            </p>
          </div>
          
          <div style="text-align: center; margin-top: 20px; font-size: 12px; color: #999;">
            <p>ChatExchange - The CX Entry for the Internet</p>
          </div>
        </body>
        </html>
      `,
      text: `
        Welcome to ChatExchange!
        
        Hi ${name},
        
        Thank you for registering with ChatExchange. To complete your account setup and start managing your CX entries, please verify your email address.
        
        Click this link to verify: ${verificationUrl}
        
        This verification link will expire in 24 hours. If you didn't create a ChatExchange account, you can safely ignore this email.
        
        Best regards,
        The ChatExchange Team
      `
    };

    try {
      await sgMail.send(msg);
      console.log(`✅ Verification email sent to ${email}`);
      return true;
    } catch (error) {
      console.error('Error sending verification email:', error);
      throw error;
    }
  }

  // Send password reset email
  async sendPasswordResetEmail(email, name, resetToken) {
    const resetUrl = `${this.baseUrl}/reset-password?token=${resetToken}`;

    const msg = {
      to: email,
      from: {
        email: this.fromEmail,
        name: 'ChatExchange'
      },
      subject: 'Reset your ChatExchange password',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Reset your ChatExchange password</title>
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 20px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 28px; font-weight: 600;">Password Reset Request</h1>
            <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0; font-size: 16px;">Reset your ChatExchange password</p>
          </div>
          
          <div style="background: white; padding: 40px; border-radius: 0 0 8px 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
            <h2 style="color: #333; margin-top: 0; font-size: 24px;">Hi ${name}!</h2>
            
            <p style="font-size: 16px; margin-bottom: 20px;">
              We received a request to reset your ChatExchange account password. Click the button below to create a new password.
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${resetUrl}" 
                 style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 15px 30px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 16px; display: inline-block; box-shadow: 0 4px 6px rgba(102, 126, 234, 0.3);">
                Reset Password
              </a>
            </div>
            
            <p style="font-size: 14px; color: #666; margin-top: 30px;">
              If the button doesn't work, you can copy and paste this link into your browser:
            </p>
            <p style="font-size: 14px; color: #667eea; word-break: break-all; background: #f8f9fa; padding: 10px; border-radius: 4px; margin: 10px 0;">
              ${resetUrl}
            </p>
            
            <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
            
            <p style="font-size: 14px; color: #666; margin-bottom: 0;">
              This password reset link will expire in 1 hour. If you didn't request a password reset, you can safely ignore this email.
            </p>
          </div>
          
          <div style="text-align: center; margin-top: 20px; font-size: 12px; color: #999;">
            <p>ChatExchange - The CX Entry for the Internet</p>
          </div>
        </body>
        </html>
      `,
      text: `
        Password Reset Request
        
        Hi ${name},
        
        We received a request to reset your ChatExchange account password. Click this link to create a new password:
        
        ${resetUrl}
        
        This password reset link will expire in 1 hour. If you didn't request a password reset, you can safely ignore this email.
        
        Best regards,
        The ChatExchange Team
      `
    };

    try {
      await sgMail.send(msg);
      console.log(`✅ Password reset email sent to ${email}`);
      return true;
    } catch (error) {
      console.error('Error sending password reset email:', error);
      throw error;
    }
  }

  // Send domain verification status email
  async sendDomainVerificationEmail(email, name, domainName, status) {
    const statusText = status === 'verified' ? 'verified' : 'failed verification';
    const statusColor = status === 'verified' ? '#10B981' : '#EF4444';
    
    const msg = {
      to: email,
      from: {
        email: this.fromEmail,
        name: 'ChatExchange'
      },
      subject: `Domain ${statusText}: ${domainName}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Domain ${statusText}</title>
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 20px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 28px; font-weight: 600;">Domain ${statusText}</h1>
            <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0; font-size: 16px;">${domainName}</p>
          </div>
          
          <div style="background: white; padding: 40px; border-radius: 0 0 8px 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
            <h2 style="color: #333; margin-top: 0; font-size: 24px;">Hi ${name}!</h2>
            
            <div style="text-align: center; margin: 20px 0; padding: 20px; border-radius: 8px; background: ${status === 'verified' ? '#F0FDF4' : '#FEF2F2'}; border: 1px solid ${statusColor};">
              <div style="font-size: 48px; margin-bottom: 10px;">
                ${status === 'verified' ? '✅' : '❌'}
              </div>
              <h3 style="color: ${statusColor}; margin: 0; font-size: 20px;">
                Domain ${statusText}
              </h3>
              <p style="color: #666; margin: 5px 0 0 0; font-size: 16px;">
                <strong>${domainName}</strong>
              </p>
            </div>
            
            ${status === 'verified' ? `
              <p style="font-size: 16px; margin-bottom: 20px;">
                Great news! Your domain <strong>${domainName}</strong> has been successfully verified. You can now generate and manage CX records for this domain.
              </p>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${this.baseUrl}/account/domains" 
                   style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 15px 30px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 16px; display: inline-block; box-shadow: 0 4px 6px rgba(102, 126, 234, 0.3);">
                  Manage Domains
                </a>
              </div>
            ` : `
              <p style="font-size: 16px; margin-bottom: 20px;">
                Unfortunately, the verification for <strong>${domainName}</strong> failed. Please check your verification setup and try again.
              </p>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${this.baseUrl}/account/domains" 
                   style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 15px 30px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 16px; display: inline-block; box-shadow: 0 4px 6px rgba(102, 126, 234, 0.3);">
                  Try Again
                </a>
              </div>
            `}
          </div>
          
          <div style="text-align: center; margin-top: 20px; font-size: 12px; color: #999;">
            <p>ChatExchange - The CX Entry for the Internet</p>
          </div>
        </body>
        </html>
      `
    };

    try {
      await sgMail.send(msg);
      console.log(`✅ Domain verification email sent to ${email}`);
      return true;
    } catch (error) {
      console.error('Error sending domain verification email:', error);
      throw error;
    }
  }
}

// Export singleton instance
const emailService = new EmailService();
module.exports = emailService;
