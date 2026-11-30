import { useState, useRef, useEffect } from 'react';
import { Model3DViewer } from './Model3DViewer';
import { Trash2, Info, X, Plus, Bookmark, Upload, PenTool, ChevronDown, ChevronUp, ChevronRight, Box, MousePointer2 } from 'lucide-react';
import { SITE_TITLES } from '@/app/data/siteTitles';

// Maps each Polycam capture ID to its site place key (matches SITE_TITLES)
const POLYCAM_PLACE: Record<string, string> = {
  '0CD7C171-56BA-4EAE-AFF4-5F882FE4988A': 'YORO',
  'fdd50640-1b9e-4e85-815a-43c55de447d5': 'YORO',
  '32EC0272-C67B-49D8-BA8E-89B280D1C2F5': 'YORO',
  '4870D823-90B4-45A8-8541-4D6EF979CB78': 'YORO',
  'A5E0408B-2471-4958-82D7-0AC3FA2BB1E2': 'YORO',
  '48AE85C4-4B06-4BD3-955B-D162ABA79654': 'YORO',
  '6e0069b7-4604-40ee-a464-95bef6a7d9b3': 'YORO',
};
import { DraggableGalleryItem } from './DraggableGalleryItem';
import {
  saveStaticGalleryToStorage,
  loadStaticGalleryFromStorage,
  saveSplatSlot,
  loadSplatSlots,
  deleteSplatSlot,
  clearAllSplatSlots,
  type StaticGalleryItem,
} from '../utils/galleryStorage';
import { generateThumbnail } from '../utils/thumbnailGenerator';
import { generateThumbnailUrl } from '@/utils/generateThumbnails';
import { Interactive360Thumbnail } from './Interactive360Thumbnail';

// 3D model extensions supported by Model3DViewer
const MODEL_EXTS = new Set(['bvh','fbx','glb','gltf','obj','ply','sog','splat','spz','stl']);


const ACCEPT_3D = '.bvh,.fbx,.glb,.gltf,.obj,.ply,.sog,.splat,.spz,.stl';
const ACCEPT_ALL = `image/*,video/*,${ACCEPT_3D}`;

function getFileExt(name: string) {
  return (name.split('.').pop() || '').toLowerCase();
}

function detectFileType(name: string, mimeType?: string): 'image' | 'video' | 'model' {
  if (mimeType?.startsWith('video/')) return 'video';
  if (MODEL_EXTS.has(getFileExt(name))) return 'model';
  if (mimeType?.startsWith('image/')) return 'image';
  return 'image';
}

const MODEL_EXT_COLORS: Record<string, string> = {
  glb: 'bg-violet-600', gltf: 'bg-violet-500', obj: 'bg-blue-600', stl: 'bg-cyan-600',
  ply: 'bg-teal-600', fbx: 'bg-orange-600', bvh: 'bg-yellow-600', splat: 'bg-pink-600',
  spz: 'bg-pink-500', sog: 'bg-gray-600',
};
import artPhilosophy22ndThumb from '../../imports/Screenshot_2023-02-23_at_16.31.30.png';
import anotherKindOfKnowingThumb from '../../imports/Screenshot_2026-06-25_at_11.06.15.png';
import architecturalBodyThumb from '../../imports/Screenshot_2026-06-25_at_11.11.08.png';
import reversibleDestinyThumb from '../../imports/Screenshot_2026-06-25_at_11.12.41.png';
import literaryDeviceThumb from '../../imports/Screenshot_2026-06-25_at_11.20.51.png';
import weHaveDecidedThumb from '../../imports/Screenshot_2026-06-25_at_11.32.20.png';
import agTokyoOfficeLogo from '../../imports/A_G_Tokyo_Office_Logo.jpg';
import reversibleDestinyFoundationLogo from '../../imports/Reversible_Destiny_Foundation_Logo.jpeg';
import ishibashiFoundationLogo from '../../imports/if_logo_basic_posi.jpg';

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

interface FileMenuProps {
  files: FileItem[];
  galleryItems: FileItem[];
  customGalleries: CustomGallery[];
  selectedFileId: string | null;
  onFileSelect: (file: FileItem) => void;
  onFileRemove: (id: string) => void;
  onFileRename: (id: string, newName: string) => void;
  onSaveToGallery: (file: FileItem) => void;
  onClearAllFiles: () => void;
  onGalleryItemRemove: (id: string) => void;
  onGalleryItemUpdateMetadata: (id: string, metadata: { name?: string; place?: string; date?: string; author?: string }) => void;
  onSaveAnnotations: () => void;
  onRemoveAnnotations: () => void;
  onSaveNewGallery: () => void;
  onClearNewGallery: () => void;
  onRemoveCustomGallery: (galleryId: string) => void;
  onCustomGalleryItemRemove: (galleryId: string, itemId: string) => void;
  onCustomGalleryItemUpdateMetadata: (galleryId: string, itemId: string, metadata: { name?: string; place?: string; date?: string; author?: string }) => void;
  onRenameCustomGallery?: (galleryId: string, newName: string) => void;
  mainGalleryName?: string;
  onRenameMainGallery?: (newName: string) => void;
  onMoveGalleryItemUp: (index: number) => void;
  onMoveGalleryItemDown: (index: number) => void;
  onMoveCustomGalleryItemUp: (galleryId: string, index: number) => void;
  onMoveCustomGalleryItemDown: (galleryId: string, index: number) => void;
  onGalleryItemSelect?: (item: StaticGalleryItem) => void;
  staticGalleryItems?: StaticGalleryItem[];
  onStaticGalleryItemsChange?: (items: StaticGalleryItem[]) => void;
}

function ModelThumbnail({ name }: { name: string }) {
  const ext = getFileExt(name);
  const color = MODEL_EXT_COLORS[ext] || 'bg-gray-600';
  return (
    <div className={`w-full h-full flex flex-col items-center justify-center gap-1 ${color} bg-opacity-90`}>
      <Box className="w-8 h-8 text-white opacity-80" />
      <span className="text-white text-xs font-mono font-bold uppercase tracking-wide">{ext}</span>
    </div>
  );
}

export function FileMenu({ 
  files, 
  galleryItems,
  customGalleries,
  selectedFileId, 
  onFileSelect, 
  onFileRemove, 
  onFileRename, 
  onSaveToGallery,
  onClearAllFiles,
  onGalleryItemRemove,
  onGalleryItemUpdateMetadata,
  onSaveAnnotations,
  onRemoveAnnotations,
  onSaveNewGallery,
  onClearNewGallery,
  onRemoveCustomGallery,
  onCustomGalleryItemRemove,
  onCustomGalleryItemUpdateMetadata,
  onRenameCustomGallery,
  mainGalleryName,
  onRenameMainGallery,
  onMoveGalleryItemUp,
  onMoveGalleryItemDown,
  onMoveCustomGalleryItemUp,
  onMoveCustomGalleryItemDown,
  onGalleryItemSelect,
  staticGalleryItems: propStaticGalleryItems,
  onStaticGalleryItemsChange
}: FileMenuProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [isLoadedFilesCollapsed, setIsLoadedFilesCollapsed] = useState(false);
  const [editingMetadataId, setEditingMetadataId] = useState<string | null>(null);
  const [metadataForm, setMetadataForm] = useState({ name: '', place: '', date: '', author: '' });
  const [editingGalleryHeading, setEditingGalleryHeading] = useState<string | null>(null);
  const [editingGalleryName, setEditingGalleryName] = useState('');
  const [staticGalleryItems, setStaticGalleryItems] = useState<StaticGalleryItem[]>([]);
  const [isStaticGalleryLoaded, setIsStaticGalleryLoaded] = useState(false);
  const [isGeneratingThumbnails, setIsGeneratingThumbnails] = useState(false);
  const [isSettingImage, setIsSettingImage] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isDraggingOverAddNew, setIsDraggingOverAddNew] = useState(false);
  const [showStartGalleryDialog, setShowStartGalleryDialog] = useState(false);
  const [isDraggingOverDialog, setIsDraggingOverDialog] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const addNewFileInputRef = useRef<HTMLInputElement>(null);
  const startGalleryInputRef = useRef<HTMLInputElement>(null);
  const clickCountRef = useRef<{ [key: string]: number }>({});
  const clickTimerRef = useRef<{ [key: string]: NodeJS.Timeout | null }>({});
  const [editingSectionHeader, setEditingSectionHeader] = useState<string | null>(null);
  const [editingSectionName, setEditingSectionName] = useState('');
  const [sectionOrder, setSectionOrder] = useState<string[]>([]);
  const [reorderDialogSection, setReorderDialogSection] = useState<string | null>(null);
  const [reorderDialogItem, setReorderDialogItem] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [savedStaticGalleryItems, setSavedStaticGalleryItems] = useState<StaticGalleryItem[]>([]);
  const [isAboutCollapsed, setIsAboutCollapsed] = useState(true);    // About — closed
  const [isAgenciesCollapsed, setIsAgenciesCollapsed] = useState(true); // Offices — closed
  const [isNewGalleryCollapsed, setIsNewGalleryCollapsed] = useState(true);   // New Gallery — closed
  const [isMainGalleryCollapsed, setIsMainGalleryCollapsed] = useState(true); // Main Gallery — closed
  const [isAcknowledgementsCollapsed, setIsAcknowledgementsCollapsed] = useState(false); // Acknowledgements — open
  const [collapsedCustomGalleries, setCollapsedCustomGalleries] = useState<Set<string>>(new Set());
  // All place sub-sections start collapsed (keys must match metadata.place casing)
  const [collapsedPlaceSections, setCollapsedPlaceSections] = useState<Set<string>>(new Set(['MITAKA', 'YORO', 'NAGI', 'OSAKA']));

  // ── 3D splats section ──
  type SplatSlot = { index: number; name: string; blobUrl: string };
  const [splatSlots, setSplatSlots] = useState<SplatSlot[]>([]);
  const [isSplatsCollapsed, setIsSplatsCollapsed] = useState(true);   // 3D Splats — closed
  const [isSplatsMoreExpanded, setIsSplatsMoreExpanded] = useState(false);
  const [splatFeatureHeight, setSplatFeatureHeight] = useState(280);
  const [splatFeatureType, setSplatFeatureType] = useState<'iframe' | 'model'>('iframe');
  const [splatFeatureSrc, setSplatFeatureSrc] = useState('https://poly.cam/capture/0CD7C171-56BA-4EAE-AFF4-5F882FE4988A/embed');
  const [splatFeatureFile, setSplatFeatureFile] = useState<{ url: string; name: string } | null>(null);
  const [splatDraggingOver, setSplatDraggingOver] = useState(false);
  const [splatFrameActive, setSplatFrameActive] = useState(false);
  const splatAddInputRef = useRef<HTMLInputElement | null>(null);
  const splatFeatureContainerRef = useRef<HTMLDivElement>(null);

  // Sort items by Place metadata, grouping items from the same place together
  const sortByPlace = <T extends { metadata?: { place?: string } }>(items: T[]): T[] => {
    return [...items].sort((a, b) => {
      const placeA = a.metadata?.place || '';
      const placeB = b.metadata?.place || '';
      
      // Sort alphabetically by place
      // Items without a place will appear first (empty string sorts before other strings)
      return placeA.localeCompare(placeB);
    });
  };

  // Group items by place for section rendering
  const groupByPlace = <T extends { metadata?: { place?: string } }>(items: T[]): Map<string, T[]> => {
    const grouped = new Map<string, T[]>();
    
    // Group items by place
    items.forEach(item => {
      const place = item.metadata?.place || 'Other';
      if (!grouped.has(place)) {
        grouped.set(place, []);
      }
      grouped.get(place)!.push(item);
    });
    
    // If we have a custom section order, use it
    if (sectionOrder.length > 0) {
      const orderedGrouped = new Map<string, T[]>();
      sectionOrder.forEach(section => {
        if (grouped.has(section)) {
          orderedGrouped.set(section, grouped.get(section)!);
        }
      });
      // Add any sections not in the custom order at the end
      grouped.forEach((items, section) => {
        if (!orderedGrouped.has(section)) {
          orderedGrouped.set(section, items);
        }
      });
      return orderedGrouped;
    }
    
    // Otherwise use default alphabetical order
    const defaultOrder = Array.from(grouped.keys()).sort();
    const orderedGrouped = new Map<string, T[]>();
    defaultOrder.forEach(section => {
      orderedGrouped.set(section, grouped.get(section)!);
    });
    
    return orderedGrouped;
  };

  // Sync with prop if provided
  useEffect(() => {
    if (propStaticGalleryItems !== undefined) {
      setStaticGalleryItems(propStaticGalleryItems);
    }
  }, [propStaticGalleryItems]);

  // Notify parent of changes
  useEffect(() => {
    if (onStaticGalleryItemsChange && isStaticGalleryLoaded) {
      onStaticGalleryItemsChange(staticGalleryItems);
    }
  }, [staticGalleryItems, isStaticGalleryLoaded, onStaticGalleryItemsChange]);

  // Load static gallery items from IndexedDB on initial mount
  useEffect(() => {
    const loadStaticGallery = async () => {
      try {
        // Try to load from IndexedDB first
        const storedItems = await loadStaticGalleryFromStorage();
        
        if (storedItems && storedItems.length > 0) {
          // Use stored items - ORDER IS PRESERVED FROM LAST SAVE
          setStaticGalleryItems(storedItems);
          setSavedStaticGalleryItems(storedItems);
          setIsStaticGalleryLoaded(true);
          console.log('✅ Loaded static gallery from storage:', storedItems.length, 'items in saved order');
          console.log('First 5 items:', storedItems.slice(0, 5).map(item => item.metadata?.name || item.name));
          return;
        }
        
        // Otherwise use default gallery items
        const defaultItems: StaticGalleryItem[] = [
          // Mitaka - 5 images
          { id: 'mitaka-063', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241011_200748_00_063.jpg', name: 'img_20241011_200748_00_063.jpg', metadata: { place: 'Mitaka' } },
          { id: 'mitaka-069', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241012_073713_00_069.jpg', name: 'img_20241012_073713_00_069.jpg', metadata: { place: 'Mitaka' } },
          { id: 'mitaka-070', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241013_020154_00_070.jpg', name: 'img_20241013_020154_00_070.jpg', metadata: { place: 'Mitaka' } },
          { id: 'mitaka-071', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241013_095702_00_071.jpg', name: 'img_20241013_095702_00_071.jpg', metadata: { place: 'Mitaka' } },
          
          // Yoro - 38 images
          { id: 'yoro-091', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241016_164339_00_091.jpg', name: 'img_20241016_164339_00_091.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-092', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241016_164542_00_092.jpg', name: 'img_20241016_164542_00_092.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-098', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_142609_00_098.jpg', name: 'img_20241017_142609_00_098.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-099', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_142717_00_099.jpg', name: 'img_20241017_142717_00_099.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-101', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_142939_00_101.jpg', name: 'img_20241017_142939_00_101.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-105', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_143232_00_105.jpg', name: 'img_20241017_143232_00_105.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-106', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_143310_00_106.jpg', name: 'img_20241017_143310_00_106.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-107', url: 'https://proceduresjournal.com/wp-content/uploads/2025/02/img_20241017_143341_00_107.jpg', name: 'img_20241017_143341_00_107.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-108', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_143415_00_108.jpg', name: 'img_20241017_143415_00_108.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-111', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_143708_00_111.jpg', name: 'img_20241017_143708_00_111.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-116', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_151030_00_116.jpg', name: 'img_20241017_151030_00_116.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-117', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_151110_00_117.jpg', name: 'img_20241017_151110_00_117.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-120', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_151306_00_120.jpg', name: 'img_20241017_151306_00_120.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-121', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_151430_00_121.jpg', name: 'img_20241017_151430_00_121.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-123', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_151558_00_123.jpg', name: 'img_20241017_151558_00_123.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-125', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_151710_00_125.jpg', name: 'img_20241017_151710_00_125.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-126', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_151936_00_126.jpg', name: 'img_20241017_151936_00_126.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-127', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_152021_00_127.jpg', name: 'img_20241017_152021_00_127.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-128', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_152125_00_128.jpg', name: 'img_20241017_152125_00_128.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-129', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_152225_00_129.jpg', name: 'img_20241017_152225_00_129.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-131', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_152409_00_131.jpg', name: 'img_20241017_152409_00_131.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-135', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_152729_00_135.jpg', name: 'img_20241017_152729_00_135.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-136', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_152822_00_136.jpg', name: 'img_20241017_152822_00_136.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-137', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_152943_00_137.jpg', name: 'img_20241017_152943_00_137.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-138', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_153105_00_138.jpg', name: 'img_20241017_153105_00_138.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-139', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_153220_00_139.jpg', name: 'img_20241017_153220_00_139.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-141', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_153428_00_141.jpg', name: 'img_20241017_153428_00_141.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-142', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_153534_00_142.jpg', name: 'img_20241017_153534_00_142.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-143', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_153731_00_143.jpg', name: 'img_20241017_153731_00_143.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-144', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_153804_00_144.jpg', name: 'img_20241017_153804_00_144.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-181', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_162039_00_181.jpg', name: 'img_20241017_162039_00_181.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-182', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_162312_00_182.jpg', name: 'img_20241017_162312_00_182.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-185', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_163343_00_185.jpg', name: 'img_20241017_163343_00_185.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-186', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_163443_00_186.jpg', name: 'img_20241017_163443_00_186.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-187', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_163523_00_187.jpg', name: 'img_20241017_163523_00_187.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-188', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_163616_00_188.jpg', name: 'img_20241017_163616_00_188.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-189', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241017_163709_00_189.jpg', name: 'img_20241017_163709_00_189.jpg', metadata: { place: 'Yoro' } },
          { id: 'yoro-193', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241018_072838_00_193.jpg', name: 'img_20241018_072838_00_193.jpg', metadata: { place: 'Yoro' } },
          
          // Nagi - 23 images
          { id: 'nagi-015', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_145504_00_015.jpg', name: 'img_20241022_145504_00_015.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-038', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_155612_00_038.jpg', name: 'img_20241022_155612_00_038.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-039', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_155647_00_039.jpg', name: 'img_20241022_155647_00_039.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-040', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_155721_00_040.jpg', name: 'img_20241022_155721_00_040.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-041', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_155836_00_041.jpg', name: 'img_20241022_155836_00_041.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-042', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_155903_00_042.jpg', name: 'img_20241022_155903_00_042.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-043', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_155925_00_043.jpg', name: 'img_20241022_155925_00_043.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-044', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_160147_00_044.jpg', name: 'img_20241022_160147_00_044.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-045', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_160209_00_045.jpg', name: 'img_20241022_160209_00_045.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-047', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_160310_00_047.jpg', name: 'img_20241022_160310_00_047.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-048', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_160342_00_048.jpg', name: 'img_20241022_160342_00_048.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-049', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_160402_00_049.jpg', name: 'img_20241022_160402_00_049.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-046', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_160238_00_046.jpg', name: 'img_20241022_160238_00_046.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-028', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_152647_00_028.jpg', name: 'img_20241022_152647_00_028.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-026', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_152443_00_026.jpg', name: 'img_20241022_152443_00_026.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-027', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_152458_00_027.jpg', name: 'img_20241022_152458_00_027.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-029', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_152718_00_029.jpg', name: 'img_20241022_152718_00_029.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-030', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_153548_00_030.jpg', name: 'img_20241022_153548_00_030.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-031', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_153631_00_031.jpg', name: 'img_20241022_153631_00_031.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-032', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_153709_00_032.jpg', name: 'img_20241022_153709_00_032.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-033', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_153823_00_033.jpg', name: 'img_20241022_153823_00_033.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-034a', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_153915_00_034.jpg', name: 'img_20241022_153915_00_034.jpg', metadata: { place: 'Nagi' } },
          { id: 'nagi-034b', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241022_153915_00_034.jpg', name: 'img_20241022_153915_00_034.jpg', metadata: { place: 'Nagi' } },
          
          // Osaka - 7 images
          { id: 'osaka-221', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241019_145142_00_221.jpg', name: 'img_20241019_145142_00_221.jpg', metadata: { place: 'Osaka' } },
          { id: 'osaka-219', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241019_142152_00_219.jpg', name: 'img_20241019_142152_00_219.jpg', metadata: { place: 'Osaka' } },
          { id: 'osaka-216', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241019_142006_00_216.jpg', name: 'img_20241019_142006_00_216.jpg', metadata: { place: 'Osaka' } },
          { id: 'osaka-009', url: 'https://proceduresjournal.com/wp-content/uploads/2025/02/img_20241026_114128_00_009.jpg', name: 'img_20241026_114128_00_009.jpg', metadata: { place: 'Osaka' } },
          { id: 'osaka-007', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241026_111658_00_007.jpg', name: 'img_20241026_111658_00_007.jpg', metadata: { place: 'Osaka' } },
          { id: 'osaka-011', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241026_114532_00_011.jpg', name: 'img_20241026_114532_00_011.jpg', metadata: { place: 'Osaka' } },
          { id: 'osaka-006', url: 'https://proceduresjournal.com/wp-content/uploads/2026/01/img_20241026_111413_00_006.jpg', name: 'img_20241026_111413_00_006.jpg', metadata: { place: 'Osaka' } },
        ];
        
        // Add optimized thumbnail URLs using CDN service
        const itemsWithThumbnails = defaultItems.map(item => ({
          ...item,
          thumbnailUrl: generateThumbnailUrl(item.url, { width: 200, height: 200, fit: 'cover', quality: 80 })
        }));
        
        // Set items with thumbnails immediately
        // Sort items by Place
        const sortedItems = sortByPlace(itemsWithThumbnails);
        setStaticGalleryItems(sortedItems);
        setSavedStaticGalleryItems(sortedItems);
        console.log('Static gallery loaded with optimized thumbnails:', sortedItems.length, 'items');
      } catch (error) {
        console.error('Failed to load static gallery:', error);
      } finally {
        setIsStaticGalleryLoaded(true);
      }
    };
    loadStaticGallery();
  }, []);

  // Track unsaved changes (manual save mode - no auto-save)
  useEffect(() => {
    if (!isStaticGalleryLoaded) return;
    if (savedStaticGalleryItems.length === 0) {
      // First load - save the initial state
      setSavedStaticGalleryItems(staticGalleryItems);
      return;
    }
    
    // Check if there are any differences
    const hasChanges = JSON.stringify(staticGalleryItems) !== JSON.stringify(savedStaticGalleryItems);
    setHasUnsavedChanges(hasChanges);
  }, [staticGalleryItems, isStaticGalleryLoaded, savedStaticGalleryItems]);

  // Initialize section order from current items
  useEffect(() => {
    if (staticGalleryItems.length > 0 && sectionOrder.length === 0) {
      const sections = Array.from(new Set(staticGalleryItems.map(item => item.metadata?.place || 'Other')));
      setSectionOrder(sections);
    }
  }, [staticGalleryItems, sectionOrder.length]);

  // Persist section order to localStorage
  useEffect(() => {
    if (sectionOrder.length > 0) {
      localStorage.setItem('mainGallerySectionOrder', JSON.stringify(sectionOrder));
    }
  }, [sectionOrder]);

  // Load section order from localStorage on mount
  useEffect(() => {
    const savedOrder = localStorage.getItem('mainGallerySectionOrder');
    if (savedOrder) {
      try {
        setSectionOrder(JSON.parse(savedOrder));
      } catch (error) {
        console.error('Failed to load section order:', error);
      }
    }
  }, []);

  const handleStartEdit = (file: FileItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(file.id);
    setEditingName(file.name);
  };

  const handleSaveEdit = () => {
    if (editingId && editingName.trim()) {
      onFileRename(editingId, editingName.trim());
    }
    setEditingId(null);
    setEditingName('');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingName('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSaveEdit();
    } else if (e.key === 'Escape') {
      handleCancelEdit();
    }
  };

  const handleAddAllToGallery = () => {
    // Find files that aren't already in gallery
    const newItems = files.filter(
      (file) => !galleryItems.find((item) => item.id === file.id)
    );
    
    if (newItems.length === 0) {
      alert('All loaded files are already in the gallery');
      return;
    }

    const confirmed = window.confirm(`Add ${newItems.length} item${newItems.length > 1 ? 's' : ''} to gallery?`);
    if (confirmed) {
      newItems.forEach((file) => onSaveToGallery(file));
    }
  };

  const handleOpenMetadataForm = (item: FileItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingMetadataId(item.id);
    setMetadataForm({
      name: item.metadata?.name || '',
      place: item.metadata?.place || '',
      date: item.metadata?.date || '',
      author: item.metadata?.author || '',
    });
  };

  const handleSaveMetadata = () => {
    if (editingMetadataId) {
      onGalleryItemUpdateMetadata(editingMetadataId, metadataForm);
      setEditingMetadataId(null);
    }
  };

  const handleCancelMetadata = () => {
    setEditingMetadataId(null);
    setIsSettingImage(false);
  };

  const handleSetImageClick = () => {
    setIsSettingImage(true);
  };

  const handleImageFileSelect = async (file: File) => {
    if (!editingMetadataId) return;
    
    const reader = new FileReader();
    reader.onload = async (e) => {
      const url = e.target?.result as string;
      
      // Generate thumbnail
      let thumbnailUrl: string | undefined;
      try {
        thumbnailUrl = await generateThumbnail(url);
      } catch (error) {
        // Silently skip thumbnail generation - will use original image
      }
      
      setStaticGalleryItems(prev => 
        sortByPlace(prev.map(item => 
          item.id === editingMetadataId 
            ? { ...item, url, name: file.name, thumbnailUrl }
            : item
        ))
      );
      setIsSettingImage(false);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      handleImageFileSelect(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleImageFileSelect(file);
    }
  };

  const handleAddNewImageFileSelect = async (file: File) => {
    const newId = `static-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const fileType = detectFileType(file.name, file.type);

    if (fileType === 'model') {
      // Use object URL for 3D files (no base64 overhead)
      const url = URL.createObjectURL(file);
      const modelItem: StaticGalleryItem = { id: newId, url, name: file.name, type: 'model' };
      setStaticGalleryItems(prev => sortByPlace([...prev, modelItem]));
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      const url = e.target?.result as string;
      let thumbnailUrl: string | undefined;
      try {
        thumbnailUrl = await generateThumbnail(url);
      } catch {
        // silent
      }
      setStaticGalleryItems(prev => sortByPlace([
        ...prev,
        { id: newId, url, name: file.name, thumbnailUrl }
      ]));
    };
    reader.readAsDataURL(file);
  };

  const handleAddNewDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOverAddNew(false);

    if (e.dataTransfer.items) {
      const items = Array.from(e.dataTransfer.items);
      for (const item of items) {
        if (item.kind === 'file') {
          const entry = item.webkitGetAsEntry();
          if (entry) {
            await processEntry(entry);
          } else {
            const file = item.getAsFile();
            if (file) handleAddNewImageFileSelect(file);
          }
        }
      }
    } else {
      Array.from(e.dataTransfer.files).forEach(file => handleAddNewImageFileSelect(file));
    }
  };

  // Recursive function to process directory entries
  const processEntry = async (entry: any): Promise<void> => {
    if (entry.isFile) {
      entry.file((file: File) => {
        if (file.type.startsWith('image/') || file.type.startsWith('video/') || MODEL_EXTS.has(getFileExt(file.name))) {
          handleAddNewImageFileSelect(file);
        }
      });
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      reader.readEntries(async (entries: any[]) => {
        for (const childEntry of entries) {
          await processEntry(childEntry);
        }
      });
    }
  };

  const handleAddNewDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOverAddNew(true);
  };

  const handleAddNewDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOverAddNew(false);
  };

  const handleAddNewFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      // Process all selected files
      Array.from(files).forEach(file => {
        handleAddNewImageFileSelect(file);
      });
    }
  };

  const handleStartGalleryHeadingEdit = (galleryId: string, currentName: string) => {
    setEditingGalleryHeading(galleryId);
    setEditingGalleryName(currentName);
  };

  const handleSaveGalleryHeading = () => {
    if (editingGalleryHeading && editingGalleryName.trim()) {
      if (editingGalleryHeading === 'main' && onRenameMainGallery) {
        onRenameMainGallery(editingGalleryName.trim());
      } else if (onRenameCustomGallery) {
        onRenameCustomGallery(editingGalleryHeading, editingGalleryName.trim());
      }
    }
    setEditingGalleryHeading(null);
    setEditingGalleryName('');
  };

  const handleCancelGalleryHeadingEdit = () => {
    setEditingGalleryHeading(null);
    setEditingGalleryName('');
  };

  const handleGalleryHeadingKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSaveGalleryHeading();
    } else if (e.key === 'Escape') {
      handleCancelGalleryHeadingEdit();
    }
  };

  // Section header editing handlers
  const handleStartSectionHeaderEdit = (sectionName: string) => {
    setEditingSectionHeader(sectionName);
    setEditingSectionName(sectionName);
  };

  const handleSaveSectionHeader = () => {
    if (editingSectionHeader && editingSectionName.trim()) {
      const oldSectionName = editingSectionHeader;
      const newSectionName = editingSectionName.trim();
      
      // Update all items in this section to have the new place name
      setStaticGalleryItems(prev => 
        prev.map(item => 
          item.metadata?.place === oldSectionName 
            ? { ...item, metadata: { ...item.metadata, place: newSectionName } }
            : item
        )
      );
      
      // Update section order array
      setSectionOrder(prev => 
        prev.map(section => section === oldSectionName ? newSectionName : section)
      );
    }
    setEditingSectionHeader(null);
    setEditingSectionName('');
  };

  const handleCancelSectionHeaderEdit = () => {
    setEditingSectionHeader(null);
    setEditingSectionName('');
  };

  const handleSectionHeaderKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSaveSectionHeader();
    } else if (e.key === 'Escape') {
      handleCancelSectionHeaderEdit();
    }
  };

  // Section reordering handlers
  const handleOpenReorderDialog = (sectionName: string) => {
    setReorderDialogSection(sectionName);
  };

  const handleMoveSectionUp = () => {
    if (!reorderDialogSection) return;
    
    const currentIndex = sectionOrder.indexOf(reorderDialogSection);
    if (currentIndex > 0) {
      const newOrder = [...sectionOrder];
      [newOrder[currentIndex - 1], newOrder[currentIndex]] = [newOrder[currentIndex], newOrder[currentIndex - 1]];
      setSectionOrder(newOrder);
    }
  };

  const handleMoveSectionDown = () => {
    if (!reorderDialogSection) return;
    
    const currentIndex = sectionOrder.indexOf(reorderDialogSection);
    if (currentIndex < sectionOrder.length - 1) {
      const newOrder = [...sectionOrder];
      [newOrder[currentIndex], newOrder[currentIndex + 1]] = [newOrder[currentIndex + 1], newOrder[currentIndex]];
      setSectionOrder(newOrder);
    }
  };

  // Item reordering handlers
  const handleOpenItemReorderDialog = (itemId: string) => {
    setReorderDialogItem(itemId);
  };

  const handleMoveStaticItemUp = (itemId: string) => {
    const currentIndex = staticGalleryItems.findIndex(item => item.id === itemId);
    if (currentIndex > 0) {
      const newItems = [...staticGalleryItems];
      [newItems[currentIndex - 1], newItems[currentIndex]] = [newItems[currentIndex], newItems[currentIndex - 1]];
      setStaticGalleryItems(newItems);
      console.log('Moved item up. New order needs to be saved.');
    }
    setReorderDialogItem(null);
  };

  const handleMoveStaticItemDown = (itemId: string) => {
    const currentIndex = staticGalleryItems.findIndex(item => item.id === itemId);
    if (currentIndex < staticGalleryItems.length - 1) {
      const newItems = [...staticGalleryItems];
      [newItems[currentIndex], newItems[currentIndex + 1]] = [newItems[currentIndex + 1], newItems[currentIndex]];
      setStaticGalleryItems(newItems);
      console.log('Moved item down. New order needs to be saved.');
    }
    setReorderDialogItem(null);
  };

  // Save changes to static gallery
  const handleSaveStaticGallery = async () => {
    try {
      await saveStaticGalleryToStorage(staticGalleryItems);
      setSavedStaticGalleryItems(staticGalleryItems);
      setHasUnsavedChanges(false);
      console.log('✅ Static gallery saved successfully!', staticGalleryItems.length, 'items in order');
      alert(`Gallery order saved! ${staticGalleryItems.length} items will reload in this order.`);
    } catch (error) {
      console.error('Failed to save static gallery:', error);
      alert('Failed to save changes. Please try again.');
    }
  };

  // Discard changes to static gallery
  const handleDiscardStaticGalleryChanges = () => {
    if (window.confirm('Discard all unsaved changes?')) {
      setStaticGalleryItems(savedStaticGalleryItems);
      setHasUnsavedChanges(false);
    }
  };

  const handleStartGalleryDialogDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOverDialog(false);

    const saveFile = (file: File) => {
      const type = detectFileType(file.name, file.type);
      onSaveToGallery({
        id: `gallery-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        name: file.name,
        url: URL.createObjectURL(file),
        type,
      });
    };

    if (e.dataTransfer.items) {
      Array.from(e.dataTransfer.items).forEach(item => {
        if (item.kind === 'file') {
          const file = item.getAsFile();
          if (file) saveFile(file);
        }
      });
    } else {
      Array.from(e.dataTransfer.files).forEach(saveFile);
    }
    setShowStartGalleryDialog(false);
  };

  const handleStartGalleryDialogDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOverDialog(true);
  };

  const handleStartGalleryDialogDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOverDialog(false);
  };

  const handleStartGalleryFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      Array.from(files).forEach(file => {
        const type = detectFileType(file.name, file.type);
        if (type === 'model') {
          onSaveToGallery({
            id: `gallery-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            name: file.name,
            url: URL.createObjectURL(file),
            type,
          });
        } else {
          const reader = new FileReader();
          reader.onload = (ev) => {
            const url = ev.target?.result as string;
            onSaveToGallery({
              id: `gallery-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              name: file.name,
              url,
              type,
            });
          };
          reader.readAsDataURL(file);
        }
      });
    }
    setShowStartGalleryDialog(false);
  };

  const handleGalleryItemClick = (itemId: string, onSelectCallback: () => void) => {
    if (!clickCountRef.current[itemId]) {
      clickCountRef.current[itemId] = 0;
    }
    
    clickCountRef.current[itemId] += 1;

    if (clickCountRef.current[itemId] === 1) {
      // Single click - wait to see if it's a double click
      clickTimerRef.current[itemId] = setTimeout(() => {
        // Single click confirmed - just load the item
        onSelectCallback();
        clickCountRef.current[itemId] = 0;
      }, 300);
    } else if (clickCountRef.current[itemId] === 2) {
      // Double click - load item and scroll to top
      if (clickTimerRef.current[itemId]) {
        clearTimeout(clickTimerRef.current[itemId]);
      }
      onSelectCallback();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      clickCountRef.current[itemId] = 0;
    }
  };

  // Load persisted splat slots from IndexedDB on mount
  useEffect(() => {
    loadSplatSlots().then(records => {
      records.sort((a, b) => a.index - b.index);
      const slots: SplatSlot[] = records.map(r => {
        const blob = new Blob([r.data], { type: 'application/octet-stream' });
        return { index: r.index, name: r.name, blobUrl: URL.createObjectURL(blob) };
      });
      setSplatSlots(slots);
    }).catch(() => {});
  }, []);

  const handleSplatFileAdd = async (file: File) => {
    const data = await file.arrayBuffer();
    const nextIndex = splatSlots.length > 0 ? Math.max(...splatSlots.map(s => s.index)) + 1 : 0;
    await saveSplatSlot({ index: nextIndex, name: file.name, data });
    const blob = new Blob([data], { type: 'application/octet-stream' });
    const blobUrl = URL.createObjectURL(blob);
    setSplatSlots(prev => [...prev, { index: nextIndex, name: file.name, blobUrl }]);
  };

  const handleRemoveSplatSlot = async (index: number) => {
    await deleteSplatSlot(index);
    setSplatSlots(prev => {
      const slot = prev.find(s => s.index === index);
      if (slot?.blobUrl) URL.revokeObjectURL(slot.blobUrl);
      return prev.filter(s => s.index !== index);
    });
  };

  const handleClearSplatGallery = async () => {
    const confirmed = window.confirm('Do you really want to clear the 3D splats gallery?');
    if (!confirmed) return;
    await clearAllSplatSlots();
    setSplatSlots(prev => { prev.forEach(s => URL.revokeObjectURL(s.blobUrl)); return []; });
  };

  // Deactivate splat frame when user clicks outside it
  useEffect(() => {
    if (!splatFrameActive) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (splatFeatureContainerRef.current && !splatFeatureContainerRef.current.contains(e.target as Node)) {
        setSplatFrameActive(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside, true);
    return () => document.removeEventListener('mousedown', handleClickOutside, true);
  }, [splatFrameActive]);

  const handleSplatResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = splatFeatureHeight;
    const onMove = (ev: MouseEvent) => {
      setSplatFeatureHeight(Math.max(120, Math.min(600, startHeight + ev.clientY - startY)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const displayedFiles = isLoadedFilesCollapsed ? files.slice(0, 3) : files;

  return (
    <div className="w-full p-4 space-y-6" style={{ willChange: 'scroll-position' }}>
      {/* Permanent Gallery Section */}
      <div className="mt-8 pt-6 border-t border-gray-300">
        {/* Location preview pills — above the Main Gallery header */}
        {staticGalleryItems.length > 0 && (
          <div className="flex gap-4 mb-3">
            {Array.from(groupByPlace(staticGalleryItems).entries()).map(([place, items]) => {
              const firstItem = items[0];
              const thumbSrc = firstItem?.thumbnailUrl || firstItem?.url;
              return (
                <button
                  key={place}
                  className="group flex flex-col flex-1 min-w-0 rounded-xl overflow-hidden border border-gray-200 hover:border-blue-400 hover:shadow-md transition-all bg-white text-left"
                  onClick={() => {
                    setIsMainGalleryCollapsed(false);
                    setCollapsedPlaceSections(prev => {
                      const next = new Set(prev);
                      next.delete(place);
                      return next;
                    });
                  }}
                  title={`Open ${place} gallery`}
                >
                  <div className="w-full overflow-hidden" style={{ height: '12rem' }}>
                    {thumbSrc && (
                      <img
                        src={thumbSrc}
                        alt={place}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                    )}
                  </div>
                  <div className="px-2 py-1.5 border-t border-gray-100">
                    <p className="text-[10px] font-semibold text-gray-800 leading-tight tracking-widest">{place.toUpperCase()}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <button
              className="flex items-center gap-1 hover:opacity-70 transition-opacity"
              onClick={() => setIsMainGalleryCollapsed(v => !v)}
              aria-label={isMainGalleryCollapsed ? 'Expand Main Gallery' : 'Collapse Main Gallery'}
            >
              {isMainGalleryCollapsed ? <ChevronRight className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
            </button>
            {editingGalleryHeading === 'main' ? (
              <input
                type="text"
                value={editingGalleryName}
                onChange={(e) => setEditingGalleryName(e.target.value)}
                onKeyDown={handleGalleryHeadingKeyDown}
                onBlur={handleSaveGalleryHeading}
                autoFocus
                className="px-2 py-1 border border-gray-300 rounded focus:outline-none focus:border-blue-500 font-bold"
              />
            ) : (
              <h3
                className="font-bold cursor-pointer hover:bg-gray-100 inline-block px-2 py-1 rounded"
                onDoubleClick={() => handleStartGalleryHeadingEdit('main', mainGalleryName || 'Main Gallery')}
                title="Double-click to edit gallery name"
                style={{ fontFamily: "'Saira Stencil One', system-ui", textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '1.1rem' }}
              >
                {mainGalleryName || 'Main Gallery'}
                {isGeneratingThumbnails && (
                  <span className="ml-2 text-xs text-gray-500 font-normal">
                    (optimizing images...)
                  </span>
                )}
              </h3>
            )}

            {/* Save/Discard buttons - shown when there are unsaved changes */}
            {hasUnsavedChanges && (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSaveStaticGallery}
                  className="flex items-center gap-1 px-3 py-1.5 text-sm bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-colors font-medium"
                  title="Save all changes to Main Gallery"
                >
                  <span>💾</span>
                  <span>Save changes</span>
                </button>
                <button
                  onClick={handleDiscardStaticGalleryChanges}
                  className="flex items-center gap-1 px-2 py-1.5 text-sm text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded transition-colors"
                  title="Discard all unsaved changes"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

        </div>

        {/* Render items grouped by section with headers */}
        {!isMainGalleryCollapsed && <div className="space-y-6">
          {Array.from(groupByPlace(staticGalleryItems)).map(([sectionName, sectionItems]) => (
            <div key={sectionName}>
              {/* Section Header - Editable */}
              {editingSectionHeader === sectionName ? (
                <input
                  type="text"
                  value={editingSectionName}
                  onChange={(e) => setEditingSectionName(e.target.value)}
                  onKeyDown={handleSectionHeaderKeyDown}
                  onBlur={handleSaveSectionHeader}
                  autoFocus
                  className="px-2 py-1 mb-2 text-sm font-semibold border border-blue-500 rounded focus:outline-none focus:border-blue-600"
                />
              ) : (
                <div className="flex items-center gap-2 mb-2 relative">
                  <button
                    className="flex items-center hover:opacity-70 transition-opacity"
                    onClick={() => setCollapsedPlaceSections(prev => {
                      const next = new Set(prev);
                      if (next.has(sectionName)) next.delete(sectionName);
                      else next.add(sectionName);
                      return next;
                    })}
                    aria-label={collapsedPlaceSections.has(sectionName) ? `Expand ${sectionName}` : `Collapse ${sectionName}`}
                  >
                    {collapsedPlaceSections.has(sectionName) ? <ChevronRight className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
                  </button>
                  <div className="relative">
                    <span
                      className="text-gray-400 cursor-pointer hover:text-gray-600"
                      title="Hover to reorder section"
                      onMouseEnter={() => handleOpenReorderDialog(sectionName)}
                    >
                      ⋮⋮
                    </span>
                    
                    {/* Reorder Dialog */}
                    {reorderDialogSection === sectionName && (
                      <div 
                        className="absolute left-0 top-6 bg-white border border-gray-300 rounded-lg shadow-lg p-2 z-50 flex flex-col gap-1"
                        onMouseLeave={() => setReorderDialogSection(null)}
                      >
                        <button
                          onClick={handleMoveSectionUp}
                          disabled={sectionOrder.indexOf(sectionName) === 0}
                          className="px-3 py-1.5 text-xs bg-gray-100 hover:bg-gray-200 disabled:bg-gray-50 disabled:text-gray-300 disabled:cursor-not-allowed rounded flex items-center gap-1.5 transition-colors"
                          title="Move section up"
                        >
                          <span>↑</span> Move Up
                        </button>
                        <button
                          onClick={handleMoveSectionDown}
                          disabled={sectionOrder.indexOf(sectionName) === sectionOrder.length - 1}
                          className="px-3 py-1.5 text-xs bg-gray-100 hover:bg-gray-200 disabled:bg-gray-50 disabled:text-gray-300 disabled:cursor-not-allowed rounded flex items-center gap-1.5 transition-colors"
                          title="Move section down"
                        >
                          <span>↓</span> Move Down
                        </button>
                      </div>
                    )}
                  </div>
                  <h4 
                    className="text-sm font-semibold text-stone-700 px-2 py-1 rounded cursor-pointer hover:bg-gray-100 inline-block"
                    onClick={() => handleStartSectionHeaderEdit(sectionName)}
                    title="Click to edit section name"
                    style={{ fontFamily: "'Saira Stencil One', system-ui", textTransform: 'uppercase', letterSpacing: '0.05em' }}
                  >
                    {sectionName}
                  </h4>
                </div>
              )}
              
              {/* Osaka attribution line */}
              {sectionName === 'OSAKA' && !collapsedPlaceSections.has(sectionName) && (
                <p className="text-xs text-stone-500 italic mb-2 leading-snug">
                  Built research by the Architectural Body Research Group of Kansai University&apos;s Inst. of Occidental and Oriental Studies, Osaka Oct. 2024.
                </p>
              )}

              {/* Section Grid */}
              {!collapsedPlaceSections.has(sectionName) && <div className="grid grid-cols-3 gap-2" style={{ contentVisibility: 'auto' }}>
                {sectionItems.map((staticItem) => {
                  const isEditing = editingMetadataId === staticItem.id;
                  const itemMetadata = staticItem as any;
            
            return (
              <div
                key={staticItem.id}
                className="relative aspect-square cursor-pointer rounded-lg overflow-hidden border-2 border-gray-200 hover:border-blue-500 transition-colors group"
                onClick={(e) => {
                  // Check if click is on a button or input
                  const target = e.target as HTMLElement;
                  if (target.closest('button') || target.closest('input') || target.closest('form')) {
                    return;
                  }
                  
                  if (!isEditing) {
                    console.log('Static gallery item clicked:', staticItem.name, 'URL:', staticItem.url);
                    handleGalleryItemClick(staticItem.id, () => {
                      console.log('About to call onFileSelect for:', staticItem.name);
                      const fileItem = {
                        ...staticItem,
                        type: (staticItem.type || 'image') as 'image' | 'video' | 'model',
                      };
                      console.log('FileItem to be passed:', fileItem);
                      onFileSelect(fileItem);
                      
                      // Also call onGalleryItemSelect to update navigation index
                      if (onGalleryItemSelect) {
                        console.log('Calling onGalleryItemSelect for:', staticItem.name);
                        onGalleryItemSelect(staticItem);
                      }
                    });
                  }
                }}
                title={staticItem.name}
                style={{ transform: 'translateZ(0)', willChange: 'transform' }}
              >
                {staticItem.type === 'model' ? (
                  <ModelThumbnail name={staticItem.name} />
                ) : (
                  <Interactive360Thumbnail
                    src={staticItem.thumbnailUrl || staticItem.url}
                    alt={staticItem.name}
                    className="w-full h-full"
                  />
                )}
                
                {/* Reorder Handle - shown on hover at top left */}
                {!isEditing && (
                  <div className="absolute top-1 left-1 pointer-events-auto z-10">
                    <div className="relative">
                      <div 
                        className="w-6 h-6 rounded bg-gray-700 bg-opacity-70 hover:bg-opacity-90 flex items-center justify-center cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity" 
                        title="Hover to reorder item"
                        onMouseEnter={() => handleOpenItemReorderDialog(staticItem.id)}
                      >
                        <span className="text-white text-lg leading-none" style={{ letterSpacing: '-2px' }}>⋮⋮</span>
                      </div>
                      
                      {/* Reorder Dialog */}
                      {reorderDialogItem === staticItem.id && (
                        <div 
                          className="absolute left-0 top-7 bg-white border border-gray-300 rounded shadow-lg px-2 py-1 z-50 flex items-center gap-2"
                          onMouseLeave={() => setReorderDialogItem(null)}
                        >
                          <div className="flex flex-col gap-0.5">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveStaticItemUp(staticItem.id);
                              }}
                              disabled={staticGalleryItems.findIndex(item => item.id === staticItem.id) === 0}
                              className="p-0 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors rounded"
                              title="Move up"
                            >
                              <ChevronUp className="w-3 h-3" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveStaticItemDown(staticItem.id);
                              }}
                              disabled={staticGalleryItems.findIndex(item => item.id === staticItem.id) === staticGalleryItems.length - 1}
                              className="p-0 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors rounded"
                              title="Move down"
                            >
                              <ChevronDown className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="text-xs whitespace-nowrap">Move up/down</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                
                {/* Metadata Info Card - shown on hover */}
                {!isEditing && (
                  <div className="absolute inset-0 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-2 pointer-events-none">
                    <div className="space-y-1">
                      <h4 className="text-sm font-semibold truncate text-stone-700">
                        {itemMetadata.metadata?.place || staticItem.name}
                      </h4>
                      {itemMetadata.metadata?.date && (
                        <p className="text-xs text-stone-600 truncate">
                          {itemMetadata.metadata.date}
                        </p>
                      )}
                      {itemMetadata.metadata?.author && (
                        <p className="text-xs text-stone-600 truncate">
                          {itemMetadata.metadata.author}
                        </p>
                      )}
                    </div>
                  </div>
                )}
                
                {/* Control button - shown on hover */}
                {!isEditing && (
                  <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-auto">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSaveToGallery({
                          id: staticItem.id,
                          name: staticItem.name,
                          url: staticItem.url,
                          type: (staticItem.type || 'image') as 'image' | 'video' | 'model',
                          metadata: itemMetadata.metadata
                        });
                      }}
                      className="w-6 h-6 rounded-full bg-blue-600 bg-opacity-90 hover:bg-opacity-100 flex items-center justify-center transition-colors"
                      aria-label="Save to new gallery"
                      title="Save to new gallery"
                    >
                      <Bookmark className="w-3.5 h-3.5 text-white" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingMetadataId(staticItem.id);
                        setMetadataForm({
                          name: itemMetadata.metadata?.name || '',
                          place: itemMetadata.metadata?.place || '',
                          date: itemMetadata.metadata?.date || '',
                          author: itemMetadata.metadata?.author || '',
                        });
                      }}
                      className="w-6 h-6 rounded-full bg-cyan-500 bg-opacity-90 hover:bg-opacity-100 flex items-center justify-center transition-colors"
                      aria-label="Edit info"
                      title="Edit info"
                    >
                      <Info className="w-3.5 h-3.5 text-white" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const confirmed = window.confirm('Remove this item from the gallery?');
                        if (confirmed) {
                          setStaticGalleryItems(sortByPlace(staticGalleryItems.filter((item) => item.id !== staticItem.id)));
                        }
                      }}
                      className="w-6 h-6 rounded-full bg-pink-500 bg-opacity-90 hover:bg-opacity-100 flex items-center justify-center transition-colors"
                      aria-label="Remove from gallery"
                      title="Remove from gallery"
                    >
                      <X className="w-3.5 h-3.5 text-white" />
                    </button>
                  </div>
                )}

                {/* Metadata Edit Overlay - shown when editing this item */}
                {isEditing && (
                  <div className="absolute inset-0 backdrop-blur-md flex items-center justify-center p-2" onClick={(e) => e.stopPropagation()}>
                    <div className="bg-white bg-opacity-95 rounded-lg p-3 w-full shadow-xl">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-semibold text-stone-700">Edit Info</h4>
                          <button
                            onClick={handleSetImageClick}
                            className="text-[10px] text-blue-600 hover:text-blue-800 hover:underline"
                          >
                            Set Image
                          </button>
                        </div>
                        <button
                          onClick={handleCancelMetadata}
                          className="p-0.5 rounded hover:bg-gray-100 transition-colors"
                          aria-label="Close"
                        >
                          <X className="w-3.5 h-3.5 text-gray-600" />
                        </button>
                      </div>
                      
                      {!isSettingImage ? (
                        <>
                          <div className="space-y-2">
                            <div>
                              <label className="block text-[10px] mb-0.5 text-stone-700">Name:</label>
                              <input
                                type="text"
                                value={metadataForm.name}
                                onChange={(e) => setMetadataForm({ ...metadataForm, name: e.target.value })}
                                className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:border-blue-500 bg-white"
                                placeholder="Name"
                              />
                            </div>
                            
                            <div>
                              <label className="block text-[10px] mb-0.5 text-stone-700">Place:</label>
                              <input
                                type="text"
                                value={metadataForm.place}
                                onChange={(e) => setMetadataForm({ ...metadataForm, place: e.target.value })}
                                className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:border-blue-500 bg-white"
                                placeholder="Place"
                              />
                            </div>
                            
                            <div>
                              <label className="block text-[10px] mb-0.5 text-stone-700">Date:</label>
                              <input
                                type="text"
                                value={metadataForm.date}
                                onChange={(e) => setMetadataForm({ ...metadataForm, date: e.target.value })}
                                className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:border-blue-500 bg-white"
                                placeholder="Date"
                              />
                            </div>
                            
                            <div>
                              <label className="block text-[10px] mb-0.5 text-stone-700">Author / Source:</label>
                              <input
                                type="text"
                                value={metadataForm.author}
                                onChange={(e) => setMetadataForm({ ...metadataForm, author: e.target.value })}
                                className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:border-blue-500 bg-white"
                                placeholder="Author or source"
                              />
                            </div>
                          </div>
                          
                          <div className="flex gap-1.5 mt-3">
                            <button
                              onClick={() => {
                                // Save metadata to the static gallery item and sort by Place
                                setStaticGalleryItems(prev => 
                                  sortByPlace(prev.map(item => 
                                    item.id === staticItem.id 
                                      ? { ...item, metadata: metadataForm }
                                      : item
                                  ))
                                );
                                handleCancelMetadata();
                              }}
                              className="flex-1 px-2 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                            >
                              Save
                            </button>
                            <button
                              onClick={handleCancelMetadata}
                              className="flex-1 px-2 py-1 text-xs bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        </>
                      ) : (
                        <div
                          className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors ${
                            isDraggingOver ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                          }`}
                          onDrop={handleDrop}
                          onDragOver={handleDragOver}
                          onDragLeave={handleDragLeave}
                        >
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleFileInputChange}
                            className="hidden"
                          />
                          <p className="text-[10px] text-gray-600 mb-2">
                            Drag & drop an image here
                          </p>
                          <p className="text-[10px] text-gray-500 mb-2">or</p>
                          <button
                            onClick={() => fileInputRef.current?.click()}
                            className="px-3 py-1.5 text-[10px] bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                          >
                            Select Image
                          </button>
                          <button
                            onClick={() => setIsSettingImage(false)}
                            className="block w-full mt-2 px-2 py-1 text-[10px] bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
                          >
                            Back
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          
          {/* Add New Item Square */}
          <div
            className={`relative aspect-square cursor-pointer rounded-lg overflow-hidden border-2 border-dashed transition-colors ${
              isDraggingOverAddNew ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400'
            }`}
            onClick={() => addNewFileInputRef.current?.click()}
            onDrop={handleAddNewDrop}
            onDragOver={handleAddNewDragOver}
            onDragLeave={handleAddNewDragLeave}
            title="Add image, video, or 3D model to gallery"
          >
            <input
              ref={addNewFileInputRef}
              type="file"
              accept={ACCEPT_ALL}
              multiple
              webkitdirectory=""
              onChange={handleAddNewFileInputChange}
              className="hidden"
            />
            <div className="w-full h-full flex items-center justify-center bg-gray-50">
              <Plus className="w-16 h-16 text-gray-400" strokeWidth={1.5} />
            </div>
          </div>
              </div>}
            </div>
          ))}

        </div>}
      </div>

      {/* 3D Splats + New Gallery share the same field */}
      {/* 3D Splats Section */}
      <div className="pt-2">
        <div className="flex items-center gap-2 mb-2">
          <button
            className="flex items-center gap-1 hover:opacity-70 transition-opacity"
            onClick={() => setIsSplatsCollapsed(v => !v)}
            aria-label={isSplatsCollapsed ? 'Expand 3D Splats' : 'Collapse 3D Splats'}
          >
            {isSplatsCollapsed ? <ChevronRight className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
          </button>
          <h3
            className="font-bold inline-block px-2 py-1 rounded"
            style={{ fontFamily: "'Saira Stencil One', system-ui", textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '1.1rem' }}
          >
            3D Splats
          </h3>
          {splatSlots.length > 0 && (
            <button
              onClick={handleClearSplatGallery}
              className="ml-auto flex items-center gap-1 px-2 py-1 text-xs bg-pink-500 text-white rounded hover:bg-pink-600 transition-colors"
              title="Clear all splats"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>
        {!isSplatsCollapsed && (
          <div className="flex flex-col gap-2">
            <div
              ref={splatFeatureContainerRef}
              className="relative rounded-lg overflow-hidden border border-gray-200 bg-black"
              style={{ height: splatFeatureHeight }}
            >
              {splatFeatureType === 'iframe' ? (
                <iframe
                  key={splatFeatureSrc}
                  src={splatFeatureSrc}
                  title="Polycam capture viewer"
                  style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
                  allowFullScreen
                />
              ) : splatFeatureFile ? (
                <div className="w-full h-full">
                  <Model3DViewer url={splatFeatureFile.url} fileName={splatFeatureFile.name} />
                </div>
              ) : null}
              {!splatFrameActive && (
                <div
                  className="absolute inset-0 z-10 flex items-end justify-center pb-4 cursor-pointer"
                  style={{ touchAction: 'pan-y' }}
                  onClick={() => setSplatFrameActive(true)}
                >
                  <div className="flex items-center gap-1.5 bg-black/50 text-white/80 text-xs px-3 py-1.5 rounded-full backdrop-blur-sm select-none pointer-events-none">
                    <MousePointer2 className="w-3 h-3" />
                    <span>Click to interact</span>
                  </div>
                </div>
              )}
              {(() => {
                const polycamId = splatFeatureType === 'iframe'
                  ? (splatFeatureSrc.match(/capture\/([^/]+)\/embed/) ?? [])[1] ?? ''
                  : '';
                const place = POLYCAM_PLACE[polycamId.toUpperCase()] ?? POLYCAM_PLACE[polycamId] ?? '';
                const title = SITE_TITLES[place] ?? '';
                return title ? (
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
                    <div className="bg-gray-300/75 text-gray-800 text-xs px-5 py-2 rounded-full backdrop-blur-sm tracking-wide text-center max-w-xs">
                      {title}
                    </div>
                  </div>
                ) : null;
              })()}
              <div
                className="absolute bottom-0 left-0 right-0 h-2 bg-gray-400/70 cursor-ns-resize hover:bg-gray-400/90 transition-all flex items-center justify-center group z-20"
                onMouseDown={handleSplatResizeStart}
              >
                <div className="w-12 h-1 bg-gray-600 rounded-full opacity-50 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>
            <button
              className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 transition-colors py-1 select-none"
              onClick={() => setIsSplatsMoreExpanded(v => !v)}
            >
              {isSplatsMoreExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              <span>more</span>
            </button>
            {isSplatsMoreExpanded && (
              <div className="grid grid-cols-3 gap-2">
                {[
                  'fdd50640-1b9e-4e85-815a-43c55de447d5',
                  '32EC0272-C67B-49D8-BA8E-89B280D1C2F5',
                  '4870D823-90B4-45A8-8541-4D6EF979CB78',
                  'A5E0408B-2471-4958-82D7-0AC3FA2BB1E2',
                  '48AE85C4-4B06-4BD3-955B-D162ABA79654',
                  '6e0069b7-4604-40ee-a464-95bef6a7d9b3',
                ].map(id => {
                  const embedUrl = `https://poly.cam/capture/${id}/embed`;
                  const isActive = splatFeatureType === 'iframe' && splatFeatureSrc === embedUrl;
                  return (
                    <div
                      key={id}
                      className={`relative aspect-square rounded-lg overflow-hidden border-2 cursor-pointer transition-colors ${isActive ? 'border-blue-500' : 'border-gray-200 hover:border-blue-400'}`}
                      onClick={() => { setSplatFeatureSrc(embedUrl); setSplatFeatureType('iframe'); setSplatFrameActive(false); }}
                      title="Click to open in feature viewer"
                    >
                      <iframe
                        src={embedUrl}
                        title="Polycam capture viewer"
                        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none', pointerEvents: 'none' }}
                        tabIndex={-1}
                      />
                      <div className="absolute inset-0" />
                    </div>
                  );
                })}
                {splatSlots.map(slot => (
                  <div
                    key={slot.index}
                    className={`relative aspect-square cursor-pointer rounded-lg overflow-hidden border-2 transition-colors group ${
                      splatFeatureType === 'model' && splatFeatureFile?.url === slot.blobUrl
                        ? 'border-blue-500'
                        : 'border-gray-200 hover:border-blue-400'
                    }`}
                    onClick={() => { setSplatFeatureFile({ url: slot.blobUrl, name: slot.name }); setSplatFeatureType('model'); setSplatFrameActive(false); }}
                    title={slot.name}
                  >
                    <ModelThumbnail name={slot.name} />
                    <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-1.5 py-1">
                      <p className="text-white text-[9px] truncate leading-tight">{slot.name}</p>
                    </div>
                    <button
                      onClick={e => { e.stopPropagation(); handleRemoveSplatSlot(slot.index); }}
                      className="absolute top-1 right-1 w-5 h-5 rounded bg-red-600/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Remove splat"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                <div
                  className={`relative aspect-square cursor-pointer rounded-lg overflow-hidden border-2 border-dashed transition-colors ${
                    splatDraggingOver ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400'
                  }`}
                  onClick={() => splatAddInputRef.current?.click()}
                  onDrop={async e => {
                    e.preventDefault();
                    setSplatDraggingOver(false);
                    const file = Array.from(e.dataTransfer.files).find(f => f.name.toLowerCase().endsWith('.ply'));
                    if (file) await handleSplatFileAdd(file);
                  }}
                  onDragOver={e => { e.preventDefault(); setSplatDraggingOver(true); }}
                  onDragLeave={() => setSplatDraggingOver(false)}
                  title="Drop a .ply file here, or click to upload"
                >
                  <input
                    ref={splatAddInputRef}
                    type="file"
                    accept=".ply"
                    onChange={async e => {
                      const f = e.target.files?.[0];
                      if (f) await handleSplatFileAdd(f);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <div className="w-full h-full flex items-center justify-center bg-gray-50">
                    <Plus className="w-16 h-16 text-gray-400" strokeWidth={1.5} />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* New Gallery Section */}
      <div className="pt-2">
      {galleryItems.length > 0 ? (
        <div>
          <div className="flex items-center justify-between mb-3">
            <button
              className="flex items-center gap-2 hover:opacity-70 transition-opacity"
              onClick={() => setIsNewGalleryCollapsed(v => !v)}
              aria-label={isNewGalleryCollapsed ? 'Expand New Gallery' : 'Collapse New Gallery'}
            >
              {isNewGalleryCollapsed ? <ChevronRight className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
              <h3 className="font-bold pl-2" style={{ fontFamily: "'Saira Stencil One', system-ui", textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '1.1rem' }}>New Gallery ({galleryItems.length} items)</h3>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSaveNewGallery}
                className="flex items-center gap-1 px-3 py-1.5 text-sm bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-colors"
                title="Save this gallery with a custom name"
              >
                <Bookmark className="w-4 h-4" />
                <span>Save new gallery</span>
              </button>
              <button
                type="button"
                onClick={onClearNewGallery}
                className="flex items-center gap-1 px-3 py-1.5 text-sm bg-pink-500 text-white rounded-lg hover:bg-pink-600 transition-colors"
                title="Clear all items from New Gallery"
              >
                <X className="w-4 h-4" />
                <span>Clear new gallery</span>
              </button>
            </div>
          </div>
          {!isNewGalleryCollapsed && <div className="grid grid-cols-3 gap-2" style={{ contentVisibility: 'auto' }}>
            {galleryItems.map((item, index) => (
              <DraggableGalleryItem
                key={item.id}
                item={item}
                index={index}
                totalItems={galleryItems.length}
                onFileSelect={onFileSelect}
                isSelected={selectedFileId === item.id}
                onMoveUp={() => onMoveGalleryItemUp(index)}
                onMoveDown={() => onMoveGalleryItemDown(index)}
                editingMetadataId={editingMetadataId}
                onOpenMetadata={handleOpenMetadataForm}
                onRemove={(e) => {
                  e.stopPropagation();
                  onGalleryItemRemove(item.id);
                }}
                renderMetadataOverlay={() =>
                  editingMetadataId === item.id ? (
                    <div className="absolute inset-0 backdrop-blur-md flex items-center justify-center p-2" onClick={(e) => e.stopPropagation()}>
                      <div className="bg-white bg-opacity-95 rounded-lg p-3 w-full shadow-xl">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="text-xs font-semibold text-stone-700">Edit Info</h4>
                          <button
                            onClick={handleCancelMetadata}
                            className="p-0.5 rounded hover:bg-gray-100 transition-colors"
                            aria-label="Close"
                          >
                            <X className="w-3.5 h-3.5 text-gray-600" />
                          </button>
                        </div>
                        <div className="space-y-2">
                          <div>
                            <label className="block text-[10px] mb-0.5 text-stone-700">Name:</label>
                            <input
                              type="text"
                              value={metadataForm.name}
                              onChange={(e) => setMetadataForm({ ...metadataForm, name: e.target.value })}
                              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:border-blue-500 bg-white"
                              placeholder="Name"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] mb-0.5 text-stone-700">Place:</label>
                            <input
                              type="text"
                              value={metadataForm.place}
                              onChange={(e) => setMetadataForm({ ...metadataForm, place: e.target.value })}
                              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:border-blue-500 bg-white"
                              placeholder="Place"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] mb-0.5 text-stone-700">Date:</label>
                            <input
                              type="text"
                              value={metadataForm.date}
                              onChange={(e) => setMetadataForm({ ...metadataForm, date: e.target.value })}
                              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:border-blue-500 bg-white"
                              placeholder="Date"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] mb-0.5 text-stone-700">Author / Source:</label>
                            <input
                              type="text"
                              value={metadataForm.author}
                              onChange={(e) => setMetadataForm({ ...metadataForm, author: e.target.value })}
                              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:border-blue-500 bg-white"
                              placeholder="Author or source"
                            />
                          </div>
                        </div>
                        <div className="flex gap-1.5 mt-3">
                          <button
                            onClick={handleSaveMetadata}
                            className="flex-1 px-2 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                          >
                            Save
                          </button>
                          <button
                            onClick={handleCancelMetadata}
                            className="flex-1 px-2 py-1 text-xs bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null
                }
              />
            ))}
          </div>}
        </div>
      ) : (
        <div>
          <button
            className="flex items-center gap-2 hover:opacity-70 transition-opacity mb-3"
            onClick={() => setIsNewGalleryCollapsed(v => !v)}
            aria-label={isNewGalleryCollapsed ? 'Expand New Gallery' : 'Collapse New Gallery'}
          >
            {isNewGalleryCollapsed ? <ChevronRight className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
            <h3 className="font-bold pl-2" style={{ fontFamily: "'Saira Stencil One', system-ui", textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '1.1rem' }}>New Gallery</h3>
          </button>
          {!isNewGalleryCollapsed && <>
          <p className="text-center text-sm mb-6">
            <button
              onClick={() => setShowStartGalleryDialog(true)}
              className="text-emerald-600 hover:text-emerald-700 font-semibold hover:underline cursor-pointer"
            >
              Start a Gallery
            </button>
          </p>

          {/* How to */}
          <h3 className="mb-4 font-bold">How to</h3>
          <div className="grid grid-cols-3 gap-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Upload className="w-4 h-4 text-emerald-600" />
                <h4 className="text-sm font-semibold text-stone-700">Load an Image to View</h4>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">
                Upload 360° images or videos by clicking the upload button or dragging files directly onto the viewer. Once loaded, drag to rotate your view in any direction, and scroll to zoom in or out. Use the reset button to return to the default viewing angle.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Bookmark className="w-4 h-4 text-blue-600" />
                <h4 className="text-sm font-semibold text-stone-700">Save Images to Gallery</h4>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">
                Click the bookmark icon next to any loaded file to save it to your personal gallery. Gallery items persist across sessions and include editable metadata fields for name, location, date, and author. Click any thumbnail to instantly load it into the viewer.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <PenTool className="w-4 h-4 text-purple-600" />
                <h4 className="text-sm font-semibold text-stone-700">Annotate Images</h4>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">
                Activate annotation mode using the pen icon at the top right of the viewer. Click anywhere on the 360° scene to place marker spots that remain pinned to their coordinates. Annotations save with gallery items and can be individually removed or cleared all at once.
              </p>
            </div>
          </div>
          </>}
        </div>
      )}
      </div>

      {/* Custom Saved Galleries */}
      {customGalleries.map((gallery) => (
        <div key={gallery.id} className="mt-8 pt-6 border-t border-gray-300">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <button
                className="flex items-center hover:opacity-70 transition-opacity"
                onClick={() => setCollapsedCustomGalleries(prev => {
                  const next = new Set(prev);
                  if (next.has(gallery.id)) next.delete(gallery.id);
                  else next.add(gallery.id);
                  return next;
                })}
                aria-label={collapsedCustomGalleries.has(gallery.id) ? `Expand ${gallery.name}` : `Collapse ${gallery.name}`}
              >
                {collapsedCustomGalleries.has(gallery.id) ? <ChevronRight className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
              </button>
              {editingGalleryHeading === gallery.id ? (
                <input
                  type="text"
                  value={editingGalleryName}
                  onChange={(e) => setEditingGalleryName(e.target.value)}
                  onKeyDown={handleGalleryHeadingKeyDown}
                  onBlur={handleSaveGalleryHeading}
                  autoFocus
                  className="px-2 py-1 border border-gray-300 rounded focus:outline-none focus:border-blue-500 font-bold"
                />
              ) : (
                <h3
                  className="font-bold cursor-pointer hover:bg-gray-100 inline-block px-2 py-1 rounded"
                  onDoubleClick={() => handleStartGalleryHeadingEdit(gallery.id, gallery.name)}
                  title="Double-click to edit gallery name"
                  style={{ fontFamily: "'Saira Stencil One', system-ui", textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '1.1rem' }}
                >
                  {gallery.name}
                </h3>
              )}
            </div>
            <button
              onClick={() => onRemoveCustomGallery(gallery.id)}
              className="p-1 rounded-full hover:bg-red-100 transition-colors"
              title="Remove this gallery"
            >
              <X className="w-5 h-5 text-red-600" />
            </button>
          </div>
          {!collapsedCustomGalleries.has(gallery.id) && <div className="grid grid-cols-3 gap-2" style={{ contentVisibility: 'auto' }}>
            {gallery.items.map((item, index) => (
              <DraggableGalleryItem
                key={item.id}
                item={item}
                index={index}
                totalItems={gallery.items.length}
                onFileSelect={onFileSelect}
                isSelected={selectedFileId === item.id}
                onMoveUp={() => onMoveCustomGalleryItemUp(gallery.id, index)}
                onMoveDown={() => onMoveCustomGalleryItemDown(gallery.id, index)}
                editingMetadataId={editingMetadataId}
                onOpenMetadata={(item, e) => {
                  e.stopPropagation();
                  setEditingMetadataId(item.id);
                  setMetadataForm({
                    name: item.metadata?.name || '',
                    place: item.metadata?.place || '',
                    date: item.metadata?.date || '',
                    author: item.metadata?.author || '',
                  });
                }}
                onRemove={(e) => {
                  e.stopPropagation();
                  onCustomGalleryItemRemove(gallery.id, item.id);
                }}
                renderMetadataOverlay={() =>
                  editingMetadataId === item.id ? (
                    <div className="absolute inset-0 backdrop-blur-md flex items-center justify-center p-2" onClick={(e) => e.stopPropagation()}>
                      <div className="bg-white bg-opacity-95 rounded-lg p-3 w-full shadow-xl">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="text-xs font-semibold text-stone-700">Edit Info</h4>
                          <button
                            onClick={() => setEditingMetadataId(null)}
                            className="p-0.5 rounded hover:bg-gray-100 transition-colors"
                            aria-label="Close"
                          >
                            <X className="w-3.5 h-3.5 text-gray-600" />
                          </button>
                        </div>
                        
                        <div className="space-y-2">
                          <div>
                            <label className="block text-[10px] mb-0.5 text-stone-700">Name:</label>
                            <input
                              type="text"
                              value={metadataForm.name}
                              onChange={(e) => setMetadataForm({ ...metadataForm, name: e.target.value })}
                              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:border-blue-500 bg-white"
                              placeholder="Name"
                            />
                          </div>
                          
                          <div>
                            <label className="block text-[10px] mb-0.5 text-stone-700">Place:</label>
                            <input
                              type="text"
                              value={metadataForm.place}
                              onChange={(e) => setMetadataForm({ ...metadataForm, place: e.target.value })}
                              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:border-blue-500 bg-white"
                              placeholder="Place"
                            />
                          </div>
                          
                          <div>
                            <label className="block text-[10px] mb-0.5 text-stone-700">Date:</label>
                            <input
                              type="text"
                              value={metadataForm.date}
                              onChange={(e) => setMetadataForm({ ...metadataForm, date: e.target.value })}
                              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:border-blue-500 bg-white"
                              placeholder="Date"
                            />
                          </div>
                          
                          <div>
                            <label className="block text-[10px] mb-0.5 text-stone-700">Author / Source:</label>
                            <input
                              type="text"
                              value={metadataForm.author}
                              onChange={(e) => setMetadataForm({ ...metadataForm, author: e.target.value })}
                              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:border-blue-500 bg-white"
                              placeholder="Author or source"
                            />
                          </div>
                        </div>
                        
                        <div className="flex gap-1.5 mt-3">
                          <button
                            onClick={() => {
                              onCustomGalleryItemUpdateMetadata(gallery.id, item.id, metadataForm);
                              setEditingMetadataId(null);
                            }}
                            className="flex-1 px-2 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setEditingMetadataId(null)}
                            className="flex-1 px-2 py-1 text-xs bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null
                }
              />
            ))}
          </div>}
        </div>
      ))}

      {/* About Section */}
      <div className="mt-8 pt-6 border-t border-gray-300">
        <button
          className="flex items-center gap-1 hover:opacity-70 transition-opacity mb-3"
          onClick={() => setIsAboutCollapsed(v => !v)}
          aria-label={isAboutCollapsed ? 'Expand About' : 'Collapse About'}
        >
          {isAboutCollapsed ? <ChevronRight className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
          <h3 className="font-bold" style={{ fontFamily: "'Saira Stencil One', system-ui", textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '1.1rem' }}>About Arakawa+Gins and Procedural Architecture</h3>
        </button>
        {!isAboutCollapsed && (
          <div className="flex flex-row gap-3 overflow-x-auto pb-2" style={{ scrollbarWidth: 'thin' }}>
            {[
              {
                url: 'https://ratik.org/11139/907438562/',
                label: 'Art and Philosophy in the 22nd Century',
                sublabel: 'After Arakawa and Madeline Gins',
                thumb: artPhilosophy22ndThumb,
                thumbNode: null,
                thumbFilter: undefined,
              },
              {
                url: 'https://www2.kansai-u.ac.jp/agx2022/program/day3/round-table/anotherkindofknowing_text_alan_prohm.pdf',
                label: 'Another Kind of Knowing',
                sublabel: 'Alan Prohm · Kansai U. AGX 2022',
                thumb: anotherKindOfKnowingThumb,
                thumbNode: null,
                thumbFilter: undefined,
              },
              {
                url: 'https://www.architectural-body.com/?lang=en',
                label: 'Architectural Body',
                sublabel: 'Arakawa + Gins',
                thumb: architecturalBodyThumb,
                thumbNode: null,
                thumbFilter: undefined,
              },
              {
                url: 'https://www.reversibledestiny.org/',
                label: 'Reversible Destiny',
                sublabel: 'Reversible Destiny Foundation',
                thumb: reversibleDestinyThumb,
                thumbNode: null,
                thumbFilter: undefined,
              },
              {
                url: 'https://ia801608.us.archive.org/31/items/destin00arak/destin00arak.pdf',
                label: 'We Have Decided Not to Die',
                sublabel: 'Arakawa / Gins',
                thumb: weHaveDecidedThumb,
                thumbNode: null,
                thumbFilter: 'contrast(1.35) brightness(1.15) saturate(1.1) blur(0px)',
              },
              {
                url: 'https://thefunambulist.net/editorials/the-funambulist-papers-53-building-body-two-treatments-on-landing-site-theory-by-alan-prohm',
                label: 'Building Body',
                sublabel: 'Alan Prohm · The Funambulist',
                thumb: null,
                thumbNode: null,
                thumbFilter: undefined,
              },
              {
                url: 'https://alanprohm.com/wp-content/uploads/2013/11/literary-device-to-architectural-procedure.pdf',
                label: 'Literary Device to Architectural Procedure',
                sublabel: 'Alan Prohm · Poetics Research 2015',
                thumb: literaryDeviceThumb,
                thumbNode: null,
                thumbFilter: undefined,
              },
            ].map((link) => (
              <a
                key={link.url}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col rounded-xl overflow-hidden border border-gray-200 hover:border-blue-400 hover:shadow-md transition-all bg-white flex-shrink-0"
                style={{ width: '11rem' }}
              >
                <div className="w-full overflow-hidden bg-gray-100 group-hover:scale-105 transition-transform duration-300" style={{ height: '7rem' }}>
                  {link.thumbNode ? link.thumbNode : (
                    <img
                      src={link.thumb ?? `https://image.thum.io/get/width/400/crop/280/${link.url}`}
                      alt={link.label}
                      className="w-full h-full object-cover object-top"
                      style={link.thumbFilter ? { filter: link.thumbFilter } : undefined}
                      loading="lazy"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  )}
                </div>
                <div className="px-3 py-2 flex flex-col gap-0.5">
                  <p className="text-xs font-semibold text-gray-800 leading-tight">{link.label}</p>
                  <p className="text-[10px] text-gray-500 leading-tight">{link.sublabel}</p>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Agencies Section */}
      <div className="pt-2 border-t border-gray-200">
        <button
          className="flex items-center gap-1 hover:opacity-70 transition-opacity mb-3"
          onClick={() => setIsAgenciesCollapsed(v => !v)}
          aria-label={isAgenciesCollapsed ? 'Expand Offices' : 'Collapse Offices'}
        >
          {isAgenciesCollapsed ? <ChevronRight className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
          <h3 className="font-bold" style={{ fontFamily: "'Saira Stencil One', system-ui", textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '1.1rem' }}>Offices</h3>
        </button>
        {!isAgenciesCollapsed && (
          <div className="flex gap-2">
            {[
              {
                url: 'https://www.architectural-body.com/',
                label: 'A+G Tokyo Office',
                img: agTokyoOfficeLogo,
              },
              {
                url: 'https://www.reversibledestiny.org/',
                label: 'Reversible Destiny Foundation',
                img: reversibleDestinyFoundationLogo,
              },
              {
                url: 'https://www.yoro-park.com/en/facility-map/hantenchi/index.php',
                label: 'Site of Reversible Destiny - Yoro Park',
                img: 'https://www.yoro-park.com/_/media/layout/logo.svg',
              },
              {
                url: 'https://nagi.or.jp/en/spot/nagimoca/',
                label: 'Nagi Museum of Contemporary Art',
                img: 'https://nagi.or.jp/en/wp-content/themes/visitnagi_en/common/img/logo.png',
              },
            ].map((agency) => (
              <a
                key={agency.url}
                href={agency.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col flex-1 min-w-0 rounded-xl overflow-hidden border border-gray-200 hover:border-blue-400 hover:shadow-md transition-all bg-white"
              >
                <div
                  className="w-full bg-white flex items-center justify-center overflow-hidden transition-transform duration-300 group-hover:scale-105"
                  style={{ height: '7rem', padding: '0.5rem' }}
                >
                  <img
                    src={agency.img}
                    alt={agency.label}
                    style={{ maxWidth: '100%', maxHeight: '100%', width: '100%', objectFit: 'contain' }}
                    loading="eager"
                  />
                </div>
                <div className="px-2 py-1.5 border-t border-gray-100">
                  <p className="text-[10px] font-semibold text-gray-800 leading-tight">{agency.label}</p>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Loaded Files Section */}
      {files.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3>Loaded Files</h3>
            <div className="flex items-center gap-2">
              <button
                onClick={handleAddAllToGallery}
                className="flex items-center gap-1 px-2 py-1 text-sm text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors"
                title="Add all loaded files to gallery"
              >
                <Bookmark className="w-4 h-4" />
                <span>Add all to gallery</span>
              </button>
              <button
                onClick={onClearAllFiles}
                className="flex items-center gap-1 px-2 py-1 text-sm text-red-600 hover:text-red-800 hover:bg-red-50 rounded transition-colors"
                title="Clear all loaded files"
              >
                <Trash2 className="w-4 h-4" />
                <span>Clear list</span>
              </button>
              {files.length > 3 && (
                <button
                  onClick={() => setIsLoadedFilesCollapsed(!isLoadedFilesCollapsed)}
                  className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-800 transition-colors"
                  aria-label={isLoadedFilesCollapsed ? 'Expand' : 'Collapse'}
                >
                  {isLoadedFilesCollapsed ? (
                    <>
                      <span>Show all ({files.length})</span>
                      <ChevronDown className="w-4 h-4" />
                    </>
                  ) : (
                    <>
                      <span>Show less</span>
                      <ChevronUp className="w-4 h-4" />
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
          <div className="space-y-2">
            {displayedFiles.map((file) => (
              <div
                key={file.id}
                className={`flex items-center justify-between p-3 rounded-lg border transition-colors cursor-pointer ${
                  selectedFileId === file.id
                    ? 'bg-blue-50 border-blue-500'
                    : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                }`}
                onClick={() => onFileSelect(file)}
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  {file.type === 'image' ? (
                    <img
                      src={file.thumbnailUrl || file.url}
                      alt={file.name}
                      className="w-16 h-16 object-cover rounded border border-gray-300"
                    />
                  ) : file.type === 'model' ? (
                    <div className="w-16 h-16 rounded border border-gray-300 overflow-hidden">
                      <ModelThumbnail name={file.name} />
                    </div>
                  ) : (
                    <div className="w-16 h-16 flex items-center justify-center bg-purple-100 text-purple-700 rounded border border-purple-300">
                      <span className="text-xs font-medium">VIDEO</span>
                    </div>
                  )}
                  {editingId === file.id ? (
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={handleKeyDown}
                      onBlur={handleSaveEdit}
                      autoFocus
                      className="flex-1 px-2 py-1 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <span className="truncate" onDoubleClick={(e) => handleStartEdit(file, e)}>
                      {file.name}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSaveToGallery(file);
                    }}
                    className="p-1 rounded hover:bg-blue-100 text-blue-600 transition-colors"
                    aria-label="Save to gallery"
                    title="Save to gallery"
                  >
                    <Bookmark className="w-4 h-4" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onFileRemove(file.id);
                    }}
                    className="p-1 rounded hover:bg-red-100 text-red-600 transition-colors"
                    aria-label="Remove file"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Acknowledgements Section */}
      <div className="pt-2 border-t border-gray-200">
        <button
          className="flex items-center gap-1 hover:opacity-70 transition-opacity mb-3"
          onClick={() => setIsAcknowledgementsCollapsed(v => !v)}
          aria-label={isAcknowledgementsCollapsed ? 'Expand Acknowledgements' : 'Collapse Acknowledgements'}
        >
          {isAcknowledgementsCollapsed ? <ChevronRight className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
          <h3 className="font-bold" style={{ fontFamily: "'Saira Stencil One', system-ui", textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '1.1rem' }}>Acknowledgements</h3>
        </button>
        {!isAcknowledgementsCollapsed && <>

        {/* Partner logo pills — same format as Offices */}
        <div className="flex gap-2 mb-4">
          {[
            {
              url: 'https://www.architectural-body.com/',
              label: 'A+G Tokyo Office',
              img: agTokyoOfficeLogo,
            },
            {
              url: 'https://www.ishibashi-foundation.or.jp/en/',
              label: 'Ishibashi Foundation',
              img: ishibashiFoundationLogo,
            },
            {
              url: 'https://co.jpf.go.jp/ueber-uns/japan-foundation/',
              label: 'Japan Foundation',
              img: 'https://thumb.wikimedia.org/wikipedia/de/thumb/0/07/Japan_Foundation_Logo.svg/1920px-Japan_Foundation_Logo.svg.png',
            },
            {
              url: 'https://www.ku-orcas.kansai-u.ac.jp/en_top/',
              label: 'Inst. of Oriental and Occidental Studies, Kansai University',
              img: 'https://upload.wikimedia.org/wikipedia/commons/5/58/Ku_logo.png',
            },
          ].map((partner) => (
            <a
              key={partner.url}
              href={partner.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col flex-1 min-w-0 rounded-xl overflow-hidden border border-gray-200 hover:border-blue-400 hover:shadow-md transition-all bg-white"
            >
              <div
                className="w-full bg-white flex items-center justify-center overflow-hidden transition-transform duration-300 group-hover:scale-105"
                style={{ height: '7rem', padding: '0.5rem' }}
              >
                <img
                  src={partner.img}
                  alt={partner.label}
                  style={{ maxWidth: '100%', maxHeight: '100%', width: '100%', objectFit: 'contain' }}
                  loading="eager"
                />
              </div>
              <div className="px-2 py-1.5 border-t border-gray-100">
                <p className="text-[10px] font-semibold text-gray-800 leading-tight">{partner.label}</p>
              </div>
            </a>
          ))}
        </div>

        <div className="text-xs text-gray-700 leading-relaxed space-y-2">
          <p><span className="font-semibold">Generous support from:</span> Ishibashi Foundation / The Japan Foundation Fellowship for Research on Japanese Art 2024</p>
          <p><span className="font-semibold">Institutional partners:</span> Arakawa+Gins Tokyo Office / Reversible Destiny Foundation Mitaka Lofts and the Architectural Body Research Group, Institute of Occidental and Oriental Studies, Kansai University</p>
        </div>
        </>}
      </div>

      {/* Start Gallery Dialog */}
      {showStartGalleryDialog && (
        <div className="fixed inset-0 bg-gray-300 bg-opacity-20 flex items-center justify-center z-50" onClick={() => setShowStartGalleryDialog(false)}>
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">Load Files to Gallery</h3>
              <button
                onClick={() => setShowStartGalleryDialog(false)}
                className="p-1 rounded hover:bg-gray-100 transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5 text-gray-600" />
              </button>
            </div>
            <input
              ref={startGalleryInputRef}
              type="file"
              accept={ACCEPT_ALL}
              multiple
              onChange={handleStartGalleryFileInputChange}
              className="hidden"
            />
            <div
              className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors mb-4 ${
                isDraggingOverDialog ? 'border-emerald-500 bg-emerald-50' : 'border-gray-300 hover:border-gray-400'
              }`}
              onDrop={handleStartGalleryDialogDrop}
              onDragOver={handleStartGalleryDialogDragOver}
              onDragLeave={handleStartGalleryDialogDragLeave}
            >
              <Upload className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-sm text-gray-600 mb-2">Drag & drop images, videos, or 3D models here</p>
              <p className="text-xs text-gray-500 mb-1">GLB · GLTF · OBJ · STL · PLY · SPLAT · SPZ · FBX</p>
              <p className="text-xs text-gray-400">or</p>
            </div>
            <button
              onClick={() => startGalleryInputRef.current?.click()}
              className="w-full px-4 py-3 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-colors mb-3 font-medium"
            >
              Select from Files
            </button>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm text-blue-900 flex items-start gap-2">
                <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>
                  You can also add items from the <strong>Main Gallery</strong> or any custom gallery below by clicking the{' '}
                  <Bookmark className="inline w-3.5 h-3.5 text-blue-600" />{' '}
                  icon on any gallery item.
                </span>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}