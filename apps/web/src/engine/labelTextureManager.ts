import * as THREE from 'three';
import { DEFAULT_LABEL_CONFIG, type LabelConfig, type LabelFinish } from '@glaze/shared';
import type { LoadedModelBundle } from './tumblerStarter.js';

const CANVAS_W = 1024;
const CANVAS_H = 512;

const FINISH_PBR: Record<
  LabelFinish,
  { roughness: number; metalness: number; clearcoat: number; emissiveIntensity: number }
> = {
  matte: { roughness: 0.64, metalness: 0.04, clearcoat: 0.02, emissiveIntensity: 0 },
  gloss: { roughness: 0.16, metalness: 0.06, clearcoat: 0.85, emissiveIntensity: 0 },
  foil: { roughness: 0.24, metalness: 0.62, clearcoat: 0.22, emissiveIntensity: 0.22 },
};

function findLabelMesh(bundle: LoadedModelBundle): THREE.Mesh | null {
  let found: THREE.Mesh | null = null;
  bundle.group.traverse((obj) => {
    if (found || !(obj instanceof THREE.Mesh)) return;
    const slot = String(obj.userData.slotName ?? '').toLowerCase();
    if (obj.userData.isLabelOverlay === true || slot === 'label') {
      found = obj;
    }
  });
  return found;
}

export class LabelTextureManager {
  private activeTexture: THREE.CanvasTexture | null = null;
  private imageDataUrl: string | null = null;
  private applySeq = 0;
  private disposed = false;

  public setArtwork(
    imageDataUrl: string | null,
    bundle: LoadedModelBundle,
    config: LabelConfig | undefined,
    onRendered: () => void
  ): void {
    this.imageDataUrl = imageDataUrl;
    this.applyConfig(bundle, config, onRendered);
  }

  public applyConfig(
    bundle: LoadedModelBundle,
    config: LabelConfig | undefined,
    onRendered: () => void
  ): void {
    const mesh = findLabelMesh(bundle);
    if (!mesh) return;

    const cfg = config ?? DEFAULT_LABEL_CONFIG;
    const text = cfg.text.trim();

    if (!this.imageDataUrl && !text) {
      this.applySeq += 1;
      mesh.visible = false;
      const mat = mesh.material;
      if (mat instanceof THREE.MeshPhysicalMaterial) {
        mat.map = null;
        mat.needsUpdate = true;
      }
      this.disposeActiveTexture();
      onRendered();
      return;
    }

    const seq = ++this.applySeq;
    const dataUrl = this.imageDataUrl;

    if (!dataUrl) {
      this.renderCanvasAndBind(mesh, cfg, null, onRendered);
      return;
    }

    const img = new Image();
    img.onload = () => {
      if (this.disposed || seq !== this.applySeq) return;
      this.renderCanvasAndBind(mesh, cfg, img, onRendered);
    };
    img.onerror = () => {
      if (this.disposed || seq !== this.applySeq) return;
      this.renderCanvasAndBind(mesh, cfg, null, onRendered);
    };
    img.src = dataUrl;
  }

  private renderCanvasAndBind(
    mesh: THREE.Mesh,
    cfg: LabelConfig,
    img: HTMLImageElement | null,
    onRendered: () => void
  ): void {
    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    const cx = CANVAS_W * 0.5;
    // LatheGeometry v=0 is bottom, v=1 is top; positive offsetY moves label upward (smaller canvas Y)
    const cy = CANVAS_H * (0.5 - cfg.offsetY);
    const text = cfg.text.trim().toUpperCase();

    if (img) {
      const natW = img.naturalWidth || 512;
      const natH = img.naturalHeight || 512;
      const maxW = CANVAS_W * 0.52 * cfg.scale;
      const maxH = (text ? CANVAS_H * 0.44 : CANVAS_H * 0.62) * cfg.scale;
      const ratio = Math.min(maxW / natW, maxH / natH);
      const drawW = Math.max(8, natW * ratio);
      const drawH = Math.max(8, natH * ratio);
      const drawY = text ? cy - drawH * 0.58 : cy - drawH * 0.5;
      ctx.drawImage(img, cx - drawW * 0.5, drawY, drawW, drawH);
    }

    if (text) {
      const fontSize = Math.round(52 * Math.min(1.35, Math.max(0.55, cfg.scale)));
      ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const textY = img ? cy + CANVAS_H * 0.18 * cfg.scale : cy;

      if (cfg.finish === 'foil') {
        const grad = ctx.createLinearGradient(cx - 180, textY - 24, cx + 180, textY + 24);
        grad.addColorStop(0, cfg.accentHex);
        grad.addColorStop(0.5, '#FFF4D2');
        grad.addColorStop(1, cfg.accentHex);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = cfg.accentHex;
      }
      ctx.fillText(text, cx, textY, CANVAS_W * 0.78);
    }

    const nextTex = new THREE.CanvasTexture(canvas);
    nextTex.colorSpace = THREE.SRGBColorSpace;
    nextTex.anisotropy = 4;
    nextTex.needsUpdate = true;

    this.disposeActiveTexture();
    this.activeTexture = nextTex;

    const mat = mesh.material;
    if (mat instanceof THREE.MeshPhysicalMaterial) {
      const pbr = FINISH_PBR[cfg.finish];
      mat.map = nextTex;
      mat.color.set('#FFFFFF');
      mat.roughness = pbr.roughness;
      mat.metalness = pbr.metalness;
      mat.clearcoat = pbr.clearcoat;
      mat.emissive.set(cfg.accentHex);
      mat.emissiveIntensity = pbr.emissiveIntensity;
      mat.needsUpdate = true;
    }

    mesh.visible = true;
    onRendered();
  }

  private disposeActiveTexture(): void {
    if (this.activeTexture) {
      this.activeTexture.dispose();
      this.activeTexture = null;
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.applySeq += 1;
    this.disposeActiveTexture();
  }
}
