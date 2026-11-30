import { useState, useEffect, useRef, useCallback } from 'react';
import { Upload, Trash2, X, Menu } from 'lucide-react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { VRViewer } from './components/VRViewer';
import { FileMenu } from './components/FileMenu';
import { SaveGalleryModal } from './components/SaveGalleryModal';
import {
  saveGalleryToStorage,
  loadGalleryFromStorage,
  loadCustomGalleriesFromStorage,
  saveCustomGalleryToStorage,
  removeCustomGalleryFromStorage,
  saveStaticGalleryToStorage,
  loadStaticGalleryFromStorage,
  type CustomGallery,
  type StaticGalleryItem
} from './utils/galleryStorage';
import { generateThumbnail as generateThumbnailFromUrl } from './utils/thumbnailGenerator';
import { generateThumbnail, fileToDataURL } from './utils/imageUtils';
import { STATIC_GALLERY_DATA, sortByPlace } from '@/app/data/staticGalleryData';
import { SITE_TITLES } from '@/app/data/siteTitles';

const backgroundImage = 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_162039_00_181.jpg'; // YORO #31 — default splash image

const DEFAULT_FILE = {
  id: 'static-039',
  name: 'YORO #31',
  url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_162039_00_181.jpg',
  thumbnailUrl: 'https://atg2025.neocities.org/ProceduralArchitecture/A+G360s_Thumbs_for_Viewer/Screenshot%202026-03-19%20at%2010.20.24.png',
  type: 'image' as const,
  metadata: { place: 'YORO', date: '2024-10-17' },
  annotations: [] as [],
};

const MODEL_EXTS = new Set(['bvh','fbx','glb','gltf','obj','ply','sog','splat','spz','stl']);
const ACCEPT_ALL = `image/*,video/*,.bvh,.fbx,.glb,.gltf,.obj,.ply,.sog,.splat,.spz,.stl`;

function detectFileType(name: string, mimeType?: string): 'image' | 'video' | 'model' {
  if (mimeType?.startsWith('video/')) return 'video';
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (MODEL_EXTS.has(ext)) return 'model';
  if (mimeType?.startsWith('image/')) return 'image';
  return 'image';
}

interface FileItem {
  id: string;
  name: string;
  url: string;
  thumbnailUrl?: string;
  type: 'image' | 'video' | 'model';
  metadata?: {
    name?: string;
    place?: string;
    date?: string;
    author?: string;
  };
  annotations?: Array<{
    id: string;
    type: 'point' | 'line' | 'polygon';
    x?: number;
    y?: number;
    z?: number;
    points?: Array<{ x: number; y: number; z: number }>;
  }>;
}

export default function App() {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [galleryItems, setGalleryItems] = useState<FileItem[]>([]);
  const [isGalleryLoaded, setIsGalleryLoaded] = useState(false);
  const [customGalleries, setCustomGalleries] = useState<CustomGallery[]>([]);
  const [isCustomGalleriesLoaded, setIsCustomGalleriesLoaded] = useState(false);
  const [currentFile, setCurrentFile] = useState<FileItem | null>(DEFAULT_FILE);
  const [isDragging, setIsDragging] = useState(false);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [viewerHeight, setViewerHeight] = useState(60); // Percentage of viewport
  const [isResizing, setIsResizing] = useState(false);
  const [showSaveGalleryModal, setShowSaveGalleryModal] = useState(false);
  const [mainGalleryName, setMainGalleryName] = useState<string>('Main Gallery');
  const [staticGalleryItems, setStaticGalleryItems] = useState<StaticGalleryItem[]>([]);
  const [showGalleryMenu, setShowGalleryMenu] = useState(false);
  const [galleryMenuHeight, setGalleryMenuHeight] = useState(500); // Height in pixels
  const [isResizingGalleryMenu, setIsResizingGalleryMenu] = useState(false);
  const [currentGalleryIndex, setCurrentGalleryIndex] = useState(0);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(false);
  const [isScreensaverMode, setIsScreensaverMode] = useState(false);
  const [screensaverEnabled, setScreensaverEnabled] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const galleryMenuScrollRef = useRef<HTMLDivElement>(null);
  const galleryItemRefs = useRef<{ [key: string]: HTMLButtonElement | null }>({});
  // Screensaver refs — all mutable state kept in refs to avoid stale closures
  const screensaverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const screensaverAdvanceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isScreensaverModeRef = useRef(false);
  const screensaverEnabledRef = useRef(true);
  const viewerVisibleRef = useRef(true);
  const staticGalleryItemsRef = useRef<StaticGalleryItem[]>([]);
  const currentGalleryIndexRef = useRef(0);

  // Load gallery items from IndexedDB on initial mount
  useEffect(() => {
    const loadGallery = async () => {
      try {
        // Clear the gallery to start fresh
        await saveGalleryToStorage([]);
        setGalleryItems([]);
      } catch (error) {
        console.error('Failed to load gallery:', error);
      } finally {
        setIsGalleryLoaded(true);
      }
    };
    loadGallery();
  }, []);

  // Load static gallery items from IndexedDB on initial mount
  useEffect(() => {
    const loadStaticGallery = async () => {
      try {
        // Force clear and reinitialize with fresh data
        console.log('Clearing existing static gallery and initializing with new data...');
        const sortedData = sortByPlace(STATIC_GALLERY_DATA);
        await saveStaticGalleryToStorage(sortedData);
        setStaticGalleryItems(sortedData);
        // Keep gallery index in sync with the default file
        const defaultIdx = sortedData.findIndex(item => item.id === DEFAULT_FILE.id);
        if (defaultIdx >= 0) setCurrentGalleryIndex(defaultIdx);
        console.log(`✅ Initialized static gallery with ${sortedData.length} items`);
      } catch (error) {
        console.error('Failed to load static gallery:', error);
      }
    };
    loadStaticGallery();
  }, []);

  // Load custom galleries from IndexedDB on initial mount
  useEffect(() => {
    const loadCustomGalleries = async () => {
      try {
        const galleries = await loadCustomGalleriesFromStorage();
        setCustomGalleries(galleries);
      } catch (error) {
        console.error('Failed to load custom galleries:', error);
      } finally {
        setIsCustomGalleriesLoaded(true);
      }
    };
    loadCustomGalleries();
  }, []);

  // Keep screensaver refs in sync
  useEffect(() => { isScreensaverModeRef.current = isScreensaverMode; }, [isScreensaverMode]);
  useEffect(() => { screensaverEnabledRef.current = screensaverEnabled; }, [screensaverEnabled]);
  useEffect(() => { staticGalleryItemsRef.current = staticGalleryItems; }, [staticGalleryItems]);
  useEffect(() => { currentGalleryIndexRef.current = currentGalleryIndex; }, [currentGalleryIndex]);

  // Pause screensaver when the viewer is scrolled off-screen; resume when it returns
  useEffect(() => {
    const el = viewerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const wasVisible = viewerVisibleRef.current;
        viewerVisibleRef.current = entry.isIntersecting;

        if (!entry.isIntersecting && isScreensaverModeRef.current) {
          // Viewer left viewport — stop everything immediately
          setIsScreensaverMode(false);
          if (screensaverAdvanceTimerRef.current) {
            clearInterval(screensaverAdvanceTimerRef.current);
            screensaverAdvanceTimerRef.current = null;
          }
          if (screensaverTimerRef.current) {
            clearTimeout(screensaverTimerRef.current);
            screensaverTimerRef.current = null;
          }
        } else if (entry.isIntersecting && !wasVisible && screensaverEnabledRef.current) {
          // Viewer scrolled back into view — restart the idle countdown from scratch
          if (screensaverTimerRef.current) clearTimeout(screensaverTimerRef.current);
          screensaverTimerRef.current = setTimeout(() => {
            if (!viewerVisibleRef.current || !screensaverEnabledRef.current) return;
            const items = staticGalleryItemsRef.current;
            if (items.length === 0) return;
            setIsScreensaverMode(true);
            screensaverAdvanceTimerRef.current = setInterval(() => {
              const its = staticGalleryItemsRef.current;
              if (its.length === 0) return;
              let nextIdx = currentGalleryIndexRef.current;
              if (its.length > 1) {
                do { nextIdx = Math.floor(Math.random() * its.length); }
                while (nextIdx === currentGalleryIndexRef.current);
              }
              const nextItem = its[nextIdx];
              setCurrentFile({
                id: nextItem.id, name: nextItem.name, url: nextItem.url,
                thumbnailUrl: nextItem.thumbnailUrl,
                type: (nextItem.type as 'image' | 'video' | 'model') || 'image',
                metadata: nextItem.metadata, annotations: [],
              });
              setCurrentGalleryIndex(nextIdx);
            }, 45000);
          }, 7000);
        }
      },
      { threshold: 0.1 }, // fires when viewer drops below 10% visible
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []); // stable — only reads refs

  // Load main gallery name from localStorage on initial mount
  useEffect(() => {
    try {
      const savedName = localStorage.getItem('mainGalleryName');
      if (savedName) {
        setMainGalleryName(savedName);
      }
    } catch (error) {
      console.error('Failed to load main gallery name:', error);
    }
  }, []);

  // Save gallery items to IndexedDB whenever they change (but only after initial load)
  useEffect(() => {
    if (isGalleryLoaded) {
      saveGalleryToStorage(galleryItems).catch((error) => {
        console.error('Failed to save gallery:', error);
        alert('Failed to save gallery. Storage may be full or unavailable.');
      });
    }
  }, [galleryItems, isGalleryLoaded]);

  // Screensaver: reset idle timer, auto-advance gallery, cinematic 360° pan
  const resetScreensaverTimer = useCallback(() => {
    if (screensaverTimerRef.current) clearTimeout(screensaverTimerRef.current);
    // Always wake if currently in screensaver
    if (isScreensaverModeRef.current) {
      setIsScreensaverMode(false);
      if (screensaverAdvanceTimerRef.current) {
        clearInterval(screensaverAdvanceTimerRef.current);
        screensaverAdvanceTimerRef.current = null;
      }
    }
    // Don't schedule if screensaver is disabled or viewer is scrolled off-screen
    if (!screensaverEnabledRef.current) return;
    if (!viewerVisibleRef.current) return;
    // Start new idle countdown — 7 seconds
    screensaverTimerRef.current = setTimeout(() => {
      if (staticGalleryItemsRef.current.length === 0) return;
      setIsScreensaverMode(true);
      // Auto-advance to a random gallery item every 30 s
      screensaverAdvanceTimerRef.current = setInterval(() => {
        const items = staticGalleryItemsRef.current;
        if (items.length === 0) return;
        // Pick a random index different from the current one
        let nextIdx = currentGalleryIndexRef.current;
        if (items.length > 1) {
          do {
            nextIdx = Math.floor(Math.random() * items.length);
          } while (nextIdx === currentGalleryIndexRef.current);
        }
        const nextItem = items[nextIdx];
        setCurrentFile({
          id: nextItem.id,
          name: nextItem.name,
          url: nextItem.url,
          thumbnailUrl: nextItem.thumbnailUrl,
          type: (nextItem.type as 'image' | 'video' | 'model') || 'image',
          metadata: nextItem.metadata,
          annotations: [],
        });
        setCurrentGalleryIndex(nextIdx);
      }, 45000);
    }, 7000);
  }, []); // stable — only reads refs, calls stable setters

  const handleScreensaverDisable = useCallback(() => {
    screensaverEnabledRef.current = false;
    setScreensaverEnabled(false);
    // Stop any running timers and wake immediately
    if (screensaverTimerRef.current) clearTimeout(screensaverTimerRef.current);
    if (screensaverAdvanceTimerRef.current) { clearInterval(screensaverAdvanceTimerRef.current); screensaverAdvanceTimerRef.current = null; }
    setIsScreensaverMode(false);
  }, []);

  const handleScreensaverEnable = useCallback(() => {
    screensaverEnabledRef.current = true;
    setScreensaverEnabled(true);
    resetScreensaverTimer(); // start the 7-second idle countdown immediately
  }, [resetScreensaverTimer]);

  // Attach global activity listeners and start initial idle timer
  useEffect(() => {
    window.addEventListener('mousemove', resetScreensaverTimer);
    window.addEventListener('mousedown', resetScreensaverTimer);
    window.addEventListener('keydown', resetScreensaverTimer);
    window.addEventListener('touchstart', resetScreensaverTimer);
    resetScreensaverTimer(); // kick off the first countdown
    return () => {
      window.removeEventListener('mousemove', resetScreensaverTimer);
      window.removeEventListener('mousedown', resetScreensaverTimer);
      window.removeEventListener('keydown', resetScreensaverTimer);
      window.removeEventListener('touchstart', resetScreensaverTimer);
      if (screensaverTimerRef.current) clearTimeout(screensaverTimerRef.current);
      if (screensaverAdvanceTimerRef.current) clearInterval(screensaverAdvanceTimerRef.current);
    };
  }, [resetScreensaverTimer]);

  const handleFileUpload = async (file: File) => {
    const type = detectFileType(file.name, file.type);

    try {
      if (type === 'model') {
        // Use object URL for 3D files — DataURL encoding adds 33% overhead for large meshes
        const url = URL.createObjectURL(file);
        const newFile: FileItem = {
          id: `${Date.now()}-${Math.random()}`,
          name: file.name,
          url,
          type: 'model',
        };
        setFiles((prev) => [...prev, newFile]);
        setCurrentFile(newFile);
        return;
      }

      const fileUrl = await fileToDataURL(file);
      let thumbnailUrl: string | undefined;
      if (type === 'image') {
        thumbnailUrl = await generateThumbnail(file, 800, 800, 0.95);
      }

      const newFile: FileItem = {
        id: `${Date.now()}-${Math.random()}`,
        name: file.name,
        url: fileUrl,
        thumbnailUrl,
        type,
      };

      setFiles((prev) => [...prev, newFile]);
      setCurrentFile(newFile);
    } catch (error) {
      console.error('Failed to process file:', error);
      alert('Failed to process file. Please try again.');
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const droppedFiles = Array.from(e.dataTransfer.files);
    if (droppedFiles.length > 0) {
      // Handle multiple files
      droppedFiles.forEach(file => handleFileUpload(file));
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (selectedFiles && selectedFiles.length > 0) {
      // Handle multiple files
      Array.from(selectedFiles).forEach(file => handleFileUpload(file));
    }
  };

  const handleFileRemove = (id: string) => {
    setFiles(files.filter((f) => f.id !== id));
    if (currentFile?.id === id) {
      setCurrentFile(null);
    }
  };

  const handleClearAllFiles = () => {
    if (files.length === 0) return;
    const confirmed = window.confirm(`Clear all ${files.length} loaded file${files.length > 1 ? 's' : ''}?`);
    if (confirmed) {
      setFiles([]);
      setCurrentFile(null);
    }
  };

  const handleFileRename = (id: string, newName: string) => {
    setFiles(files.map((f) => (f.id === id ? { ...f, name: newName } : f)));
    if (currentFile?.id === id) {
      setCurrentFile({ ...currentFile, name: newName });
    }
  };

  const handleSaveToGallery = async (file: FileItem) => {
    // Check if item already exists in gallery
    if (!galleryItems.find((item) => item.id === file.id)) {
      // Generate thumbnail if it doesn't exist
      let fileWithThumbnail = file;
      if (!file.thumbnailUrl && file.type === 'image') {
        try {
          const thumbnail = await generateThumbnailFromUrl(file.url);
          fileWithThumbnail = { ...file, thumbnailUrl: thumbnail };
        } catch (error) {
          // Silently skip thumbnail generation - will use original image
        }
      }
      setGalleryItems((prev) => [...prev, fileWithThumbnail]);
    }
  };

  const handleGalleryItemRemove = (id: string) => {
    const confirmed = window.confirm('Remove this item from the gallery?');
    if (confirmed) {
      setGalleryItems(galleryItems.filter((item) => item.id !== id));
    }
  };

  const handleGalleryItemUpdateMetadata = (id: string, metadata: { name?: string; place?: string; date?: string; author?: string }) => {
    setGalleryItems(galleryItems.map((item) => 
      item.id === id ? { ...item, name: metadata.name || item.name, metadata } : item
    ));
    // Also update in files if it exists there
    setFiles(files.map((f) => 
      f.id === id ? { ...f, name: metadata.name || f.name, metadata } : f
    ));
    // Update current file if it's the same
    if (currentFile?.id === id) {
      setCurrentFile({ ...currentFile, name: metadata.name || currentFile.name, metadata });
    }
  };

  const handleClearViewer = () => {
    setCurrentFile(null);
  };

  const handleFileSelect = (file: FileItem) => {
    console.log('handleFileSelect called with:', file.name, 'URL:', file.url, 'Type:', file.type);
    setCurrentFile(file);

    // Scroll to viewer after a short delay
    setTimeout(() => {
      if (viewerRef.current) {
        viewerRef.current.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }
    }, 600);
  };

  const handleAnnotationsUpdate = (annotations: Array<{ id: string; x: number; y: number; z: number }>) => {
    if (currentFile) {
      const updatedFile = { ...currentFile, annotations };
      setCurrentFile(updatedFile);
      
      // Update in files list
      setFiles(files.map((f) => (f.id === currentFile.id ? updatedFile : f)));
      
      // Note: Annotations are NOT auto-saved to gallery anymore
      // User must click "Save annotations" button
    }
  };

  const handleSaveAnnotations = () => {
    if (!currentFile || !currentFile.annotations || currentFile.annotations.length === 0) {
      alert('No annotations to save');
      return;
    }

    // Check if item exists in gallery
    const existsInGallery = galleryItems.find((item) => item.id === currentFile.id);
    
    if (!existsInGallery) {
      // Add to gallery with annotations
      setGalleryItems((prev) => [...prev, currentFile]);
      alert('Item and annotations saved to gallery!');
    } else {
      // Update existing gallery item with new annotations
      setGalleryItems(galleryItems.map((item) => 
        item.id === currentFile.id ? currentFile : item
      ));
      alert('Annotations saved to gallery!');
    }
  };

  const handleRemoveAnnotations = () => {
    if (!currentFile || !currentFile.annotations || currentFile.annotations.length === 0) {
      return;
    }

    const confirmed = window.confirm(`Remove all ${currentFile.annotations.length} annotation${currentFile.annotations.length > 1 ? 's' : ''}?`);
    if (confirmed) {
      const updatedFile = { ...currentFile, annotations: [] };
      setCurrentFile(updatedFile);
      
      // Update in files list
      setFiles(files.map((f) => (f.id === currentFile.id ? updatedFile : f)));
      
      // Update in gallery if it exists there
      setGalleryItems(galleryItems.map((item) => 
        item.id === currentFile.id ? updatedFile : item
      ));
    }
  };

  const handleSaveNewGallery = () => {
    if (galleryItems.length === 0) {
      alert('No items in the New Gallery to save. Add items first by clicking the bookmark icon next to loaded files.');
      return;
    }

    // Show modal instead of using prompt
    setShowSaveGalleryModal(true);
  };

  const handleConfirmSaveGallery = async (galleryName: string) => {
    const newGallery: CustomGallery = {
      id: `gallery-${Date.now()}-${Math.random()}`,
      name: galleryName,
      items: [...galleryItems],
      createdAt: Date.now(),
    };

    try {
      await saveCustomGalleryToStorage(newGallery);
      setCustomGalleries((prev) => [...prev, newGallery]);
      setShowSaveGalleryModal(false);
      
      alert(`Gallery "${galleryName}" saved successfully with ${galleryItems.length} item${galleryItems.length > 1 ? 's' : ''}!`);
      
      // Optionally clear the New Gallery after saving
      const clearNewGallery = window.confirm('Would you like to clear the New Gallery to start fresh?');
      if (clearNewGallery) {
        setGalleryItems([]);
        await saveGalleryToStorage([]);
      }
    } catch (error) {
      console.error('Failed to save custom gallery:', error);
      alert('Failed to save gallery. Storage may be full or unavailable.');
    }
  };

  const handleCancelSaveGallery = () => {
    setShowSaveGalleryModal(false);
  };

  const handleClearNewGallery = async () => {
    if (galleryItems.length === 0) {
      alert('New Gallery is already empty.');
      return;
    }

    const confirmed = window.confirm(`Clear all ${galleryItems.length} item${galleryItems.length > 1 ? 's' : ''} from New Gallery?`);
    if (confirmed) {
      setGalleryItems([]);
      await saveGalleryToStorage([]); // Clear from storage as well
    }
  };

  const handleRemoveCustomGallery = async (galleryId: string) => {
    const gallery = customGalleries.find((g) => g.id === galleryId);
    if (!gallery) return;

    const confirmed = window.confirm(`Remove the gallery "${gallery.name}" with ${gallery.items.length} item${gallery.items.length > 1 ? 's' : ''}?`);
    if (confirmed) {
      try {
        await removeCustomGalleryFromStorage(galleryId);
        setCustomGalleries(customGalleries.filter((g) => g.id !== galleryId));
      } catch (error) {
        console.error('Failed to remove custom gallery:', error);
        alert('Failed to remove gallery.');
      }
    }
  };

  const handleCustomGalleryItemRemove = (galleryId: string, itemId: string) => {
    setCustomGalleries(customGalleries.map((gallery) => {
      if (gallery.id === galleryId) {
        const updatedItems = gallery.items.filter((item) => item.id !== itemId);
        const updatedGallery = { ...gallery, items: updatedItems };
        
        // Save to storage
        saveCustomGalleryToStorage(updatedGallery).catch((error) => {
          console.error('Failed to update custom gallery:', error);
        });
        
        return updatedGallery;
      }
      return gallery;
    }));
  };

  const handleCustomGalleryItemUpdateMetadata = (galleryId: string, itemId: string, metadata: { name?: string; place?: string; date?: string; author?: string }) => {
    setCustomGalleries(customGalleries.map((gallery) => {
      if (gallery.id === galleryId) {
        const updatedItems = gallery.items.map((item) =>
          item.id === itemId ? { ...item, name: metadata.name || item.name, metadata } : item
        );
        const updatedGallery = { ...gallery, items: updatedItems };
        
        // Save to storage
        saveCustomGalleryToStorage(updatedGallery).catch((error) => {
          console.error('Failed to update custom gallery:', error);
        });
        
        return updatedGallery;
      }
      return gallery;
    }));
  };

  const handleRenameMainGallery = (newName: string) => {
    setMainGalleryName(newName);
    // Optionally persist to localStorage
    try {
      localStorage.setItem('mainGalleryName', newName);
    } catch (error) {
      console.error('Failed to save main gallery name:', error);
    }
  };

  const handleRenameCustomGallery = async (galleryId: string, newName: string) => {
    setCustomGalleries(customGalleries.map((gallery) => {
      if (gallery.id === galleryId) {
        const updatedGallery = { ...gallery, name: newName };
        
        // Save to storage
        saveCustomGalleryToStorage(updatedGallery).catch((error) => {
          console.error('Failed to update custom gallery name:', error);
        });
        
        return updatedGallery;
      }
      return gallery;
    }));
  };

  const handleMoveGalleryItemUp = (index: number) => {
    if (index <= 0) return;
    const items = [...galleryItems];
    const temp = items[index];
    items[index] = items[index - 1];
    items[index - 1] = temp;
    setGalleryItems(items);
    
    // Persist the new order to storage
    saveStaticGalleryToStorage(items).catch((error) => {
      console.error('Failed to save gallery order:', error);
    });
  };

  const handleMoveGalleryItemDown = (index: number) => {
    if (index >= galleryItems.length - 1) return;
    const items = [...galleryItems];
    const temp = items[index];
    items[index] = items[index + 1];
    items[index + 1] = temp;
    setGalleryItems(items);
    
    // Persist the new order to storage
    saveStaticGalleryToStorage(items).catch((error) => {
      console.error('Failed to save gallery order:', error);
    });
  };

  const handleMoveCustomGalleryItemUp = (galleryId: string, index: number) => {
    setCustomGalleries(customGalleries.map((gallery) => {
      if (gallery.id === galleryId) {
        if (index <= 0) return gallery;
        const items = [...gallery.items];
        const temp = items[index];
        items[index] = items[index - 1];
        items[index - 1] = temp;
        const updatedGallery = { ...gallery, items };
        
        // Save to storage
        saveCustomGalleryToStorage(updatedGallery).catch((error) => {
          console.error('Failed to update custom gallery:', error);
        });
        
        return updatedGallery;
      }
      return gallery;
    }));
  };

  const handleMoveCustomGalleryItemDown = (galleryId: string, index: number) => {
    setCustomGalleries(customGalleries.map((gallery) => {
      if (gallery.id === galleryId) {
        if (index >= gallery.items.length - 1) return gallery;
        const items = [...gallery.items];
        const temp = items[index];
        items[index] = items[index + 1];
        items[index + 1] = temp;
        const updatedGallery = { ...gallery, items };
        
        // Save to storage
        saveCustomGalleryToStorage(updatedGallery).catch((error) => {
          console.error('Failed to update custom gallery:', error);
        });
        
        return updatedGallery;
      }
      return gallery;
    }));
  };

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  const handleResizeMove = useCallback((e: MouseEvent) => {
    const windowHeight = window.innerHeight;
    const headerHeight = 80; // Approximate header height
    const newHeight = ((e.clientY - headerHeight) / (windowHeight - headerHeight)) * 100;
    // Clamp between 20% and 80%
    setViewerHeight(Math.max(20, Math.min(80, newHeight)));
  }, []);

  const handleResizeEnd = useCallback(() => {
    setIsResizing(false);
  }, []);

  // Gallery menu resize handlers
  const handleGalleryMenuResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizingGalleryMenu(true);
  };

  const handleGalleryMenuResizeMove = useCallback((e: MouseEvent) => {
    const headerRect = document.querySelector('.bg-white.border-b')?.getBoundingClientRect();
    if (!headerRect) return;
    
    const newHeight = e.clientY - (headerRect.bottom + 8); // 8px is the margin (mt-2)
    // Clamp between 200px and 80vh
    const maxHeight = window.innerHeight * 0.8;
    setGalleryMenuHeight(Math.max(200, Math.min(maxHeight, newHeight)));
  }, []);

  const handleGalleryMenuResizeEnd = useCallback(() => {
    setIsResizingGalleryMenu(false);
  }, []);

  // Add mouse event listeners for resizing
  useEffect(() => {
    if (isResizing) {
      window.addEventListener('mousemove', handleResizeMove);
      window.addEventListener('mouseup', handleResizeEnd);
      return () => {
        window.removeEventListener('mousemove', handleResizeMove);
        window.removeEventListener('mouseup', handleResizeEnd);
      };
    }
  }, [isResizing, handleResizeMove, handleResizeEnd]);

  // Add mouse event listeners for gallery menu resizing
  useEffect(() => {
    if (isResizingGalleryMenu) {
      window.addEventListener('mousemove', handleGalleryMenuResizeMove);
      window.addEventListener('mouseup', handleGalleryMenuResizeEnd);
      return () => {
        window.removeEventListener('mousemove', handleGalleryMenuResizeMove);
        window.removeEventListener('mouseup', handleGalleryMenuResizeEnd);
      };
    }
  }, [isResizingGalleryMenu, handleGalleryMenuResizeMove, handleGalleryMenuResizeEnd]);

  // Get all gallery items for navigation
  const getAllItems = () => {
    const allItems = [...files, ...galleryItems];
    customGalleries.forEach(gallery => {
      gallery.items.forEach(item => {
        if (!allItems.find(i => i.id === item.id)) {
          allItems.push(item);
        }
      });
    });
    return allItems;
  };

  // Navigation functions
  const handleNavigatePrevious = () => {
    if (!currentFile) return;
    const allItems = getAllItems();
    const currentIndex = allItems.findIndex(item => item.id === currentFile.id);
    if (currentIndex > 0) {
      setCurrentFile(allItems[currentIndex - 1]);
    }
  };

  const handleNavigateNext = () => {
    if (!currentFile) return;
    const allItems = getAllItems();
    const currentIndex = allItems.findIndex(item => item.id === currentFile.id);
    if (currentIndex < allItems.length - 1) {
      setCurrentFile(allItems[currentIndex + 1]);
    }
  };

  // Mouse tracking for navigation arrows
  const handleViewerMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!viewerRef.current) return;
    const rect = viewerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const edgeThreshold = 150; // pixels from edge
    
    setShowLeftArrow(x < edgeThreshold);
    setShowRightArrow(x > rect.width - edgeThreshold);
  };

  const handleViewerMouseLeave = () => {
    setShowLeftArrow(false);
    setShowRightArrow(false);
  };
  
  // Handler for selecting gallery item from the burger menu
  const handleGalleryItemSelect = (item: StaticGalleryItem) => {
    const fileItem: FileItem = {
      id: item.id,
      name: item.name,
      url: item.url,
      thumbnailUrl: item.thumbnailUrl,
      type: 'image', // Static gallery items are images
      metadata: item.metadata,
      annotations: []
    };
    setCurrentFile(fileItem);
    // Update current gallery index
    const index = staticGalleryItems.findIndex(i => i.id === item.id);
    if (index !== -1) {
      setCurrentGalleryIndex(index);
      console.log('Selected item:', item.name, 'Index:', index);
    }

    // Scroll to viewer after a short delay
    setTimeout(() => {
      if (viewerRef.current) {
        viewerRef.current.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }
    }, 600);
  };
  
  // Function to scroll gallery menu to center the active item
  const scrollToActiveGalleryItem = useCallback((itemId: string) => {
    if (!galleryMenuScrollRef.current || !galleryItemRefs.current[itemId]) return;
    
    const container = galleryMenuScrollRef.current;
    const item = galleryItemRefs.current[itemId];
    
    if (!item) return;
    
    const containerHeight = container.clientHeight;
    const itemTop = item.offsetTop;
    const itemHeight = item.clientHeight;
    
    // Calculate scroll position to center the item
    const scrollTo = itemTop - (containerHeight / 2) + (itemHeight / 2);
    
    // Smooth scroll to position
    container.scrollTo({
      top: scrollTo,
      behavior: 'smooth'
    });
  }, []);
  
  // Scroll to active item when currentFile changes or gallery menu opens
  useEffect(() => {
    if (showGalleryMenu && currentFile) {
      // Small delay to ensure the menu is rendered
      setTimeout(() => {
        scrollToActiveGalleryItem(currentFile.id);
      }, 100);
    }
  }, [showGalleryMenu, currentFile, scrollToActiveGalleryItem]);
  
  // Gallery menu navigation handlers
  const handleGalleryPrevious = () => {
    if (currentGalleryIndex > 0) {
      const newIndex = currentGalleryIndex - 1;
      const prevItem = staticGalleryItems[newIndex];
      console.log('Previous: Moving from index', currentGalleryIndex, 'to', newIndex, ':', prevItem.name);
      const fileItem: FileItem = {
        id: prevItem.id,
        name: prevItem.name,
        url: prevItem.url,
        thumbnailUrl: prevItem.thumbnailUrl,
        type: 'image', // Static gallery items are images
        metadata: prevItem.metadata,
        annotations: []
      };
      setCurrentFile(fileItem);
      setCurrentGalleryIndex(newIndex);
    }
  };

  const handleGalleryNext = () => {
    if (currentGalleryIndex < staticGalleryItems.length - 1) {
      const newIndex = currentGalleryIndex + 1;
      const nextItem = staticGalleryItems[newIndex];
      console.log('Next: Moving from index', currentGalleryIndex, 'to', newIndex, ':', nextItem.name);
      const fileItem: FileItem = {
        id: nextItem.id,
        name: nextItem.name,
        url: nextItem.url,
        thumbnailUrl: nextItem.thumbnailUrl,
        type: 'image', // Static gallery items are images
        metadata: nextItem.metadata,
        annotations: []
      };
      setCurrentFile(fileItem);
      setCurrentGalleryIndex(newIndex);
    }
  };
  
  // Handler for receiving static gallery items updates from FileMenu
  const handleStaticGalleryItemsChange = (items: StaticGalleryItem[]) => {
    setStaticGalleryItems(items);
  };

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="size-full flex">
        {/* Main content area */}
        <div className="flex-1 flex flex-col overflow-y-auto overflow-x-hidden">
          <div className="min-h-full flex flex-col bg-gray-100">
            {/* Header with controls */}
            <div className="bg-white border-b border-gray-200 p-4 flex items-center justify-between gap-4 flex-shrink-0 relative">
              {/* Burger Menu Button - Only show when there are gallery items */}
              {staticGalleryItems.length > 0 && (
                <button
                  onClick={() => setShowGalleryMenu(!showGalleryMenu)}
                  className="flex items-center justify-center w-10 h-10 rounded-lg bg-gray-100 hover:bg-gray-200 transition-colors flex-shrink-0"
                  title="Main Gallery navigation"
                >
                  {showGalleryMenu ? <X className="w-5 h-5 text-gray-700" /> : <Menu className="w-5 h-5 text-gray-700" />}
                </button>
              )}
              
              <div className="flex-1">
                <h1 className="text-2xl" style={{ fontFamily: "'Saira Stencil One', system-ui", textTransform: 'uppercase', letterSpacing: '0.05em' }}>Procedural Architecture 360° Viewer</h1>
                <p className="text-sm mt-1" style={{ color: '#d4a5a5' }}>
                  Immerse in the Procedure
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  Upload File
                </button>
                <button
                  onClick={handleClearViewer}
                  className="flex items-center gap-2 px-4 py-2 bg-stone-700 text-white rounded-lg hover:bg-stone-800 transition-colors"
                  disabled={!currentFile}
                >
                  <Trash2 className="w-4 h-4" />
                  Clear Viewer
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPT_ALL}
                multiple
                onChange={handleFileInputChange}
                className="hidden"
              />
              
              {/* Gallery Navigation Menu Dropdown */}
              {showGalleryMenu && staticGalleryItems.length > 0 && (
                <div
                  className="absolute top-full left-4 mt-2 bg-white rounded-lg shadow-xl w-96 z-50 border border-gray-200 flex flex-col"
                  style={{ height: `${galleryMenuHeight}px` }}
                >
                  <div className="flex-shrink-0 bg-white border-b border-gray-200 px-4 py-3">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-800">{mainGalleryName}</h3>
                        <p className="text-xs text-gray-500 mt-1">{staticGalleryItems.length} items</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handleGalleryPrevious}
                          disabled={currentGalleryIndex <= 0}
                          className="flex items-center gap-1 px-2 py-1 text-xs bg-gray-200 hover:bg-gray-300 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed rounded transition-colors"
                          title="Previous item"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                          </svg>
                          Previous
                        </button>
                        <button
                          onClick={handleGalleryNext}
                          disabled={currentGalleryIndex >= staticGalleryItems.length - 1}
                          className="flex items-center gap-1 px-2 py-1 text-xs bg-gray-200 hover:bg-gray-300 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed rounded transition-colors"
                          title="Next item"
                        >
                          Next
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto p-2" ref={galleryMenuScrollRef}>
                    {staticGalleryItems.map((item, index) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          handleGalleryItemSelect(item);
                          setShowGalleryMenu(false);
                        }}
                        className={`w-full flex items-center gap-3 p-2 rounded transition-colors text-left group ${
                          currentFile?.id === item.id 
                            ? 'bg-blue-100 border-2 border-blue-400' 
                            : 'hover:bg-gray-100 border-2 border-transparent'
                        }`}
                        ref={(el) => galleryItemRefs.current[item.id] = el}
                      >
                        {/* Thumbnail */}
                        <div className="w-16 h-16 flex-shrink-0 bg-gray-200 rounded overflow-hidden">
                          {item.thumbnailUrl ? (
                            <img 
                              src={item.thumbnailUrl} 
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">
                              No preview
                            </div>
                          )}
                        </div>
                        
                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm text-gray-900 truncate">
                            {item.metadata?.name || item.name}
                          </div>
                          {item.metadata?.place && (
                            <div className="text-xs text-gray-500 truncate">
                              📍 {item.metadata.place}
                            </div>
                          )}
                          {item.metadata?.date && (
                            <div className="text-xs text-gray-400">
                              {item.metadata.date}
                            </div>
                          )}
                        </div>
                        
                        {/* Index number */}
                        <div className="text-xs text-gray-400 font-mono">
                          #{index + 1}
                        </div>
                      </button>
                    ))}
                  </div>
                  {/* Resize handle - sticky at the bottom */}
                  <div
                    className="flex-shrink-0 h-3 bg-gray-400 bg-opacity-70 cursor-ns-resize hover:bg-opacity-90 transition-all flex items-center justify-center group rounded-b-lg"
                    onMouseDown={handleGalleryMenuResizeStart}
                  >
                    <div className="w-12 h-1 bg-gray-600 rounded-full opacity-50 group-hover:opacity-100 transition-opacity" />
                  </div>
                </div>
              )}
            </div>

            {/* Main viewer area */}
            <div
              ref={viewerRef}
              className="relative flex-shrink-0"
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              style={{ height: `${viewerHeight}vh` }}
            >
              {!currentFile ? (
                <>
                  {/* VRViewer with background image */}
                  <VRViewer
                    contentUrl={backgroundImage}
                    contentType="image"
                    previewUrl={DEFAULT_FILE.thumbnailUrl}
                    resetTrigger={resetTrigger}
                    annotations={[]}
                    onAnnotationsUpdate={() => {}}
                    onSaveAnnotations={() => {}}
                    onRemoveAnnotations={() => {}}
                    isBackgroundMode={true}
                  />
                  {/* Overlay instructions */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="relative text-center p-8 backdrop-blur-sm rounded-lg">
                      <Upload className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                      <h2 className="text-xl mb-2 text-white">Load a 360° Image, Video, or 3D Model</h2>
                      <p className="text-gray-300 mb-4">
                        Drag and drop here, or load one from the galleries below
                      </p>
                      <p className="text-sm text-gray-400">
                        Images · Videos · GLB · GLTF · OBJ · STL · PLY · SPLAT · SPZ · FBX
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <VRViewer
                  contentUrl={currentFile.url}
                  contentType={currentFile.type}
                  contentFileName={currentFile.name}
                  previewUrl={currentFile.thumbnailUrl}
                  resetTrigger={resetTrigger}
                  annotations={currentFile.annotations || []}
                  onAnnotationsUpdate={handleAnnotationsUpdate}
                  onSaveAnnotations={handleSaveAnnotations}
                  onRemoveAnnotations={handleRemoveAnnotations}
                  isScreensaverMode={isScreensaverMode && currentFile.type === 'image'}
                  screensaverEnabled={screensaverEnabled}
                  onScreensaverDisable={handleScreensaverDisable}
                  onScreensaverEnable={handleScreensaverEnable}
                  siteTitle={SITE_TITLES[currentFile.metadata?.place?.toUpperCase() ?? ''] ?? ''}
                />
              )}

              {/* Navigation arrows - always visible when content is loaded and navigation is possible */}
              {currentFile && currentGalleryIndex > 0 && (
                <button
                  onClick={handleGalleryPrevious}
                  className="absolute left-4 top-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-black bg-opacity-50 hover:bg-opacity-70 flex items-center justify-center transition-all z-10 shadow-lg"
                  aria-label="Previous"
                  title="Previous image in Main Gallery"
                >
                  <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
              )}
              
              {currentFile && currentGalleryIndex < staticGalleryItems.length - 1 && (
                <button
                  onClick={handleGalleryNext}
                  className="absolute right-4 top-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-black bg-opacity-50 hover:bg-opacity-70 flex items-center justify-center transition-all z-10 shadow-lg"
                  aria-label="Next"
                  title="Next image in Main Gallery"
                >
                  <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              )}

              {/* Drag overlay */}
              {isDragging && (
                <div className="absolute inset-0 bg-blue-500 bg-opacity-20 border-4 border-dashed border-blue-500 flex items-center justify-center pointer-events-none">
                  <div className="bg-white p-6 rounded-lg shadow-lg">
                    <Upload className="w-12 h-12 mx-auto mb-2 text-blue-600" />
                    <p className="text-lg">Drop file to upload</p>
                  </div>
                </div>
              )}


              {/* Resize handle */}
              <div
                className="absolute bottom-0 left-0 right-0 h-2 bg-gray-400 bg-opacity-70 cursor-ns-resize hover:bg-opacity-90 transition-all flex items-center justify-center group"
                onMouseDown={handleResizeStart}
              >
                <div className="w-12 h-1 bg-gray-600 rounded-full opacity-50 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>

            {/* File menu */}
            <div className="bg-white border-t border-gray-200 flex-1">
              <FileMenu
                files={files}
                galleryItems={galleryItems}
                customGalleries={customGalleries}
                selectedFileId={currentFile?.id || null}
                onFileSelect={handleFileSelect}
                onFileRemove={handleFileRemove}
                onFileRename={handleFileRename}
                onSaveToGallery={handleSaveToGallery}
                onClearAllFiles={handleClearAllFiles}
                onGalleryItemRemove={handleGalleryItemRemove}
                onGalleryItemUpdateMetadata={handleGalleryItemUpdateMetadata}
                onSaveAnnotations={handleSaveAnnotations}
                onRemoveAnnotations={handleRemoveAnnotations}
                onSaveNewGallery={handleSaveNewGallery}
                onClearNewGallery={handleClearNewGallery}
                onRemoveCustomGallery={handleRemoveCustomGallery}
                onCustomGalleryItemRemove={handleCustomGalleryItemRemove}
                onCustomGalleryItemUpdateMetadata={handleCustomGalleryItemUpdateMetadata}
                onRenameCustomGallery={handleRenameCustomGallery}
                mainGalleryName={mainGalleryName}
                onRenameMainGallery={handleRenameMainGallery}
                onMoveGalleryItemUp={handleMoveGalleryItemUp}
                onMoveGalleryItemDown={handleMoveGalleryItemDown}
                onMoveCustomGalleryItemUp={handleMoveCustomGalleryItemUp}
                onMoveCustomGalleryItemDown={handleMoveCustomGalleryItemDown}
                onGalleryItemSelect={handleGalleryItemSelect}
                onStaticGalleryItemsChange={handleStaticGalleryItemsChange}
              />
            </div>

            {/* Footer */}
            <footer className="bg-white border-t border-gray-200 p-3 text-center flex-shrink-0">
              <p
                className="text-xs font-light text-gray-400 tracking-wide uppercase"
                style={{ fontFamily: "'Saira Stencil One', system-ui", letterSpacing: '0.05em' }}
              >
                Procedural Architecture 360° Viewer
              </p>
              <p className="text-xs font-semibold text-gray-500 mt-1 tracking-wide">Alan Prohm, Coordinologist</p>
            </footer>
          </div>
        </div>

        {/* Save Gallery Modal */}
        {showSaveGalleryModal && (
          <SaveGalleryModal
            itemCount={galleryItems.length}
            onSave={handleConfirmSaveGallery}
            onCancel={handleCancelSaveGallery}
          />
        )}
      </div>
    </DndProvider>
  );
}