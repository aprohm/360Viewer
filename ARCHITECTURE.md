# Architecture Documentation

## Table of Contents

- [Overview](#overview)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Component Structure](#component-structure)
- [Data Flow](#data-flow)
- [Storage Strategy](#storage-strategy)
- [Three.js Integration](#threejs-integration)
- [Performance Considerations](#performance-considerations)
- [Security Considerations](#security-considerations)

## Overview

The Procedural Architecture 360° Viewer is a client-side web application built with React and Three.js that provides an immersive 360° panoramic viewing experience with annotation capabilities and comprehensive gallery management.

**Key Design Principles:**
- **Client-Side First**: No server dependencies - runs entirely in the browser
- **Performance Focused**: Optimized rendering and storage strategies
- **Type Safety**: Full TypeScript implementation
- **Modular Design**: Clear separation of concerns

## Technology Stack

### Core Technologies

| Technology | Version | Purpose |
|------------|---------|---------|
| React | 18.3.1 | UI framework and component management |
| TypeScript | 5.6.0 | Type-safe JavaScript |
| Three.js | 0.182.0 | 3D graphics and 360° rendering |
| Vite | 6.3.5 | Build tool and dev server |
| Tailwind CSS | 4.1.12 | Utility-first CSS framework |

### Additional Libraries

| Library | Purpose |
|---------|---------|
| lucide-react | Icon components |
| react-dnd | Drag-and-drop functionality |
| react-dnd-html5-backend | HTML5 drag-and-drop backend |

### Browser APIs

- **IndexedDB**: Persistent local storage
- **Canvas API**: Thumbnail generation
- **WebGL**: Three.js rendering
- **File API**: File upload and processing
- **Intersection Observer**: Lazy loading
- **ResizeObserver**: Responsive layout

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser                               │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                    React App                          │  │
│  │  ┌─────────────────────────────────────────────────┐  │  │
│  │  │              App.tsx (Root)                     │  │  │
│  │  │  - State management                             │  │  │
│  │  │  - File handling                                │  │  │
│  │  │  - Gallery coordination                         │  │  │
│  │  └─────────────────────────────────────────────────┘  │  │
│  │                         │                              │  │
│  │           ┌─────────────┴─────────────┐               │  │
│  │           │                           │               │  │
│  │     ┌─────▼──────┐            ┌──────▼──────┐        │  │
│  │     │ VRViewer   │            │  FileMenu   │        │  │
│  │     │            │            │             │        │  │
│  │     │ Three.js   │            │  Gallery    │        │  │
│  │     │ 360° View  │            │  Management │        │  │
│  │     │ Annotations│            │             │        │  │
│  │     └────────────┘            └─────────────┘        │  │
│  │                                                         │  │
│  └───────────────────────────────────────────────────────┘  │
│                         │                                    │
│                         ▼                                    │
│  ┌───────────────────────────────────────────────────────┐  │
│  │               Storage Layer                           │  │
│  │                                                         │  │
│  │  ┌──────────────┐      ┌──────────────┐              │  │
│  │  │  IndexedDB   │      │  localStorage│              │  │
│  │  │              │      │              │              │  │
│  │  │ - Gallery    │      │ - UI State   │              │  │
│  │  │ - Files      │      │ - Preferences│              │  │
│  │  │ - Metadata   │      │              │              │  │
│  │  └──────────────┘      └──────────────┘              │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

## Component Structure

### Component Hierarchy

```
App (Root Component)
├── Header
│   ├── Burger Menu Button
│   ├── Title
│   ├── Upload Button
│   └── Gallery Menu Dropdown
│       └── Gallery Item List
├── VRViewer
│   ├── Three.js Scene
│   │   ├── Sphere (360° content)
│   │   ├── Camera
│   │   ├── Renderer
│   │   └── Annotations (3D markers/lines/polygons)
│   ├── Annotation Controls
│   │   ├── Toggle Button
│   │   ├── Dot Size Slider
│   │   └── Line Thickness Slider
│   ├── Navigation Arrows
│   └── Info Panel
├── FileMenu
│   ├── How-To Section
│   ├── Loaded Files Section
│   ├── Main Gallery Section
│   │   └── Gallery Items (grouped by Place)
│   └── Custom Galleries Section
│       └── Custom Gallery Items
├── SaveGalleryModal
└── Footer
```

### Key Components

#### **App.tsx**
**Responsibilities:**
- Global state management
- File upload handling
- Gallery coordination
- Navigation logic

**State:**
```typescript
- files: FileItem[]                  // Uploaded files
- galleryItems: FileItem[]           // User gallery
- staticGalleryItems: StaticGalleryItem[] // Pre-loaded gallery
- customGalleries: CustomGallery[]   // User-created galleries
- currentFile: FileItem | null       // Active file in viewer
- viewerHeight: number               // Resizable viewer height
- showGalleryMenu: boolean           // Burger menu visibility
```

#### **VRViewer.tsx**
**Responsibilities:**
- Three.js scene management
- 360° content rendering
- User interaction handling (drag, scroll, keyboard)
- Annotation system
- Physics simulation (inertia, damping)

**Key Features:**
- Inside-out sphere geometry for 360° viewing
- High-quality texture loading with CORS fallbacks
- Physics-based camera rotation with damping
- Three annotation modes (point, line, polygon)
- Horizon stabilization

#### **FileMenu.tsx**
**Responsibilities:**
- File list display
- Gallery management UI
- Metadata editing
- Drag-and-drop reordering
- Section collapsing/expanding

**Features:**
- Grouped by "Place" metadata
- Thumbnail previews
- Inline editing
- Bookmark functionality

## Data Flow

### File Upload Flow

```
User drops file
    │
    ▼
handleDrop() in App.tsx
    │
    ▼
handleFileUpload(file: File)
    │
    ├─→ fileToDataURL(file)           // Convert to data URL
    │       │
    │       └─→ Base64 encoded string
    │
    ├─→ generateThumbnail(file)       // Create thumbnail
    │       │
    │       └─→ Canvas → JPEG data URL
    │
    └─→ setFiles([...files, newFile]) // Update state
            │
            ▼
    FileMenu renders new item
```

### Gallery Save Flow

```
User clicks bookmark icon
    │
    ▼
handleSaveToGallery(file)
    │
    ├─→ Check if already in gallery
    │
    ├─→ Generate thumbnail (if needed)
    │
    └─→ setGalleryItems([...galleryItems, file])
            │
            ▼
    useEffect triggers
            │
            ▼
    saveGalleryToStorage(galleryItems)
            │
            ▼
    IndexedDB transaction
            │
            └─→ Data persisted
```

### Annotation Flow

```
User enters annotation mode
    │
    ▼
Left-click: Place marker
    │
    ├─→ getIntersectionPoint(clientX, clientY)
    │       │
    │       └─→ Raycaster → 3D point on sphere
    │
    └─→ Create Annotation object
            │
            └─→ onAnnotationsUpdate(annotations)
                    │
                    ▼
            Update currentFile.annotations
                    │
                    ▼
            VRViewer re-renders 3D markers

Right-click drag: Draw line
    │
    ├─→ Collect points while dragging
    │
    ├─→ Render temporary line preview
    │
    └─→ On mouse up:
            │
            ├─→ Check if line is closed
            │       │
            │       ├─→ Yes: Create polygon annotation
            │       └─→ No: Create line annotation
            │
            └─→ onAnnotationsUpdate(annotations)
```

## Storage Strategy

### IndexedDB Schema

**Database Name:** `vr-viewer-db`
**Version:** 3

**Object Stores:**

1. **`gallery`** - User's main gallery
   - Key: `id` (string)
   - Value: `FileItem`
   ```typescript
   interface FileItem {
     id: string;
     name: string;
     url: string;              // Data URL (base64)
     thumbnailUrl?: string;    // Data URL (base64)
     type: 'image' | 'video';
     metadata?: {...};
     annotations?: [...];
   }
   ```

2. **`custom-galleries`** - User-created galleries
   - Key: `id` (string)
   - Value: `CustomGallery`
   ```typescript
   interface CustomGallery {
     id: string;
     name: string;
     items: FileItem[];
     createdAt: number;
   }
   ```

3. **`static-gallery`** - Pre-loaded 76 images
   - Key: `id` (string)
   - Value: `StaticGalleryItem`
   ```typescript
   interface StaticGalleryItem {
     id: string;
     url: string;              // External URL
     name: string;
     thumbnailUrl?: string;
     metadata?: {...};
     _order?: number;          // Preserve order
   }
   ```

### Storage Patterns

**Initialization:**
```typescript
const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      // Create object stores
    };
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};
```

**Save Operation (Atomic):**
```typescript
const transaction = db.transaction([STORE_NAME], 'readwrite');
const store = transaction.objectStore(STORE_NAME);

store.clear();              // Clear existing
items.forEach(item => {
  store.add(item);          // Add all items
});

transaction.oncomplete = () => resolve();
```

**Order Preservation:**
```typescript
// Save with explicit order
items.forEach((item, index) => {
  store.add({ ...item, _order: index });
});

// Load and sort
items.sort((a, b) => (a._order || 0) - (b._order || 0));
```

## Three.js Integration

### Scene Setup

```typescript
// Scene
const scene = new THREE.Scene();

// Camera (perspective for 360° FOV control)
const camera = new THREE.PerspectiveCamera(
  75,                    // FOV
  width / height,        // Aspect ratio
  0.1,                   // Near clipping plane
  1000                   // Far clipping plane
);
camera.position.set(0, 0, 0.1); // Center of sphere

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.outputColorSpace = THREE.SRGBColorSpace;

// Sphere (inside-out for 360° viewing)
const geometry = new THREE.SphereGeometry(500, 120, 40);
geometry.scale(-1, 1, 1); // Flip inside out

const sphere = new THREE.Mesh(geometry, material);
scene.add(sphere);
```

### Texture Loading Strategy

**Multi-tier fallback system:**

1. **Direct TextureLoader** (fastest)
   ```typescript
   loader.load(url, onSuccess, undefined, onError);
   ```

2. **CDN Proxy** (CORS bypass)
   ```typescript
   const cdnUrl = `https://images.weserv.nl/?url=${url}`;
   ```

3. **CORS Proxies** (last resort)
   ```typescript
   const proxies = [
     'https://corsproxy.io/?',
     'https://api.codetabs.com/v1/proxy?quest='
   ];
   ```

4. **Error Texture** (fallback)
   ```typescript
   // Canvas-generated error message
   ```

### Physics Simulation

**Inertia & Damping:**
```typescript
// Update velocity from drag
velocityRef.current.x = deltaX * 0.005;
velocityRef.current.y = deltaY * 0.005;

// Apply damping when not dragging
const damping = 0.92;
velocityRef.current.x *= damping;
velocityRef.current.y *= damping;

// Apply velocity to rotation
targetRotationRef.current.y += velocityRef.current.x;
targetRotationRef.current.x += velocityRef.current.y;

// Smooth interpolation
const smoothing = 0.15;
camera.rotation.x += (targetRotationRef.current.x - camera.rotation.x) * smoothing;
```

**Horizon Stabilization:**
```typescript
const horizonStrength = isNearlyStill ? 0.02 : 0.005;
targetRotationRef.current.x *= (1 - horizonStrength); // Pull toward 0
```

### Annotation Rendering

**Point Markers:**
```typescript
const markerGroup = new THREE.Group();

// Inner dot
const innerDot = new THREE.Mesh(
  new THREE.SphereGeometry(dotSize, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xff4444, opacity: 0.9 })
);

// Outer ring (billboard)
const outerRing = new THREE.Mesh(
  new THREE.RingGeometry(innerRadius, outerRadius, 32),
  new THREE.MeshBasicMaterial({ color: 0xff4444, opacity: 0.7, side: THREE.DoubleSide })
);
outerRing.lookAt(0, 0, 0); // Face camera

markerGroup.add(innerDot, outerRing);
markerGroup.position.set(x, y, z);
```

**Lines:**
```typescript
const points = annotation.points.map(p => new THREE.Vector3(p.x, p.y, p.z));
const geometry = new THREE.BufferGeometry().setFromPoints(points);
const material = new THREE.LineBasicMaterial({ color: 0x4444ff });
const line = new THREE.Line(geometry, material);
```

**Polygons:**
```typescript
// Triangulate from center point
const vertices = [];
for (let i = 0; i < points.length - 1; i++) {
  vertices.push(center.x, center.y, center.z);
  vertices.push(points[i].x, points[i].y, points[i].z);
  vertices.push(points[i + 1].x, points[i + 1].y, points[i + 1].z);
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
const mesh = new THREE.Mesh(geometry, material);
```

## Performance Considerations

### Optimization Strategies

1. **Lazy Loading**
   - Images load only when visible (Intersection Observer)
   - Thumbnails loaded before full images

2. **Memoization**
   - useCallback for event handlers
   - useMemo for expensive computations

3. **Three.js Optimizations**
   - Single Three.js instance (dedupe)
   - Manual chunking in build
   - RequestAnimationFrame for smooth rendering
   - Geometry reuse where possible

4. **Storage Optimizations**
   - Thumbnails for quick preview (800x800, 95% quality)
   - Indexed queries with IndexedDB
   - Batch operations in transactions

5. **Build Optimizations**
   - Code splitting
   - Tree shaking
   - ESBuild minification
   - No source maps in production

### Performance Metrics

**Target Metrics:**
- First Contentful Paint: < 1.5s
- Time to Interactive: < 3.5s
- Frame Rate: 60 FPS (constant)
- Bundle Size: < 500KB (gzipped)

## Security Considerations

### Content Security

1. **No Server Dependencies**
   - All data stored locally
   - No API keys or credentials
   - No user authentication required

2. **CORS Handling**
   - Multiple fallback strategies
   - Explicit CORS configuration
   - No sensitive data in requests

3. **Input Validation**
   - File type checking
   - Size limits (browser-imposed)
   - Sanitized filenames

4. **XSS Protection**
   - React's built-in XSS protection
   - No dangerouslySetInnerHTML usage
   - TypeScript type safety

### Privacy

- **No Tracking**: No analytics or tracking scripts
- **Local Storage Only**: Data never leaves the browser
- **No Cookies**: No cookie usage
- **No Network Requests**: Except for external image loading (user-initiated)

---

## Future Architecture Considerations

### Scalability

- **Service Worker**: Offline functionality
- **Web Workers**: Thumbnail generation off main thread
- **WebAssembly**: Image processing acceleration
- **Streaming**: Large file support

### Extensibility

- **Plugin System**: Custom annotation types
- **Theme System**: User-customizable themes
- **Export Formats**: Multiple annotation export formats
- **Import Sources**: Cloud storage integration

---

**Last Updated**: 2026-02-23
**Version**: 1.0.0
