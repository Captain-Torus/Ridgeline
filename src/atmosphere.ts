import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { AtmospherePreset, AtmospherePresetId } from './types';

export type BiomeStyle = 'pine' | 'desert' | 'alpine-pro' | 'blackwood' | 'redbull';

export const ATMOSPHERE_PRESETS: Record<AtmospherePresetId, AtmospherePreset> = {
  alpine: {
    id: 'alpine',
    label: 'Crisp Morning',
    sunDir: new THREE.Vector3(0.54, 0.56, -0.63).normalize(),
    sunColor: 0xfff4e0,
    sunIntensity: 3.1,
    hemiSkyColor: 0x9bd2f8,
    hemiGroundColor: 0x5d5846,
    hemiIntensity: 1.18,
    rimColor: 0xcbe8ff,
    rimIntensity: 0.6,
    fogColor: 0xbdd5e6,
    fogDensity: 0.00145,
    skyTop: 0x1b5ca8,
    skyMid: 0x70b0e2,
    skyHorizon: 0xdfeef7,
    sunHaloColor: 0xfffaf0,
    bloomStrength: 0.16,
    exposure: 1.05,
  },
  golden: {
    id: 'golden',
    label: 'Golden Hour',
    sunDir: new THREE.Vector3(-0.62, 0.34, -0.71).normalize(),
    sunColor: 0xffd296,
    sunIntensity: 3.15,
    hemiSkyColor: 0x89b4dc,
    hemiGroundColor: 0x5c4631,
    hemiIntensity: 1.05,
    rimColor: 0xffa85c,
    rimIntensity: 0.75,
    fogColor: 0xd9a87c,
    fogDensity: 0.0019,
    skyTop: 0x264b7c,
    skyMid: 0x7aa0bd,
    skyHorizon: 0xf4b67c,
    sunHaloColor: 0xffe4ad,
    bloomStrength: 0.24,
    exposure: 1.08,
  },
  sunset: {
    id: 'sunset',
    label: 'Alpine Sunset',
    sunDir: new THREE.Vector3(-0.74, 0.2, -0.64).normalize(),
    sunColor: 0xff9d5c,
    sunIntensity: 3.3,
    hemiSkyColor: 0x6c6fa8,
    hemiGroundColor: 0x4b2f28,
    hemiIntensity: 0.92,
    rimColor: 0xff6e40,
    rimIntensity: 0.9,
    fogColor: 0xc97b63,
    fogDensity: 0.0022,
    skyTop: 0x1b244e,
    skyMid: 0x7b4c6f,
    skyHorizon: 0xf58a58,
    sunHaloColor: 0xffc380,
    bloomStrength: 0.32,
    exposure: 1.06,
  },
};

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export class AtmosphereSystem {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly rimLight: THREE.DirectionalLight;
  public readonly skyMesh: THREE.Mesh;
  public readonly mountainRing = new THREE.Group();
  public readonly composer: EffectComposer;
  public readonly bloomPass: UnrealBloomPass;
  public currentPreset: AtmospherePreset = ATMOSPHERE_PRESETS.alpine;
  public currentBiome: BiomeStyle = 'pine';

  private readonly pineBackdrop: THREE.Group;
  private readonly desertBackdrop: THREE.Group;
  private readonly apexBackdrop: THREE.Group;
  private readonly blackwoodBackdrop: THREE.Group;
  private readonly redbullBackdrop: THREE.Group;
  private readonly skyUniforms: {
    uTopColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
  };
  private readonly shadowExtent = 74;
  private readonly shadowMapSize = 2048;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera
  ) {
    this.renderer = renderer;
    this.scene = scene;

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = this.currentPreset.exposure;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 1. Custom GLSL Sky Dome
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(this.currentPreset.skyTop) },
      uMidColor: { value: new THREE.Color(this.currentPreset.skyMid) },
      uHorizonColor: { value: new THREE.Color(this.currentPreset.skyHorizon) },
      uSunDir: { value: this.currentPreset.sunDir.clone() },
      uSunColor: { value: new THREE.Color(this.currentPreset.sunHaloColor) },
    };

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, -0.15, 1.0);

          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(-0.02, 0.28, h));
          col = mix(col, uTopColor, smoothstep(0.24, 0.85, h));

          float horizonBand = exp(-abs(h - 0.02) * 9.5) * 0.22;
          col += uHorizonColor * horizonBand;

          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float broadGlow = pow(sunDot, 6.0) * 0.34;
          float tightHalo = pow(sunDot, 52.0) * 0.62;
          float sunDisc = smoothstep(0.9982, 0.9994, sunDot) * 2.2;

          col += uSunColor * (broadGlow + tightHalo + sunDisc);

          float cloudBand = smoothstep(0.08, 0.38, h) * (1.0 - smoothstep(0.38, 0.75, h));
          float wisp = sin(dir.x * 11.0 + dir.z * 7.0) * sin(dir.z * 14.0 - dir.x * 5.0);
          float cloud = smoothstep(0.35, 0.88, wisp * 0.5 + 0.5) * cloudBand * 0.14;
          col = mix(col, mix(uHorizonColor, vec3(1.0), 0.6), cloud);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(1600, 32, 20), skyMat);
    this.skyMesh.frustumCulled = false;
    scene.add(this.skyMesh);

    // 2. Lights
    this.hemiLight = new THREE.HemisphereLight(
      this.currentPreset.hemiSkyColor,
      this.currentPreset.hemiGroundColor,
      this.currentPreset.hemiIntensity
    );
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(
      this.currentPreset.sunColor,
      this.currentPreset.sunIntensity
    );
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(this.shadowMapSize, this.shadowMapSize);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 310;
    this.sunLight.shadow.camera.left = -this.shadowExtent;
    this.sunLight.shadow.camera.right = this.shadowExtent;
    this.sunLight.shadow.camera.top = this.shadowExtent;
    this.sunLight.shadow.camera.bottom = -this.shadowExtent;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.035;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(
      this.currentPreset.rimColor,
      this.currentPreset.rimIntensity
    );
    scene.add(this.rimLight);

    // 3. Multi-Slope Mountain Backdrops (with visible winding trails & chutes across neighboring slopes!)
    this.pineBackdrop = this.buildMultiSlopeMountain('pine');
    this.desertBackdrop = this.buildMultiSlopeMountain('desert');
    this.apexBackdrop = this.buildMultiSlopeMountain('alpine-pro');
    this.blackwoodBackdrop = this.buildMultiSlopeMountain('blackwood');
    this.redbullBackdrop = this.buildMultiSlopeMountain('redbull');
    this.desertBackdrop.visible = false;
    this.apexBackdrop.visible = false;
    this.blackwoodBackdrop.visible = false;
    this.redbullBackdrop.visible = false;
    this.mountainRing.add(
      this.pineBackdrop,
      this.desertBackdrop,
      this.apexBackdrop,
      this.blackwoodBackdrop,
      this.redbullBackdrop
    );
    scene.add(this.mountainRing);

    // 4. Fog
    scene.fog = new THREE.FogExp2(
      this.currentPreset.fogColor,
      this.currentPreset.fogDensity
    );

    // 5. Post-processing composer
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      this.currentPreset.bloomStrength,
      0.55,
      0.86
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Morning default!
    this.applyPreset('alpine');
  }

  /**
   * Builds a rich Cork7-style panoramic mountain massif with sculpted ridges,
   * multiple visible freeride slopes, chutes, and carved dirt/sandstone trails
   * descending the surrounding faces!
   */
  private buildMultiSlopeMountain(style: BiomeStyle): THREE.Group {
    const group = new THREE.Group();
    const isDesert = style === 'desert';
    const isApex = style === 'alpine-pro';
    const isBlackwood = style === 'blackwood';
    const isRedBull = style === 'redbull';

    // 1. Mid-ground sculpted mountain amphitheater with visible trails & chutes!
    // Wide inner radius (560m) + camera-centered XZ tracking ensures you NEVER ride through the backdrop!
    const segTheta = 160;
    const segY = 26;
    const innerR = 560;
    const outerR = 1040;
    const baseY = -190;

    const vertCount = (segTheta + 1) * (segY + 1);
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);

    const colValley = new THREE.Color(
      isDesert ? 0x7b351f : isApex ? 0x323d48 : isBlackwood ? 0x16241f : isRedBull ? 0x2f5334 : 0x263f2c
    );
    const colMid = new THREE.Color(
      isDesert ? 0xb55331 : isApex ? 0x4f5c69 : isBlackwood ? 0x22362e : isRedBull ? 0x486e42 : 0x3b5839
    );
    const colUpper = new THREE.Color(
      isDesert ? 0xd47d47 : isApex ? 0x8d9aa6 : isBlackwood ? 0x3e4b52 : isRedBull ? 0x798794 : 0x5f6b73
    );
    const colPeak = new THREE.Color(
      isDesert ? 0xe8b57d : isApex ? 0xf7f9fc : isBlackwood ? 0xcad6dc : isRedBull ? 0xfafcff : 0xefeae2
    );
    const colTrail = new THREE.Color(
      isDesert ? 0xe5be8f : isApex ? 0xc29e72 : isBlackwood ? 0x6b5039 : isRedBull ? 0xd6a66a : 0x9c724c
    );
    const colChute = new THREE.Color(
      isDesert ? 0x913b21 : isApex ? 0x62707d : isBlackwood ? 0x2a3d34 : 0x4f6150
    );
    const tmp = new THREE.Color();

    // 7 distinct carved freeride trails / chutes snaking down different faces of the mountain!
    const trailAngles = [-2.55, -2.05, -1.62, -1.18, -0.72, 0.55, 1.85];

    let ptr = 0;
    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY; // 0 = valley floor -> 1 = summit ridge
      for (let it = 0; it <= segTheta; it++) {
        const u = it / segTheta;
        const angle = u * Math.PI * 2;

        // Multi-peak mountain skyline silhouette (stepped mesas for desert, sharp alpine peaks for pine)
        const ridgeWave =
          Math.sin(angle * 5.0 + 0.4) * 0.36 +
          Math.sin(angle * 11.0 - 1.2) * 0.22 +
          Math.cos(angle * 19.0 + 2.1) * 0.11;

        let peakHeight = 250 + (ridgeWave + 0.65) * 165;
        if (isDesert) {
          // Flat-topped Utah sandstone mesas & canyon notches!
          peakHeight = Math.min(345, Math.round(peakHeight / 28) * 28 + Math.sin(angle * 7) * 18);
        }

        // Radial distance slopes outward & upward from valley to summit
        const radius =
          innerR +
          (outerR - innerR) * Math.pow(v, 0.88) +
          Math.sin(angle * 9 + v * 4) * 24;

        // Sculpt vertical gullies/chutes into the face
        const chuteGroove = Math.sin(angle * 14 + v * 2.2) * 14 * Math.sin(v * Math.PI);
        const y = baseY + Math.pow(v, isDesert ? 0.85 : 1.12) * peakHeight + chuteGroove;

        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;

        positions[ptr * 3] = x;
        positions[ptr * 3 + 1] = y;
        positions[ptr * 3 + 2] = z;

        // Elevation & strata vertex coloring
        if (isDesert) {
          // Banded Utah red-rock geological strata!
          const strata = Math.sin(y * 0.095) * 0.5 + 0.5;
          tmp.copy(colValley).lerp(colMid, Math.min(1, v * 1.4));
          tmp.lerp(colUpper, strata * 0.45 + Math.max(0, v - 0.55) * 0.8);
          if (v > 0.86) tmp.lerp(colPeak, (v - 0.86) / 0.14);
        } else if (isApex) {
          // High-alpine jagged granite & glacier snowline!
          tmp.copy(colValley).lerp(colMid, Math.min(1, v * 1.4));
          if (v > 0.35) tmp.lerp(colUpper, Math.min(1, (v - 0.35) * 1.9));
          if (v > 0.54) tmp.lerp(colPeak, Math.min(1, (v - 0.54) * 2.6));
        } else {
          tmp.copy(colValley).lerp(colMid, Math.min(1, v * 1.6));
          if (v > 0.45) tmp.lerp(colUpper, Math.min(1, (v - 0.45) * 2.1));
          if (v > 0.72) tmp.lerp(colPeak, Math.min(1, (v - 0.72) * 3.4));
        }

        // Paint visible winding bike-park trails & freeride chutes down the mountain slopes!
        let minTrailDist = 999;
        for (let ti = 0; ti < trailAngles.length; ti++) {
          const baseA = trailAngles[ti];
          // Each trail snakes smoothly with S-turns down its mountain face
          const snake = Math.sin(v * (6.5 + (ti % 3) * 2.2) + ti * 1.7) * 0.055;
          let da = angle - (baseA + snake);
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          minTrailDist = Math.min(minTrailDist, Math.abs(da));
        }

        if (v > 0.08 && v < 0.92) {
          if (minTrailDist < 0.014) {
            // Crisp carved dirt/sandstone freeride line
            tmp.lerp(colTrail, 0.78);
          } else if (minTrailDist < 0.036) {
            // Cleared chute / forest corridor flanking the trail
            tmp.lerp(colChute, 0.48);
          }
        }

        const micro = 0.92 + hash2(it, iy) * 0.16;
        colors[ptr * 3] = tmp.r * micro;
        colors[ptr * 3 + 1] = tmp.g * micro;
        colors[ptr * 3 + 2] = tmp.b * micro;
        ptr++;
      }
    }

    const indices: number[] = [];
    const stride = segTheta + 1;
    for (let iy = 0; iy < segY; iy++) {
      for (let it = 0; it < segTheta; it++) {
        const a = iy * stride + it;
        const b = a + 1;
        const c = (iy + 1) * stride + it;
        const d = c + 1;
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const massif = new THREE.Mesh(geo, mat);
    group.add(massif);

    // 2. Far towering horizon mountain spires/peaks behind the amphitheater
    const farGeo = new THREE.BufferGeometry();
    const fVerts: number[] = [];
    const fCols: number[] = [];
    const farPeaks = 32;
    const farR = 1280;
    const farBase = new THREE.Color(isDesert ? 0x8e4731 : 0x455a6e);
    const farTop = new THREE.Color(isDesert ? 0xe5a972 : 0xf2f0eb);

    for (let i = 0; i < farPeaks; i++) {
      const a0 = (i / farPeaks) * Math.PI * 2;
      const a1 = ((i + 1) / farPeaks) * Math.PI * 2;
      const aMid = (a0 + a1) * 0.5;
      const h = (isDesert ? 230 : 320) + (Math.sin(i * 2.3) * 0.5 + 0.5) * 190;

      const pL = new THREE.Vector3(Math.cos(a0) * farR, -160, Math.sin(a0) * farR);
      const pR = new THREE.Vector3(Math.cos(a1) * farR, -160, Math.sin(a1) * farR);
      const pP = new THREE.Vector3(
        Math.cos(aMid) * (farR - 30),
        -160 + h,
        Math.sin(aMid) * (farR - 30)
      );

      fVerts.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z, pP.x, pP.y, pP.z);
      fCols.push(
        farBase.r, farBase.g, farBase.b,
        farBase.r, farBase.g, farBase.b,
        farTop.r, farTop.g, farTop.b
      );
    }

    farGeo.setAttribute('position', new THREE.Float32BufferAttribute(fVerts, 3));
    farGeo.setAttribute('color', new THREE.Float32BufferAttribute(fCols, 3));
    farGeo.computeVertexNormals();
    group.add(new THREE.Mesh(farGeo, mat));

    return group;
  }

  public setBiome(biome: BiomeStyle): void {
    this.currentBiome = biome;
    this.pineBackdrop.visible = biome === 'pine';
    this.desertBackdrop.visible = biome === 'desert';
    this.apexBackdrop.visible = biome === 'alpine-pro';
    this.blackwoodBackdrop.visible = biome === 'blackwood';
    this.redbullBackdrop.visible = biome === 'redbull';
    this.applyPreset(this.currentPreset.id);
  }

  public applyPreset(id: AtmospherePresetId): void {
    const p = ATMOSPHERE_PRESETS[id];
    this.currentPreset = p;
    const isDesert = this.currentBiome === 'desert';
    const isBlackwood = this.currentBiome === 'blackwood';

    const fogCol = new THREE.Color(p.fogColor);
    const horizonCol = new THREE.Color(p.skyHorizon);
    const groundCol = new THREE.Color(p.hemiGroundColor);

    if (isDesert) {
      fogCol.lerp(new THREE.Color(0xdca884), id === 'alpine' ? 0.38 : 0.25);
      horizonCol.lerp(new THREE.Color(0xf2cfa8), id === 'alpine' ? 0.3 : 0.15);
      groundCol.setHex(0x8e4d2e);
    } else if (isBlackwood) {
      // Moody misty PNW dark old-growth cedar forest haze!
      fogCol.lerp(new THREE.Color(0x6e858c), 0.45);
      horizonCol.lerp(new THREE.Color(0x9bb2ba), 0.32);
      groundCol.setHex(0x2d3b32);
    }

    this.skyUniforms.uTopColor.value.setHex(p.skyTop);
    this.skyUniforms.uMidColor.value.setHex(p.skyMid);
    this.skyUniforms.uHorizonColor.value.copy(horizonCol);
    this.skyUniforms.uSunDir.value.copy(p.sunDir);
    this.skyUniforms.uSunColor.value.setHex(p.sunHaloColor);

    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = isDesert ? p.sunIntensity * 1.08 : p.sunIntensity;

    this.hemiLight.color.setHex(p.hemiSkyColor);
    this.hemiLight.groundColor.copy(groundCol);
    this.hemiLight.intensity = p.hemiIntensity;

    this.rimLight.color.setHex(p.rimColor);
    this.rimLight.intensity = p.rimIntensity;
    this.rimLight.position
      .copy(p.sunDir)
      .multiplyScalar(-80)
      .setY(45);

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(fogCol);
      this.scene.fog.density = isDesert ? p.fogDensity * 0.85 : p.fogDensity;
    }

    this.bloomPass.strength = p.bloomStrength;
    this.renderer.toneMappingExposure = p.exposure;
  }

  public setBloomEnabled(enabled: boolean): void {
    this.bloomPass.enabled = enabled;
  }

  public update(riderPos: THREE.Vector3, cameraPos: THREE.Vector3): void {
    this.skyMesh.position.copy(cameraPos);
    // Keep the distant mountain amphitheater centered around camera XZ so you never clip into it
    // even across a 2.5km+ descent, while smoothly tracking vertical drop!
    this.mountainRing.position.set(
      cameraPos.x,
      riderPos.y - 68,
      cameraPos.z
    );

    const texelSize = (this.shadowExtent * 2) / this.shadowMapSize;
    const snapX = Math.round(riderPos.x / texelSize) * texelSize;
    const snapY = Math.round(riderPos.y / texelSize) * texelSize;
    const snapZ = Math.round(riderPos.z / texelSize) * texelSize;

    this.sunLight.target.position.set(snapX, snapY, snapZ);
    this.sunLight.position
      .set(snapX, snapY, snapZ)
      .addScaledVector(this.currentPreset.sunDir, 135);
    this.sunLight.target.updateMatrixWorld();
  }

  public resize(width: number, height: number): void {
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
  }
}
