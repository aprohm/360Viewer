/**
 * Model3DViewer — Babylon.js 3D viewer
 *
 * Navigation:   Orbit · Walk · Look · FlightSim
 * Display:      Solid · Wireframe · Vertex colour · Normals · Point cloud · Shadeless
 * Inspect:      Hover highlight · Click-select (info card) · Distance · Angle
 * Section:      X / Y / Z clipping planes with live slider + flip
 * Viewpoints:   Capture → Catmull-Rom flythrough → WebM export
 * Hotspots:     Click-to-place 3D annotations as 2D screen overlays
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import {
  RotateCcw, Maximize2, Eye, Navigation, Wind,
  Camera as CamIcon, MapPin, Play, Pause, Download,
  Plus, Pencil, Trash2, BookmarkPlus, Box,
  Grid3x3, Layers, CircleDot, Sun, Palette,
  MousePointer2, Ruler, Triangle, X, Scissors,
  FlipHorizontal,
} from 'lucide-react';

// ── Types ─────────────────────────────────────────────────────────────────────

type NavMode     = 'orbit' | 'walk' | 'look' | 'flightsim';
type DisplayMode = 'solid' | 'wireframe' | 'vertex' | 'normals' | 'point' | 'shadeless';
type MeasureMode = 'none' | 'distance' | 'angle';

interface Viewpoint {
  id: string; label: string; note: string; thumbnail: string;
  position: [number,number,number]; target: [number,number,number];
}
interface Hotspot {
  id: string; label: string; note: string; color: string;
  position: [number,number,number];
}
interface MeshInfo {
  name: string; vertices: number; faces: number; material: string;
  sizeX: number; sizeY: number; sizeZ: number;
}
interface MeasureResult {
  id: string; type: 'distance'|'angle'; value: number;
  labelPos: [number,number,number];
}
interface ClipAxis {
  active: boolean; value: number; flipped: boolean; min: number; max: number;
}
type ClipAxes = Record<'x'|'y'|'z', ClipAxis>;

// ── Format helpers ─────────────────────────────────────────────────────────────

const MODEL_EXT_LABELS: Record<string,string> = {
  glb:'GLB', gltf:'GLTF', obj:'OBJ', stl:'STL',
  ply:'PLY', fbx:'FBX', bvh:'BVH', splat:'SPLAT', spz:'SPZ', sog:'SOG',
};
const SPLAT_ONLY_EXTS  = new Set(['splat','spz','sog']);
const UNSUPPORTED_EXTS = new Set(['bvh']);

function getExt(n: string) { return (n.split('.').pop()||'').toLowerCase(); }
function fmt3(n: number)   { return n.toFixed(3); }

// ── Catmull-Rom ───────────────────────────────────────────────────────────────

function crSeg(t:number,p0:number,p1:number,p2:number,p3:number){
  return 0.5*(2*p1+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t);
}
function splineAt(pts:[number,number,number][],t:number):[number,number,number]{
  const n=pts.length;
  if(n===0)return[0,0,0]; if(n===1)return pts[0];
  const s=Math.max(0,Math.min(0.9999,t))*(n-1),i=Math.floor(s),lt=s-i;
  const a=pts[Math.max(0,i-1)],b=pts[i],c=pts[Math.min(n-1,i+1)],d=pts[Math.min(n-1,i+2)];
  return[crSeg(lt,a[0],b[0],c[0],d[0]),crSeg(lt,a[1],b[1],c[1],d[1]),crSeg(lt,a[2],b[2],c[2],d[2])];
}

// ── Mode descriptors ───────────────────────────────────────────────────────────

const NAV_MODES:{id:NavMode;label:string;Icon:any;tip:string}[]=[
  {id:'orbit',     label:'Orbit',  Icon:RotateCcw,  tip:'Drag to orbit · Scroll zoom'},
  {id:'walk',      label:'Walk',   Icon:Navigation, tip:'WASD move · drag look · Q/E up/down'},
  {id:'look',      label:'Look',   Icon:Eye,        tip:'Drag to look around (fixed position)'},
  {id:'flightsim', label:'Fly',    Icon:Wind,       tip:'W/S thrust/brake · drag steer'},
];
const DISPLAY_MODES:{id:DisplayMode;label:string;Icon:any;tip:string}[]=[
  {id:'solid',     label:'Solid',     Icon:Box,       tip:'Default shaded surface'},
  {id:'wireframe', label:'Wire',      Icon:Grid3x3,   tip:'Wireframe edges only'},
  {id:'vertex',    label:'Vertex',    Icon:Palette,   tip:'Vertex colour (unlit)'},
  {id:'normals',   label:'Normals',   Icon:Layers,    tip:'Surface normals as RGB'},
  {id:'point',     label:'Points',    Icon:CircleDot, tip:'Point cloud render'},
  {id:'shadeless', label:'Shadeless', Icon:Sun,       tip:'Flat unlit diffuse'},
];

const CLIP_AXES_DEF:{id:'x'|'y'|'z';label:string;color:string;hoverColor:string}[]=[
  {id:'x',label:'X',color:'bg-red-500/80',   hoverColor:'bg-red-500'},
  {id:'y',label:'Y',color:'bg-green-500/80', hoverColor:'bg-green-500'},
  {id:'z',label:'Z',color:'bg-blue-500/80',  hoverColor:'bg-blue-500'},
];

const DEFAULT_CLIP: ClipAxis = {active:false,value:0,flipped:false,min:-1,max:1};
const DEFAULT_CLIP_AXES: ClipAxes = {x:{...DEFAULT_CLIP},y:{...DEFAULT_CLIP},z:{...DEFAULT_CLIP}};

// ── Component ──────────────────────────────────────────────────────────────────

interface Props { url:string; fileName:string; isBackgroundMode?:boolean; }

export function Model3DViewer({ url, fileName }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Core Babylon
  const engineRef        = useRef<any>(null);
  const sceneRef         = useRef<any>(null);
  const cameraRef        = useRef<any>(null);
  const babylonRef       = useRef<any>(null);
  const initialCamRef    = useRef<{alpha:number;beta:number;radius:number;target:any}|null>(null);
  const isSceneReadyRef  = useRef(false);

  // Fn-closure refs
  const setupCameraFnRef      = useRef<((m:NavMode)=>void)|null>(null);
  const applyDisplayModeFnRef = useRef<((m:DisplayMode)=>void)|null>(null);
  const applyClipFnRef        = useRef<((axes:ClipAxes)=>void)|null>(null);
  const originalMatsRef       = useRef<Map<number,any>>(new Map());

  // Controls
  const cleanupPtrsRef = useRef<(()=>void)|null>(null);
  const cleanupKeysRef = useRef<(()=>void)|null>(null);
  const alphaVelRef    = useRef(0);
  const betaVelRef     = useRef(0);
  const keysRef        = useRef<Set<string>>(new Set());
  const velocityRef    = useRef(0);
  const navModeRef     = useRef<NavMode>('orbit');

  // Inspect
  const highlightLayerRef = useRef<any>(null);
  const selectedMeshRef   = useRef<any>(null);
  const hoveredMeshRef    = useRef<any>(null);

  // Measure
  const measureModeRef   = useRef<MeasureMode>('none');
  const measurePtsRef    = useRef<[number,number,number][]>([]);
  const measureGeomRef   = useRef<any[]>([]);
  const measureResRef    = useRef<MeasureResult[]>([]);
  const measureLabelDivs = useRef<Record<string,(HTMLDivElement|null)>>({});

  // Hotspots
  const hotspotsRef        = useRef<Hotspot[]>([]);
  const isAddingHotspotRef = useRef(false);
  const hotspotDivRefs     = useRef<Record<string,(HTMLDivElement|null)>>({});

  // Flythrough
  const isFlythroughRef  = useRef(false);
  const flythroughRafRef = useRef<number|null>(null);
  const recorderRef      = useRef<MediaRecorder|null>(null);

  // ── UI state ──────────────────────────────────────────────────────────────

  const [isLoading,    setIsLoading]    = useState(true);
  const [error,        setError]        = useState<string|null>(null);
  const [navMode,      setNavMode]      = useState<NavMode>('orbit');
  const [displayMode,  setDisplayMode]  = useState<DisplayMode>('solid');
  const [pointSize,    setPointSize]    = useState(3);

  // Inspect
  const [selectedMeshInfo, setSelectedMeshInfo] = useState<MeshInfo|null>(null);
  const [measureMode,      setMeasureMode]      = useState<MeasureMode>('none');
  const [measureResults,   setMeasureResults]   = useState<MeasureResult[]>([]);
  const [pendingPts,       setPendingPts]       = useState(0);

  // Clip
  const [showSection, setShowSection] = useState(false);
  const [clipAxes,    setClipAxes]    = useState<ClipAxes>(DEFAULT_CLIP_AXES);

  // Panels
  const [showViewpoints, setShowViewpoints] = useState(false);
  const [showHotspots,   setShowHotspots]   = useState(false);

  // Viewpoints
  const [viewpoints,  setViewpoints]  = useState<Viewpoint[]>([]);
  const [editVpId,    setEditVpId]    = useState<string|null>(null);
  const [editVpLabel, setEditVpLabel] = useState('');
  const [editVpNote,  setEditVpNote]  = useState('');
  const [ftDuration,  setFtDuration]  = useState(10);
  const [isPlaying,   setIsPlaying]   = useState(false);
  const [ftProgress,  setFtProgress]  = useState(0);
  const [isRecording, setIsRecording] = useState(false);

  // Hotspots
  const [hotspots,        setHotspots]        = useState<Hotspot[]>([]);
  const [isAddingHotspot, setIsAddingHotspot] = useState(false);
  const [selectedHsId,    setSelectedHsId]    = useState<string|null>(null);
  const [editHotspot,     setEditHotspot]     = useState<Hotspot|null>(null);

  const ext           = getExt(fileName);
  const extLabel      = MODEL_EXT_LABELS[ext] || ext.toUpperCase();
  const isGaussian    = SPLAT_ONLY_EXTS.has(ext);
  const isUnsupported = UNSUPPORTED_EXTS.has(ext);

  // Sync mutable refs
  useEffect(()=>{ navModeRef.current        = navMode; },        [navMode]);
  useEffect(()=>{ measureModeRef.current    = measureMode; },    [measureMode]);
  useEffect(()=>{ measureResRef.current     = measureResults; }, [measureResults]);
  useEffect(()=>{ hotspotsRef.current       = hotspots; },       [hotspots]);
  useEffect(()=>{ isAddingHotspotRef.current= isAddingHotspot; },[isAddingHotspot]);

  // ── Clear measurements ─────────────────────────────────────────────────────

  const clearMeasurements = useCallback(()=>{
    measureGeomRef.current.forEach(m=>{try{m.dispose();}catch{}});
    measureGeomRef.current=[]; measurePtsRef.current=[]; measureResRef.current=[];
    setMeasureResults([]); setPendingPts(0);
  },[]);

  // ── Stop flythrough ────────────────────────────────────────────────────────

  const stopFlythrough = useCallback(()=>{
    isFlythroughRef.current=false; setIsPlaying(false); setFtProgress(0);
    if(flythroughRafRef.current!=null){cancelAnimationFrame(flythroughRafRef.current);flythroughRafRef.current=null;}
    if(recorderRef.current?.state==='recording')recorderRef.current.stop();
  },[]);

  // ── Start flythrough ───────────────────────────────────────────────────────

  const startFlythrough = useCallback((record=false)=>{
    if(viewpoints.length<2)return;
    const BABYLON=babylonRef.current,scene=sceneRef.current;
    if(!BABYLON||!scene)return;
    let cam=cameraRef.current;
    if(cam?.radius!==undefined){const pos=cam.position.clone(),tgt=cam.target.clone();cam.dispose();cam=new BABYLON.UniversalCamera('flythru',pos,scene);cam.setTarget(tgt);cam.minZ=0.001;cam.inputs.clear();scene.activeCamera=cam;cameraRef.current=cam;}
    const positions=viewpoints.map(v=>v.position),targets=viewpoints.map(v=>v.target);
    const duration=ftDuration*1000,t0=performance.now();
    isFlythroughRef.current=true;setIsPlaying(true);setFtProgress(0);
    if(record){const canvas=canvasRef.current;if(canvas){const stream=(canvas as any).captureStream(30);const mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm';const rec=new MediaRecorder(stream,{mimeType:mime});const chunks:Blob[]=[];rec.ondataavailable=e=>{if(e.data.size>0)chunks.push(e.data);};rec.onstop=()=>{const blob=new Blob(chunks,{type:'video/webm'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`${fileName.replace(/\.[^.]+$/,'')}-flythrough.webm`;document.body.appendChild(a);a.click();document.body.removeChild(a);setIsRecording(false);};rec.start(100);recorderRef.current=rec;setIsRecording(true);}}
    const tick=(now:number)=>{if(!isFlythroughRef.current)return;const t=Math.min(1,(now-t0)/duration);const p=splineAt(positions,t),g=splineAt(targets,t);const c=cameraRef.current;if(c?.position){c.position.x=p[0];c.position.y=p[1];c.position.z=p[2];c.setTarget?.(new BABYLON.Vector3(g[0],g[1],g[2]));}setFtProgress(t);if(t<1){flythroughRafRef.current=requestAnimationFrame(tick);}else{setTimeout(()=>{if(recorderRef.current?.state==='recording')recorderRef.current.stop();},300);isFlythroughRef.current=false;setIsPlaying(false);flythroughRafRef.current=null;}};
    flythroughRafRef.current=requestAnimationFrame(tick);
  },[viewpoints,ftDuration,fileName]);

  // ── Capture viewpoint ──────────────────────────────────────────────────────

  const captureViewpoint=useCallback(()=>{
    const BABYLON=babylonRef.current,scene=sceneRef.current,cam=cameraRef.current,engine=engineRef.current;
    if(!BABYLON||!scene||!cam||!engine)return;
    let pos:[number,number,number],tgt:[number,number,number];
    if(cam.radius!==undefined){pos=[cam.position.x,cam.position.y,cam.position.z];tgt=[cam.target.x,cam.target.y,cam.target.z];}
    else{pos=[cam.position.x,cam.position.y,cam.position.z];const ry=cam.rotation?.y||0,rx=cam.rotation?.x||0;tgt=[pos[0]+Math.sin(ry)*Math.cos(rx)*3,pos[1]-Math.sin(rx)*3,pos[2]+Math.cos(ry)*Math.cos(rx)*3];}
    BABYLON.Tools.CreateScreenshot(engine,cam,{width:240,height:160},(data:string)=>{setViewpoints(prev=>[...prev,{id:`vp-${Date.now()}`,label:`Viewpoint ${prev.length+1}`,note:'',thumbnail:data,position:pos,target:tgt}]);});
  },[]);

  // ── Fly to viewpoint ───────────────────────────────────────────────────────

  const flyToViewpoint=useCallback((vp:Viewpoint)=>{
    const BABYLON=babylonRef.current,scene=sceneRef.current;if(!BABYLON||!scene)return;
    let cam=cameraRef.current;
    if(cam?.radius!==undefined){const pos=cam.position.clone(),tgt=cam.target.clone();cam.dispose();cam=new BABYLON.UniversalCamera('goto',pos,scene);cam.setTarget(tgt);cam.minZ=0.001;cam.inputs.clear();scene.activeCamera=cam;cameraRef.current=cam;}
    const sp:[number,number,number]=[cam.position.x,cam.position.y,cam.position.z];
    const ry=cam.rotation?.y||0,rx=cam.rotation?.x||0;
    const st:[number,number,number]=[sp[0]+Math.sin(ry)*3,sp[1]-Math.sin(rx)*3,sp[2]+Math.cos(ry)*3];
    const dur=1200,t0=performance.now(),ease=(t:number)=>t<0.5?2*t*t:-1+(4-2*t)*t;
    const tick=(now:number)=>{const e=ease(Math.min(1,(now-t0)/dur));const p=sp.map((v,i)=>v+(vp.position[i]-v)*e) as [number,number,number];const g=st.map((v,i)=>v+(vp.target[i]-v)*e) as [number,number,number];const c=cameraRef.current;if(c?.position){c.position.x=p[0];c.position.y=p[1];c.position.z=p[2];c.setTarget?.(new BABYLON.Vector3(g[0],g[1],g[2]));}if(e<1)requestAnimationFrame(tick);};
    requestAnimationFrame(tick);
  },[]);

  // ── Main Babylon init ──────────────────────────────────────────────────────

  useEffect(()=>{
    if(!canvasRef.current||isUnsupported)return;
    let cancelled=false;

    const init=async()=>{
      setIsLoading(true);setError(null);
      const BABYLON=await import('@babylonjs/core');
      await import('@babylonjs/loaders');
      babylonRef.current=BABYLON;
      if(cancelled||!canvasRef.current)return;
      const canvas=canvasRef.current;

      const engine=new BABYLON.Engine(canvas,true,{preserveDrawingBuffer:true,stencil:true});
      engineRef.current=engine;
      const scene=new BABYLON.Scene(engine);
      sceneRef.current=scene;
      scene.clearColor=new BABYLON.Color4(0.04,0.04,0.07,1);

      const hemi=new BABYLON.HemisphericLight('h',new BABYLON.Vector3(0,1,0),scene);hemi.intensity=0.6;
      const dir=new BABYLON.DirectionalLight('d',new BABYLON.Vector3(-1,-2,-1),scene);dir.intensity=0.9;
      new BABYLON.DirectionalLight('d2',new BABYLON.Vector3(1,0.5,1),scene).intensity=0.3;

      // ── Highlight layer ─────────────────────────────────────────────────

      try{const hl=new BABYLON.HighlightLayer('hl',scene);hl.outerGlow=true;hl.innerGlow=false;highlightLayerRef.current=hl;}catch{}

      // ── Clip plane closure ──────────────────────────────────────────────

      applyClipFnRef.current=(axes:ClipAxes)=>{
        const clipProps=['clipPlane','clipPlane2','clipPlane3'] as const;
        const axisOrder:Array<'x'|'y'|'z'>=['x','y','z'];
        const normals:Record<string,[number,number,number]>={x:[1,0,0],y:[0,1,0],z:[0,0,1]};
        axisOrder.forEach((axis,i)=>{
          const a=axes[axis];
          if(!a.active){(scene as any)[clipProps[i]]=null;}
          else{
            const[nx,ny,nz]=normals[axis];
            const sign=a.flipped?-1:1;
            const d=a.flipped?a.value:-a.value;
            (scene as any)[clipProps[i]]=new BABYLON.Plane(nx*sign,ny*sign,nz*sign,d);
          }
        });
      };

      // ── Camera setup closure ────────────────────────────────────────────

      setupCameraFnRef.current=(mode:NavMode)=>{
        const prev=cameraRef.current;
        let worldPos:any,worldTarget:any;
        if(prev){if(prev.radius!==undefined){worldPos=prev.position?.clone()??new BABYLON.Vector3(0,2,5);worldTarget=prev.target?.clone()??BABYLON.Vector3.Zero();}else{worldPos=prev.position?.clone()??new BABYLON.Vector3(0,2,5);const ry=prev.rotation?.y||0,rx=prev.rotation?.x||0;worldTarget=worldPos.add(new BABYLON.Vector3(Math.sin(ry)*Math.cos(rx),-Math.sin(rx),Math.cos(ry)*Math.cos(rx)));}prev.dispose();cleanupPtrsRef.current?.();cleanupPtrsRef.current=null;}
        else{worldPos=new BABYLON.Vector3(0,1,-3);worldTarget=BABYLON.Vector3.Zero();}
        let cam:any;
        if(mode==='orbit'){
          const diff=worldPos.subtract(worldTarget),radius=Math.max(0.1,diff.length());
          const alpha=Math.atan2(diff.z,diff.x),beta=Math.max(0.3,Math.min(Math.PI*0.88,Math.acos(Math.max(-1,Math.min(1,diff.y/radius)))));
          cam=new BABYLON.ArcRotateCamera('arc',alpha,beta,radius,worldTarget,scene);
          cam.lowerBetaLimit=0.3;cam.upperBetaLimit=Math.PI*0.88;cam.lowerRadiusLimit=0.01;cam.upperRadiusLimit=100000;cam.inputs.clear();alphaVelRef.current=0;betaVelRef.current=0;
          const ptrs=new Map<number,{x:number;y:number}>();let lastPinch=0;
          const dn=(e:PointerEvent)=>{if(isFlythroughRef.current)return;ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);alphaVelRef.current=0;betaVelRef.current=0;};
          const mv=(e:PointerEvent)=>{if(!ptrs.has(e.pointerId)||isFlythroughRef.current)return;const p2=ptrs.get(e.pointerId)!;if(ptrs.size===1){const dx=e.clientX-p2.x,dy=e.clientY-p2.y,da=dx*0.008,db=dy*0.005;cam.alpha-=da;cam.beta=Math.max(cam.lowerBetaLimit,Math.min(cam.upperBetaLimit,cam.beta+db));alphaVelRef.current=-da;betaVelRef.current=db;}else if(ptrs.size===2){const ids=Array.from(ptrs.keys());const oth=ptrs.get(ids.find(id=>id!==e.pointerId)!)!;const dist=Math.hypot(e.clientX-oth.x,e.clientY-oth.y);if(lastPinch>0)cam.radius=Math.max(cam.lowerRadiusLimit,cam.radius+(lastPinch-dist)*cam.radius*0.004);lastPinch=dist;}ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});};
          const up=(e:PointerEvent)=>{ptrs.delete(e.pointerId);if(ptrs.size<2)lastPinch=0;};
          const wh=(e:WheelEvent)=>{if(isFlythroughRef.current)return;e.preventDefault();cam.radius=Math.max(cam.lowerRadiusLimit,cam.radius*(1+e.deltaY*(e.deltaMode===1?30:1)*0.0005));};
          canvas.addEventListener('pointerdown',dn);canvas.addEventListener('pointermove',mv);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('wheel',wh,{passive:false});
          cleanupPtrsRef.current=()=>{canvas.removeEventListener('pointerdown',dn);canvas.removeEventListener('pointermove',mv);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('wheel',wh);};
        }else{
          cam=new BABYLON.UniversalCamera('fp',worldPos,scene);cam.setTarget(worldTarget);cam.minZ=0.001;cam.fov=1.2;cam.inputs.clear();if(mode==='flightsim')velocityRef.current=0;
          let isDown=false,prevM={x:0,y:0};
          const dn=(e:PointerEvent)=>{if(isAddingHotspotRef.current||isFlythroughRef.current)return;isDown=true;prevM={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);};
          const mv=(e:PointerEvent)=>{if(!isDown||isFlythroughRef.current)return;const dx=e.clientX-prevM.x,dy=e.clientY-prevM.y;cam.rotation.y+=dx*0.003;cam.rotation.x=Math.max(-Math.PI/2+0.05,Math.min(Math.PI/2-0.05,cam.rotation.x+dy*0.003));prevM={x:e.clientX,y:e.clientY};};
          const up=()=>{isDown=false;};
          const wh=(e:WheelEvent)=>{if(isFlythroughRef.current)return;e.preventDefault();if(mode==='look'){cam.fov=Math.max(0.2,Math.min(2.4,cam.fov+e.deltaY*0.001));}else{const d=e.deltaY*(e.deltaMode===1?30:1)*0.003,ry=cam.rotation.y;cam.position.addInPlace(new BABYLON.Vector3(Math.sin(ry),0,Math.cos(ry)).scale(-d));}};
          canvas.addEventListener('pointerdown',dn);canvas.addEventListener('pointermove',mv);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('wheel',wh,{passive:false});
          cleanupPtrsRef.current=()=>{canvas.removeEventListener('pointerdown',dn);canvas.removeEventListener('pointermove',mv);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('wheel',wh);};
        }
        scene.activeCamera=cam;cameraRef.current=cam;
      };
      setupCameraFnRef.current('orbit');

      // ── Display mode closure ────────────────────────────────────────────

      applyDisplayModeFnRef.current=(mode:DisplayMode)=>{
        const meshes:any[]=scene.meshes.filter((m:any)=>m.name!=='__root__'&&(m.getTotalVertices?.()??0)>0&&!m.name.startsWith('_clip'));
        for(const mesh of meshes){if(originalMatsRef.current.has(mesh.uniqueId))mesh.material=originalMatsRef.current.get(mesh.uniqueId)??null;else originalMatsRef.current.set(mesh.uniqueId,mesh.material);}
        if(mode==='solid')return;
        for(const mesh of meshes){
          const orig=mesh.material;
          switch(mode){
            case 'wireframe':{const m=orig?orig.clone(`_wf${mesh.uniqueId}`):new BABYLON.StandardMaterial(`_wf${mesh.uniqueId}`,scene);(m as any).wireframe=true;mesh.material=m;break;}
            case 'point':{const m=orig?orig.clone(`_pt${mesh.uniqueId}`):new BABYLON.StandardMaterial(`_pt${mesh.uniqueId}`,scene);(m as any).fillMode=BABYLON.Material.PointFillMode;mesh.material=m;break;}
            case 'vertex':{const m=new BABYLON.StandardMaterial(`_vc${mesh.uniqueId}`,scene) as any;m.vertexColorsEnabled=true;m.disableLighting=true;m.emissiveColor=new BABYLON.Color3(1,1,1);mesh.material=m;break;}
            case 'normals':{const nm=new BABYLON.ShaderMaterial(`_nm${mesh.uniqueId}`,scene,{vertexSource:`precision highp float;attribute vec3 position;attribute vec3 normal;uniform mat4 worldViewProjection;uniform mat4 world;varying vec3 vN;void main(){mat3 nm=mat3(world);vN=normalize(nm*normal);gl_Position=worldViewProjection*vec4(position,1.0);}`,fragmentSource:`precision highp float;varying vec3 vN;void main(){gl_FragColor=vec4(vN*0.5+0.5,1.0);}`},{attributes:['position','normal'],uniforms:['worldViewProjection','world']});nm.backFaceCulling=false;mesh.material=nm;break;}
            case 'shadeless':{if(orig){const m=orig.clone(`_sl${mesh.uniqueId}`) as any;if('disableLighting' in m){const dc=m.diffuseColor??new BABYLON.Color3(0.8,0.8,0.8);m.disableLighting=true;m.emissiveColor=dc.clone?.()??dc;}else if('unlit' in m)m.unlit=true;mesh.material=m;}break;}
          }
        }
      };

      // ── Unified pointer observable ──────────────────────────────────────

      scene.onPointerObservable.add((pi:any)=>{
        // Hotspot placement (priority)
        if(isAddingHotspotRef.current){
          if(pi.type!==BABYLON.PointerEventTypes.POINTERTAP)return;
          const pick=scene.pick(scene.pointerX,scene.pointerY);
          let pos:[number,number,number];
          if(pick?.hit&&pick.pickedPoint){pos=[pick.pickedPoint.x,pick.pickedPoint.y,pick.pickedPoint.z];}
          else{const c=cameraRef.current,ry=c?.rotation?.y||0,rx=c?.rotation?.x||0;const fwd=new BABYLON.Vector3(Math.sin(ry)*Math.cos(rx),-Math.sin(rx),Math.cos(ry)*Math.cos(rx));const p=(c?.position||BABYLON.Vector3.Zero()).add(fwd.scale(5));pos=[p.x,p.y,p.z];}
          const id=`hs-${Date.now()}`;setHotspots(prev=>[...prev,{id,label:'Hotspot',note:'',color:'#FFD700',position:pos}]);setSelectedHsId(id);isAddingHotspotRef.current=false;setIsAddingHotspot(false);return;
        }

        // Hover highlight
        if(pi.type===BABYLON.PointerEventTypes.POINTERMOVE){
          if(measureModeRef.current!=='none')return;
          const hl=highlightLayerRef.current;if(!hl)return;
          const pick=scene.pick(scene.pointerX,scene.pointerY);
          if(hoveredMeshRef.current&&hoveredMeshRef.current!==selectedMeshRef.current){try{hl.removeMesh(hoveredMeshRef.current);}catch{}}
          hoveredMeshRef.current=null;
          const m=pick?.pickedMesh;
          if(m&&m!==selectedMeshRef.current&&!m.name.startsWith('_')){hoveredMeshRef.current=m;try{hl.addMesh(m,new BABYLON.Color3(1,1,1));}catch{}}
          return;
        }

        if(pi.type!==BABYLON.PointerEventTypes.POINTERTAP)return;
        const pick=scene.pick(scene.pointerX,scene.pointerY);

        // Select mode
        if(measureModeRef.current==='none'){
          const hl=highlightLayerRef.current;
          if(selectedMeshRef.current){try{hl?.removeMesh(selectedMeshRef.current);}catch{}selectedMeshRef.current=null;}
          setSelectedMeshInfo(null);
          const m=pick?.pickedMesh;
          if(m&&!m.name.startsWith('_')){
            selectedMeshRef.current=m;try{hl?.addMesh(m,new BABYLON.Color3(0.15,0.55,1.0));}catch{}
            const bi=m.getBoundingInfo?.();const ext2=bi?.boundingBox?.extendSizeWorld;
            setSelectedMeshInfo({name:m.name||'mesh',vertices:m.getTotalVertices?.()??0,faces:Math.floor((m.getTotalIndices?.()??0)/3),material:m.material?.name||'default',sizeX:ext2?ext2.x*2:0,sizeY:ext2?ext2.y*2:0,sizeZ:ext2?ext2.z*2:0});
          }
          return;
        }

        // Measurement
        if(!pick?.hit||!pick.pickedPoint)return;
        const pos:[number,number,number]=[pick.pickedPoint.x,pick.pickedPoint.y,pick.pickedPoint.z];
        const mr=(() => {try{const b=scene.meshes.find((m:any)=>m.name==='__root__')?.getHierarchyBoundingVectors(true);return b?b.max.subtract(b.min).length()*0.015:0.04;}catch{return 0.04;}})();
        const sph=BABYLON.MeshBuilder.CreateSphere(`_mrk${Date.now()}`,{diameter:mr},scene);
        sph.position=new BABYLON.Vector3(...pos);
        const mm2=new BABYLON.StandardMaterial(`_mrkm${Date.now()}`,scene) as any;
        mm2.emissiveColor=measureModeRef.current==='distance'?new BABYLON.Color3(1,0.85,0.1):new BABYLON.Color3(0.2,0.9,0.5);
        mm2.disableLighting=true;sph.material=mm2;measureGeomRef.current.push(sph);
        const pts=[...measurePtsRef.current,pos];measurePtsRef.current=pts;setPendingPts(pts.length);

        if(measureModeRef.current==='distance'&&pts.length===2){
          const steps=40,pairs=[];
          for(let i=0;i<steps;i+=2){const t1=i/steps,t2=(i+1)/steps;pairs.push([new BABYLON.Vector3(pts[0][0]+(pts[1][0]-pts[0][0])*t1,pts[0][1]+(pts[1][1]-pts[0][1])*t1,pts[0][2]+(pts[1][2]-pts[0][2])*t1),new BABYLON.Vector3(pts[0][0]+(pts[1][0]-pts[0][0])*t2,pts[0][1]+(pts[1][1]-pts[0][1])*t2,pts[0][2]+(pts[1][2]-pts[0][2])*t2)]);}
          const ls=BABYLON.MeshBuilder.CreateLineSystem('_ml',{lines:pairs},scene);ls.color=new BABYLON.Color3(1,0.85,0.1);measureGeomRef.current.push(ls);
          const d=Math.sqrt((pts[1][0]-pts[0][0])**2+(pts[1][1]-pts[0][1])**2+(pts[1][2]-pts[0][2])**2);
          const mid:[number,number,number]=[(pts[0][0]+pts[1][0])/2,(pts[0][1]+pts[1][1])/2,(pts[0][2]+pts[1][2])/2];
          const id=`mr-${Date.now()}`;const r:MeasureResult={id,type:'distance',value:d,labelPos:mid};
          measureResRef.current=[...measureResRef.current,r];setMeasureResults(prev=>[...prev,r]);
          measurePtsRef.current=[];setPendingPts(0);
        }else if(measureModeRef.current==='angle'&&pts.length===3){
          const[A,B,C]=pts;
          for(const[p1,p2] of[[A,B],[A,C]] as [[number,number,number],[number,number,number]][]){const ln=BABYLON.MeshBuilder.CreateLines(`_aln${Date.now()}`,{points:[new BABYLON.Vector3(...p1),new BABYLON.Vector3(...p2)]},scene);ln.color=new BABYLON.Color3(0.2,0.9,0.5);measureGeomRef.current.push(ln);}
          const AB=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],AC=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];
          const dot=AB[0]*AC[0]+AB[1]*AC[1]+AB[2]*AC[2],lenAB=Math.sqrt(AB[0]**2+AB[1]**2+AB[2]**2),lenAC=Math.sqrt(AC[0]**2+AC[1]**2+AC[2]**2);
          const deg=Math.acos(Math.max(-1,Math.min(1,dot/(lenAB*lenAC))))*180/Math.PI;
          const id=`mr-${Date.now()}`;const r:MeasureResult={id,type:'angle',value:deg,labelPos:A};
          measureResRef.current=[...measureResRef.current,r];setMeasureResults(prev=>[...prev,r]);
          measurePtsRef.current=[];setPendingPts(0);
        }
      });

      // ── Per-frame loop ──────────────────────────────────────────────────

      let frame=0;
      scene.onBeforeRenderObservable.add(()=>{
        if(cancelled)return;frame++;
        const mode=navModeRef.current,cam=cameraRef.current;if(!cam)return;
        if(mode==='orbit'&&cam.radius!==undefined){if(Math.abs(alphaVelRef.current)>0.0001||Math.abs(betaVelRef.current)>0.0001){cam.alpha-=alphaVelRef.current;cam.beta=Math.max(cam.lowerBetaLimit,Math.min(cam.upperBetaLimit,cam.beta+betaVelRef.current));alphaVelRef.current*=0.88;betaVelRef.current*=0.88;}return;}
        const ry=cam.rotation?.y||0,rx=cam.rotation?.x||0;
        if(mode==='walk'){const spd=0.06,k=keysRef.current,fw=new BABYLON.Vector3(Math.sin(ry),0,Math.cos(ry)),ri=new BABYLON.Vector3(Math.cos(ry),0,-Math.sin(ry));if(k.has('w')||k.has('arrowup'))cam.position.addInPlace(fw.scale(spd));if(k.has('s')||k.has('arrowdown'))cam.position.addInPlace(fw.scale(-spd));if(k.has('a')||k.has('arrowleft'))cam.position.addInPlace(ri.scale(-spd));if(k.has('d')||k.has('arrowright'))cam.position.addInPlace(ri.scale(spd));if(k.has('q'))cam.position.y-=spd*0.5;if(k.has('e'))cam.position.y+=spd*0.5;}
        if(mode==='flightsim'){const k=keysRef.current;if(k.has('w'))velocityRef.current=Math.min(0.3,velocityRef.current+0.005);else if(k.has('s'))velocityRef.current=Math.max(-0.09,velocityRef.current-0.003);velocityRef.current*=0.98;const fwd=new BABYLON.Vector3(Math.sin(ry)*Math.cos(rx),-Math.sin(rx),Math.cos(ry)*Math.cos(rx));cam.position.addInPlace(fwd.scale(velocityRef.current));}
        if(frame%2!==0)return;
        const w=engine.getRenderWidth(),h=engine.getRenderHeight(),mx=scene.getTransformMatrix(),vp=scene.activeCamera?.viewport?.toGlobal(w,h);if(!vp)return;
        const proj=(pos:[number,number,number],div:HTMLDivElement|null|undefined,offY=0)=>{if(!div)return;try{const s=BABYLON.Vector3.Project(new BABYLON.Vector3(...pos),BABYLON.Matrix.Identity(),mx,vp);const vis=s.z>0&&s.z<1&&s.x>=0&&s.x<=w&&s.y>=0&&s.y<=h;div.style.transform=`translate(${s.x}px,${s.y-offY}px) translate(-50%,-50%)`;div.style.display=vis?'flex':'none';}catch{}};
        hotspotsRef.current.forEach(hs=>proj(hs.position,hotspotDivRefs.current[hs.id]));
        measureResRef.current.forEach(r=>proj(r.labelPos,measureLabelDivs.current[r.id],18));
      });

      // ── Load model ──────────────────────────────────────────────────────

      try{
        let loaded=false,loadErr:any=null,autoFramed=false;
        const frameCamera=(center:any,size:number)=>{if(autoFramed||size<=0)return;autoFramed=true;const cam=cameraRef.current;if(!cam||cam.radius===undefined)return;cam.target=center;cam.radius=size*1.6;cam.beta=Math.PI/2.5;cam.lowerRadiusLimit=size*0.02;cam.upperRadiusLimit=size*50;dir.position=center.add(new BABYLON.Vector3(size,size*2,size));initialCamRef.current={alpha:cam.alpha,beta:cam.beta,radius:cam.radius,target:center.clone()};};

        let loadUrl=url,extraBlob:string|null=null;
        if(ext==='obj'){try{const txt=await fetch(url).then(r=>r.text());const clean=txt.split('\n').filter(l=>{const t=l.trimStart().toLowerCase();return!t.startsWith('mtllib')&&!t.startsWith('usemtl');}).join('\n');extraBlob=URL.createObjectURL(new Blob([clean],{type:'text/plain'}));loadUrl=extraBlob;}catch{}}

        try{const result=await BABYLON.SceneLoader.ImportMeshAsync('',loadUrl,undefined,scene,undefined,`.${ext}`);if(result.meshes.length===0)throw new Error('No geometry');const root=new BABYLON.Mesh('__root__',scene);result.meshes.forEach((m:any)=>{if(!m.parent)m.parent=root;});loaded=true;await scene.whenReadyAsync();const b=root.getHierarchyBoundingVectors(true);frameCamera(b.min.add(b.max).scale(0.5),b.max.subtract(b.min).length());}
        catch(e:any){loadErr=e;console.warn('SceneLoader:',e?.message);}
        finally{if(extraBlob){URL.revokeObjectURL(extraBlob);extraBlob=null;}}

        if(!loaded&&(isGaussian||ext==='ply')&&!loadErr?.message?.includes('list')){try{const{GaussianSplattingMesh}=await import('@babylonjs/core/Meshes/GaussianSplatting/gaussianSplattingMesh');const gsm=new GaussianSplattingMesh('gs',null,scene);await gsm.loadFileAsync(url);loaded=true;await scene.whenReadyAsync();const b=gsm.getHierarchyBoundingVectors(true);frameCamera(b.min.add(b.max).scale(0.5),b.max.subtract(b.min).length());}catch(e:any){console.warn('GSM:',e?.message);}}

        if(!loaded&&ext==='ply'){try{await import('three');const{PLYLoader}=await import('three/examples/jsm/loaders/PLYLoader.js');const geo=await new Promise<any>((res,rej)=>new PLYLoader().load(url,res,undefined,rej));geo.computeVertexNormals();const pos=geo.attributes.position.array as Float32Array,nrm=geo.attributes.normal?.array as Float32Array|undefined,col=geo.attributes.color?.array as Float32Array|undefined,idx=geo.index?.array as Uint32Array|undefined;const vd=new BABYLON.VertexData();vd.positions=Array.from(pos);if(nrm)vd.normals=Array.from(nrm);if(idx)vd.indices=Array.from(idx);const mat=new BABYLON.StandardMaterial('plyMat',scene) as any;if(col){vd.colors=Array.from(col).flatMap((v,i)=>i%3===2?[v,1]:[v]);mat.vertexColorsEnabled=true;}else mat.diffuseColor=new BABYLON.Color3(0.8,0.8,0.8);const mesh=new BABYLON.Mesh('plyMesh',scene);vd.applyToMesh(mesh);mesh.material=mat;loaded=true;await scene.whenReadyAsync();const b=mesh.getHierarchyBoundingVectors(true);frameCamera(b.min.add(b.max).scale(0.5),b.max.subtract(b.min).length());}catch(e:any){console.warn('PLY:',e?.message);}}

        if(!loaded)throw loadErr||new Error(`Unable to load .${ext}`);

        if(!cancelled){
          // Initialise clip axis ranges from scene bounding box
          try{
            const allMeshes=scene.meshes.filter((m:any)=>m.name!=='__root__'&&!m.name.startsWith('_')&&(m.getTotalVertices?.()??0)>0);
            let bMin=new BABYLON.Vector3(Infinity,Infinity,Infinity),bMax=new BABYLON.Vector3(-Infinity,-Infinity,-Infinity);
            for(const m of allMeshes){const b=m.getHierarchyBoundingVectors?.(true);if(b){bMin=BABYLON.Vector3.Minimize(bMin,b.min);bMax=BABYLON.Vector3.Maximize(bMax,b.max);}}
            if(isFinite(bMin.x)){
              setClipAxes({
                x:{active:false,value:(bMin.x+bMax.x)/2,flipped:false,min:bMin.x,max:bMax.x},
                y:{active:false,value:(bMin.y+bMax.y)/2,flipped:false,min:bMin.y,max:bMax.y},
                z:{active:false,value:(bMin.z+bMax.z)/2,flipped:false,min:bMin.z,max:bMax.z},
              });
            }
          }catch{}

          setIsLoading(false);isSceneReadyRef.current=true;
          if(navModeRef.current!=='orbit')setupCameraFnRef.current?.(navModeRef.current);
        }
      }catch(err:any){if(!cancelled){setError(`Failed to load ${extLabel}: ${err?.message||'unknown'}`);setIsLoading(false);}}

      engine.runRenderLoop(()=>{if(!cancelled)scene.render();});
      const onResize=()=>engine.resize();window.addEventListener('resize',onResize);

      const onKeyDown=(e:KeyboardEvent)=>{
        if(e.key==='Escape'){if(isAddingHotspotRef.current){isAddingHotspotRef.current=false;setIsAddingHotspot(false);return;}if(measureModeRef.current!=='none'){measurePtsRef.current=[];setPendingPts(0);}}
        const t=e.target as HTMLElement;if(t.tagName==='INPUT'||t.tagName==='TEXTAREA')return;
        keysRef.current.add(e.key.toLowerCase());
        if(navModeRef.current==='orbit'){const cam=cameraRef.current;if(!cam||cam.radius===undefined)return;const step=0.06;switch(e.key.toLowerCase()){case 'arrowleft':case 'a':cam.alpha-=step;e.preventDefault();break;case 'arrowright':case 'd':cam.alpha+=step;e.preventDefault();break;case 'arrowup':cam.beta=Math.max(0.3,cam.beta-step);e.preventDefault();break;case 'arrowdown':cam.beta=Math.min(Math.PI*0.88,cam.beta+step);e.preventDefault();break;case 'w':cam.radius=Math.max(cam.lowerRadiusLimit??0.01,cam.radius*0.94);e.preventDefault();break;case 's':cam.radius=Math.min(cam.upperRadiusLimit??1e5,cam.radius/0.94);e.preventDefault();break;}}
      };
      const onKeyUp=(e:KeyboardEvent)=>keysRef.current.delete(e.key.toLowerCase());
      window.addEventListener('keydown',onKeyDown);window.addEventListener('keyup',onKeyUp);
      cleanupKeysRef.current=()=>{window.removeEventListener('resize',onResize);window.removeEventListener('keydown',onKeyDown);window.removeEventListener('keyup',onKeyUp);};
    };

    init().catch(console.error);

    return()=>{
      cancelled=true;isSceneReadyRef.current=false;
      setupCameraFnRef.current=null;applyDisplayModeFnRef.current=null;applyClipFnRef.current=null;
      originalMatsRef.current.clear();
      cleanupPtrsRef.current?.();cleanupPtrsRef.current=null;
      cleanupKeysRef.current?.();cleanupKeysRef.current=null;
      stopFlythrough();
      engineRef.current?.dispose();engineRef.current=null;sceneRef.current=null;cameraRef.current=null;babylonRef.current=null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[url,fileName]);

  // ── Mode switch effects ────────────────────────────────────────────────────

  useEffect(()=>{ if(!isSceneReadyRef.current||!setupCameraFnRef.current)return; stopFlythrough(); setupCameraFnRef.current(navMode); },[navMode,stopFlythrough]);
  useEffect(()=>{ if(!isSceneReadyRef.current||!applyDisplayModeFnRef.current)return; applyDisplayModeFnRef.current(displayMode); },[displayMode,pointSize]);
  useEffect(()=>{ if(!isSceneReadyRef.current||!applyClipFnRef.current)return; applyClipFnRef.current(clipAxes); },[clipAxes]);

  // ── Clip axis helpers ──────────────────────────────────────────────────────

  const setAxis = useCallback((axis:'x'|'y'|'z', patch: Partial<ClipAxis>) => {
    setClipAxes(prev => ({...prev, [axis]: {...prev[axis], ...patch}}));
  }, []);

  // ── Reset camera ───────────────────────────────────────────────────────────

  const handleReset=useCallback(()=>{stopFlythrough();const cam=cameraRef.current,init=initialCamRef.current;if(!cam||!init||cam.radius===undefined)return;cam.alpha=init.alpha;cam.beta=init.beta;cam.radius=init.radius;cam.target=init.target?.clone?.()??init.target;},[stopFlythrough]);
  const handleFullscreen=useCallback(()=>{const el=canvasRef.current?.parentElement;if(!el)return;if(!document.fullscreenElement)el.requestFullscreen?.();else document.exitFullscreen?.();},[]);

  // ── Render ─────────────────────────────────────────────────────────────────

  if(isUnsupported)return(<div className="flex items-center justify-center w-full h-full text-gray-400 text-sm">BVH animation files are not yet supported.</div>);

  const measureHint=measureMode==='distance'?(pendingPts===0?'Click 1st point on surface':'Click 2nd point — distance will appear'):measureMode==='angle'?(pendingPts===0?'Click vertex (corner)':pendingPts===1?'Click 2nd point (first ray)':'Click 3rd point (second ray)'):null;
  const anyClipActive=clipAxes.x.active||clipAxes.y.active||clipAxes.z.active;

  return(
    <div className={`relative w-full h-full bg-[#0a0a12] overflow-hidden select-none${isAddingHotspot||measureMode!=='none'?' cursor-crosshair':''}`}>
      <canvas ref={canvasRef} className="w-full h-full" style={{touchAction:'none'}}/>

      {isLoading&&!error&&(<div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 text-white gap-3"><Box className="w-12 h-12 opacity-30 animate-pulse"/><p className="text-sm opacity-50">Loading {extLabel}…</p></div>)}
      {error&&(<div className="absolute inset-0 flex items-center justify-center bg-black/80 text-red-400 p-6 text-center"><p className="text-sm">{error}</p></div>)}

      {!isLoading&&!error&&(<>

        {/* ── Toolbars ──────────────────────────────────────────────────── */}
        <div className="absolute top-0 left-0 right-0 flex flex-col gap-1 px-2 pt-2 pointer-events-none">

          {/* Row 1 — nav + panels + util */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-0.5 bg-black/60 backdrop-blur-sm rounded-lg p-0.5 pointer-events-auto">
              {NAV_MODES.map(({id,label,Icon,tip})=>(
                <button key={id} onClick={()=>setNavMode(id)} title={`${label}: ${tip}`}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${navMode===id?'bg-white/20 text-white':'text-white/50 hover:text-white/80 hover:bg-white/10'}`}>
                  <Icon className="w-3.5 h-3.5"/><span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 pointer-events-auto">
              <button onClick={()=>{setShowViewpoints(v=>!v);setShowHotspots(false);}} title="Viewpoints"
                className={`flex items-center gap-1 px-2 py-1.5 rounded-md text-xs backdrop-blur-sm transition-colors ${showViewpoints?'bg-blue-500/80 text-white':'bg-black/60 text-white/60 hover:text-white'}`}>
                <CamIcon className="w-3.5 h-3.5"/><span className="hidden sm:inline">Viewpoints</span>
                {viewpoints.length>0&&<span className="bg-white/30 rounded-full px-1 text-[10px] leading-none py-0.5">{viewpoints.length}</span>}
              </button>
              <button onClick={()=>{setShowHotspots(v=>!v);setShowViewpoints(false);}} title="Hotspots"
                className={`flex items-center gap-1 px-2 py-1.5 rounded-md text-xs backdrop-blur-sm transition-colors ${showHotspots?'bg-amber-500/80 text-white':'bg-black/60 text-white/60 hover:text-white'}`}>
                <MapPin className="w-3.5 h-3.5"/><span className="hidden sm:inline">Hotspots</span>
                {hotspots.length>0&&<span className="bg-white/30 rounded-full px-1 text-[10px] leading-none py-0.5">{hotspots.length}</span>}
              </button>
              <button onClick={handleReset} title="Reset camera" className="p-1.5 bg-black/60 backdrop-blur-sm rounded-md text-white/60 hover:text-white transition-colors"><RotateCcw className="w-3.5 h-3.5"/></button>
              <button onClick={handleFullscreen} title="Fullscreen" className="p-1.5 bg-black/60 backdrop-blur-sm rounded-md text-white/60 hover:text-white transition-colors"><Maximize2 className="w-3.5 h-3.5"/></button>
            </div>
          </div>

          {/* Row 2 — display modes + point size */}
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5 bg-black/60 backdrop-blur-sm rounded-lg p-0.5 pointer-events-auto">
              {DISPLAY_MODES.map(({id,label,Icon,tip})=>(
                <button key={id} onClick={()=>setDisplayMode(id)} title={`${label}: ${tip}`}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${displayMode===id?'bg-white/20 text-white':'text-white/40 hover:text-white/70 hover:bg-white/10'}`}>
                  <Icon className="w-3 h-3"/><span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>
            {displayMode==='point'&&(
              <div className="flex items-center gap-1.5 bg-black/60 backdrop-blur-sm rounded-lg px-2.5 py-1 pointer-events-auto">
                <span className="text-white/40 text-[10px]">Size</span>
                <input type="range" min={1} max={12} step={1} value={pointSize} onChange={e=>setPointSize(+e.target.value)} className="w-20 accent-white"/>
                <span className="text-white/50 text-[10px] w-3 text-center">{pointSize}</span>
              </div>
            )}
          </div>

          {/* Row 3 — inspect/measure + section toggle */}
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5 bg-black/60 backdrop-blur-sm rounded-lg p-0.5 pointer-events-auto">
              <button onClick={()=>setMeasureMode('none')} title="Select: click mesh to inspect"
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${measureMode==='none'?'bg-white/20 text-white':'text-white/40 hover:text-white/70 hover:bg-white/10'}`}>
                <MousePointer2 className="w-3 h-3"/><span className="hidden sm:inline">Select</span>
              </button>
              <button onClick={()=>setMeasureMode(measureMode==='distance'?'none':'distance')} title="Distance tool"
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${measureMode==='distance'?'bg-yellow-400/80 text-black':'text-white/40 hover:text-white/70 hover:bg-white/10'}`}>
                <Ruler className="w-3 h-3"/><span className="hidden sm:inline">Distance</span>
              </button>
              <button onClick={()=>setMeasureMode(measureMode==='angle'?'none':'angle')} title="Angle tool"
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${measureMode==='angle'?'bg-green-400/80 text-black':'text-white/40 hover:text-white/70 hover:bg-white/10'}`}>
                <Triangle className="w-3 h-3"/><span className="hidden sm:inline">Angle</span>
              </button>
            </div>
            {measureResults.length>0&&(
              <button onClick={()=>{clearMeasurements();}} title="Clear measurements"
                className="flex items-center gap-1 px-2 py-1 bg-black/60 backdrop-blur-sm rounded-lg text-[11px] text-white/40 hover:text-red-400 transition-colors pointer-events-auto">
                <X className="w-3 h-3"/><span className="hidden sm:inline">Clear</span>
              </button>
            )}
            {/* Section planes toggle */}
            <button onClick={()=>setShowSection(v=>!v)} title="Section / clipping planes"
              className={`flex items-center gap-1 px-2 py-1 backdrop-blur-sm rounded-lg text-[11px] font-medium transition-colors pointer-events-auto ${showSection?'bg-violet-500/80 text-white':anyClipActive?'bg-violet-900/60 text-violet-300 border border-violet-500/50':'bg-black/60 text-white/40 hover:text-white/70 hover:bg-white/10'}`}>
              <Scissors className="w-3 h-3"/>
              <span className="hidden sm:inline">Section</span>
              {anyClipActive&&<span className="w-1.5 h-1.5 bg-violet-400 rounded-full"/>}
            </button>
          </div>
        </div>

        {/* ── Section / clip planes panel ───────────────────────────────── */}
        {showSection&&(
          <div className="absolute top-[7.5rem] left-2 bg-black/85 backdrop-blur-sm rounded-xl text-white text-xs overflow-hidden z-10 w-72 pointer-events-auto shadow-2xl">
            <div className="flex items-center justify-between px-3 pt-3 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Scissors className="w-3.5 h-3.5 text-violet-400"/>
                <span className="font-semibold text-sm">Section Planes</span>
              </div>
              <button onClick={()=>setShowSection(false)} className="text-white/30 hover:text-white/70"><X className="w-3.5 h-3.5"/></button>
            </div>

            <div className="p-3 space-y-3">
              {CLIP_AXES_DEF.map(({id,label,color})=>{
                const ax=clipAxes[id];
                const range=ax.max-ax.min||1;
                const pct=((ax.value-ax.min)/range)*100;
                return(
                  <div key={id} className="space-y-1.5">
                    {/* Axis header row */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={()=>setAxis(id,{active:!ax.active})}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-bold transition-colors min-w-[2.5rem] justify-center ${ax.active?color+' text-white':'bg-white/10 text-white/40 hover:bg-white/15'}`}
                      >
                        {label}
                      </button>
                      <span className={`text-[10px] flex-1 ${ax.active?'text-white/60':'text-white/25'}`}>
                        {ax.active?(ax.flipped?`keep < ${fmt3(ax.value)}`:`keep > ${fmt3(ax.value)}`):'inactive'}
                      </span>
                      {ax.active&&(
                        <button
                          onClick={()=>setAxis(id,{flipped:!ax.flipped})}
                          title="Flip which side is kept"
                          className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white transition-colors"
                        >
                          <FlipHorizontal className="w-3 h-3"/>
                        </button>
                      )}
                    </div>

                    {/* Slider (only shown when active) */}
                    {ax.active&&(
                      <div className="flex items-center gap-2 pl-1">
                        <span className="text-white/30 text-[9px] w-10 text-right">{fmt3(ax.min)}</span>
                        <div className="relative flex-1 h-3 flex items-center">
                          <div className="absolute inset-x-0 h-0.5 bg-white/15 rounded-full"/>
                          <div
                            className={`absolute left-0 h-0.5 rounded-full ${color}`}
                            style={{width:`${pct}%`}}
                          />
                          <input
                            type="range"
                            min={ax.min} max={ax.max} step={(ax.max-ax.min)/200}
                            value={ax.value}
                            onChange={e=>setAxis(id,{value:+e.target.value})}
                            className="absolute inset-0 w-full opacity-0 cursor-pointer h-full"
                            style={{zIndex:1}}
                          />
                          <div
                            className={`absolute w-3 h-3 rounded-full border-2 border-white shadow-lg pointer-events-none ${color.replace('/80','')}`}
                            style={{left:`calc(${pct}% - 6px)`}}
                          />
                        </div>
                        <span className="text-white/30 text-[9px] w-10">{fmt3(ax.max)}</span>
                      </div>
                    )}
                  </div>
                );
              })}

              {anyClipActive&&(
                <button
                  onClick={()=>setClipAxes(DEFAULT_CLIP_AXES)}
                  className="w-full mt-1 py-1.5 rounded-md text-[11px] text-white/40 hover:text-white hover:bg-white/10 transition-colors border border-white/10"
                >
                  Reset all clip planes
                </button>
              )}
            </div>
          </div>
        )}

        {/* ── Right-side panels ─────────────────────────────────────────── */}
        {showViewpoints&&(
          <div className="absolute top-[7.5rem] right-0 w-64 bottom-0 bg-black/85 backdrop-blur-sm flex flex-col text-white text-xs overflow-hidden z-10">
            <div className="flex items-center justify-between px-3 pt-3 pb-2 border-b border-white/10 flex-shrink-0">
              <span className="font-semibold text-sm">Viewpoints</span>
              <button onClick={captureViewpoint} className="flex items-center gap-1 bg-blue-600 hover:bg-blue-500 rounded px-2 py-1 text-[11px] font-medium transition-colors"><BookmarkPlus className="w-3 h-3"/>Capture</button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-2 min-h-0">
              {viewpoints.length===0&&<p className="text-white/35 text-center pt-8 leading-relaxed">Navigate to a position,<br/>then click Capture.</p>}
              {viewpoints.map((vp,i)=>(
                <div key={vp.id} className="bg-white/5 rounded-lg overflow-hidden">
                  {vp.thumbnail?<img src={vp.thumbnail} alt="" className="w-full h-24 object-cover opacity-90"/>:<div className="w-full h-16 bg-white/5 flex items-center justify-center text-white/20"><CamIcon className="w-6 h-6"/></div>}
                  <div className="p-2">
                    {editVpId===vp.id?(
                      <div className="space-y-1.5">
                        <input value={editVpLabel} onChange={e=>setEditVpLabel(e.target.value)} className="w-full bg-white/10 rounded px-1.5 py-1 text-xs outline-none" placeholder="Label"/>
                        <textarea value={editVpNote} onChange={e=>setEditVpNote(e.target.value)} rows={2} className="w-full bg-white/10 rounded px-1.5 py-1 text-xs outline-none resize-none" placeholder="Note…"/>
                        <div className="flex gap-1">
                          <button onClick={()=>{setViewpoints(prev=>prev.map(v=>v.id===vp.id?{...v,label:editVpLabel,note:editVpNote}:v));setEditVpId(null);}} className="flex-1 bg-blue-600 hover:bg-blue-500 rounded py-1 text-[11px]">Save</button>
                          <button onClick={()=>setEditVpId(null)} className="flex-1 bg-white/10 hover:bg-white/20 rounded py-1 text-[11px]">Cancel</button>
                        </div>
                      </div>
                    ):(
                      <>
                        <p className="font-medium text-[11px] mb-0.5 text-white/90">{vp.label||`Viewpoint ${i+1}`}</p>
                        {vp.note&&<p className="text-white/45 text-[10px] mb-1.5 line-clamp-2">{vp.note}</p>}
                        <div className="flex items-center gap-1">
                          <button onClick={()=>flyToViewpoint(vp)} className="flex-1 bg-blue-600/70 hover:bg-blue-500/80 rounded py-1 text-[10px] transition-colors">Go</button>
                          <button onClick={()=>{setEditVpId(vp.id);setEditVpLabel(vp.label);setEditVpNote(vp.note);}} className="p-1 hover:bg-white/10 rounded"><Pencil className="w-3 h-3"/></button>
                          <button onClick={()=>setViewpoints(prev=>prev.filter(v=>v.id!==vp.id))} className="p-1 hover:bg-red-500/30 rounded"><Trash2 className="w-3 h-3 text-red-400"/></button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-white/10 p-3 space-y-2 flex-shrink-0">
              <div className="flex items-center gap-2">
                <label className="text-white/45 text-[10px] whitespace-nowrap">Duration (s)</label>
                <input type="number" min={2} max={300} value={ftDuration} onChange={e=>setFtDuration(Math.max(2,+e.target.value))} className="flex-1 bg-white/10 rounded px-1.5 py-0.5 text-xs text-white text-center outline-none"/>
              </div>
              <div className="flex gap-1.5">
                <button onClick={()=>isPlaying?stopFlythrough():startFlythrough(false)} disabled={viewpoints.length<2}
                  className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded text-[11px] font-medium transition-colors disabled:opacity-30 disabled:cursor-not-allowed bg-blue-600 hover:bg-blue-500">
                  {isPlaying?<><Pause className="w-3 h-3"/>Stop</>:<><Play className="w-3 h-3"/>Flythrough</>}
                </button>
                <button onClick={()=>startFlythrough(true)} disabled={viewpoints.length<2||isPlaying} title="Export WebM"
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded text-[11px] font-medium transition-colors disabled:opacity-30 disabled:cursor-not-allowed bg-emerald-700 hover:bg-emerald-600">
                  {isRecording?<span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"/>:<Download className="w-3 h-3"/>}
                </button>
              </div>
              {isPlaying&&<div className="w-full h-1 bg-white/10 rounded-full overflow-hidden"><div className="h-full bg-blue-400 rounded-full transition-all duration-100" style={{width:`${ftProgress*100}%`}}/></div>}
              {viewpoints.length<2&&<p className="text-white/25 text-[10px] text-center">Capture 2+ viewpoints to enable.</p>}
            </div>
          </div>
        )}

        {showHotspots&&(
          <div className={`absolute top-[7.5rem] bottom-0 w-64 bg-black/85 backdrop-blur-sm flex flex-col text-white text-xs overflow-hidden z-10 ${showViewpoints?'right-64':'right-0'}`}>
            <div className="flex items-center justify-between px-3 pt-3 pb-2 border-b border-white/10 flex-shrink-0">
              <span className="font-semibold text-sm">Hotspots</span>
              <button onClick={()=>setIsAddingHotspot(v=>!v)}
                className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors ${isAddingHotspot?'bg-amber-500 text-white':'bg-amber-600/70 hover:bg-amber-500 text-white'}`}>
                <Plus className="w-3 h-3"/>{isAddingHotspot?'Click scene…':'Add'}
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1.5 min-h-0">
              {hotspots.length===0&&<p className="text-white/35 text-center pt-8 leading-relaxed">Click "Add" then click<br/>anywhere in the scene.</p>}
              {hotspots.map(hs=>(
                <div key={hs.id} className={`bg-white/5 rounded-lg p-2 ${selectedHsId===hs.id?'ring-1 ring-amber-400/50':''}`}>
                  {editHotspot?.id===hs.id?(
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <input type="color" value={editHotspot.color} onChange={e=>setEditHotspot(h=>h?{...h,color:e.target.value}:h)} className="w-6 h-6 rounded cursor-pointer border-0 p-0 bg-transparent"/>
                        <input value={editHotspot.label} onChange={e=>setEditHotspot(h=>h?{...h,label:e.target.value}:h)} className="flex-1 bg-white/10 rounded px-1.5 py-1 text-xs outline-none" placeholder="Label"/>
                      </div>
                      <textarea value={editHotspot.note} onChange={e=>setEditHotspot(h=>h?{...h,note:e.target.value}:h)} rows={2} className="w-full bg-white/10 rounded px-1.5 py-1 text-xs outline-none resize-none" placeholder="Note…"/>
                      <div className="flex gap-1">
                        <button onClick={()=>{setHotspots(prev=>prev.map(h=>h.id===hs.id?editHotspot:h));setEditHotspot(null);}} className="flex-1 bg-amber-600 hover:bg-amber-500 rounded py-1 text-[11px]">Save</button>
                        <button onClick={()=>setEditHotspot(null)} className="flex-1 bg-white/10 hover:bg-white/20 rounded py-1 text-[11px]">Cancel</button>
                      </div>
                    </div>
                  ):(
                    <div className="flex items-start gap-2">
                      <div className="w-3 h-3 rounded-full flex-shrink-0 mt-0.5 ring-1 ring-white/20" style={{backgroundColor:hs.color}}/>
                      <div className="flex-1 min-w-0 cursor-pointer" onClick={()=>setSelectedHsId(hs.id)}>
                        <p className="font-medium text-[11px] text-white/90 truncate">{hs.label}</p>
                        {hs.note&&<p className="text-white/40 text-[10px] truncate">{hs.note}</p>}
                      </div>
                      <div className="flex gap-0.5 flex-shrink-0">
                        <button onClick={()=>{setEditHotspot({...hs});setSelectedHsId(hs.id);}} className="p-1 hover:bg-white/10 rounded"><Pencil className="w-2.5 h-2.5"/></button>
                        <button onClick={()=>{setHotspots(prev=>prev.filter(h=>h.id!==hs.id));if(selectedHsId===hs.id)setSelectedHsId(null);}} className="p-1 hover:bg-red-500/30 rounded"><Trash2 className="w-2.5 h-2.5 text-red-400"/></button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Hotspot overlays ──────────────────────────────────────────── */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {hotspots.map(hs=>(
            <div key={hs.id} ref={el=>{hotspotDivRefs.current[hs.id]=el;}}
              className="absolute top-0 left-0 flex items-center gap-1 pointer-events-auto cursor-pointer" style={{display:'none'}}
              onClick={()=>{setSelectedHsId(hs.id);setShowHotspots(true);setShowViewpoints(false);}}>
              <div className="w-4 h-4 rounded-full border-2 border-white/80 shadow-lg" style={{backgroundColor:hs.color}}/>
              <span className="text-white text-[10px] font-medium bg-black/70 backdrop-blur-sm px-1.5 py-0.5 rounded shadow-lg whitespace-nowrap">{hs.label}</span>
            </div>
          ))}
        </div>

        {/* ── Measure label overlays ────────────────────────────────────── */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {measureResults.map(r=>(
            <div key={r.id} ref={el=>{measureLabelDivs.current[r.id]=el;}} className="absolute top-0 left-0 flex" style={{display:'none'}}>
              <div className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shadow-lg whitespace-nowrap ${r.type==='distance'?'bg-yellow-400/90 text-black':'bg-green-400/90 text-black'}`}>
                {r.type==='distance'?`${fmt3(r.value)} u`:`${r.value.toFixed(1)}°`}
              </div>
            </div>
          ))}
        </div>

        {/* ── Mesh info card ────────────────────────────────────────────── */}
        {selectedMeshInfo&&measureMode==='none'&&(
          <div className="absolute bottom-8 left-2 bg-black/80 backdrop-blur-sm rounded-lg px-3 py-2.5 text-white text-[11px] space-y-1 pointer-events-auto max-w-[14rem]">
            <div className="flex items-center justify-between gap-4">
              <span className="font-semibold text-white/90 truncate">{selectedMeshInfo.name}</span>
              <button onClick={()=>setSelectedMeshInfo(null)} className="text-white/30 hover:text-white/70 flex-shrink-0"><X className="w-3 h-3"/></button>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-white/55">
              <span>Vertices</span><span className="text-white/80 text-right">{selectedMeshInfo.vertices.toLocaleString()}</span>
              <span>Faces</span>   <span className="text-white/80 text-right">{selectedMeshInfo.faces.toLocaleString()}</span>
              <span>Material</span><span className="text-white/80 text-right truncate">{selectedMeshInfo.material}</span>
              <span>X size</span>  <span className="text-white/80 text-right">{fmt3(selectedMeshInfo.sizeX)}</span>
              <span>Y size</span>  <span className="text-white/80 text-right">{fmt3(selectedMeshInfo.sizeY)}</span>
              <span>Z size</span>  <span className="text-white/80 text-right">{fmt3(selectedMeshInfo.sizeZ)}</span>
            </div>
          </div>
        )}

        {/* ── Flythrough bar ────────────────────────────────────────────── */}
        {isPlaying&&(
          <div className="absolute bottom-0 left-0 right-0 flex items-center gap-3 px-4 py-2.5 bg-black/70 backdrop-blur-sm pointer-events-auto">
            <button onClick={stopFlythrough} className="text-white/70 hover:text-white flex-shrink-0"><Pause className="w-4 h-4"/></button>
            <div className="flex-1 h-1.5 bg-white/20 rounded-full overflow-hidden"><div className="h-full bg-blue-400 rounded-full transition-all duration-75" style={{width:`${ftProgress*100}%`}}/></div>
            <span className="text-white/45 text-[10px] whitespace-nowrap">{Math.round(ftProgress*ftDuration)}s / {ftDuration}s</span>
            {isRecording&&<div className="flex items-center gap-1.5 text-red-400 text-[10px]"><span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse"/>REC</div>}
          </div>
        )}

        {/* ── Hints ─────────────────────────────────────────────────────── */}
        {(isAddingHotspot||measureHint)&&(
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 pointer-events-none">
            <div className={`text-xs px-3 py-1.5 rounded-full shadow-lg ${isAddingHotspot?'bg-amber-500/90 text-white':measureMode==='distance'?'bg-yellow-500/90 text-black':'bg-green-500/90 text-black'}`}>
              {isAddingHotspot?'Click anywhere in the scene to place · Esc to cancel':`${measureHint} · Esc to cancel`}
            </div>
          </div>
        )}

        {/* ── Nav tip ───────────────────────────────────────────────────── */}
        <div className="absolute bottom-0 left-0 px-2 pb-1.5 pointer-events-none">
          <p className="text-white/20 text-[10px]">{NAV_MODES.find(m=>m.id===navMode)?.tip}</p>
        </div>

      </>)}
    </div>
  );
}
