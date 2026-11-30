// Utility function to generate thumbnail URL from image URL
interface ThumbnailOptions {
  width?: number;
  height?: number;
  fit?: 'cover' | 'contain';
  quality?: number;
}

export const generateThumbnailUrl = (
  imageUrl: string,
  options?: ThumbnailOptions
): string => {
  // For external URLs (like from figma:asset), return the original URL
  // since we can't reliably generate thumbnails due to CORS restrictions
  // The browser will handle caching and optimization
  return imageUrl;
};
