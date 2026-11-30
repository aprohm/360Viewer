# Contributing to Procedural Architecture 360° Viewer

Thank you for your interest in contributing! This document provides guidelines and instructions for contributing to the project.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Coding Standards](#coding-standards)
- [Submitting Changes](#submitting-changes)
- [Reporting Bugs](#reporting-bugs)
- [Feature Requests](#feature-requests)

## Code of Conduct

This project follows a simple code of conduct:

- Be respectful and inclusive
- Provide constructive feedback
- Focus on the code, not the person
- Help others learn and grow

## Getting Started

1. **Fork the repository** on GitHub
2. **Clone your fork** locally
   ```bash
   git clone https://github.com/YOUR-USERNAME/procedural-architecture-360-viewer.git
   cd procedural-architecture-360-viewer
   ```
3. **Add upstream remote**
   ```bash
   git remote add upstream https://github.com/ORIGINAL-OWNER/procedural-architecture-360-viewer.git
   ```
4. **Install dependencies**
   ```bash
   pnpm install
   ```
5. **Create a feature branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

## Development Workflow

### 1. Keep Your Fork Updated

```bash
git fetch upstream
git checkout main
git merge upstream/main
git push origin main
```

### 2. Create Feature Branch

```bash
git checkout -b feature/descriptive-name
# or for bug fixes
git checkout -b fix/bug-description
```

### 3. Make Changes

- Write clean, readable code
- Follow existing code style
- Add comments for complex logic
- Update documentation as needed

### 4. Test Your Changes

```bash
# Start development server
pnpm dev

# Run type checking
pnpm lint

# Build to ensure no errors
pnpm build

# Preview production build
pnpm preview
```

### 5. Commit Your Changes

Use clear, descriptive commit messages:

```bash
git add .
git commit -m "Add feature: descriptive commit message"
```

**Commit message format:**
- `feat: Add new feature`
- `fix: Fix bug description`
- `docs: Update documentation`
- `style: Code formatting changes`
- `refactor: Code restructuring`
- `perf: Performance improvements`
- `test: Add or update tests`
- `chore: Maintenance tasks`

### 6. Push to Your Fork

```bash
git push origin feature/your-feature-name
```

### 7. Create Pull Request

1. Go to your fork on GitHub
2. Click "New Pull Request"
3. Select your feature branch
4. Fill out the pull request template
5. Submit for review

## Coding Standards

### TypeScript

- **Use TypeScript** for all new files
- **Define interfaces** for component props and data structures
- **Avoid `any` type** - use specific types or `unknown`
- **Use type inference** where obvious

Example:
```typescript
interface FileItem {
  id: string;
  name: string;
  url: string;
  type: 'image' | 'video';
}

// Good - explicit types
function processFile(file: FileItem): void {
  // ...
}

// Avoid
function processFile(file: any) {
  // ...
}
```

### React Components

- **Use functional components** with hooks
- **Destructure props** for clarity
- **Use meaningful variable names**
- **Keep components focused** - single responsibility
- **Extract reusable logic** into custom hooks

Example:
```typescript
interface MyComponentProps {
  title: string;
  onAction: () => void;
}

export function MyComponent({ title, onAction }: MyComponentProps) {
  const [state, setState] = useState<string>('');
  
  return (
    <div>
      <h1>{title}</h1>
      <button onClick={onAction}>Action</button>
    </div>
  );
}
```

### CSS/Tailwind

- **Use Tailwind utility classes** where appropriate
- **Keep custom CSS minimal** - prefer Tailwind
- **Use semantic class names** for custom CSS
- **Group related utilities** for readability

Example:
```tsx
// Good - grouped utilities
<div className="flex items-center justify-between gap-4 p-4 bg-white rounded-lg shadow-md">

// Avoid - unorganized
<div className="p-4 flex bg-white items-center gap-4 rounded-lg justify-between shadow-md">
```

### File Organization

```
src/
├── app/
│   ├── App.tsx                  # Main component
│   ├── components/              # Reusable components
│   │   ├── Component.tsx        # Component implementation
│   │   └── ...
│   ├── data/                    # Static data
│   │   └── staticGalleryData.ts
│   └── utils/                   # Utility functions
│       ├── storage.ts           # Storage operations
│       └── image.ts             # Image utilities
├── styles/                      # CSS files
└── utils/                       # Shared utilities
```

### Naming Conventions

- **Components**: PascalCase - `MyComponent.tsx`
- **Utilities**: camelCase - `imageUtils.ts`
- **Constants**: UPPER_SNAKE_CASE - `MAX_FILE_SIZE`
- **Interfaces**: PascalCase with 'I' prefix optional - `FileItem` or `IFileItem`
- **Functions**: camelCase - `handleFileUpload`
- **Hooks**: camelCase with 'use' prefix - `useFileUpload`

## Submitting Changes

### Pull Request Checklist

Before submitting a pull request, ensure:

- [ ] Code follows project style guidelines
- [ ] TypeScript types are properly defined
- [ ] No TypeScript errors (`pnpm lint`)
- [ ] Application builds successfully (`pnpm build`)
- [ ] Functionality tested in development mode
- [ ] Production build tested (`pnpm preview`)
- [ ] Documentation updated (if applicable)
- [ ] Commit messages are clear and descriptive
- [ ] No unnecessary files included (check `.gitignore`)

### Pull Request Template

When creating a pull request, include:

**Description**
- Clear description of changes
- Motivation for the changes

**Type of Change**
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

**Testing**
- Description of testing performed
- Browser(s) tested in

**Screenshots** (if applicable)
- Before/after screenshots for UI changes

**Related Issues**
- Link to related issues (e.g., "Closes #123")

## Reporting Bugs

### Before Reporting

1. **Search existing issues** - your bug may already be reported
2. **Test in latest version** - bug may already be fixed
3. **Check browser console** - note any error messages

### Bug Report Template

**Title**: Clear, descriptive title

**Description**:
- What happened?
- What did you expect to happen?
- Steps to reproduce

**Environment**:
- Browser and version
- Operating system
- Node.js version (if development issue)

**Screenshots/Recordings**:
- Include if helpful

**Additional Context**:
- Any other relevant information

## Feature Requests

We welcome feature suggestions! When requesting a feature:

**Title**: Concise feature description

**Description**:
- What problem does it solve?
- How should it work?
- Why is it valuable?

**Alternatives Considered**:
- Other solutions you've considered

**Additional Context**:
- Mockups, examples, or references

## Development Tips

### Debugging

**React DevTools**
```bash
# Install browser extension
# Chrome: https://chrome.google.com/webstore → React Developer Tools
# Firefox: https://addons.mozilla.org → React Developer Tools
```

**Three.js Debugging**
```typescript
// Enable Three.js statistics
import Stats from 'three/examples/jsm/libs/stats.module'

const stats = new Stats()
document.body.appendChild(stats.dom)
```

**IndexedDB Inspection**
- Chrome DevTools → Application → Storage → IndexedDB
- Inspect stored data and storage usage

### Performance Profiling

```bash
# Build with source maps for profiling
vite build --sourcemap
```

Use browser DevTools Performance tab to identify bottlenecks.

### Common Gotchas

1. **Three.js Multiple Instances**: Suppressed in dev mode, not an issue
2. **CORS Issues**: Use provided fallback strategies
3. **Storage Quotas**: Monitor IndexedDB usage in DevTools
4. **Image Loading**: Test with both local and external images

## Questions?

If you have questions:

1. Check existing documentation (README.md, SETUP.md)
2. Search closed issues for similar questions
3. Open a new issue with the "question" label

## Recognition

Contributors will be recognized in:
- GitHub contributors list
- Future CONTRIBUTORS.md file
- Release notes (for significant contributions)

Thank you for contributing! 🎉
