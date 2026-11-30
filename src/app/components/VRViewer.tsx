import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { PenTool, X, Save, XCircle, Info } from 'lucide-react';
import { Model3DViewer } from './Model3DViewer';

// Suppress Three.js multiple instances warning in development
// This is a known false positive with Vite HMR and doesn't affect functionality
if (import.meta.env.DEV) {
  const originalWarn = console.warn;
  console.warn = function(...args: any[]) {
    if (typeof args[0] === 'string' && args[0].includes('Multiple instances of Three.js')) {
      return;
    }
    originalWarn.apply(console, args);
  };
}

interface Annotation {
  id: string;
  type: 'point' | 'line' | 'polygon';
  x?: number;
  y?: number;
  z?: number;
  points?: Array<{ x: number; y: number; z: number }>;
}

interface VRViewerProps {
  contentUrl: string | null;
  contentType: 'image' | 'video' | 'model' | null;
  contentFileName?: string;
  previewUrl?: string;
  resetTrigger?: number;
  annotations?: Annotation[];
  onAnnotationsUpdate?: (annotations: Annotation[]) => void;
  onSaveAnnotations?: () => void;
  onRemoveAnnotations?: () => void;
  isBackgroundMode?: boolean;
  isScreensaverMode?: boolean;
  screensaverEnabled?: boolean;
  onScreensaverDisable?: () => void;
  onScreensaverEnable?: () => void;
  siteTitle?: string;
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-white/60">{label}</span>
      <span className={`text-white/90 ${mono ? 'font-mono bg-white/10 px-1.5 py-0.5 rounded text-[11px]' : ''}`}>
        {value}
      </span>
    </div>
  );
}

/**
 * Public entry point — routes 3D model files to BabylonJS, everything else
 * to the Three.js 360° viewer. The split is required because the early
 * return for Model3DViewer would violate the Rules of Hooks if placed inside
 * the hook-heavy VRViewerImpl component.
 */
export function VRViewer(props: VRViewerProps) {
  if (props.contentType === 'model' && props.contentUrl) {
    return (
      <Model3DViewer
        url={props.contentUrl}
        fileName={props.contentFileName || 'model.glb'}
        isBackgroundMode={props.isBackgroundMode ?? false}
      />
    );
  }
  return <VRViewerImpl {...props} />;

}

function VRViewerImpl({
  contentUrl,
  contentType,
  contentFileName: _contentFileName,
  previewUrl,
  resetTrigger,
  annotations = [],
  onAnnotationsUpdate,
  onSaveAnnotations,
  onRemoveAnnotations,
  isBackgroundMode = false,
  isScreensaverMode = false,
  screensaverEnabled = true,
  onScreensaverDisable,
  onScreensaverEnable,
  siteTitle = '',
}: VRViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sphereRef = useRef<THREE.Mesh | null>(null);
  const isDraggingRef = useRef(false);
  const previousMousePositionRef = useRef({ x: 0, y: 0 });
  const raycasterRef = useRef<THREE.Raycaster | null>(null);
  const markerMeshesRef = useRef<Map<string, THREE.Group>>(new Map());
  const lineMeshesRef = useRef<Map<string, THREE.Line>>(new Map());
  const polygonMeshesRef = useRef<Map<string, THREE.Mesh>>(new Map());
  const mouseMoveDistanceRef = useRef(0);
  const isDrawingLineRef = useRef(false);
  const currentLinePointsRef = useRef<Array<{ x: number; y: number; z: number }>>([]);
  const tempLineRef = useRef<THREE.Line | null>(null);
  const isLeftClickRef = useRef(false);
  const clickStartPositionRef = useRef({ x: 0, y: 0 });
  const isAnnotationModeRef = useRef(false);

  // Axis-locked dragging state
  const isAxisLockedRef = useRef(false);
  const lockedAxisRef = useRef<'horizontal' | 'vertical' | null>(null);
  const lastClickTimeRef = useRef(0);
  const touchCountRef = useRef(0);
  const initialDragDistanceRef = useRef({ x: 0, y: 0 });
  const initialPinchDistanceRef = useRef(0);

  // Screensaver state
  const isScreensaverModeRef = useRef(false);
  const screensaverStartTimeRef = useRef(0);
  
  // Physics state for damping
  const velocityRef = useRef({ x: 0, y: 0 });
  const targetRotationRef = useRef({ x: 0, y: 0 });
  
  // Annotation state
  const [isAnnotationMode, setIsAnnotationMode] = useState(false);
  const [currentAnnotations, setCurrentAnnotations] = useState<Annotation[]>(annotations);
  const [dotSize, setDotSize] = useState(45); // Default dot radius (inner sphere)
  const [lineThickness, setLineThickness] = useState(20); // Default line thickness
  const [hasPlacedDot, setHasPlacedDot] = useState(false);
  const [hasStartedLine, setHasStartedLine] = useState(false);

  // Axis-locked mode visual state
  const [showAxisLockIndicator, setShowAxisLockIndicator] = useState(false);
  const [axisLockDirection, setAxisLockDirection] = useState<'horizontal' | 'vertical' | null>(null);

  // Info panel
  const [showInfoPanel, setShowInfoPanel] = useState(false);

  // Preview overlay — true once the Three.js texture has been applied
  const [textureReady, setTextureReady] = useState(false);
  // Tracks whether the thumbnail <img> has finished loading from the network
  const [thumbnailLoaded, setThumbnailLoaded] = useState(false);

  // Reset loading state whenever the image URL changes
  useEffect(() => {
    if (contentType === 'image') {
      setTextureReady(false);
      setThumbnailLoaded(false);
    }
  }, [contentUrl, contentType]);

  // Keep ref in sync with state
  useEffect(() => {
    isAnnotationModeRef.current = isAnnotationMode;
  }, [isAnnotationMode]);

  // Sync annotations from props
  useEffect(() => {
    setCurrentAnnotations(annotations);
  }, [annotations]);

  // Sync screensaver mode ref and record start time
  useEffect(() => {
    isScreensaverModeRef.current = isScreensaverMode;
    if (isScreensaverMode) {
      screensaverStartTimeRef.current = performance.now();
      velocityRef.current = { x: 0, y: 0 };
    } else {
      // Restore default FOV when waking
      if (cameraRef.current) {
        cameraRef.current.fov = 75;
        cameraRef.current.updateProjectionMatrix();
      }
    }
  }, [isScreensaverMode]);

  // Helper function to check if a line is closed
  const isLineClosed = (points: Array<{ x: number; y: number; z: number }>): boolean => {
    if (points.length < 4) return false; // Need at least 4 points to make a meaningful shape
    
    const first = new THREE.Vector3(points[0].x, points[0].y, points[0].z);
    const last = new THREE.Vector3(points[points.length - 1].x, points[points.length - 1].y, points[points.length - 1].z);
    
    // Check if end point is close to start point (within 50 units)
    return first.distanceTo(last) < 50;
  };

  // Create or update marker, line, and polygon meshes based on currentAnnotations
  useEffect(() => {
    if (!sceneRef.current) return;

    const scene = sceneRef.current;
    
    // Clear all existing meshes to recreate them with new sizes
    markerMeshesRef.current.forEach((group) => {
      scene.remove(group);
    });
    markerMeshesRef.current.clear();
    
    lineMeshesRef.current.forEach((line) => {
      scene.remove(line);
    });
    lineMeshesRef.current.clear();
    
    polygonMeshesRef.current.forEach((mesh) => {
      scene.remove(mesh);
    });
    polygonMeshesRef.current.clear();

    // Add or update markers
    currentAnnotations.forEach(annotation => {
      if (annotation.type === 'point' && annotation.x !== undefined && annotation.y !== undefined && annotation.z !== undefined) {
        // Create marker group
        const markerGroup = new THREE.Group();
        
        // Inner dot - uses current dotSize
        const innerGeometry = new THREE.SphereGeometry(dotSize, 16, 16);
        const innerMaterial = new THREE.MeshBasicMaterial({ 
          color: 0xff4444,
          transparent: true,
          opacity: 0.9
        });
        const innerDot = new THREE.Mesh(innerGeometry, innerMaterial);
        markerGroup.add(innerDot);
        
        // Outer ring - proportional to dotSize
        const outerInnerRadius = dotSize * 1.2;
        const outerOuterRadius = dotSize * 1.33;
        const outerGeometry = new THREE.RingGeometry(outerInnerRadius, outerOuterRadius, 32);
        const outerMaterial = new THREE.MeshBasicMaterial({ 
          color: 0xff4444,
          transparent: true,
          opacity: 0.7,
          side: THREE.DoubleSide
        });
        const outerRing = new THREE.Mesh(outerGeometry, outerMaterial);
        
        // Orient ring to face camera (billboard effect)
        outerRing.lookAt(0, 0, 0);
        markerGroup.add(outerRing);
        
        // Position the group
        markerGroup.position.set(annotation.x, annotation.y, annotation.z);
        markerGroup.userData.annotationId = annotation.id;
        
        // Make ring always face center
        const direction = new THREE.Vector3(annotation.x, annotation.y, annotation.z).normalize();
        markerGroup.lookAt(direction.multiplyScalar(-1));
        
        scene.add(markerGroup);
        markerMeshesRef.current.set(annotation.id, markerGroup);
      } else if (annotation.type === 'line' && annotation.points && annotation.points.length > 1) {
        // Create new line
        const points = annotation.points.map(p => new THREE.Vector3(p.x, p.y, p.z));
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const material = new THREE.LineBasicMaterial({ 
          color: 0x4444ff,
          linewidth: lineThickness,
          transparent: true,
          opacity: 0.9
        });
        const line = new THREE.Line(geometry, material);
        line.userData.annotationId = annotation.id;
        scene.add(line);
        lineMeshesRef.current.set(annotation.id, line);
      } else if (annotation.type === 'polygon' && annotation.points && annotation.points.length > 2) {
        // Create filled polygon using custom geometry
        const points = annotation.points.map(p => new THREE.Vector3(p.x, p.y, p.z));
        
        // Calculate center point for triangulation
        const center = new THREE.Vector3();
        points.forEach(p => center.add(p));
        center.divideScalar(points.length);
        
        // Create triangles from center to each edge
        const vertices: number[] = [];
        for (let i = 0; i < points.length - 1; i++) {
          // Triangle: center -> point[i] -> point[i+1]
          vertices.push(center.x, center.y, center.z);
          vertices.push(points[i].x, points[i].y, points[i].z);
          vertices.push(points[i + 1].x, points[i + 1].y, points[i + 1].z);
        }
        
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geometry.computeVertexNormals();
        
        const material = new THREE.MeshBasicMaterial({ 
          color: 0x44ff44,
          transparent: true,
          opacity: 0.6,
          side: THREE.DoubleSide
        });
        
        const mesh = new THREE.Mesh(geometry, material);
        mesh.userData.annotationId = annotation.id;
        scene.add(mesh);
        polygonMeshesRef.current.set(annotation.id, mesh);
      }
    });
  }, [currentAnnotations, dotSize, lineThickness]);

  useEffect(() => {
    if (!containerRef.current) return;

    // Scene setup
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Camera setup
    const camera = new THREE.PerspectiveCamera(
      75,
      containerRef.current.clientWidth / containerRef.current.clientHeight,
      0.1,
      1000
    );
    // Position camera at exact center (0, 0, 0) for proper 360° viewing
    // This eliminates the black center effect
    camera.position.set(0, 0, 0);
    // YXZ order: yaw applied before pitch, preventing gimbal-lock-style roll
    // when panning horizontally while pitched up or down
    camera.rotation.order = 'YXZ';
    cameraRef.current = camera;

    // Renderer setup
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch (e) {
      console.warn('WebGL unavailable:', e);
      return;
    }
    renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Raycaster for click detection
    const raycaster = new THREE.Raycaster();
    raycasterRef.current = raycaster;

    // Sphere geometry for 360 viewing.
    // scale(-1,1,1) flips the sphere inside-out so the camera at the centre
    // sees the inner face (FrontSide). This correctly preserves UV winding at
    // the seam (phi=0) so RepeatWrapping blends it seamlessly. BackSide causes
    // a sub-pixel rasterisation gap at the seam and mirrors the image.
    const geometry = new THREE.SphereGeometry(500, 128, 64);
    geometry.scale(-1, 1, 1);

    // Default material (black until a texture loads)
    const material = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const sphere = new THREE.Mesh(geometry, material);
    scene.add(sphere);
    sphereRef.current = sphere;

    // Animation loop
    // prevTime is seeded from the first rAF timestamp so deltaTime is never
    // negative or enormous on the very first frame.
    let prevTime = performance.now();
    let settled = false;

    const animate = (now: number) => {
      requestAnimationFrame(animate);

      // Cap deltaTime at 100 ms so a hidden/backgrounded tab doesn't produce a
      // single enormous step when it regains focus.
      const deltaTime = Math.min((now - prevTime) / 1000, 0.1);
      prevTime = now;

      if (camera) {
        if (isScreensaverModeRef.current && !isDraggingRef.current) {
          settled = false;

          const SAVER_DURATION = 45; // seconds per image
          const FOV_WIDE     = 75;   // degrees — resting field of view
          const FOV_ZOOMED   = 63;   // degrees — zoomed-in field of view

          // Elapsed seconds since this image started, clamped to [0, duration]
          const elapsed = Math.min((now - screensaverStartTimeRef.current) / 1000, SAVER_DURATION);
          const phase   = elapsed / SAVER_DURATION; // 0 → 1

          // --- Horizontal pan only: constant rate, no tilt ---
          const yawRate = 0.054; // radians/second
          targetRotationRef.current.y -= yawRate * deltaTime;
          targetRotationRef.current.x  = 0; // no vertical tilt — eases to level

          // --- Phase-based FOV ---
          // Phase 1 (0–25 %): ease in to zoomed
          // Phase 2 (25–75 %): hold zoomed
          // Phase 3 (75–100 %): ease back to wide
          let targetFov: number;
          if (phase < 0.25) {
            const p = phase / 0.25;
            const ease = p * p * (3 - 2 * p); // smoothstep
            targetFov = FOV_WIDE - ease * (FOV_WIDE - FOV_ZOOMED);
          } else if (phase < 0.75) {
            targetFov = FOV_ZOOMED;
          } else {
            const p = (phase - 0.75) / 0.25;
            const ease = p * p * (3 - 2 * p); // smoothstep
            targetFov = FOV_ZOOMED + ease * (FOV_WIDE - FOV_ZOOMED);
          }

          // Frame-rate-independent exponential smoothing
          const fovAlpha = 1 - Math.exp(-0.91 * deltaTime);
          const rotAlpha = 1 - Math.exp(-1.83 * deltaTime);

          camera.fov += (targetFov - camera.fov) * fovAlpha;
          camera.updateProjectionMatrix();

          camera.rotation.x += (targetRotationRef.current.x - camera.rotation.x) * rotAlpha;
          camera.rotation.y += (targetRotationRef.current.y - camera.rotation.y) * rotAlpha;

          // Reduced pixel ratio during screensaver — only applied once on entry
          const saverRatio = Math.min(1, window.devicePixelRatio);
          if (renderer.getPixelRatio() !== saverRatio) {
            renderer.setPixelRatio(saverRatio);
            if (containerRef.current) {
              renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
            }
          }

        } else if (!isDraggingRef.current) {
          // Restore full pixel ratio on wake — again only applied once
          if (renderer.getPixelRatio() !== window.devicePixelRatio) {
            renderer.setPixelRatio(window.devicePixelRatio);
            if (containerRef.current) {
              renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
            }
          }

          // Frame-rate-independent damping: factor per second → per frame via dt
          // 0.92^60 ≈ 0.007 residual/s  →  equivalent k = -ln(0.92)/（1/60) ≈ 5
          const dampAlpha = Math.exp(-5 * deltaTime);
          velocityRef.current.x *= dampAlpha;
          velocityRef.current.y *= dampAlpha;

          targetRotationRef.current.y += velocityRef.current.x;
          targetRotationRef.current.x += velocityRef.current.y;

          const velocityMagnitude = Math.abs(velocityRef.current.x) + Math.abs(velocityRef.current.y);
          const isNearlyStill = velocityMagnitude < 0.001;
          const horizonStrength = isNearlyStill ? 0.02 : 0.005;
          targetRotationRef.current.x *= (1 - horizonStrength);

          if (Math.abs(targetRotationRef.current.x) < 0.001) {
            targetRotationRef.current.x = 0;
          }

          targetRotationRef.current.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, targetRotationRef.current.x));

          // Frame-rate-independent settle smoothing: k≈9.9 → α≈0.15 at 60 fps
          const settleAlpha = 1 - Math.exp(-9.9 * deltaTime);
          const dx = targetRotationRef.current.x - camera.rotation.x;
          const dy = targetRotationRef.current.y - camera.rotation.y;
          camera.rotation.x += dx * settleAlpha;
          camera.rotation.y += dy * settleAlpha;

          settled =
            isNearlyStill &&
            Math.abs(targetRotationRef.current.x) < 0.0001 &&
            Math.abs(dx) < 0.0001 &&
            Math.abs(dy) < 0.0001;
        }
      }

      if (!settled || isDraggingRef.current) {
        renderer.render(scene, camera);
      }
    };
    animate(performance.now());

    // Handle window resize
    const handleResize = () => {
      if (!containerRef.current || !camera || !renderer) return;
      
      const width = containerRef.current.clientWidth;
      const height = containerRef.current.clientHeight;
      
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    
    // Use ResizeObserver to watch container size changes
    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });
    
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }
    
    window.addEventListener('resize', handleResize);

    // Mouse drag controls
    const handleMouseDown = (e: MouseEvent) => {
      // Don't start rotation drag if right mouse button in annotation mode
      if (isAnnotationModeRef.current && e.button === 2) {
        return;
      }

      // Detect double-click for axis-locked dragging
      const currentTime = Date.now();
      const timeSinceLastClick = currentTime - lastClickTimeRef.current;
      lastClickTimeRef.current = currentTime;

      if (timeSinceLastClick < 300 && timeSinceLastClick > 0) {
        // Double-click detected - enable axis locking
        isAxisLockedRef.current = true;
        lockedAxisRef.current = null; // Will be determined on first move
      } else {
        // Single click - normal dragging
        isAxisLockedRef.current = false;
        lockedAxisRef.current = null;
      }

      isDraggingRef.current = true;
      mouseMoveDistanceRef.current = 0;
      initialDragDistanceRef.current = { x: 0, y: 0 };
      previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
      if (camera) {
        // Sync target rotation with current rotation when starting drag
        targetRotationRef.current.x = camera.rotation.x;
        targetRotationRef.current.y = camera.rotation.y;
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      // Don't rotate if drawing a line with right mouse button
      if (isAnnotationModeRef.current && isDrawingLineRef.current) {
        return;
      }

      if (!isDraggingRef.current || !camera) return;

      const deltaX = e.clientX - previousMousePositionRef.current.x;
      const deltaY = e.clientY - previousMousePositionRef.current.y;

      // Track total mouse movement distance
      mouseMoveDistanceRef.current += Math.abs(deltaX) + Math.abs(deltaY);

      // Handle axis-locked dragging (double-click or two-finger touch)
      if (isAxisLockedRef.current) {
        // Accumulate initial drag distance to determine axis
        initialDragDistanceRef.current.x += Math.abs(deltaX);
        initialDragDistanceRef.current.y += Math.abs(deltaY);

        // Determine locked axis if not yet set (need at least 10px movement)
        if (!lockedAxisRef.current &&
            (initialDragDistanceRef.current.x > 10 || initialDragDistanceRef.current.y > 10)) {
          if (initialDragDistanceRef.current.x > initialDragDistanceRef.current.y) {
            lockedAxisRef.current = 'horizontal';
            setAxisLockDirection('horizontal');
            setShowAxisLockIndicator(true);
          } else {
            lockedAxisRef.current = 'vertical';
            setAxisLockDirection('vertical');
            setShowAxisLockIndicator(true);
          }
        }

        // Apply rotation based on locked axis
        if (lockedAxisRef.current === 'horizontal') {
          // Lock to horizontal rotation only (Y axis)
          velocityRef.current.x = deltaX * 0.005;
          velocityRef.current.y = 0;
          const resistance = 0.7;
          targetRotationRef.current.y += velocityRef.current.x * resistance;
          // Don't change X rotation
        } else if (lockedAxisRef.current === 'vertical') {
          // Lock to vertical rotation only (X axis)
          velocityRef.current.x = 0;
          velocityRef.current.y = deltaY * 0.005;
          const resistance = 0.7;
          targetRotationRef.current.x += velocityRef.current.y * resistance;
          // Don't change Y rotation
        }
      } else {
        // Normal free dragging (not axis-locked)
        // Update velocity for physics-based movement
        velocityRef.current.x = deltaX * 0.005;
        velocityRef.current.y = deltaY * 0.005;

        // Update target rotation with resistance
        const resistance = 0.7; // Slight resistance to movement
        targetRotationRef.current.y += velocityRef.current.x * resistance;
        targetRotationRef.current.x += velocityRef.current.y * resistance;
      }

      // Clamp vertical rotation
      targetRotationRef.current.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, targetRotationRef.current.x));

      // Apply immediately while dragging for responsiveness
      camera.rotation.x = targetRotationRef.current.x;
      camera.rotation.y = targetRotationRef.current.y;

      previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseUp = () => {
      isDraggingRef.current = false;
      // Reset axis locking when drag ends
      if (isAxisLockedRef.current) {
        isAxisLockedRef.current = false;
        lockedAxisRef.current = null;
        setShowAxisLockIndicator(false);
        setAxisLockDirection(null);
      }
    };

    // Scroll zoom controls
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!camera) return;

      const fov = camera.fov + e.deltaY * 0.05;
      camera.fov = Math.max(10, Math.min(120, fov));
      camera.updateProjectionMatrix();
    };

    // Touch controls for mobile/tablet
    const handleTouchStart = (e: TouchEvent) => {
      // Don't start rotation drag in annotation mode with multi-touch
      if (isAnnotationModeRef.current && e.touches.length > 1) {
        return;
      }

      touchCountRef.current = e.touches.length;

      if (e.touches.length === 2) {
        // Two fingers = pinch to zoom; record initial spread
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        initialPinchDistanceRef.current = Math.sqrt(dx * dx + dy * dy);
        isDraggingRef.current = false;
        isAxisLockedRef.current = false;
        lockedAxisRef.current = null;
      } else if (e.touches.length === 1) {
        // Single finger = look around
        isAxisLockedRef.current = false;
        lockedAxisRef.current = null;
        isDraggingRef.current = true;
        mouseMoveDistanceRef.current = 0;
        initialDragDistanceRef.current = { x: 0, y: 0 };
        previousMousePositionRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY
        };
        if (camera) {
          targetRotationRef.current.x = camera.rotation.x;
          targetRotationRef.current.y = camera.rotation.y;
        }
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (isAnnotationModeRef.current && isDrawingLineRef.current) {
        return;
      }

      e.preventDefault(); // Prevent scrolling

      const currentTouchCount = e.touches.length;

      // Two fingers: pinch to zoom
      if (currentTouchCount === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const newDist = Math.sqrt(dx * dx + dy * dy);
        if (initialPinchDistanceRef.current > 0 && camera) {
          const scale = initialPinchDistanceRef.current / newDist;
          camera.fov = Math.max(10, Math.min(120, camera.fov * scale));
          camera.updateProjectionMatrix();
        }
        initialPinchDistanceRef.current = newDist;
        return;
      }

      // Single finger: look around
      if (!isDraggingRef.current || !camera || currentTouchCount === 0) return;

      const currentX = e.touches[0].clientX;
      const currentY = e.touches[0].clientY;

      const deltaX = currentX - previousMousePositionRef.current.x;
      const deltaY = currentY - previousMousePositionRef.current.y;

      mouseMoveDistanceRef.current += Math.abs(deltaX) + Math.abs(deltaY);

      velocityRef.current.x = deltaX * 0.005;
      velocityRef.current.y = deltaY * 0.005;

      const resistance = 0.7;
      targetRotationRef.current.y += velocityRef.current.x * resistance;
      targetRotationRef.current.x += velocityRef.current.y * resistance;

      // Clamp vertical rotation
      targetRotationRef.current.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, targetRotationRef.current.x));

      // Apply immediately while dragging
      camera.rotation.x = targetRotationRef.current.x;
      camera.rotation.y = targetRotationRef.current.y;

      previousMousePositionRef.current = { x: currentX, y: currentY };
    };

    const handleTouchEnd = () => {
      isDraggingRef.current = false;
      touchCountRef.current = 0;
      // Reset axis locking when touch ends
      if (isAxisLockedRef.current) {
        isAxisLockedRef.current = false;
        lockedAxisRef.current = null;
        setShowAxisLockIndicator(false);
        setAxisLockDirection(null);
      }
    };

    renderer.domElement.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    renderer.domElement.addEventListener('wheel', handleWheel, { passive: false });
    renderer.domElement.addEventListener('touchstart', handleTouchStart, { passive: false });
    renderer.domElement.addEventListener('touchmove', handleTouchMove, { passive: false });
    renderer.domElement.addEventListener('touchend', handleTouchEnd);
    renderer.domElement.addEventListener('touchcancel', handleTouchEnd);

    // Keyboard navigation controls
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't handle keyboard events if there's a modal open or if focus is on an input
      if (
        document.querySelector('[role="dialog"]') ||
        document.querySelector('.fixed.inset-0') ||
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      const rotationSpeed = 0.1;
      const zoomStep = 4; // FOV degrees per keypress, matches feel of scroll wheel

      switch(key) {
        // Arrow keys: pan and tilt from a fixed viewpoint
        case 'arrowleft':
          e.preventDefault();
          targetRotationRef.current.y += rotationSpeed;
          camera.rotation.y = targetRotationRef.current.y;
          break;
        case 'arrowright':
          e.preventDefault();
          targetRotationRef.current.y -= rotationSpeed;
          camera.rotation.y = targetRotationRef.current.y;
          break;
        case 'arrowup':
          e.preventDefault();
          targetRotationRef.current.x += rotationSpeed;
          targetRotationRef.current.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, targetRotationRef.current.x));
          camera.rotation.x = targetRotationRef.current.x;
          break;
        case 'arrowdown':
          e.preventDefault();
          targetRotationRef.current.x -= rotationSpeed;
          targetRotationRef.current.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, targetRotationRef.current.x));
          camera.rotation.x = targetRotationRef.current.x;
          break;

        // WASD: A/D pan horizontally; W/S zoom in/out (move through depth)
        case 'a':
          e.preventDefault();
          targetRotationRef.current.y += rotationSpeed;
          camera.rotation.y = targetRotationRef.current.y;
          break;
        case 'd':
          e.preventDefault();
          targetRotationRef.current.y -= rotationSpeed;
          camera.rotation.y = targetRotationRef.current.y;
          break;
        case 'w':
          e.preventDefault();
          camera.fov = Math.max(10, Math.min(120, camera.fov - zoomStep));
          camera.updateProjectionMatrix();
          break;
        case 's':
          e.preventDefault();
          camera.fov = Math.max(10, Math.min(120, camera.fov + zoomStep));
          camera.updateProjectionMatrix();
          break;
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('keydown', handleKeyDown);
      if (renderer.domElement) {
        renderer.domElement.removeEventListener('mousedown', handleMouseDown);
        renderer.domElement.removeEventListener('wheel', handleWheel);
        renderer.domElement.removeEventListener('touchstart', handleTouchStart);
        renderer.domElement.removeEventListener('touchmove', handleTouchMove);
        renderer.domElement.removeEventListener('touchend', handleTouchEnd);
        renderer.domElement.removeEventListener('touchcancel', handleTouchEnd);
      }
      renderer.dispose();
      if (containerRef.current && renderer.domElement.parentNode === containerRef.current) {
        containerRef.current.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Load content when URL changes
  useEffect(() => {
    console.log('VRViewer useEffect triggered - contentUrl:', contentUrl ? 'exists' : 'null', 'contentType:', contentType, 'sphere:', sphereRef.current ? 'exists' : 'null');
    
    if (!contentUrl || !contentType || !sphereRef.current) {
      console.log('VRViewer - Early return, missing required data');
      return;
    }

    console.log('VRViewer loading content - Type:', contentType, 'URL:', contentUrl.substring(0, 50) + '...');

    let blobUrl: string | null = null;
    let loadAttemptComplete = false;
    let cleanupCalled = false;

    if (contentType === 'image') {
      const applyTexture = (texture: THREE.Texture) => {
        if (sphereRef.current && !loadAttemptComplete && !cleanupCalled) {
          loadAttemptComplete = true;
          console.log('✓ Texture loaded successfully, applying to sphere');
          
          // Maximum texture quality settings
          texture.colorSpace = THREE.SRGBColorSpace;

          // Get maximum anisotropy for best quality
          const maxAnisotropy = rendererRef.current?.capabilities.getMaxAnisotropy() || 16;
          texture.anisotropy = maxAnisotropy;

          // Disable mipmaps — mipmap generation ignores RepeatWrapping and bleeds
          // dark pixels across the UV seam at certain zoom levels, causing the
          // black spot. LinearFilter alone is sharp enough for a 500-unit sphere.
          texture.minFilter = THREE.LinearFilter;
          texture.magFilter = THREE.LinearFilter;
          texture.generateMipmaps = false;

          texture.wrapS = THREE.RepeatWrapping;
          texture.wrapT = THREE.ClampToEdgeWrapping;
          texture.repeat.set(1, 1);

          // Force texture update
          texture.needsUpdate = true;

          const material = new THREE.MeshBasicMaterial({ map: texture });
          sphereRef.current.material = material;

          // Force material update
          if (sphereRef.current.material) {
            (sphereRef.current.material as THREE.Material).needsUpdate = true;
          }

          // Signal that the 360° texture is ready so the preview overlay can fade out
          setTextureReady(true);
          // Force one render immediately so the texture appears even if the animation loop has settled
          if (rendererRef.current && sceneRef.current && cameraRef.current) {
            rendererRef.current.render(sceneRef.current, cameraRef.current);
          }
        }
      };

      // Helper to show error texture
      const showErrorTexture = () => {
        if (sphereRef.current && !loadAttemptComplete && !cleanupCalled) {
          loadAttemptComplete = true;
          console.log('Showing error texture for:', contentUrl.substring(0, 50) + '...');
          
          // Create a simple error texture
          const canvas = document.createElement('canvas');
          canvas.width = 2048;
          canvas.height = 1024;
          const ctx = canvas.getContext('2d');
          
          if (ctx) {
            // Dark gray background
            ctx.fillStyle = '#1a1a1a';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            // Error icon area
            ctx.fillStyle = '#ff4444';
            ctx.font = 'bold 120px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('⚠', canvas.width / 2, canvas.height / 2 - 100);
            
            // Error message
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 64px sans-serif';
            ctx.fillText('Unable to Load 360° Image', canvas.width / 2, canvas.height / 2 + 30);
            
            ctx.font = '32px sans-serif';
            ctx.fillStyle = '#aaaaaa';
            ctx.fillText('The image source may be unavailable or blocked', canvas.width / 2, canvas.height / 2 + 90);
            
            ctx.font = '28px sans-serif';
            ctx.fillStyle = '#888888';
            // Truncate URL if too long
            const displayUrl = contentUrl.length > 80 ? contentUrl.substring(0, 77) + '...' : contentUrl;
            ctx.fillText(displayUrl, canvas.width / 2, canvas.height / 2 + 140);
            
            ctx.font = '26px sans-serif';
            ctx.fillStyle = '#666666';
            ctx.fillText('Try uploading a local 360° image or video instead', canvas.width / 2, canvas.height / 2 + 200);
          }
          
          const texture = new THREE.CanvasTexture(canvas);
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.wrapS = THREE.RepeatWrapping;
          texture.wrapT = THREE.ClampToEdgeWrapping;
          
          const material = new THREE.MeshBasicMaterial({ map: texture });
          sphereRef.current.material = material;
          // Dismiss the loading overlay even on error
          setTextureReady(true);
        }
      };

      // Load via a TextureLoader URL, resolving to applyTexture or showErrorTexture.
      const loadUrl = (url: string, label: string, onFail: () => void) => {
        if (cleanupCalled) return;
        console.log(`→ Trying ${label}...`);
        const loader = new THREE.TextureLoader();
        loader.setCrossOrigin('anonymous');
        loader.load(
          url,
          (texture) => { if (!cleanupCalled) { console.log(`✓ ${label} succeeded`); applyTexture(texture); } },
          undefined,
          () => { console.log(`✗ ${label} failed`); onFail(); }
        );
      };

      // CORS proxies tried in sequence — corsproxy.io expects ?url=, weserv.nl strips protocol.
      const tryProxies = async () => {
        if (cleanupCalled) return;
        const isExternal = /^https?:\/\//.test(contentUrl);
        if (!isExternal) { showErrorTexture(); return; }

        const encoded = encodeURIComponent(contentUrl);
        const cleanUrl = contentUrl.replace(/^https?:\/\//, '');
        const proxies = [
          { url: `https://corsproxy.io/?url=${encoded}`, label: 'corsproxy.io' },
          { url: `https://images.weserv.nl/?url=${encodeURIComponent(cleanUrl)}&maxage=7d`, label: 'weserv.nl' },
          { url: `https://api.codetabs.com/v1/proxy?quest=${encoded}`, label: 'codetabs' },
        ];

        for (const proxy of proxies) {
          if (cleanupCalled || loadAttemptComplete) return;
          try {
            const controller = new AbortController();
            const tid = setTimeout(() => controller.abort(), 8000);
            const res = await fetch(proxy.url, { signal: controller.signal, mode: 'cors' });
            clearTimeout(tid);
            if (!res.ok) { console.log(`✗ ${proxy.label} HTTP ${res.status}`); continue; }
            const blob = await res.blob();
            if (blob.size === 0) { console.log(`✗ ${proxy.label} empty blob`); continue; }
            blobUrl = URL.createObjectURL(blob);
            loadUrl(blobUrl, `${proxy.label} blob`, showErrorTexture);
            return;
          } catch (e) {
            console.log(`✗ ${proxy.label}:`, e instanceof Error ? e.message : e);
          }
        }

        console.error('✗ All loading strategies failed for:', contentUrl.substring(0, 60));
        showErrorTexture();
      };

      // Strategy 1: direct load (works for data: URLs, blob: URLs, same-origin, and CORS-enabled hosts)
      loadUrl(contentUrl, 'direct TextureLoader', tryProxies);
    } else if (contentType === 'video') {
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous'; // Enable CORS for external videos
      video.src = contentUrl;
      video.loop = true;
      video.muted = true;
      video.play().catch(() => {
        // Auto-play might be blocked, user will need to interact
      });

      const videoTexture = new THREE.VideoTexture(video);
      videoTexture.colorSpace = THREE.SRGBColorSpace;
      videoTexture.minFilter = THREE.LinearFilter;
      videoTexture.magFilter = THREE.LinearFilter;

      // Proper wrapping for seamless 360° video
      // RepeatWrapping on horizontal (S) axis prevents seams where edges meet
      videoTexture.wrapS = THREE.RepeatWrapping;
      videoTexture.wrapT = THREE.ClampToEdgeWrapping;

      // Natural 1:1 repeat for proper equirectangular mapping
      videoTexture.repeat.set(1, 1);

      if (sphereRef.current) {
        const material = new THREE.MeshBasicMaterial({ map: videoTexture });
        sphereRef.current.material = material;
      }
    }

    // Cleanup function to revoke blob URL and prevent memory leaks
    return () => {
      cleanupCalled = true;
      if (blobUrl) {
        console.log('Cleaning up blob URL');
        URL.revokeObjectURL(blobUrl);
      }
    };
  }, [contentUrl, contentType]);

  // Reset rotation when resetTrigger changes
  useEffect(() => {
    if (resetTrigger !== undefined && cameraRef.current) {
      cameraRef.current.rotation.x = 0;
      cameraRef.current.rotation.y = 0;
      targetRotationRef.current.x = 0;
      targetRotationRef.current.y = 0;
    }
  }, [resetTrigger]);

  // Get intersection point on sphere
  const getIntersectionPoint = (clientX: number, clientY: number): THREE.Vector3 | null => {
    if (!sphereRef.current || !cameraRef.current || !raycasterRef.current || !containerRef.current) return null;

    const rect = containerRef.current.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );

    raycasterRef.current.setFromCamera(mouse, cameraRef.current);
    const intersects = raycasterRef.current.intersectObject(sphereRef.current);

    if (intersects.length > 0) {
      return intersects[0].point;
    }
    return null;
  };

  // Handle left click (for markers) in annotation mode
  const handleLeftClick = (e: React.MouseEvent) => {
    if (!isAnnotationMode || e.button !== 0) return;
    
    // Only add marker if there was minimal movement (not a drag)
    if (mouseMoveDistanceRef.current > 5) return;
    
    const point = getIntersectionPoint(e.clientX, e.clientY);
    if (point) {
      const newAnnotation: Annotation = {
        id: `annotation-${Date.now()}-${Math.random()}`,
        type: 'point',
        x: point.x,
        y: point.y,
        z: point.z,
      };

      const updatedAnnotations = [...currentAnnotations, newAnnotation];
      setCurrentAnnotations(updatedAnnotations);
      setHasPlacedDot(true); // Track that a dot has been placed
      if (onAnnotationsUpdate) {
        onAnnotationsUpdate(updatedAnnotations);
      }
    }
  };

  // Handle right mouse button down (start line drawing)
  const handleRightMouseDown = (e: React.MouseEvent) => {
    if (!isAnnotationMode || e.button !== 2) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    mouseMoveDistanceRef.current = 0;
    isDrawingLineRef.current = true;
    currentLinePointsRef.current = [];
    setHasStartedLine(true); // Track that line drawing has started
    
    const point = getIntersectionPoint(e.clientX, e.clientY);
    if (point) {
      currentLinePointsRef.current.push({ x: point.x, y: point.y, z: point.z });
    }
  };

  // Handle right mouse move (continue line drawing)
  const handleRightMouseMove = (e: React.MouseEvent) => {
    if (!isAnnotationMode || !isDrawingLineRef.current || !sceneRef.current) return;
    
    e.preventDefault();
    mouseMoveDistanceRef.current += 1;
    
    const point = getIntersectionPoint(e.clientX, e.clientY);
    if (point) {
      currentLinePointsRef.current.push({ x: point.x, y: point.y, z: point.z });
      
      // Update temporary line visualization
      if (tempLineRef.current) {
        sceneRef.current.remove(tempLineRef.current);
      }
      
      if (currentLinePointsRef.current.length > 1) {
        const points = currentLinePointsRef.current.map(p => new THREE.Vector3(p.x, p.y, p.z));
        const material = new THREE.LineBasicMaterial({ 
          color: 0x4444ff,
          linewidth: lineThickness,
          transparent: true,
          opacity: 0.7
        });
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const tempLine = new THREE.Line(geometry, material);
        sceneRef.current.add(tempLine);
        tempLineRef.current = tempLine;
      }
    }
  };

  // Handle right mouse button up (finish line drawing)
  const handleRightMouseUp = (e: React.MouseEvent) => {
    if (!isAnnotationMode || !isDrawingLineRef.current) return;
    
    e.preventDefault();
    isDrawingLineRef.current = false;
    
    // Remove temporary line
    if (tempLineRef.current && sceneRef.current) {
      sceneRef.current.remove(tempLineRef.current);
      tempLineRef.current = null;
    }
    
    // Create annotation if we have enough points
    if (currentLinePointsRef.current.length > 1) {
      // Check if the line is closed
      const isClosed = isLineClosed(currentLinePointsRef.current);
      
      const newAnnotation: Annotation = {
        id: `annotation-${Date.now()}-${Math.random()}`,
        type: isClosed ? 'polygon' : 'line',
        points: currentLinePointsRef.current,
      };

      const updatedAnnotations = [...currentAnnotations, newAnnotation];
      setCurrentAnnotations(updatedAnnotations);
      if (onAnnotationsUpdate) {
        onAnnotationsUpdate(updatedAnnotations);
      }
    }
    
    currentLinePointsRef.current = [];
    mouseMoveDistanceRef.current = 0;
  };

  // Combined mouse down handler
  const handleMouseDown = (e: React.MouseEvent) => {
    clickStartPositionRef.current = { x: e.clientX, y: e.clientY };
    mouseMoveDistanceRef.current = 0;
    
    if (isAnnotationMode && e.button === 2) {
      handleRightMouseDown(e);
    } else if (isAnnotationMode && e.button === 0) {
      isLeftClickRef.current = true;
    }
  };

  // Combined mouse move handler
  const handleMouseMove = (e: React.MouseEvent) => {
    const deltaX = Math.abs(e.clientX - clickStartPositionRef.current.x);
    const deltaY = Math.abs(e.clientY - clickStartPositionRef.current.y);
    mouseMoveDistanceRef.current = deltaX + deltaY;
    
    if (isAnnotationMode && isDrawingLineRef.current) {
      handleRightMouseMove(e);
    }
  };

  // Combined mouse up handler
  const handleMouseUp = (e: React.MouseEvent) => {
    if (isAnnotationMode && isDrawingLineRef.current) {
      handleRightMouseUp(e);
    } else if (isAnnotationMode && isLeftClickRef.current && e.button === 0) {
      handleLeftClick(e);
    }
    
    isLeftClickRef.current = false;
  };

  // Prevent context menu on right click
  const handleContextMenu = (e: React.MouseEvent) => {
    if (isAnnotationMode) {
      e.preventDefault();
    }
  };

  const handleDeleteAnnotation = (annotationId: string) => {
    const updatedAnnotations = currentAnnotations.filter(a => a.id !== annotationId);
    setCurrentAnnotations(updatedAnnotations);
    if (onAnnotationsUpdate) {
      onAnnotationsUpdate(updatedAnnotations);
    }
  };

  const handleClearAllAnnotations = () => {
    if (currentAnnotations.length === 0) return;
    const confirmed = window.confirm(`Clear all annotations (${currentAnnotations.length} item${currentAnnotations.length > 1 ? 's' : ''})?`);
    if (confirmed) {
      setCurrentAnnotations([]);
      if (onAnnotationsUpdate) {
        onAnnotationsUpdate([]);
      }
    }
  };

  const handleSaveAnnotations = () => {
    if (currentAnnotations.length === 0) return;
    // Annotations are already saved via onAnnotationsUpdate
    // This button provides visual feedback that annotations are committed
    alert(`${currentAnnotations.length} annotation${currentAnnotations.length > 1 ? 's' : ''} saved to image!`);
  };

  const pointCount = currentAnnotations.filter(a => a.type === 'point').length;
  const lineCount = currentAnnotations.filter(a => a.type === 'line').length;
  const polygonCount = currentAnnotations.filter(a => a.type === 'polygon').length;

  return (
    <div className="relative w-full h-full">
      <div
        ref={containerRef}
        className="w-full h-full bg-black"
        style={{ cursor: isAnnotationMode ? 'crosshair' : 'grab' }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onContextMenu={handleContextMenu}
      />

      {/* Spinner — visible when the thumbnail hasn't loaded yet and texture isn't ready */}
      {!isBackgroundMode && contentType === 'image' && !textureReady && !thumbnailLoaded && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
          style={{ zIndex: 10 }}
        >
          <div className="w-16 h-16 border-4 border-white border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-white text-lg">Loading 360° image...</p>
        </div>
      )}

      {/* Preview overlay — thumbnail shows as soon as it loads; fades out once 360° texture is ready */}
      {previewUrl && contentType === 'image' && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            zIndex: 5,
            opacity: textureReady ? 0 : thumbnailLoaded ? 1 : 0,
            transition: textureReady ? 'opacity 700ms ease-out' : 'none',
          }}
        >
          <img
            src={previewUrl}
            alt=""
            className="w-full h-full"
            style={{ objectFit: 'cover', display: 'block' }}
            onLoad={() => setThumbnailLoaded(true)}
            onError={() => setThumbnailLoaded(false)}
          />
        </div>
      )}

      {/* Only show annotation controls when not in background mode */}
      {!isBackgroundMode && (
        <>
          {/* Annotation Mode Toggle Button - Upper Right */}
          <button
            onClick={() => setIsAnnotationMode(!isAnnotationMode)}
            className={`absolute top-4 right-4 flex items-center gap-2 px-3 py-2 rounded-lg shadow-lg transition-colors ${
              isAnnotationMode 
                ? 'bg-blue-600 text-white hover:bg-blue-700' 
                : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
            title={isAnnotationMode ? 'Exit annotation mode' : 'Enter annotation mode'}
          >
            {isAnnotationMode ? (
              <>
                <X className="w-5 h-5" />
                <span className="text-sm font-medium">Exit Annotate</span>
              </>
            ) : (
              <>
                <PenTool className="w-5 h-5" />
                <span className="text-sm font-medium">Annotate</span>
              </>
            )}
          </button>

          {/* Save Annotations Button - Show when annotations exist and can be saved */}
          {currentAnnotations.length > 0 && onSaveAnnotations && (
            <button
              onClick={onSaveAnnotations}
              className="absolute top-16 right-4 flex items-center gap-2 px-3 py-2 text-sm bg-green-600 text-white hover:bg-green-700 rounded-lg shadow-lg transition-colors"
              title="Save annotations to gallery"
            >
              <Save className="w-5 h-5" />
              <span className="font-medium">Save annotations</span>
            </button>
          )}

          {/* Remove Annotations Button - Show when annotations exist and can be removed */}
          {currentAnnotations.length > 0 && onRemoveAnnotations && (
            <button
              onClick={onRemoveAnnotations}
              className="absolute top-28 right-4 flex items-center gap-2 px-3 py-2 text-sm bg-pink-600 text-white hover:bg-pink-700 rounded-lg shadow-lg transition-colors"
              title="Remove all annotations"
            >
              <XCircle className="w-5 h-5" />
              <span className="font-medium">Remove annotations</span>
            </button>
          )}

          {/* Annotation Mode Hint */}
          {isAnnotationMode && currentAnnotations.length === 0 && (
            <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-white rounded-lg shadow-lg px-4 py-2">
              <p className="text-sm text-gray-700">Left-click for markers • Right-click and drag to draw (close the line to create a filled area) • Double-click to drag along one axis</p>
            </div>
          )}

          {/* Dot Size Slider - Show when annotation mode is active and at least one dot has been placed */}
          {isAnnotationMode && (hasPlacedDot || pointCount > 0) && (
            <div className="absolute bottom-4 right-4 bg-white rounded-lg shadow-lg px-4 py-3 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Dot size: {dotSize.toFixed(0)}
              </label>
              <input
                type="range"
                min="3"
                max="200"
                step="1"
                value={dotSize}
                onChange={(e) => setDotSize(Number(e.target.value))}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-red-500"
              />
            </div>
          )}

          {/* Line Thickness Slider - Show when annotation mode is active and line drawing has started */}
          {isAnnotationMode && (hasStartedLine || lineCount > 0 || polygonCount > 0) && (
            <div className="absolute bottom-16 right-4 bg-white rounded-lg shadow-lg px-4 py-3 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Line thickness: {lineThickness.toFixed(1)}
              </label>
              <input
                type="range"
                min="3"
                max="60"
                step="1"
                value={lineThickness}
                onChange={(e) => setLineThickness(Number(e.target.value))}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>
          )}
        </>
      )}

      {/* Axis-Lock Indicator - Show when double-click dragging or two-finger touch */}
      {showAxisLockIndicator && axisLockDirection && (
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 pointer-events-none z-50">
          <div className="bg-blue-600 text-white px-6 py-4 rounded-lg shadow-2xl flex items-center gap-3 animate-fade-in">
            {axisLockDirection === 'horizontal' ? (
              <>
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M8 12h8m0 0l-3-3m3 3l-3 3" />
                </svg>
                <span className="font-semibold text-lg">Locked to Horizontal</span>
              </>
            ) : (
              <>
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 8v8m0 0l-3-3m3 3l3-3" />
                </svg>
                <span className="font-semibold text-lg">Locked to Vertical</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Bottom overlay column — site title + screensaver indicator stacked */}
      {!isBackgroundMode && (siteTitle || isScreensaverMode) && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none">

          {/* Site title pill — bright grey bg / graphite text */}
          {siteTitle && (
            <div className="bg-gray-300/75 text-gray-800 text-xs px-5 py-2 rounded-full backdrop-blur-sm tracking-wide text-center max-w-xl">
              {siteTitle}
            </div>
          )}

          {/* Screensaver indicator — graphite bg / light grey text */}
          {isScreensaverMode && (
            <div className="flex items-center gap-3 bg-black/40 text-white/60 text-xs px-4 py-2 rounded-full backdrop-blur-sm tracking-wide pointer-events-auto">
              <span>Screensaver · move mouse or tap to wake</span>
              {onScreensaverDisable && (
                <button
                  onClick={(e) => { e.stopPropagation(); onScreensaverDisable(); }}
                  className="text-xs text-white/80 hover:text-white underline underline-offset-2 transition-colors whitespace-nowrap"
                >
                  Turn off
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Info button — lower left */}
      {!isBackgroundMode && !isScreensaverMode && (
        <button
          onClick={() => setShowInfoPanel(v => !v)}
          className={`absolute bottom-4 left-4 w-8 h-8 rounded-full flex items-center justify-center shadow-lg transition-colors z-20 ${
            showInfoPanel
              ? 'bg-white text-gray-900'
              : 'bg-black/50 text-white/80 hover:bg-black/70 hover:text-white'
          }`}
          title="Navigation help"
        >
          <Info className="w-4 h-4" />
        </button>
      )}

      {/* Info panel */}
      {showInfoPanel && !isBackgroundMode && !isScreensaverMode && (
        <div className="absolute bottom-14 left-4 z-20 w-72 bg-gray-950/95 backdrop-blur-md text-white rounded-xl shadow-2xl overflow-hidden border border-white/10">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <span className="text-sm font-semibold tracking-wide">Navigation</span>
            <button
              onClick={() => setShowInfoPanel(false)}
              className="text-white/50 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content */}
          <div className="px-4 py-3 space-y-4 text-xs leading-relaxed">

            {/* Mouse / Trackpad */}
            <div>
              <p className="text-white/40 uppercase tracking-widest text-[10px] font-medium mb-2">Mouse / Trackpad</p>
              <div className="space-y-1.5">
                <Row label="Look around" value="Click and drag" />
                <Row label="Zoom in / out" value="Scroll wheel" />
                <Row label="Lock to one axis" value="Double-click, then drag" />
              </div>
            </div>

            {/* Touch */}
            <div>
              <p className="text-white/40 uppercase tracking-widest text-[10px] font-medium mb-2">Touch</p>
              <div className="space-y-1.5">
                <Row label="Look around" value="1-finger drag" />
                <Row label="Zoom in / out" value="2-finger pinch" />
              </div>
            </div>

            {/* Keyboard */}
            <div>
              <p className="text-white/40 uppercase tracking-widest text-[10px] font-medium mb-2">Keyboard</p>
              <div className="space-y-1.5">
                <Row label="Pan left / right" value="← → or A / D" mono />
                <Row label="Tilt up / down" value="↑ ↓" mono />
                <Row label="Zoom in" value="W" mono />
                <Row label="Zoom out" value="S" mono />
              </div>
            </div>

            {/* Screensaver toggle */}
            {!screensaverEnabled && onScreensaverEnable && (
              <div className="pt-1 border-t border-white/10">
                <button
                  onClick={() => { onScreensaverEnable(); setShowInfoPanel(false); }}
                  className="w-full flex items-center justify-between text-white/60 hover:text-white transition-colors py-1 group"
                >
                  <span>Turn on Screensaver</span>
                  <span className="text-white/30 group-hover:text-white/60 text-[10px] tracking-wide">7 s idle</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}