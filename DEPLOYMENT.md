# Deployment Guide

Complete guide for deploying the Procedural Architecture 360° Viewer to various hosting platforms.

## Table of Contents
- [Pre-Deployment Checklist](#pre-deployment-checklist)
- [Build Configuration](#build-configuration)
- [Vercel Deployment](#vercel-deployment)
- [Netlify Deployment](#netlify-deployment)
- [GitHub Pages](#github-pages)
- [AWS S3 + CloudFront](#aws-s3--cloudfront)
- [Custom Server Deployment](#custom-server-deployment)
- [Environment Variables](#environment-variables)
- [Performance Optimization](#performance-optimization)
- [Monitoring & Analytics](#monitoring--analytics)

## Pre-Deployment Checklist

Before deploying, ensure:

- [ ] All TypeScript errors resolved (`pnpm lint`)
- [ ] Production build successful (`pnpm build`)
- [ ] Production build tested locally (`pnpm preview`)
- [ ] All features tested in production mode
- [ ] Browser compatibility verified
- [ ] Performance metrics acceptable
- [ ] Security best practices followed
- [ ] Documentation updated
- [ ] Version number updated in package.json
- [ ] Git repository clean (all changes committed)

## Build Configuration

### Standard Production Build

```bash
# Build with default settings
pnpm build

# Output directory: dist/
# - index.html
# - assets/
#   ├── index-[hash].js
#   ├── index-[hash].css
#   └── three-[hash].js (separate chunk)
```

### Build with Custom Base Path

For subdirectory deployments (e.g., GitHub Pages):

```typescript
// vite.config.ts
export default defineConfig({
  base: '/my-subdirectory/',  // Add this line
  // ... rest of config
})
```

```bash
pnpm build
```

### Build with Source Maps

For debugging production issues:

```typescript
// vite.config.ts
export default defineConfig({
  build: {
    sourcemap: true,  // Change from false to true
    // ... rest of config
  }
})
```

**⚠️ Warning**: Source maps expose your source code. Only use for debugging.

## Vercel Deployment

### Method 1: Vercel CLI (Recommended)

```bash
# Install Vercel CLI
npm install -g vercel

# Login to Vercel
vercel login

# Deploy to preview
vercel

# Deploy to production
vercel --prod
```

### Method 2: GitHub Integration

1. **Connect Repository**
   - Go to https://vercel.com
   - Click "Add New Project"
   - Import your GitHub repository

2. **Configure Build Settings**
   ```
   Framework Preset: Vite
   Build Command: pnpm build
   Output Directory: dist
   Install Command: pnpm install
   ```

3. **Deploy**
   - Click "Deploy"
   - Vercel will automatically deploy on every push to main

### vercel.json Configuration

Create `vercel.json` in root:

```json
{
  "buildCommand": "pnpm build",
  "outputDirectory": "dist",
  "devCommand": "pnpm dev",
  "installCommand": "pnpm install",
  "framework": "vite",
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ],
  "headers": [
    {
      "source": "/assets/(.*)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=31536000, immutable"
        }
      ]
    }
  ]
}
```

## Netlify Deployment

### Method 1: Netlify CLI

```bash
# Install Netlify CLI
npm install -g netlify-cli

# Login to Netlify
netlify login

# Build locally
pnpm build

# Deploy to draft
netlify deploy

# Deploy to production
netlify deploy --prod
```

### Method 2: Git Integration

1. **Connect Repository**
   - Go to https://app.netlify.com
   - Click "Add new site" → "Import an existing project"
   - Connect to GitHub and select repository

2. **Configure Build Settings**
   ```
   Base directory: (leave empty)
   Build command: pnpm build
   Publish directory: dist
   ```

3. **Advanced Settings**
   - Environment variables (if needed)
   - Build hooks for external triggers

### netlify.toml Configuration

Create `netlify.toml` in root:

```toml
[build]
  command = "pnpm build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "18"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

[[headers]]
  for = "/*.js"
  [headers.values]
    Content-Type = "application/javascript; charset=utf-8"

[[headers]]
  for = "/*.css"
  [headers.values]
    Content-Type = "text/css; charset=utf-8"
```

## GitHub Pages

### Setup

1. **Update vite.config.ts**

```typescript
// vite.config.ts
export default defineConfig({
  base: '/repository-name/',  // Your repo name
  // ... rest of config
})
```

2. **Build**

```bash
pnpm build
```

3. **Deploy with gh-pages Package**

```bash
# Install gh-pages
npm install -D gh-pages

# Add deploy script to package.json
{
  "scripts": {
    "deploy": "pnpm build && gh-pages -d dist"
  }
}

# Deploy
pnpm deploy
```

### Manual Deployment

```bash
# Build
pnpm build

# Navigate to dist
cd dist

# Initialize git
git init
git add -A
git commit -m 'Deploy'

# Push to gh-pages branch
git push -f https://github.com/username/repo.git main:gh-pages

# Go back
cd ..
```

### GitHub Actions (Automated)

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [ main ]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v3
    
    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
    
    - name: Setup pnpm
      uses: pnpm/action-setup@v2
      with:
        version: 8
    
    - name: Install dependencies
      run: pnpm install
    
    - name: Build
      run: pnpm build
    
    - name: Deploy to GitHub Pages
      uses: peaceiris/actions-gh-pages@v3
      with:
        github_token: ${{ secrets.GITHUB_TOKEN }}
        publish_dir: ./dist
```

## AWS S3 + CloudFront

### 1. Create S3 Bucket

```bash
# Install AWS CLI
# https://aws.amazon.com/cli/

# Configure AWS credentials
aws configure

# Create bucket
aws s3 mb s3://my-360-viewer

# Enable static website hosting
aws s3 website s3://my-360-viewer \
  --index-document index.html \
  --error-document index.html
```

### 2. Build and Upload

```bash
# Build
pnpm build

# Upload to S3
aws s3 sync dist/ s3://my-360-viewer \
  --delete \
  --cache-control "public, max-age=31536000, immutable" \
  --exclude "*.html"

# Upload HTML with different cache
aws s3 sync dist/ s3://my-360-viewer \
  --delete \
  --cache-control "public, max-age=0, must-revalidate" \
  --exclude "*" \
  --include "*.html"
```

### 3. Create CloudFront Distribution

```bash
# Create distribution (via AWS Console is easier)
# Or use AWS CLI:

aws cloudfront create-distribution \
  --origin-domain-name my-360-viewer.s3.amazonaws.com \
  --default-root-object index.html
```

**CloudFront Settings:**
- Origin: Your S3 bucket
- Viewer Protocol Policy: Redirect HTTP to HTTPS
- Compress Objects: Yes
- Price Class: Use All Edge Locations
- Custom Error Responses:
  - 403 → /index.html (200)
  - 404 → /index.html (200)

### 4. Deploy Script

Create `scripts/deploy-aws.sh`:

```bash
#!/bin/bash

# Build
echo "Building..."
pnpm build

# Upload to S3
echo "Uploading to S3..."
aws s3 sync dist/ s3://my-360-viewer \
  --delete \
  --cache-control "public, max-age=31536000, immutable" \
  --exclude "*.html"

aws s3 sync dist/ s3://my-360-viewer \
  --delete \
  --cache-control "public, max-age=0, must-revalidate" \
  --exclude "*" \
  --include "*.html"

# Invalidate CloudFront cache
echo "Invalidating CloudFront cache..."
aws cloudfront create-invalidation \
  --distribution-id YOUR_DISTRIBUTION_ID \
  --paths "/*"

echo "Deployment complete!"
```

```bash
# Make executable
chmod +x scripts/deploy-aws.sh

# Run
./scripts/deploy-aws.sh
```

## Custom Server Deployment

### Nginx Configuration

Create `/etc/nginx/sites-available/360-viewer`:

```nginx
server {
    listen 80;
    server_name your-domain.com www.your-domain.com;
    
    # Redirect to HTTPS
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com www.your-domain.com;
    
    # SSL certificates (use Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;
    
    # Root directory
    root /var/www/360-viewer/dist;
    index index.html;
    
    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/javascript application/xml+rss application/json;
    
    # Cache static assets
    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
    
    # Serve index.html for all routes (SPA)
    location / {
        try_files $uri $uri/ /index.html;
        add_header Cache-Control "no-cache";
    }
}
```

### Apache Configuration

Create `.htaccess` in dist folder:

```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  RewriteRule ^index\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /index.html [L]
</IfModule>

<IfModule mod_headers.c>
  # Cache static assets
  <FilesMatch "\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$">
    Header set Cache-Control "max-age=31536000, public, immutable"
  </FilesMatch>
  
  # Don't cache HTML
  <FilesMatch "\.(html)$">
    Header set Cache-Control "no-cache, no-store, must-revalidate"
  </FilesMatch>
</IfModule>

<IfModule mod_deflate.c>
  # Gzip compression
  AddOutputFilterByType DEFLATE text/html text/plain text/css application/javascript application/json
</IfModule>
```

### Deployment Script

Create `scripts/deploy-custom.sh`:

```bash
#!/bin/bash

SERVER_USER="your-user"
SERVER_HOST="your-server.com"
SERVER_PATH="/var/www/360-viewer"

# Build
echo "Building..."
pnpm build

# Copy .htaccess (if using Apache)
cp .htaccess dist/

# Upload via rsync
echo "Uploading to server..."
rsync -avz --delete \
  dist/ \
  ${SERVER_USER}@${SERVER_HOST}:${SERVER_PATH}/

echo "Deployment complete!"
```

## Environment Variables

### Development

Create `.env.development`:

```bash
VITE_APP_NAME=Procedural Architecture 360° Viewer
VITE_API_URL=http://localhost:3000
VITE_DEBUG=true
```

### Production

Create `.env.production`:

```bash
VITE_APP_NAME=Procedural Architecture 360° Viewer
VITE_API_URL=https://api.your-domain.com
VITE_DEBUG=false
```

### Usage in Code

```typescript
const appName = import.meta.env.VITE_APP_NAME;
const apiUrl = import.meta.env.VITE_API_URL;
const isDebug = import.meta.env.VITE_DEBUG === 'true';
```

### Platform-Specific Env Vars

**Vercel:**
- Dashboard → Settings → Environment Variables

**Netlify:**
- Site settings → Environment variables

**GitHub Actions:**
```yaml
env:
  VITE_API_URL: ${{ secrets.API_URL }}
```

## Performance Optimization

### Compression

Most hosting platforms (Vercel, Netlify) automatically compress. For custom servers:

**Nginx:**
```nginx
gzip on;
gzip_types text/plain text/css application/json application/javascript text/xml application/xml;
```

**Apache:**
```apache
<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css application/javascript
</IfModule>
```

### Caching Headers

```nginx
# Static assets - 1 year cache
location /assets/ {
    expires 365d;
    add_header Cache-Control "public, immutable";
}

# HTML - no cache
location ~* \.html$ {
    expires -1;
    add_header Cache-Control "no-cache, no-store, must-revalidate";
}
```

### CDN Configuration

**CloudFront Behaviors:**
- `/assets/*`: Cache for 1 year
- `/index.html`: Cache for 0 seconds
- `/*.js`: Cache for 1 year
- `/*.css`: Cache for 1 year

### Preload Critical Resources

Add to `index.html`:

```html
<head>
  <!-- Preload critical fonts -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  
  <!-- Preload critical JS -->
  <link rel="modulepreload" href="/assets/index-[hash].js">
  <link rel="modulepreload" href="/assets/three-[hash].js">
</head>
```

## Monitoring & Analytics

### Performance Monitoring

**Web Vitals:**

```typescript
// Add to src/main.tsx
import { onCLS, onFID, onLCP, onFCP, onTTFB } from 'web-vitals';

function sendToAnalytics(metric: any) {
  console.log(metric.name, metric.value);
  // Send to your analytics service
}

onCLS(sendToAnalytics);
onFID(sendToAnalytics);
onLCP(sendToAnalytics);
onFCP(sendToAnalytics);
onTTFB(sendToAnalytics);
```

### Error Tracking

**Sentry Integration:**

```bash
pnpm add @sentry/react
```

```typescript
// src/main.tsx
import * as Sentry from "@sentry/react";

Sentry.init({
  dsn: "YOUR_SENTRY_DSN",
  environment: import.meta.env.MODE,
  integrations: [
    new Sentry.BrowserTracing(),
  ],
  tracesSampleRate: 1.0,
});
```

### Custom Analytics

```typescript
// src/utils/analytics.ts
export function trackEvent(eventName: string, properties?: object) {
  if (import.meta.env.PROD) {
    // Send to analytics service
    console.log('Track:', eventName, properties);
  }
}

// Usage
trackEvent('file_uploaded', { type: 'image', size: 1024 });
trackEvent('annotation_created', { type: 'point' });
```

## Post-Deployment Checklist

- [ ] Site loads correctly
- [ ] All pages accessible
- [ ] Images load properly
- [ ] 360° viewer works
- [ ] Annotations functional
- [ ] Gallery persists data
- [ ] Mobile responsive
- [ ] Performance acceptable (Lighthouse)
- [ ] SSL certificate valid
- [ ] Custom domain working (if applicable)
- [ ] Error tracking setup
- [ ] Analytics configured
- [ ] Monitoring in place

## Rollback Procedures

### Vercel
```bash
# List deployments
vercel ls

# Rollback to specific deployment
vercel rollback [deployment-url]
```

### Netlify
```bash
# Via CLI
netlify sites:list
netlify rollback

# Or via Dashboard → Deploys → Previous deployment → Publish
```

### AWS S3
```bash
# Keep previous builds
aws s3 sync dist/ s3://my-360-viewer-$(date +%Y%m%d)/

# Rollback by copying previous build
aws s3 sync s3://my-360-viewer-20260220/ s3://my-360-viewer/ --delete
```

---

## Support

For deployment issues:
1. Check hosting platform documentation
2. Review build logs
3. Test production build locally first
4. Open issue on GitHub with deployment logs

---

**Happy Deploying! 🚀**
