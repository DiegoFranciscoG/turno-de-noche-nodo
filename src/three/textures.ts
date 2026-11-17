import * as THREE from 'three';

/**
 * Texturas generadas con canvas en tiempo de ejecución: sin archivos externos ni licencias,
 * y compatibles con la CSP (no usan URLs).
 */

function canvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D no disponible');
  draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Piso técnico: baldosas de 60 cm con junta oscura. */
export function raisedFloorTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  const texture = canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#3a4150';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#454d5e';
    ctx.fillRect(4, 4, 120, 120);
    ctx.strokeStyle = '#1b1f28';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 124);
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let i = 0; i < 40; i++) ctx.fillRect((i * 37) % 120, (i * 53) % 120, 2, 2);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  return texture;
}

/** Baldosa perforada (la que deja salir el aire frío). */
export function perforatedTileTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#4a5468';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#12161f';
    for (let y = 10; y < 124; y += 12) for (let x = 10; x < 124; x += 12) ctx.fillRect(x, y, 5, 5);
    ctx.strokeStyle = '#1b1f28';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 124);
  });
}

/** Rejilla frontal de un rack (puerta perforada). */
export function rackDoorTexture(): THREE.CanvasTexture {
  return canvasTexture(64, 256, (ctx) => {
    ctx.fillStyle = '#16191f';
    ctx.fillRect(0, 0, 64, 256);
    ctx.fillStyle = '#0a0b0e';
    for (let y = 6; y < 250; y += 6) for (let x = 6; x < 58; x += 6) ctx.fillRect(x, y, 3, 3);
    ctx.fillStyle = '#2a2f3a';
    ctx.fillRect(0, 0, 64, 4);
    ctx.fillRect(0, 252, 64, 4);
  });
}

/** Letrero luminoso con texto (salida, sala, nombre del Nodo). */
export function signTexture(text: string, color: string, background: string): THREE.CanvasTexture {
  return canvasTexture(512, 128, (ctx) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = color;
    ctx.font = '700 64px "Atkinson Hyperlegible Next", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 68);
  });
}

/** Pantalla de monitor con líneas de estado (decorativa). */
export function monitorTexture(lines: readonly string[], tint: string): THREE.CanvasTexture {
  return canvasTexture(256, 160, (ctx) => {
    ctx.fillStyle = '#05080d';
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = tint;
    ctx.font = '400 16px "JetBrains Mono", monospace';
    lines.forEach((line, index) => ctx.fillText(line, 12, 26 + index * 22));
  });
}
