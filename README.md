# Procedural Architecture 360° Viewer

A sophisticated web application for viewing and annotating 360° panoramic images and videos, featuring Three.js-powered immersive rendering, physics-based navigation, and comprehensive gallery management.

![Procedural Architecture 360° Viewer](https://img.shields.io/badge/React-18.3.1-blue) ![Three.js](https://img.shields.io/badge/Three.js-0.182.0-black) ![TypeScript](https://img.shields.io/badge/TypeScript-5.6.0-blue)

## 🌟 Features

### Core Viewer Capabilities
- **360° Image & Video Playback** - Immersive equirectangular content viewing
- **Physics-Based Navigation** - Drag with inertia damping and horizon stabilization
- **Multiple Control Methods** - Mouse drag, scroll zoom, keyboard (Arrow keys/WASD)
- **Advanced Annotation System** - Three modes: point markers, line drawing, and filled polygons

### Gallery Management
- **Static Gallery** - Pre-loaded with 76 curated architectural images from Procedures Journal
- **Custom Galleries** - Create and save multiple galleries with drag-and-drop organization
- **Metadata Support** - Name, place, date, author, geolocation tracking
- **Persistent Storage** - IndexedDB-powered local storage (no server required)

### UI/UX Features
- **Drag & Drop Upload** - Multi-file support for images and videos
- **Thumbnail Generation** - Automatic high-quality thumbnails
- **Resizable Panels** - Adjustable viewer and menu heights
- **Gallery Navigation** - Always-visible arrows for sequential browsing
- **Burger Menu** - Slide-out navigation with thumbnail preview

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ and pnpm (recommended) or npm

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/procedural-architecture-360-viewer.git
cd procedural-architecture-360-viewer

# Install dependencies
pnpm install
# or
npm install

# Start development server
pnpm dev
# or
npm run dev
```

The application will be available at `http://localhost:5173`

### Building for Production

```bash
pnpm build
# or
npm run build

# Preview production build
pnpm preview
# or
npm run preview
```

## 📁 Project Structure

```
src/
├── app/
│   ├── App.tsx                      # Main application component
│   ├── components/
│   │   ├── VRViewer.tsx             # Three.js 360° viewer with annotation system
│   │   ├── FileMenu.tsx             # File and gallery management interface
│   │   ├── SaveGalleryModal.tsx     # Gallery save dialog
│   │   ├── DraggableGalleryItem.tsx # Drag-and-drop gallery items
│   │   └── LazyImage.tsx            # Lazy-loading image component
│   ├── data/
│   │   └── staticGalleryData.ts     # 76 predefined gallery images
│   └── utils/
│       ├── galleryStorage.ts        # IndexedDB operations
│       ├── thumbnailGenerator.ts    # Thumbnail generation utilities
│       └── imageUtils.ts            # Image processing helpers
├── styles/
│   ├── index.css                    # Main CSS entry point
│   ├── fonts.css                    # Google Fonts import
│   ├── tailwind.css                 # Tailwind CSS v4 configuration
│   └── theme.css                    # Theme variables and base styles
└── main.tsx                         # React entry point
```

## 🎮 Usage Guide

### Basic Controls
- **🖱️ Mouse Drag** - Rotate 360° view (with physics-based momentum)
- **🔍 Scroll** - Zoom in/out (FOV adjustment)
- **⌨️ Arrow Keys / WASD** - Precise keyboard navigation
- **🔄 Reset Button** - Return to initial view position

### Annotation Mode
1. Click the **"Annotate"** button (top-right)
2. **Left-click** - Place point markers (red dots)
3. **Right-click & drag** - Draw lines (blue) or polygons (green, auto-detects closed shapes)
4. Adjust **dot size** and **line thickness** with sliders
5. Click **"Save annotations"** to persist to gallery

### Gallery Management
- **Upload Files** - Click "Upload File" or drag & drop onto viewer
- **Save to Gallery** - Click bookmark icon next to loaded files
- **Create Custom Gallery** - Add items, then click "Save Gallery As..."
- **Navigate Gallery** - Use burger menu (☰) or navigation arrows on viewer
- **Edit Metadata** - Click Info (ℹ️) button on any gallery item

### File Support
- **Images**: JPG, JPEG, PNG (360° equirectangular format)
- **Videos**: MP4, MOV (360° equirectangular format)

## 🛠️ Technology Stack

### Frontend
- **React 18.3.1** - UI framework
- **TypeScript 5.6.0** - Type-safe JavaScript
- **Three.js 0.182.0** - 3D graphics and 360° rendering
- **Tailwind CSS v4** - Utility-first CSS framework

### Build Tools
- **Vite 6.3.5** - Fast build tool and dev server
- **@vitejs/plugin-react** - React Fast Refresh support

### Additional Libraries
- **lucide-react** - Beautiful icon set
- **react-dnd** - Drag-and-drop functionality
- **IndexedDB** - Client-side persistent storage (native browser API)

## 🎨 Design Features

### Visual Design
- **Saira Stencil One** - Classic 1990s stencil font for branding
- **Color Scheme**:
  - Emerald Green (`#10B981`) - Upload buttons
  - Bright Cyan (`#06B6D4`) - Edit/info buttons
  - Bright Pink (`#EC4899`) - Remove/delete buttons
- **Responsive Layout** - Adapts to different screen sizes

### Physics & Interaction
- **Inertia Damping** - Smooth deceleration after drag (92% damping factor)
- **Horizon Stabilization** - Gentle pull toward horizontal view
- **Resistance Physics** - 70% resistance for more controlled movement
- **Seamless Texture Wrapping** - No visible seams in 360° images

## 📦 Data Storage

All data is stored locally in your browser using IndexedDB:
- **User Files** - Uploaded images/videos with annotations
- **Gallery Items** - Bookmarked items with metadata
- **Custom Galleries** - User-created gallery collections
- **Static Gallery** - 76 predefined images with complete metadata

**No server required** - Everything runs entirely client-side!

## 🏗️ Architecture Highlights

### Component Architecture
- **Modular Design** - Separation of concerns (viewer, menu, storage)
- **Props-based Communication** - Clear data flow between components
- **Custom Hooks** - Reusable logic (resize handlers, storage operations)
- **TypeScript Interfaces** - Type-safe data structures

### Performance Optimizations
- **Lazy Loading** - Images load only when visible
- **Thumbnail Generation** - Optimized preview images (800x800, 95% quality)
- **Three.js Dedupe** - Single Three.js instance to prevent conflicts
- **Manual Chunking** - Separate Three.js bundle for better caching

### Storage Strategy
- **IndexedDB** - Native browser database for large data (images as data URLs)
- **Order Preservation** - Custom `_order` field maintains gallery sequence
- **Atomic Operations** - Transaction-based updates for data integrity

## 🌐 Static Gallery

The application includes 76 pre-loaded architectural images organized by location:
- **MITAKA** (8 images) - Tokyo, Japan
- **YORO** (38 images) - Gifu Prefecture, Japan
- **NAGI** (22 images) - Okayama Prefecture, Japan
- **OSAKA** (7 images) - Osaka, Japan

All images sourced from [Procedures Journal](https://proceduresjournal.com) with complete metadata including geolocation coordinates, dates, and credits.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 👤 Author

**Alan Prohm, Coordinologist**

## 🙏 Acknowledgments

- **Procedures Journal** - For providing the static gallery images
- **Three.js Community** - For the amazing 3D graphics library
- **React Team** - For the robust UI framework

## 📞 Support

For issues, questions, or suggestions, please open an issue on GitHub.

---

**Built with ❤️ for architectural visualization and immersive media exploration**
