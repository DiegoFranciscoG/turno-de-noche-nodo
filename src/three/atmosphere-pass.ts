import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/**
 * Un solo pase de posprocesado: grano y viñeta en la vista del jugador; en el monitor,
 * imagen de cámara de seguridad nocturna (baja resolución, monocromo verdoso, líneas).
 * Todo se calcula en la GPU: no hay destellos ni cambios bruscos de brillo grandes.
 */
const fragmentShader = /* glsl */ `
uniform sampler2D tDiffuse;
uniform float uTime;
uniform float uMode;
uniform float uNoise;
uniform float uVignette;
uniform float uStatic;
uniform float uFade;
uniform float uDesaturate;
uniform float uTint;
uniform float uPulse;
uniform float uBeat;
uniform vec2 uResolution;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 uv = vUv;
  bool cctv = uMode > 0.5;
  if (cctv) {
    vec2 centered = uv - 0.5;
    uv = 0.5 + centered * (1.0 + 0.07 * dot(centered, centered));
    vec2 pixels = vec2(360.0, 202.0);
    uv = (floor(uv * pixels) + 0.5) / pixels;
  }
  vec3 color = texture2D(tDiffuse, clamp(uv, 0.0, 1.0)).rgb;
  if (cctv) {
    float lum = dot(color, vec3(0.299, 0.587, 0.114));
    color = vec3(lum * 0.82, lum * 1.08, lum * 0.88) * 1.9;
    color *= 0.86 + 0.14 * sin(vUv.y * uResolution.y * 1.4);
    color += (hash(floor(vUv * uResolution * 0.5) + uTime) - 0.5) * 0.1;
    if (uv.x <= 0.0 || uv.x >= 1.0 || uv.y <= 0.0 || uv.y >= 1.0) color = vec3(0.0);
  }
  // Tensión: menos color y un leve empuje al rojo (estable, sin parpadeo).
  float grey = dot(color, vec3(0.299, 0.587, 0.114));
  color = mix(color, vec3(grey), uDesaturate);
  color *= vec3(1.0 + uTint, 1.0 - uTint * 0.6, 1.0 - uTint * 0.5);
  color += (hash(vUv * uResolution + fract(uTime) * 61.0) - 0.5) * uNoise;
  float staticNoise = 0.3 + 0.4 * hash(floor(vUv * uResolution * 0.25) + uTime * 7.0);
  color = mix(color, vec3(staticNoise), uStatic * 0.6);
  vec2 d = vUv - 0.5;
  float vignette = uVignette * (1.0 + uPulse * uBeat);
  color *= clamp(1.0 - vignette * dot(d, d) * 2.4, 0.0, 1.0);
  color *= 1.0 - uFade;
  gl_FragColor = vec4(max(color, 0.0), 1.0);
}
`;

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export interface AtmosphereUniforms {
  mode: number;
  noise: number;
  vignette: number;
  staticAmount: number;
  fade: number;
  desaturate: number;
  tint: number;
  pulse: number;
  beat: number;
}

export function createAtmospherePass(): ShaderPass {
  return new ShaderPass({
    name: 'AtmospherePass',
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uMode: { value: 0 },
      uNoise: { value: 0.05 },
      uVignette: { value: 0.9 },
      uStatic: { value: 0 },
      uFade: { value: 0 },
      uDesaturate: { value: 0 },
      uTint: { value: 0 },
      uPulse: { value: 0 },
      uBeat: { value: 0 },
      uResolution: { value: new THREE.Vector2(1280, 720) },
    },
    vertexShader,
    fragmentShader,
  });
}

export function applyAtmosphere(pass: ShaderPass, time: number, values: AtmosphereUniforms): void {
  const uniforms = pass.uniforms as Record<string, THREE.IUniform>;
  (uniforms['uTime'] as THREE.IUniform).value = time;
  (uniforms['uMode'] as THREE.IUniform).value = values.mode;
  (uniforms['uNoise'] as THREE.IUniform).value = values.noise;
  (uniforms['uVignette'] as THREE.IUniform).value = values.vignette;
  (uniforms['uStatic'] as THREE.IUniform).value = values.staticAmount;
  (uniforms['uFade'] as THREE.IUniform).value = values.fade;
  (uniforms['uDesaturate'] as THREE.IUniform).value = values.desaturate;
  (uniforms['uTint'] as THREE.IUniform).value = values.tint;
  (uniforms['uPulse'] as THREE.IUniform).value = values.pulse;
  (uniforms['uBeat'] as THREE.IUniform).value = values.beat;
}

export function resizeAtmosphere(pass: ShaderPass, width: number, height: number): void {
  const uniforms = pass.uniforms as Record<string, THREE.IUniform<THREE.Vector2>>;
  uniforms['uResolution']?.value.set(width, height);
}
