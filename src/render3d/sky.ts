import * as THREE from 'three';

export interface SkySystem {
  skyMesh: THREE.Mesh;
  envMap: THREE.Texture;
  horizonColor: THREE.Color;
  dispose: () => void;
}

const SKY_VERTEX = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SKY_FRAGMENT = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uSunDir;
varying vec3 vWorldDir;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float h = clamp(dir.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uZenith, pow(h, 0.55));

  // Distant twilight/sodium city scatter near horizon
  float horizonBand = exp(-abs(dir.y) * 9.0);
  col += uGlow * horizonBand * 0.42;

  // Subtle moonlight / storm clouds overhead
  if (dir.y > 0.02) {
    vec2 uv = dir.xz / (dir.y + 0.32) * 1.4;
    float c = noise(uv) * 0.6 + noise(uv * 2.3) * 0.4;
    col = mix(col, col * 1.28 + vec3(0.03, 0.05, 0.08), smoothstep(0.48, 0.82, c) * (1.0 - h * 0.4) * 0.45);
  }

  // Crisp moonlight halo (sun-stripped for clean IBL contrast)
  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  col += vec3(0.55, 0.72, 0.95) * pow(sunDot, 28.0) * 0.35;

  gl_FragColor = vec4(col, 1.0);
}
`;

export function createSkySystem(renderer: THREE.WebGLRenderer): SkySystem {
  const horizonColor = new THREE.Color('#131b2c');
  const zenithColor = new THREE.Color('#050811');
  const glowColor = new THREE.Color('#3b2814'); // Subtle amber city horizon warmth
  const sunDir = new THREE.Vector3(0.55, 0.48, -0.68).normalize();

  const skyGeo = new THREE.SphereGeometry(520, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: zenithColor },
      uHorizon: { value: horizonColor },
      uGlow: { value: glowColor },
      uSunDir: { value: sunDir },
    },
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
  });

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;

  // Bake environment map from the procedural sky for realistic clearcoat & wet asphalt reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(skyGeo, skyMat);
  envScene.add(envSky);
  const renderTarget = pmrem.fromScene(envScene, 0.04);
  const envMap = renderTarget.texture;
  pmrem.dispose();

  return {
    skyMesh,
    envMap,
    horizonColor,
    dispose: () => {
      skyGeo.dispose();
      skyMat.dispose();
      renderTarget.dispose();
    },
  };
}
