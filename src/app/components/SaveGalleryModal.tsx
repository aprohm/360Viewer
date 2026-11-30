import { useState } from 'react';
import { X } from 'lucide-react';

interface SaveGalleryModalProps {
  itemCount: number;
  onSave: (galleryName: string) => void;
  onCancel: () => void;
}

export function SaveGalleryModal({ itemCount, onSave, onCancel }: SaveGalleryModalProps) {
  const [galleryName, setGalleryName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (galleryName.trim()) {
      onSave(galleryName.trim());
      setGalleryName('');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Save Gallery</h2>
          <button
            onClick={onCancel}
            className="p-1 rounded hover:bg-gray-100 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>
        
        <p className="text-gray-600 mb-4">
          Save {itemCount} item{itemCount !== 1 ? 's' : ''} as a new gallery collection.
        </p>
        
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label htmlFor="gallery-name" className="block text-sm font-medium text-gray-700 mb-2">
              Gallery Name
            </label>
            <input
              id="gallery-name"
              type="text"
              value={galleryName}
              onChange={(e) => setGalleryName(e.target.value)}
              placeholder="e.g., My Architecture Collection"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
          </div>
          
          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!galleryName.trim()}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              Save Gallery
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
