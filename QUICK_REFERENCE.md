# Quick Reference Guide

A cheat sheet for common development tasks and patterns in the Procedural Architecture 360° Viewer project.

## Table of Contents
- [Development Commands](#development-commands)
- [Common Patterns](#common-patterns)
- [API Reference](#api-reference)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Troubleshooting](#troubleshooting)

## Development Commands

### Basic Commands

```bash
# Start development server (http://localhost:5173)
pnpm dev

# Build for production
pnpm build

# Preview production build
pnpm preview

# Type check without building
pnpm lint

# Clean build artifacts
rm -rf dist node_modules .pnpm-store

# Reinstall dependencies
pnpm install

# Update dependencies
pnpm update
```

### Git Commands

```bash
# Create feature branch
git checkout -b feature/my-feature

# Stage all changes
git add .

# Commit with message
git commit -m "feat: Add feature description"

# Push to remote
git push origin feature/my-feature

# Update from main
git fetch upstream
git rebase upstream/main

# Interactive rebase (clean up commits)
git rebase -i HEAD~3
```

## Common Patterns

### Adding a New Component

```typescript
// 1. Create component file: src/app/components/MyComponent.tsx
import { useState } from 'react';

interface MyComponentProps {
  title: string;
  onAction: () => void;
}

export function MyComponent({ title, onAction }: MyComponentProps) {
  const [state, setState] = useState<string>('');
  
  return (
    <div className="p-4 bg-white rounded-lg">
      <h2>{title}</h2>
      <button onClick={onAction}>Action</button>
    </div>
  );
}

// 2. Import in parent component
import { MyComponent } from './components/MyComponent';

// 3. Use component
<MyComponent title="Hello" onAction={handleAction} />
```

### Adding IndexedDB Operations

```typescript
// In src/app/utils/galleryStorage.ts

// Save data
export const saveMyData = async (data: MyDataType[]): Promise<void> => {
  const db = await initDB();
  const transaction = db.transaction([STORE_NAME], 'readwrite');
  const store = transaction.objectStore(STORE_NAME);
  
  store.clear();
  data.forEach(item => store.add(item));
  
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => {
      db.close();
      resolve();
    };
    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
};

// Load data
export const loadMyData = async (): Promise<MyDataType[]> => {
  const db = await initDB();
  const transaction = db.transaction([STORE_NAME], 'readonly');
  const store = transaction.objectStore(STORE_NAME);
  const request = store.getAll();
  
  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      db.close();
      resolve(request.result || []);
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
};
```

### Adding Three.js Objects

```typescript
// In VRViewer.tsx

// 1. Create geometry and material
const geometry = new THREE.SphereGeometry(50, 32, 32);
const material = new THREE.MeshBasicMaterial({ 
  color: 0xff0000,
  transparent: true,
  opacity: 0.8
});

// 2. Create mesh
const mesh = new THREE.Mesh(geometry, material);
mesh.position.set(x, y, z);

// 3. Add to scene
if (sceneRef.current) {
  sceneRef.current.add(mesh);
}

// 4. Store reference for cleanup
const meshRef = useRef<THREE.Mesh | null>(null);
meshRef.current = mesh;

// 5. Cleanup on unmount
useEffect(() => {
  return () => {
    if (meshRef.current && sceneRef.current) {
      sceneRef.current.remove(meshRef.current);
      meshRef.current.geometry.dispose();
      (meshRef.current.material as THREE.Material).dispose();
    }
  };
}, []);
```

### Adding Tailwind Utilities

```tsx
// Grouped by category for readability
<div className={`
  // Layout
  flex items-center justify-between gap-4
  
  // Sizing
  w-full h-auto
  
  // Spacing
  p-4 mx-auto
  
  // Colors
  bg-white text-gray-900
  
  // Effects
  rounded-lg shadow-md hover:shadow-lg
  
  // Transitions
  transition-all duration-200
`}>
  Content
</div>

// Conditional classes
<div className={`
  px-4 py-2 rounded-lg
  ${isActive ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'}
  ${isDisabled && 'opacity-50 cursor-not-allowed'}
`}>
  Button
</div>
```

### Custom Hooks

```typescript
// In src/app/hooks/useMyHook.ts
import { useState, useEffect } from 'react';

export function useMyHook(initialValue: string) {
  const [value, setValue] = useState<string>(initialValue);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  
  useEffect(() => {
    // Effect logic
    console.log('Value changed:', value);
  }, [value]);
  
  return { value, setValue, isLoading };
}

// Usage in component
const { value, setValue, isLoading } = useMyHook('initial');
```

## API Reference

### App.tsx State & Handlers

```typescript
// State
files: FileItem[]                           // Uploaded files
galleryItems: FileItem[]                    // User gallery items
staticGalleryItems: StaticGalleryItem[]     // Pre-loaded images
customGalleries: CustomGallery[]            // User galleries
currentFile: FileItem | null                // Active file
showGalleryMenu: boolean                    // Burger menu state
viewerHeight: number                        // Viewer height %

// Handlers
handleFileUpload(file: File): Promise<void>
handleFileSelect(file: FileItem): void
handleFileRemove(id: string): void
handleSaveToGallery(file: FileItem): void
handleGalleryNext(): void
handleGalleryPrevious(): void
handleAnnotationsUpdate(annotations: Annotation[]): void
handleSaveAnnotations(): void
handleRemoveAnnotations(): void
```

### VRViewer.tsx Props

```typescript
interface VRViewerProps {
  contentUrl: string | null;                // Image/video URL
  contentType: 'image' | 'video' | null;   // Content type
  resetTrigger?: number;                    // Reset camera trigger
  annotations?: Annotation[];               // Annotation data
  onAnnotationsUpdate?: (annotations: Annotation[]) => void;
  onSaveAnnotations?: () => void;           // Save callback
  onRemoveAnnotations?: () => void;         // Remove callback
  isBackgroundMode?: boolean;               // Hide controls
}
```

### FileMenu.tsx Props

```typescript
interface FileMenuProps {
  files: FileItem[];
  galleryItems: FileItem[];
  customGalleries: CustomGallery[];
  selectedFileId: string | null;
  onFileSelect: (file: FileItem) => void;
  onFileRemove: (id: string) => void;
  onSaveToGallery: (file: FileItem) => void;
  onGalleryItemRemove: (id: string) => void;
  onGalleryItemUpdateMetadata: (id: string, metadata: Metadata) => void;
  // ... and more
}
```

### Storage Functions

```typescript
// Gallery storage
saveGalleryToStorage(items: FileItem[]): Promise<void>
loadGalleryFromStorage(): Promise<FileItem[]>
removeGalleryItemFromStorage(id: string): Promise<void>

// Custom galleries
saveCustomGalleryToStorage(gallery: CustomGallery): Promise<void>
loadCustomGalleriesFromStorage(): Promise<CustomGallery[]>
removeCustomGalleryFromStorage(id: string): Promise<void>

// Static gallery
saveStaticGalleryToStorage(items: StaticGalleryItem[]): Promise<void>
loadStaticGalleryFromStorage(): Promise<StaticGalleryItem[]>
clearStaticGalleryStorage(): Promise<void>
```

### Utility Functions

```typescript
// Image utilities
fileToDataURL(file: File): Promise<string>
generateThumbnail(file: File, maxWidth?: number, maxHeight?: number, quality?: number): Promise<string>

// Thumbnail generator
generateThumbnail(imageUrl: string, maxWidth?: number, maxHeight?: number, quality?: number): Promise<string>
```

## Keyboard Shortcuts

### Viewer Controls
- **Arrow Keys / WASD**: Navigate 360° view
- **Mouse Drag**: Rotate view (with inertia)
- **Scroll Wheel**: Zoom in/out (FOV adjustment)
- **Left Click** (annotation mode): Place marker
- **Right Click + Drag** (annotation mode): Draw line/polygon

### Development
- **Ctrl/Cmd + S**: Save file (editor)
- **F12**: Open browser DevTools
- **Ctrl/Cmd + Shift + C**: Inspect element
- **Ctrl/Cmd + R**: Reload page
- **Ctrl/Cmd + Shift + R**: Hard reload (clear cache)

### DevTools
- **Ctrl/Cmd + Shift + I**: Toggle DevTools
- **Ctrl/Cmd + Shift + M**: Toggle device toolbar
- **Ctrl/Cmd + ]**: Next DevTools panel
- **Ctrl/Cmd + [**: Previous DevTools panel

## Troubleshooting

### Three.js Issues

**Multiple instances warning (dev mode)**
```typescript
// Already suppressed in VRViewer.tsx
if (import.meta.env.DEV) {
  const originalWarn = console.warn;
  console.warn = function(...args: any[]) {
    if (args[0]?.includes('Multiple instances of Three.js')) {
      return; // Suppress warning
    }
    originalWarn.apply(console, args);
  };
}
```

**Texture not loading**
```typescript
// Check these in order:
1. Verify URL is valid
2. Check browser console for CORS errors
3. Try with local image first
4. Verify image is equirectangular format
5. Check Network tab in DevTools
```

### Storage Issues

**IndexedDB quota exceeded**
```javascript
// Check storage usage in DevTools:
// Application → Storage → Check usage

// Clear storage:
await clearStaticGalleryStorage();
await saveGalleryToStorage([]);
```

**Data not persisting**
```javascript
// Verify IndexedDB is enabled:
// Application → IndexedDB → vr-viewer-db

// Check for errors:
try {
  await saveGalleryToStorage(items);
} catch (error) {
  console.error('Storage error:', error);
}
```

### Build Issues

**TypeScript errors**
```bash
# Check for type errors
pnpm lint

# Common fixes:
1. Update TypeScript: pnpm update typescript
2. Check @types packages are installed
3. Verify tsconfig.json paths are correct
```

**Vite build fails**
```bash
# Clear cache and rebuild
rm -rf dist node_modules .pnpm-store
pnpm install
pnpm build

# Check for circular dependencies
# Look for import cycles in error message
```

### Performance Issues

**Slow rendering**
```typescript
// Check these:
1. Open DevTools → Performance → Record
2. Look for long tasks
3. Check for memory leaks in Memory tab
4. Verify only one Three.js instance

// Optimize:
- Reduce texture size
- Lower sphere segment count
- Disable shadows if enabled
- Check for unnecessary re-renders
```

**Large bundle size**
```bash
# Analyze bundle
pnpm build
# Check output in terminal

# Reduce size:
1. Verify tree shaking is working
2. Check for duplicate dependencies
3. Use dynamic imports for large components
4. Optimize images before upload
```

## Useful DevTools Commands

### Console Commands

```javascript
// Check IndexedDB data
indexedDB.databases()

// Get all keys from store
const db = await indexedDB.open('vr-viewer-db', 3);
const transaction = db.transaction(['gallery'], 'readonly');
const store = transaction.objectStore('gallery');
const keys = await store.getAllKeys();

// Clear all storage
localStorage.clear();
sessionStorage.clear();
await indexedDB.deleteDatabase('vr-viewer-db');

// Check Three.js version
import * as THREE from 'three';
console.log(THREE.REVISION);

// Memory usage
console.log(performance.memory);
```

### Network Tab

```
Filter by:
- XHR: API requests
- Img: Image loads
- All: Everything

Right-click request:
- Copy as fetch: Get fetch code
- Copy as cURL: Get cURL command
```

### Application Tab

```
Check:
- Storage → IndexedDB → vr-viewer-db
- Storage → Usage and quota
- Cache → Cache storage
- Service Workers (if implemented)
```

## Testing Patterns

### Manual Testing Checklist

**File Upload:**
- [ ] Drag and drop single file
- [ ] Drag and drop multiple files
- [ ] Click upload button
- [ ] Test with JPG, PNG, MP4
- [ ] Test with large files (>10MB)
- [ ] Test with invalid file types

**360° Viewer:**
- [ ] Mouse drag rotation
- [ ] Scroll zoom
- [ ] Keyboard navigation (arrows/WASD)
- [ ] Reset view button
- [ ] Image loads correctly
- [ ] Video plays correctly

**Annotations:**
- [ ] Enter annotation mode
- [ ] Place point markers
- [ ] Draw lines (right-click drag)
- [ ] Create polygons (closed lines)
- [ ] Adjust dot size
- [ ] Adjust line thickness
- [ ] Save annotations
- [ ] Remove annotations

**Gallery:**
- [ ] Save item to gallery
- [ ] Load item from gallery
- [ ] Navigate with arrows
- [ ] Edit metadata
- [ ] Remove items
- [ ] Create custom gallery
- [ ] Reorder items (drag-drop)

**Persistence:**
- [ ] Refresh page → data persists
- [ ] Close/reopen browser → data persists
- [ ] Clear viewer → gallery remains

## Quick Fixes

### Fix CORS Issues
```typescript
// Add to vite.config.ts for development
export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'https://external-api.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '')
      }
    }
  }
})
```

### Fix Hot Reload Not Working
```bash
# 1. Check Vite is running
# 2. Clear browser cache (Ctrl+Shift+R)
# 3. Restart Vite server
# 4. Check for syntax errors

# If still broken:
rm -rf node_modules .pnpm-store
pnpm install
```

### Fix Type Errors
```typescript
// Add type assertion when needed
const myVar = unknownValue as MyType;

// Or use type guard
function isMyType(value: unknown): value is MyType {
  return typeof value === 'object' && value !== null && 'myProp' in value;
}

if (isMyType(unknownValue)) {
  // TypeScript now knows it's MyType
}
```

---

## Additional Resources

- **Three.js Docs**: https://threejs.org/docs/
- **React Docs**: https://react.dev/
- **TypeScript Docs**: https://www.typescriptlang.org/docs/
- **Tailwind Docs**: https://tailwindcss.com/docs
- **Vite Docs**: https://vitejs.dev/guide/

---

**Keep this guide handy for quick reference during development!**
