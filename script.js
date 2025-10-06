// Enhanced JavaScript for ChatExchange website

// Smooth scroll for same-page anchors
(function() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
      const id = this.getAttribute('href').slice(1);
      const element = document.getElementById(id);
      if (element) {
        e.preventDefault();
        element.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }
    });
  });
})();

// Intersection Observer for animations
(function() {
  const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('fade-in-up');
      }
    });
  }, observerOptions);

  // Observe elements for animation
  document.addEventListener('DOMContentLoaded', () => {
    const animatedElements = document.querySelectorAll('.feat, .card, .hero-copy, .hero-art');
    animatedElements.forEach(el => {
      observer.observe(el);
    });
  });
})();

// Enhanced copy functionality with feedback
(function() {
  document.addEventListener('DOMContentLoaded', () => {
    const copyButton = document.getElementById('btn-copy');
    if (copyButton) {
      copyButton.addEventListener('click', async () => {
        const outputElement = document.getElementById('g-output');
        if (outputElement) {
          const text = outputElement.querySelector('code').textContent;
          try {
            await navigator.clipboard.writeText(text);
            
            // Visual feedback
            const originalText = copyButton.textContent;
            copyButton.textContent = '✓ Copied!';
            copyButton.style.background = '#10b981';
            copyButton.style.borderColor = '#10b981';
            
            setTimeout(() => {
              copyButton.textContent = originalText;
              copyButton.style.background = '';
              copyButton.style.borderColor = '';
            }, 2000);
          } catch (err) {
            console.error('Failed to copy text: ', err);
            copyButton.textContent = '❌ Failed';
            setTimeout(() => {
              copyButton.textContent = 'Copy';
            }, 2000);
          }
        }
      });
    }
  });
})();

// Enhanced form validation and UX
(function() {
  document.addEventListener('DOMContentLoaded', () => {
    // Domain input validation
    const domainInput = document.getElementById('domain');
    if (domainInput) {
      domainInput.addEventListener('input', function() {
        const domain = this.value.trim();
        const isValid = /^[a-zA-Z0-9][a-zA-Z0-9-]*[a-zA-Z0-9]*\.([a-zA-Z]{2,}|[a-zA-Z]{2,}\.[a-zA-Z]{2,})$/.test(domain);
        
        if (domain && !isValid) {
          this.style.borderColor = '#ef4444';
        } else {
          this.style.borderColor = '';
        }
      });
    }

    // Generator form real-time updates
    const generatorInputs = ['#g-domain', '#g-app', '#g-id', '#g-intent'];
    generatorInputs.forEach(selector => {
      const element = document.querySelector(selector);
      if (element) {
        element.addEventListener('input', updateGenerator);
        element.addEventListener('change', updateGenerator);
      }
    });

    // Generate button
    const generateButton = document.getElementById('btn-generate');
    if (generateButton) {
      generateButton.addEventListener('click', updateGenerator);
    }

    function updateGenerator() {
      const $ = (s) => document.querySelector(s);
      const out = $('#g-output code');
      if (out) {
        const domain = $('#g-domain').value || 'example.com';
        const app = $('#g-app').value || 'whatsapp';
        const id = $('#g-id').value || '+14155550101';
        const intent = $('#g-intent').value || 'support';
        
        out.textContent = `_cx.${domain}. IN TXT "v=CX1; app=${app}; id=${id}; intent=${intent}"`;
      }
    }

    // Verify button enhancement
    const verifyButton = document.getElementById('btn-verify');
    if (verifyButton) {
      verifyButton.addEventListener('click', function() {
        const domainInput = document.getElementById('domain');
        const resultElement = document.getElementById('verifyResult');
        
        if (!domainInput || !resultElement) return;
        
        const domain = domainInput.value.trim();
        
        if (!domain) {
          resultElement.textContent = 'Please enter a domain to verify.';
          resultElement.style.color = '#ef4444';
          return;
        }
        
        // Simulate verification process
        resultElement.textContent = 'Verification initiated. Please add one of the verification tokens and try again.';
        resultElement.style.color = '#0ea5e9';
        
        // Update verification tokens with domain
        const dnsLabel = document.getElementById('dnsLabel');
        const dnsValue = document.getElementById('dnsValue');
        
        if (dnsLabel) dnsLabel.textContent = `_cx.verify.${domain}`;
        if (dnsValue) dnsValue.textContent = 'CX-VERIFY=' + generateVerificationToken();
      });
    }
  });
})();

// Generate a simple verification token
function generateVerificationToken() {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

// Add loading states and micro-interactions
(function() {
  document.addEventListener('DOMContentLoaded', () => {
    // Add hover effects to cards
    const cards = document.querySelectorAll('.card');
    cards.forEach(card => {
      card.addEventListener('mouseenter', function() {
        this.style.transform = 'translateY(-4px)';
      });
      
      card.addEventListener('mouseleave', function() {
        this.style.transform = 'translateY(0)';
      });
    });

    // Enhanced button interactions
    const buttons = document.querySelectorAll('.btn');
    buttons.forEach(button => {
      button.addEventListener('mousedown', function() {
        this.style.transform = 'translateY(1px)';
      });
      
      button.addEventListener('mouseup', function() {
        this.style.transform = 'translateY(-1px)';
      });
      
      button.addEventListener('mouseleave', function() {
        this.style.transform = 'translateY(0)';
      });
    });
  });
})();

// Performance optimization: Lazy load images
(function() {
  if ('IntersectionObserver' in window) {
    const imageObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target;
          img.src = img.dataset.src;
          img.classList.remove('lazy');
          imageObserver.unobserve(img);
        }
      });
    });

    document.addEventListener('DOMContentLoaded', () => {
      const lazyImages = document.querySelectorAll('img[data-src]');
      lazyImages.forEach(img => imageObserver.observe(img));
    });
  }
})();

// Add keyboard navigation support
(function() {
  document.addEventListener('keydown', function(e) {
    // Escape key to close any open modals/dropdowns
    if (e.key === 'Escape') {
      // Add modal closing logic here if needed
    }
    
    // Enter key on buttons
    if (e.key === 'Enter' && e.target.classList.contains('btn')) {
      e.target.click();
    }
  });
})();

// Analytics and tracking (placeholder for future implementation)
(function() {
  // Track important user interactions
  document.addEventListener('DOMContentLoaded', () => {
    const trackEvent = (eventName, properties = {}) => {
      // Placeholder for analytics tracking
      console.log('Event tracked:', eventName, properties);
    };

    // Track button clicks
    document.querySelectorAll('.btn').forEach(button => {
      button.addEventListener('click', function() {
        trackEvent('button_click', {
          text: this.textContent.trim(),
          href: this.href || null,
          classes: this.className
        });
      });
    });

    // Track form interactions
    document.querySelectorAll('input, select').forEach(input => {
      input.addEventListener('focus', function() {
        trackEvent('form_focus', {
          field: this.id || this.name || 'unknown'
        });
      });
    });
  });
})();