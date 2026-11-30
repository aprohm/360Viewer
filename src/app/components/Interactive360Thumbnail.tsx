import { useRef, useCallback } from 'react';
import { getThumbnailRenderer } from './ThumbnailSphereRenderer';

interface Props {
  src: string;
  alt: string;
  className?: string;
}

/**
 * Gallery thumbnail that becomes a draggable 360° mini-viewer on hover.
 * All thumbnails share a single WebGL context (singleton renderer) so
 * GPU overhead stays constant regardless of gallery size.
 */
export function Interactive360Thumbnail({ src, alt, className = '' }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const prevMouseRef = useRef({ x: 0, y: 0 });
  const prevTouchRef = useRef({ x: 0, y: 0 });
  const isActiveRef = useRef(false);

  const activate = useCallback(() => {
    if (!containerRef.current || isActiveRef.current) return;
    isActiveRef.current = true;
    getThumbnailRenderer().activate(containerRef.current, src);
  }, [src]);

  const deactivate = useCallback(() => {
    if (!containerRef.current || !isActiveRef.current) return;
    isActiveRef.current = false;
    getThumbnailRenderer().deactivate();
  }, []);

  const handleMouseEnter = () => activate();
  const handleMouseLeave = () => {
    isDraggingRef.current = false;
    deactivate();
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    isDraggingRef.current = true;
    prevMouseRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current || !isActiveRef.current) return;
    e.stopPropagation();
    const dx = (e.clientX - prevMouseRef.current.x) * 0.005;
    const dy = (e.clientY - prevMouseRef.current.y) * 0.005;
    getThumbnailRenderer().updateRotation(dx, dy);
    prevMouseRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    e.stopPropagation();
    isDraggingRef.current = false;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    if (!isActiveRef.current) activate();
    prevTouchRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length !== 1 || !isActiveRef.current) return;
    e.preventDefault();
    const dx = (e.touches[0].clientX - prevTouchRef.current.x) * 0.005;
    const dy = (e.touches[0].clientY - prevTouchRef.current.y) * 0.005;
    getThumbnailRenderer().updateRotation(dx, dy);
    prevTouchRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = () => deactivate();

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden ${className}`}
      style={{ touchAction: 'none' }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Static fallback shown until hover activates the WebGL canvas */}
      <img
        src={src}
        alt={alt}
        className="w-full h-full object-cover pointer-events-none select-none"
        loading="lazy"
        draggable={false}
      />
      {/* Hover hint overlay – hidden once the WebGL canvas appears */}
      <div className="absolute inset-0 flex items-end justify-center pb-1 opacity-0 hover:opacity-100 transition-opacity pointer-events-none">
        <span className="text-[9px] text-white bg-black/50 rounded px-1.5 py-0.5 leading-none">drag to look</span>
      </div>
    </div>
  );
}
