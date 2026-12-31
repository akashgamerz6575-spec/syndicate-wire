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
  vec3 col = mix(uHorizon, uZenith, pow(h, 0.48));

  // Warm golden-hour coastal horizon band
  float horizonBand = exp(-abs(dir.y) * 7.5);
  col += uGlow * horizonBand * 0.45;

  // Soft sunlit cumulus clouds
  if (dir.y > 0.02) {
    vec2 uv = dir.xz / (dir.y + 0.35) * 1.1;
    float c = noise(uv) * 0.6 + noise(uv * 2.2) * 0.4;
    vec3 cloudCol = mix(vec3(0.98, 0.88, 0.78), vec3(1.0, 0.98, 0.95), h);
    col = mix(col, cloudCol, smoothstep(0.52, 0.84, c) * (1.0 - h * 0.35) * 0.65);
  }

  // Warm afternoon sun disc & halo
  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  col += vec3(1.0, 0.86, 0.62) * pow(sunDot, 16.0) * 0.42;
  col += vec3(1.0, 0.96, 0.88) * smoothstep(0.996, 0.999, sunDot) * 0.9;

  gl_FragColor = vec4(col, 1.0);
}
`;

export function createSkySystem(renderer: THREE.WebGLRenderer): SkySystem {
  const horizonColor = new THREE.Color('#d8b49a');
  const zenithColor = new THREE.Color('#2168a6');
  const glowColor = new THREE.Color('#f4a261');
  const sunDir = new THREE.Vector3(0.55, 0.42, -0.72).normalize();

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
