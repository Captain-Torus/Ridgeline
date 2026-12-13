import * as THREE from 'three';
import { createDustTexture } from './textures';

interface DustParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  life: number;
  startSize: number;
  endSize: number;
  opacity: number;
  active: boolean;
}

export class ParticleSystem {
  public readonly group = new THREE.Group();

  // Dust roost / landing puff pool (Points with custom size & alpha shader)
  private readonly maxDust = 340;
  private readonly dust: DustParticle[] = [];
  private readonly dustGeo: THREE.BufferGeometry;
  private readonly dustPositions: Float32Array;
  private readonly dustSizes: Float32Array;
  private readonly dustAlphas: Float32Array;
  private readonly dustColorUniform: { value: THREE.Color };
  private dustCursor = 0;

  // Floating golden-hour forest motes around the rider
  private readonly moteCount = 160;
  private readonly motePositions: Float32Array;
  private readonly moteGeo: THREE.BufferGeometry;
  private readonly moteOffsets: Float32Array;

  // Tire skid mark instanced stamps
  private readonly maxSkids = 220;
  private readonly skidMesh: THREE.InstancedMesh;
  private skidCursor = 0;
  private readonly dummy = new THREE.Object3D();
  private readonly upVec = new THREE.Vector3(0, 1, 0);

  constructor() {
    const dustTex = createDustTexture();

    // 1. Dust puffs
    this.dustPositions = new Float32Array(this.maxDust * 3);
    this.dustSizes = new Float32Array(this.maxDust);
    this.dustAlphas = new Float32Array(this.maxDust);

    for (let i = 0; i < this.maxDust; i++) {
      this.dust.push({
        pos: new THREE.Vector3(0, -999, 0),
        vel: new THREE.Vector3(),
        age: 1,
        life: 1,
        startSize: 0.6,
        endSize: 2.2,
        opacity: 0.6,
        active: false,
      });
      this.dustPositions[i * 3 + 1] = -999;
    }

    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    this.dustGeo.setAttribute('aSize', new THREE.BufferAttribute(this.dustSizes, 1));
    this.dustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.dustAlphas, 1));

    this.dustColorUniform = { value: new THREE.Color(0xdcb88f) };
    const dustMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uMap: { value: dustTex },
        uColor: this.dustColorUniform,
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aAlpha;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (290.0 / max(1.0, -mvPos.z));
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float alpha = tex.a * vAlpha;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(uColor * tex.rgb, alpha);
        }
      `,
    });

    const dustPoints = new THREE.Points(this.dustGeo, dustMat);
    dustPoints.frustumCulled = false;
    this.group.add(dustPoints);

    // 2. Floating sunlit alpine dust/pollen motes
    this.motePositions = new Float32Array(this.moteCount * 3);
    this.moteOffsets = new Float32Array(this.moteCount * 3);
    for (let i = 0; i < this.moteCount; i++) {
      this.moteOffsets[i * 3] = (Math.random() - 0.5) * 44;
      this.moteOffsets[i * 3 + 1] = Math.random() * 14 + 0.5;
      this.moteOffsets[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }

    this.moteGeo = new THREE.BufferGeometry();
    this.moteGeo.setAttribute('position', new THREE.BufferAttribute(this.motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xffe5b0,
      map: dustTex,
      size: 0.24,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motePoints = new THREE.Points(this.moteGeo, moteMat);
    motePoints.frustumCulled = false;
    this.group.add(motePoints);

    // 3. Persistent tire skid marks on the dirt
    const skidGeo = new THREE.PlaneGeometry(0.18, 0.72);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x3b2616,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, this.maxSkids);
    this.skidMesh.frustumCulled = false;

    // Hide all skid instances initially
    this.dummy.position.set(0, -999, 0);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    for (let i = 0; i < this.maxSkids; i++) {
      this.skidMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.skidMesh);
  }

  public setBiome(biome: 'pine' | 'desert' | 'alpine-pro' | 'blackwood' | 'redbull'): void {
    this.dustColorUniform.value.setHex(
      biome === 'desert'
        ? 0xd98757
        : biome === 'alpine-pro'
          ? 0xd8cec2
          : biome === 'blackwood'
            ? 0x9b826b
            : biome === 'redbull'
              ? 0xe8c58c
              : 0xdcb88f
    );
  }

  public spawnDust(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    startSize = 0.55,
    endSize = 2.1,
    life = 0.75,
    opacity = 0.58
  ): void {
    const p = this.dust[this.dustCursor];
    this.dustCursor = (this.dustCursor + 1) % this.maxDust;

    p.pos.copy(pos);
    p.vel.copy(vel);
    p.age = 0;
    p.life = life;
    p.startSize = startSize;
    p.endSize = endSize;
    p.opacity = opacity;
    p.active = true;
  }

  public spawnLandingBurst(pos: THREE.Vector3, intensity: number): void {
    const count = Math.min(26, Math.round(10 + intensity * 14));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = (1.6 + Math.random() * 3.8) * (0.6 + intensity * 0.6);
      const vel = new THREE.Vector3(
        Math.cos(a) * spd,
        0.9 + Math.random() * 2.2 * intensity,
        Math.sin(a) * spd
      );
      this.spawnDust(
        pos.clone().add(new THREE.Vector3(0, 0.14, 0)),
        vel,
        0.75,
        2.8 + intensity * 1.4,
        0.65 + Math.random() * 0.45,
        0.65
      );
    }
  }

  public addSkidMark(
    pos: THREE.Vector3,
    normal: THREE.Vector3,
    headingYaw: number
  ): void {
    this.dummy.position.copy(pos).addScaledVector(normal, 0.035);
    const alignQuat = new THREE.Quaternion().setFromUnitVectors(this.upVec, normal);
    const yawQuat = new THREE.Quaternion().setFromAxisAngle(this.upVec, headingYaw);
    this.dummy.quaternion.copy(alignQuat).multiply(yawQuat);
    this.dummy.scale.set(1, 1, 1);
    this.dummy.updateMatrix();

    this.skidMesh.setMatrixAt(this.skidCursor, this.dummy.matrix);
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.skidCursor = (this.skidCursor + 1) % this.maxSkids;
  }

  public update(dt: number, elapsed: number, riderPos: THREE.Vector3): void {
    // Update dust particles
    for (let i = 0; i < this.maxDust; i++) {
      const p = this.dust[i];
      if (!p.active) {
        this.dustAlphas[i] = 0;
        continue;
      }
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.dustAlphas[i] = 0;
        this.dustPositions[i * 3 + 1] = -999;
        continue;
      }

      const u = p.age / p.life;
      p.vel.multiplyScalar(Math.max(0, 1 - dt * 2.2));
      p.vel.y += 0.35 * dt; // warm dust lifts gently
      p.pos.addScaledVector(p.vel, dt);

      this.dustPositions[i * 3] = p.pos.x;
      this.dustPositions[i * 3 + 1] = p.pos.y;
      this.dustPositions[i * 3 + 2] = p.pos.z;
      this.dustSizes[i] = p.startSize + (p.endSize - p.startSize) * u;
      this.dustAlphas[i] = Math.sin(u * Math.PI) * p.opacity * (1 - u * 0.45);
    }

    (this.dustGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.dustGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.dustGeo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;

    // Keep floating sun motes gently swirling around the rider
    for (let i = 0; i < this.moteCount; i++) {
      const ox = this.moteOffsets[i * 3];
      const oy = this.moteOffsets[i * 3 + 1];
      const oz = this.moteOffsets[i * 3 + 2];

      const wx = riderPos.x + ((((ox - riderPos.x) % 44) + 66) % 44) - 22;
      const wz = riderPos.z + ((((oz - riderPos.z) % 44) + 66) % 44) - 22;
      const wy =
        riderPos.y -
        2 +
        ((oy + Math.sin(elapsed * 0.6 + i) * 0.9) % 14);

      this.motePositions[i * 3] = wx + Math.sin(elapsed * 0.5 + i * 0.7) * 0.5;
      this.motePositions[i * 3 + 1] = wy;
      this.motePositions[i * 3 + 2] = wz + Math.cos(elapsed * 0.4 + i * 0.9) * 0.5;
    }
    (this.moteGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}
