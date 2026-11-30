// Generate thumbnail from image URL (for images already loaded)
export const generateThumbnail = async (
  imageUrl: string,
  maxWidth: number = 800,
  maxHeight: number = 800,
  quality: number = 0.95
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous'; // Enable CORS for external images
    
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        reject(new Error('Could not get canvas context'));
        return;
      }

      // Calculate dimensions maintaining aspect ratio
      let width = img.width;
      let height = img.height;

      if (width > maxWidth) {
        height = (height * maxWidth) / width;
        width = maxWidth;
      }

      if (height > maxHeight) {
        width = (width * maxHeight) / height;
        height = maxHeight;
      }

      canvas.width = width;
      canvas.height = height;

      // Use high-quality image rendering
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      ctx.drawImage(img, 0, 0, width, height);
      
      const thumbnailDataURL = canvas.toDataURL('image/jpeg', quality);
      resolve(thumbnailDataURL);
    };
    
    img.onerror = () => reject(new Error('Failed to load image for thumbnail'));
    img.src = imageUrl;
  });
};
