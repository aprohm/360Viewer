# Setup and Installation Guide

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (version 18.0.0 or higher)
- **pnpm** (recommended) or **npm**

### Installing pnpm (recommended)

```bash
npm install -g pnpm
```

## Installation Steps

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/procedural-architecture-360-viewer.git
cd procedural-architecture-360-viewer
```

### 2. Install Dependencies

Using pnpm (recommended):
```bash
pnpm install
```

Using npm:
```bash
npm install
```

This will install all required dependencies including:
- React 18.3.1
- Three.js 0.182.0
- TypeScript 5.6.0
- Tailwind CSS v4
- Vite 6.3.5
- And other required packages

### 3. Start Development Server

Using pnpm:
```bash
pnpm dev
```

Using npm:
```bash
npm run dev
```

The application will be available at: **http://localhost:5173**

### 4. Build for Production

Using pnpm:
```bash
pnpm build
```

Using npm:
```bash
npm run build
```

The production build will be created in the `dist/` directory.

### 5. Preview Production Build

Using pnpm:
```bash
pnpm preview
```

Using npm:
```bash
npm run preview
```

## Project Structure Overview

```
procedural-architecture-360-viewer/
├── index.html                       # HTML entry point
├── package.json                     # Dependencies and scripts
├── tsconfig.json                    # TypeScript configuration
├── vite.config.ts                   # Vite configuration
├── postcss.config.mjs               # PostCSS configuration
├── src/
│   ├── main.tsx                     # React entry point
│   ├── app/
│   │   ├── App.tsx                  # Main application component
│   │   ├── components/              # React components
│   │   │   ├── VRViewer.tsx         # Three.js 360° viewer
│   │   │   ├── FileMenu.tsx         # Gallery management
│   │   │   ├── SaveGalleryModal.tsx # Save dialog
│   │   │   ├── DraggableGalleryItem.tsx
│   │   │   └── LazyImage.tsx
│   │   ├── data/
│   │   │   └── staticGalleryData.ts # 76 predefined images
│   │   └── utils/
│   │       ├── galleryStorage.ts    # IndexedDB operations
│   │       ├── thumbnailGenerator.ts
│   │       └── imageUtils.ts
│   ├── styles/                      # CSS files
│   │   ├── index.css                # Main CSS
│   │   ├── fonts.css                # Font imports
│   │   ├── tailwind.css             # Tailwind config
│   │   └── theme.css                # Theme variables
│   └── utils/
│       └── generateThumbnails.ts
└── dist/                            # Production build (generated)
```

## Development Tips

### Hot Module Replacement (HMR)

Vite provides instant hot module replacement. Changes to your code will be reflected immediately in the browser without a full page reload.

### TypeScript Type Checking

Run TypeScript type checking without emitting files:

```bash
pnpm lint
# or
npm run lint
```

### Browser Compatibility

The application uses modern web APIs including:
- **IndexedDB** - For persistent storage
- **Canvas API** - For thumbnail generation
- **WebGL** - For Three.js rendering
- **Intersection Observer** - For lazy loading

Supported browsers:
- Chrome/Edge 90+
- Firefox 88+
- Safari 14+

### Storage Considerations

The application stores all data locally in IndexedDB, including:
- Full-resolution images as data URLs
- Thumbnails
- Annotations
- Gallery metadata

**Note**: Browser storage quotas typically range from 50MB to several GB depending on available disk space. For optimal performance, monitor storage usage in DevTools → Application → Storage.

## Troubleshooting

### Issue: "Module not found" errors

**Solution**: Clear node_modules and reinstall
```bash
rm -rf node_modules pnpm-lock.yaml
pnpm install
```

### Issue: Three.js multiple instances warning

**Solution**: This is expected in development mode with HMR. The warning is suppressed in the code and doesn't affect functionality. It won't appear in production builds.

### Issue: Images not loading (CORS errors)

**Solution**: The application includes multiple fallback strategies for loading external images:
1. Direct Three.js TextureLoader
2. CDN proxy (images.weserv.nl)
3. CORS proxies (corsproxy.io, codetabs.com)

For local development with external images, consider using a CORS browser extension or hosting images on a CORS-enabled server.

### Issue: Build fails with TypeScript errors

**Solution**: Ensure TypeScript version matches package.json
```bash
pnpm update typescript
# or
npm update typescript
```

### Issue: Vite port already in use

**Solution**: Change the port in vite.config.ts or kill the process using port 5173
```bash
# Kill process on port 5173 (macOS/Linux)
lsof -ti:5173 | xargs kill -9

# Kill process on port 5173 (Windows)
netstat -ano | findstr :5173
taskkill /PID [PID] /F
```

## Deployment

### Deploy to Static Hosting

The built application (in `dist/`) can be deployed to any static hosting service:

1. **Vercel**
   ```bash
   vercel deploy
   ```

2. **Netlify**
   ```bash
   netlify deploy --prod --dir=dist
   ```

3. **GitHub Pages**
   ```bash
   # Update vite.config.ts with base: '/repository-name/'
   pnpm build
   # Push dist/ folder to gh-pages branch
   ```

4. **AWS S3 + CloudFront**
   - Upload `dist/` contents to S3 bucket
   - Configure CloudFront distribution
   - Set up custom domain

### Environment Variables

No environment variables are required for basic operation. All functionality runs client-side.

For custom configurations, create `.env` file:

```bash
# Example custom configuration
VITE_API_URL=https://your-api.com
VITE_CDN_URL=https://your-cdn.com
```

Access in code:
```typescript
const apiUrl = import.meta.env.VITE_API_URL
```

## Performance Optimization

### Production Build Optimizations

The production build includes:
- **Code splitting** - Three.js in separate chunk
- **Tree shaking** - Unused code removed
- **Minification** - ESBuild minification
- **Asset optimization** - Images and fonts optimized

### Further Optimizations

1. **Enable compression** on your hosting server (gzip/brotli)
2. **Set cache headers** for static assets
3. **Use CDN** for faster global delivery
4. **Monitor bundle size** with `pnpm build` output

## Development Workflow

1. **Create feature branch**
   ```bash
   git checkout -b feature/my-feature
   ```

2. **Make changes** and test locally with `pnpm dev`

3. **Run type checking**
   ```bash
   pnpm lint
   ```

4. **Build and test**
   ```bash
   pnpm build
   pnpm preview
   ```

5. **Commit and push**
   ```bash
   git add .
   git commit -m "Add my feature"
   git push origin feature/my-feature
   ```

6. **Create pull request** on GitHub

## Getting Help

- **Documentation**: See README.md for feature documentation
- **Issues**: Report bugs on GitHub Issues
- **Discussions**: Join GitHub Discussions for questions

## License

MIT License - see LICENSE file for details
