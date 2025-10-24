# Contributing to ChatExchange

Thank you for your interest in contributing to ChatExchange! This document provides guidelines for contributing to the project.

## Code of Conduct

This project adheres to a code of conduct. By participating, you are expected to uphold this code. Please report unacceptable behavior to [discuss@chatexchange.net](mailto:discuss@chatexchange.net).

## Getting Started

### Prerequisites

- Node.js >= 18.0.0
- npm >= 8.0.0
- Git

### Development Setup

1. **Fork the repository** on GitHub
2. **Clone your fork** locally:
   ```bash
   git clone https://github.com/your-username/chatexchange.git
   cd chatexchange
   ```

3. **Install dependencies**:
   ```bash
   npm install
   ```

4. **Set up environment**:
   ```bash
   cp env.example .env
   # Edit .env with your configuration
   ```

5. **Start development server**:
   ```bash
   npm run dev
   ```

## Development Workflow

### Branch Strategy

- `main` - Production-ready code
- `develop` - Integration branch for features
- `feature/*` - Feature branches
- `bugfix/*` - Bug fix branches
- `hotfix/*` - Critical production fixes

### Making Changes

1. **Create a feature branch**:
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes** following the coding standards below

3. **Test your changes**:
   ```bash
   npm test  # When tests are available
   npm run dev  # Manual testing
   ```

4. **Commit your changes**:
   ```bash
   git add .
   git commit -m "feat: add new feature description"
   ```

5. **Push to your fork**:
   ```bash
   git push origin feature/your-feature-name
   ```

6. **Create a Pull Request** on GitHub

## Coding Standards

### JavaScript/Node.js

- Use **ES6+** features
- Follow **async/await** pattern for asynchronous code
- Use **const/let** instead of var
- Use **arrow functions** for callbacks
- Use **template literals** for string interpolation

### Code Style

- Use **2 spaces** for indentation
- Use **single quotes** for strings
- Use **semicolons**
- Use **camelCase** for variables and functions
- Use **PascalCase** for classes
- Use **UPPER_CASE** for constants

### File Organization

```
src/
├── controllers/     # Route handlers
├── middleware/      # Express middleware
├── models/         # Database models
├── services/       # Business logic
├── utils/          # Utility functions
└── routes/         # Route definitions
```

### Error Handling

- Use **try/catch** blocks for async operations
- Return **consistent error responses**:
  ```javascript
  res.status(400).json({
    success: false,
    error: 'Descriptive error message',
    code: 'ERROR_CODE'
  });
  ```

### Database

- Use **parameterized queries** to prevent SQL injection
- Use **transactions** for multi-step operations
- Use **proper indexing** for performance

## Commit Message Format

Use the following format for commit messages:

```
type(scope): description

[optional body]

[optional footer]
```

### Types

- `feat` - New feature
- `fix` - Bug fix
- `docs` - Documentation changes
- `style` - Code style changes (formatting, etc.)
- `refactor` - Code refactoring
- `test` - Adding or updating tests
- `chore` - Maintenance tasks

### Examples

```
feat(auth): add JWT token refresh functionality

fix(api): resolve domain verification timeout issue

docs(readme): update installation instructions

refactor(database): optimize user query performance
```

## Pull Request Guidelines

### Before Submitting

- [ ] Code follows the project's coding standards
- [ ] All tests pass (when available)
- [ ] Documentation is updated if needed
- [ ] No sensitive data is included
- [ ] Commit messages follow the format above

### PR Description

Include the following in your PR description:

1. **Summary** of changes
2. **Type** of change (bug fix, feature, etc.)
3. **Testing** performed
4. **Screenshots** (if UI changes)
5. **Breaking changes** (if any)

### Review Process

1. **Automated checks** must pass
2. **Code review** by maintainers
3. **Testing** in staging environment
4. **Approval** by at least one maintainer

## Testing

### Manual Testing

- Test all new features thoroughly
- Test edge cases and error conditions
- Test with different browsers/devices
- Test API endpoints with various inputs

### Automated Testing

When tests are implemented:

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

## Documentation

### Code Documentation

- Use **JSDoc** comments for functions and classes
- Document **complex algorithms** and business logic
- Include **examples** for API endpoints

### User Documentation

- Update **README.md** for new features
- Update **API.md** for new endpoints
- Add **examples** and **tutorials**

## Security

### Security Guidelines

- **Never commit** sensitive data (API keys, passwords, etc.)
- Use **environment variables** for configuration
- **Validate all inputs** on the server side
- Use **HTTPS** in production
- Follow **OWASP** security guidelines

### Reporting Security Issues

For security vulnerabilities, please email [security@chatexchange.net](mailto:security@chatexchange.net) instead of creating a public issue.

## Release Process

### Versioning

We use **Semantic Versioning** (SemVer):

- `MAJOR` - Breaking changes
- `MINOR` - New features (backward compatible)
- `PATCH` - Bug fixes (backward compatible)

### Release Steps

1. **Update version** in package.json
2. **Update CHANGELOG.md**
3. **Create release tag**
4. **Deploy to production**

## Community

### Getting Help

- **GitHub Issues** - Bug reports and feature requests
- **Discussions** - General questions and ideas
- **Email** - [discuss@chatexchange.net](mailto:discuss@chatexchange.net)

### Contributing to Documentation

- Fix typos and improve clarity
- Add examples and tutorials
- Translate documentation
- Improve API documentation

## Recognition

Contributors will be recognized in:

- **CONTRIBUTORS.md** file
- **Release notes**
- **Project website**

Thank you for contributing to ChatExchange! 🚀
