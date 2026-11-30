/**
 * Singleton Three.js WebGL renderer for interactive 360° gallery thumbnails.
 *
 * Only ONE WebGL context exists regardless of how many thumbnails are on screen.
 * The renderer's canvas is physically moved into whichever thumbnail is hovered.
 */
import * as THREE from 'three';

class ThumbnailSphereRenderer {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sphere: THREE.Mesh;
  private animFrameId: number | null = null;
  private activeContainer: HTMLElement | null = null;
  private currentUrl: string | null = null;
  private rotX = 0;
  private rotY = 0;
  private holder: HTMLDivElement;

  constructor() {
    this.holder = document.createElement('div');
    this.holder.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;overflow:hidden;pointer-events:none;';
    document.body.appendChild(this.holder);

    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    const canvas = this.renderer.domElement;
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;cursor:grab;';
    this.holder.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
    this.camera.position.set(0, 0, 0);

    const geometry = new THREE.SphereGeometry(500, 64, 32);
    geometry.scale(-1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ color: 0x111111 });
    this.sphere = new THREE.Mesh(geometry, material);
    this.scene.add(this.sphere);
  }

  activate(container: HTMLElement, url: string) {
    // Stop previous animation
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    // Move canvas out of previous container back to holder
    const canvas = this.renderer.domElement;
    if (canvas.parentNode && canvas.parentNode !== this.holder) {
      (canvas.parentNode as HTMLElement).removeChild(canvas);
      this.holder.appendChild(canvas);
    }

    this.activeContainer = container;
    const w = container.clientWidth || 120;
    const h = container.clientHeight || 120;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.camera.rotation.x = this.rotX;
    this.camera.rotation.y = this.rotY;

    // Move canvas into the thumbnail container
    container.appendChild(canvas);

    // Load texture if URL changed
    if (url !== this.currentUrl) {
      this.currentUrl = url;
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      loader.load(url, (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        (this.sphere.material as THREE.MeshBasicMaterial).map = texture;
        (this.sphere.material as THREE.MeshBasicMaterial).needsUpdate = true;
      });
    }

    this.startAnimation();
  }

  deactivate() {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    const canvas = this.renderer.domElement;
    if (canvas.parentNode && canvas.parentNode !== this.holder) {
      (canvas.parentNode as HTMLElement).removeChild(canvas);
      this.holder.appendChild(canvas);
    }
    this.activeContainer = null;
  }

  updateRotation(dx: number, dy: number) {
    this.rotY += dx;
    this.rotX += dy;
    this.rotX = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.rotX));
    this.camera.rotation.x = this.rotX;
    this.camera.rotation.y = this.rotY;
  }

  isActiveContainer(container: HTMLElement) {
    return this.activeContainer === container;
  }

  private startAnimation() {
    const animate = () => {
      this.animFrameId = requestAnimationFrame(animate);
      this.renderer.render(this.scene, this.camera);
    };
    animate();
  }
}

// Lazy-init singleton so it's only created when first used (not at module parse time)
let _instance: ThumbnailSphereRenderer | null = null;

export function getThumbnailRenderer(): ThumbnailSphereRenderer {
  if (!_instance) {
    _instance = new ThumbnailSphereRenderer();
  }
  return _instance;
}
