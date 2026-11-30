import { useDrag } from 'react-dnd';

interface DraggableGalleryItemProps {
  id: string;
  children: React.ReactNode;
}

export function DraggableGalleryItem({ id, children }: DraggableGalleryItemProps) {
  const [{ isDragging }, drag] = useDrag(() => ({
    type: 'GALLERY_ITEM',
    item: { id },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  }));

  return (
    <div
      ref={drag}
      style={{
        opacity: isDragging ? 0.5 : 1,
        cursor: 'move',
      }}
    >
      {children}
    </div>
  );
}
