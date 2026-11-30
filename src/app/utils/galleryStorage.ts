// IndexedDB storage for gallery items
const DB_NAME = 'vr-viewer-db';
const STORE_NAME = 'gallery';
const CUSTOM_GALLERIES_STORE = 'custom-galleries';
const STATIC_GALLERY_STORE = 'static-gallery';
const DB_VERSION = 4;

interface FileItem {
  id: string;
  name: string;
  url: string;
  thumbnailUrl?: string; // Add thumbnail URL field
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

export interface CustomGallery {
  id: string;
  name: string;
  items: FileItem[];
  createdAt: number;
}

// Initialize IndexedDB
const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(CUSTOM_GALLERIES_STORE)) {
        db.createObjectStore(CUSTOM_GALLERIES_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STATIC_GALLERY_STORE)) {
        db.createObjectStore(STATIC_GALLERY_STORE, { keyPath: 'id' });
      }
    };
  });
};

// Save all gallery items to IndexedDB
export const saveGalleryToStorage = async (items: FileItem[]): Promise<void> => {
  try {
    const db = await initDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);

    // Clear existing items
    store.clear();

    // Add all items
    items.forEach((item) => {
      store.add(item);
    });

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
  } catch (error) {
    console.error('Failed to save gallery to IndexedDB:', error);
    throw error;
  }
};

// Load all gallery items from IndexedDB
export const loadGalleryFromStorage = async (): Promise<FileItem[]> => {
  try {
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
  } catch (error) {
    console.error('Failed to load gallery from IndexedDB:', error);
    return [];
  }
};

// Remove a single item from IndexedDB
export const removeGalleryItemFromStorage = async (id: string): Promise<void> => {
  try {
    const db = await initDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    store.delete(id);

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
  } catch (error) {
    console.error('Failed to remove item from IndexedDB:', error);
    throw error;
  }
};

// Save a custom gallery to IndexedDB
export const saveCustomGalleryToStorage = async (gallery: CustomGallery): Promise<void> => {
  try {
    const db = await initDB();
    const transaction = db.transaction([CUSTOM_GALLERIES_STORE], 'readwrite');
    const store = transaction.objectStore(CUSTOM_GALLERIES_STORE);

    // Use put instead of add to allow updates
    store.put(gallery);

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
  } catch (error) {
    console.error('Failed to save custom gallery to IndexedDB:', error);
    throw error;
  }
};

// Load all custom galleries from IndexedDB
export const loadCustomGalleriesFromStorage = async (): Promise<CustomGallery[]> => {
  try {
    const db = await initDB();
    const transaction = db.transaction([CUSTOM_GALLERIES_STORE], 'readonly');
    const store = transaction.objectStore(CUSTOM_GALLERIES_STORE);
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
  } catch (error) {
    console.error('Failed to load custom galleries from IndexedDB:', error);
    return [];
  }
};

// Remove a single custom gallery from IndexedDB
export const removeCustomGalleryFromStorage = async (id: string): Promise<void> => {
  try {
    const db = await initDB();
    const transaction = db.transaction([CUSTOM_GALLERIES_STORE], 'readwrite');
    const store = transaction.objectStore(CUSTOM_GALLERIES_STORE);
    store.delete(id);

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
  } catch (error) {
    console.error('Failed to remove custom gallery from IndexedDB:', error);
    throw error;
  }
};

// Static Gallery Storage Functions
export interface StaticGalleryItem {
  id: string;
  url: string;
  name: string;
  type?: 'image' | 'video' | 'model';
  thumbnailUrl?: string;
  metadata?: {
    name?: string;
    place?: string;
    location?: string;
    geolocation?: string;
    date?: string;
    author?: string;
    source?: string;
  };
  _order?: number; // Internal field used to preserve order in IndexedDB
}

// Save all static gallery items to IndexedDB
export const saveStaticGalleryToStorage = async (items: StaticGalleryItem[]): Promise<void> => {
  try {
    const db = await initDB();
    const transaction = db.transaction([STATIC_GALLERY_STORE], 'readwrite');
    const store = transaction.objectStore(STATIC_GALLERY_STORE);

    // Clear existing items
    await new Promise<void>((resolve, reject) => {
      const clearRequest = store.clear();
      clearRequest.onsuccess = () => resolve();
      clearRequest.onerror = () => reject(clearRequest.error);
    });

    // Add all items IN ORDER with explicit index to preserve order
    for (let i = 0; i < items.length; i++) {
      const itemWithOrder = { ...items[i], _order: i };
      store.add(itemWithOrder);
    }

    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => {
        db.close();
        console.log('✅ Saved', items.length, 'items to IndexedDB with preserved order');
        resolve();
      };
      transaction.onerror = () => {
        db.close();
        reject(transaction.error);
      };
    });
  } catch (error) {
    console.error('Failed to save static gallery to IndexedDB:', error);
    throw error;
  }
};

// Load all static gallery items from IndexedDB
export const loadStaticGalleryFromStorage = async (): Promise<StaticGalleryItem[]> => {
  try {
    const db = await initDB();
    const transaction = db.transaction([STATIC_GALLERY_STORE], 'readonly');
    const store = transaction.objectStore(STATIC_GALLERY_STORE);
    const request = store.getAll();

    return new Promise((resolve, reject) => {
      request.onsuccess = () => {
        db.close();
        let items = request.result || [];
        
        // Sort by _order field to preserve the saved order
        items.sort((a: any, b: any) => {
          const orderA = a._order !== undefined ? a._order : 999999;
          const orderB = b._order !== undefined ? b._order : 999999;
          return orderA - orderB;
        });
        
        // Remove the _order field before returning
        items = items.map((item: any) => {
          const { _order, ...itemWithoutOrder } = item;
          return itemWithoutOrder;
        });
        
        console.log('✅ Loaded', items.length, 'items from IndexedDB in preserved order');
        resolve(items);
      };
      request.onerror = () => {
        db.close();
        reject(request.error);
      };
    });
  } catch (error) {
    console.error('Failed to load static gallery from IndexedDB:', error);
    return [];
  }
};

// Clear all static gallery items from IndexedDB
export const clearStaticGalleryStorage = async (): Promise<void> => {
  try {
    const db = await initDB();
    const transaction = db.transaction([STATIC_GALLERY_STORE], 'readwrite');
    const store = transaction.objectStore(STATIC_GALLERY_STORE);
    store.clear();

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
  } catch (error) {
    console.error('Failed to clear static gallery from IndexedDB:', error);
    throw error;
  }
};

// ── Splat Slots Storage ──────────────────────────────────────────────────────
// Uses its own isolated IndexedDB so it is never affected by version conflicts
// in the main vr-viewer-db.

const SPLAT_STORE = 'slots';
const initSplatDB = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open('vr-viewer-splats', 1);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(SPLAT_STORE)) {
        db.createObjectStore(SPLAT_STORE, { keyPath: 'index' });
      }
    };
  });

export interface SplatSlotRecord {
  index: number; // 0 | 1 | 2
  name: string;
  data: ArrayBuffer;
}

export const saveSplatSlot = async (record: SplatSlotRecord): Promise<void> => {
  try {
    const db = await initSplatDB();
    const tx = db.transaction([SPLAT_STORE], 'readwrite');
    tx.objectStore(SPLAT_STORE).put(record);
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror    = () => { db.close(); reject(tx.error); };
    });
  } catch (error) {
    console.error('Failed to save splat slot:', error);
    throw error;
  }
};

export const loadSplatSlots = async (): Promise<SplatSlotRecord[]> => {
  try {
    const db = await initSplatDB();
    const tx = db.transaction([SPLAT_STORE], 'readonly');
    const req = tx.objectStore(SPLAT_STORE).getAll();
    return new Promise((resolve, reject) => {
      req.onsuccess = () => { db.close(); resolve(req.result || []); };
      req.onerror   = () => { db.close(); reject(req.error); };
    });
  } catch (error) {
    console.error('Failed to load splat slots:', error);
    return [];
  }
};

export const deleteSplatSlot = async (index: number): Promise<void> => {
  try {
    const db = await initSplatDB();
    const tx = db.transaction([SPLAT_STORE], 'readwrite');
    tx.objectStore(SPLAT_STORE).delete(index);
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror    = () => { db.close(); reject(tx.error); };
    });
  } catch (error) {
    console.error('Failed to delete splat slot:', error);
    throw error;
  }
};

export const clearAllSplatSlots = async (): Promise<void> => {
  const db = await initSplatDB();
  const tx = db.transaction([SPLAT_STORE], 'readwrite');
  tx.objectStore(SPLAT_STORE).clear();
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror   = () => { db.close(); reject(tx.error); };
  });
};