# Repository File Structure

This document provides a complete overview of all files in the repository and their purposes.

## Root Directory

```
procedural-architecture-360-viewer/
├── .gitignore                   # Git ignore rules
├── ARCHITECTURE.md              # Architecture documentation
├── CONTRIBUTING.md              # Contribution guidelines
├── LICENSE                      # MIT License
├── README.md                    # Project overview and features
├── SETUP.md                     # Installation and setup guide
├── index.html                   # HTML entry point
├── package.json                 # Dependencies and scripts
├── postcss.config.mjs           # PostCSS configuration
├── tsconfig.json                # TypeScript configuration
├── tsconfig.node.json           # TypeScript config for Node files
└── vite.config.ts               # Vite bundler configuration
```

## Source Code (`/src`)

### Entry Point
```
src/
├── main.tsx                     # React application entry point
```

### Application (`/src/app`)

#### Main Component
```
src/app/
└── App.tsx                      # Root application component (1093 lines)
                                 # - State management
                                 # - File handling
                                 # - Gallery coordination
                                 # - Navigation logic
```

#### Components (`/src/app/components`)
```
src/app/components/
├── VRViewer.tsx                 # Three.js 360° viewer (1071 lines)
│                                # - 3D scene management
│                                # - Camera controls
│                                # - Annotation system
│                                # - Physics simulation
│
├── FileMenu.tsx                 # Gallery management interface (~800 lines)
│                                # - File list display
│                                # - Gallery sections
│                                # - Metadata editing
│                                # - Drag-drop reordering
│
├── SaveGalleryModal.tsx         # Gallery save dialog (~70 lines)
│                                # - Gallery name input
│                                # - Save confirmation
│
├── DraggableGalleryItem.tsx     # Drag-drop wrapper (~30 lines)
│                                # - react-dnd integration
│
└── LazyImage.tsx                # Lazy loading images (~50 lines)
                                 # - Intersection Observer
                                 # - Progressive loading
```

#### Data (`/src/app/data`)
```
src/app/data/
└── staticGalleryData.ts         # 76 predefined images (~700 lines)
                                 # - MITAKA: 8 images
                                 # - YORO: 38 images
                                 # - NAGI: 22 images
                                 # - OSAKA: 7 images
                                 # - Complete metadata for each
```

#### Utilities (`/src/app/utils`)
```
src/app/utils/
├── galleryStorage.ts            # IndexedDB operations (~330 lines)
│                                # - Database initialization
│                                # - CRUD operations
│                                # - Order preservation
│
├── thumbnailGenerator.ts        # Thumbnail from URL (~60 lines)
│                                # - Canvas-based generation
│                                # - Quality optimization
│
└── imageUtils.ts                # Image processing (~60 lines)
                                 # - File to data URL
                                 # - Thumbnail from File
```

### Styles (`/src/styles`)
```
src/styles/
├── index.css                    # Main CSS entry point
│                                # - Imports all other CSS
│
├── fonts.css                    # Google Fonts import
│                                # - Saira Stencil One
│
├── tailwind.css                 # Tailwind CSS v4 configuration
│                                # - @import directives
│                                # - Source path configuration
│
└── theme.css                    # Theme variables and base styles
                                 # - CSS custom properties
                                 # - Light/dark mode
                                 # - Base element styles
                                 # - Scrollbar customization
```

### Shared Utilities (`/src/utils`)
```
src/utils/
└── generateThumbnails.ts        # Thumbnail utilities (~60 lines)
                                 # - URL-based thumbnails
                                 # - Canvas processing
```

## Configuration Files

### TypeScript
- **`tsconfig.json`**: Main TypeScript configuration
  - Target: ES2020
  - Module: ESNext
  - Strict mode enabled
  - Path alias: `@` → `./src`

- **`tsconfig.node.json`**: Node-specific TypeScript config
  - For vite.config.ts and other Node files

### Build Tool
- **`vite.config.ts`**: Vite configuration
  - React plugin
  - Tailwind plugin
  - Path aliases
  - Three.js dedupe
  - Build optimizations
  - Code splitting

### CSS
- **`postcss.config.mjs`**: PostCSS configuration (minimal, handled by Tailwind)

### Package Manager
- **`package.json`**: Project dependencies and scripts
  - `dev`: Start development server
  - `build`: Build for production
  - `preview`: Preview production build
  - `lint`: TypeScript type checking

## Documentation Files

### User Documentation
- **`README.md`**: Project overview
  - Features list
  - Getting started
  - Usage guide
  - Technology stack
  - Credits

- **`SETUP.md`**: Installation guide
  - Prerequisites
  - Step-by-step installation
  - Development tips
  - Troubleshooting
  - Deployment options

### Developer Documentation
- **`ARCHITECTURE.md`**: Technical architecture
  - System design
  - Component structure
  - Data flow
  - Storage strategy
  - Three.js integration
  - Performance considerations

- **`CONTRIBUTING.md`**: Contribution guidelines
  - Code of conduct
  - Development workflow
  - Coding standards
  - Pull request process
  - Bug reporting

### Legal
- **`LICENSE`**: MIT License
  - Copyright notice
  - Permission grants
  - Disclaimer

## Generated Files (Not in Repository)

These files are generated during development or build:

```
node_modules/                    # Dependencies (from pnpm/npm install)
dist/                           # Production build (from pnpm build)
.pnpm-store/                    # pnpm package cache
*.log                           # Log files
.DS_Store                       # macOS system files
```

## File Statistics

### Total Files in Repository: ~25-30 files

**Source Code:**
- TypeScript/React: ~15 files (~4,500+ lines)
- CSS: 4 files (~800 lines)
- Configuration: 6 files (~200 lines)

**Documentation:**
- Markdown: 5 files (~2,500 lines)

**Configuration:**
- Package manager: 1 file (package.json)
- TypeScript: 2 files (tsconfig.*)
- Build tool: 2 files (vite.config, postcss.config)

### Code Breakdown by Component

| Component | Lines of Code | Description |
|-----------|--------------|-------------|
| App.tsx | ~1,093 | Main application logic |
| VRViewer.tsx | ~1,071 | Three.js 360° viewer |
| FileMenu.tsx | ~800 | Gallery management |
| staticGalleryData.ts | ~700 | Pre-loaded images |
| galleryStorage.ts | ~330 | IndexedDB operations |
| Other components | ~300 | Modals, utilities, etc. |
| **Total** | **~4,300+** | **Application code** |

### External Dependencies

**Production Dependencies: 6**
- react, react-dom
- three
- lucide-react
- react-dnd, react-dnd-html5-backend

**Development Dependencies: 7**
- @types/* (TypeScript definitions)
- @vitejs/plugin-react
- @tailwindcss/vite, tailwindcss
- typescript
- vite

## File Naming Conventions

- **Components**: PascalCase + `.tsx` (e.g., `VRViewer.tsx`)
- **Utilities**: camelCase + `.ts` (e.g., `galleryStorage.ts`)
- **Data**: camelCase + `.ts` (e.g., `staticGalleryData.ts`)
- **Styles**: kebab-case + `.css` (e.g., `index.css`)
- **Config**: kebab-case or camelCase (e.g., `vite.config.ts`)
- **Docs**: UPPERCASE + `.md` (e.g., `README.md`)

## Import Paths

The project uses path aliases for cleaner imports:

```typescript
// Alias @ points to /src
import { Component } from '@/app/components/Component';
import { utility } from '@/app/utils/utility';
import { data } from '@/app/data/data';

// Relative imports for same directory or nearby files
import { helper } from './helper';
import { sibling } from '../sibling';
```

## Asset Loading

The project uses special import schemes for assets:

```typescript
// Figma assets (if using Figma integration)
import backgroundImage from 'figma:asset/[hash].png';

// Standard imports
import logo from './assets/logo.svg';
```

---

**Repository Size Estimate:**
- Source code: ~4,500 lines
- Documentation: ~2,500 lines
- Configuration: ~200 lines
- **Total: ~7,200 lines**

**Build Output Size:**
- Uncompressed: ~800 KB
- Gzipped: ~250 KB
- Three.js chunk: ~600 KB (separate)

**Development Dependencies Size:**
- node_modules: ~300 MB (typical)
- With pnpm: ~150 MB (deduplicated)

---

This file structure provides a complete, production-ready React + TypeScript application with comprehensive documentation and tooling.
