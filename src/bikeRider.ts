import * as THREE from 'three';
import { ActiveTrickState, DEFAULT_LOCKER, LockerConfig } from './types';

function createTubeBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radiusTop: number,
  radiusBottom: number,
  mat: THREE.Material,
  radialSegments = 8
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, len, radialSegments);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export interface RiderPoseInput {
  dt: number;
  wheelSpin: number;
  steerAngle: number;
  leanAngle: number; // carving lean (-1..1)
  wheelieAngle: number; // 0..0.66 rad nose-up manual/wheelie around rear axle!
  suspensionComp: number; // 0..1
  pumpCharge: number; // 0..1
  whipAngle: number; // -1..1
  grounded: boolean;
  speed: number;
  trick: ActiveTrickState;
  crashed: boolean;
  time: number;
}

export class BikeRiderRig {
  public readonly root = new THREE.Group();
  // True Center-of-Mass rotation pivot (y = 0.78m) so flips & spins rotate around the bike/rider core
  // instead of swinging the rider's helmet 1.7m underground!
  public readonly comPivot = new THREE.Group();
  public readonly trickPivot = new THREE.Group();
  private readonly wheeliePivot = new THREE.Group();
  private readonly wheelieOffset = new THREE.Group();
  public readonly suspensionGroup = new THREE.Group();
  public readonly helmetCamAnchor = new THREE.Object3D();

  private readonly steerPivot = new THREE.Group();
  private readonly forkLowerGroup = new THREE.Group();
  private readonly tailwhipPivot = new THREE.Group();
  private readonly frontWheel = new THREE.Group();
  private readonly rearWheel = new THREE.Group();
  private readonly crankPivot = new THREE.Group();

  // Articulated rider parts
  private readonly riderRoot = new THREE.Group();
  private readonly torsoPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly leftForearm = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly rightForearm = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly leftShin = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly rightShin = new THREE.Group();

  // Customizable materials
  private readonly frameMat: THREE.MeshStandardMaterial;
  private readonly accentMat: THREE.MeshStandardMaterial;
  private readonly jerseyMat: THREE.MeshStandardMaterial;
  private readonly helmetMat: THREE.MeshStandardMaterial;

  // Rear axle world position helper for dust roost
  public readonly rearContactLocal = new THREE.Vector3(0, 0.08, 0.62);

  // Smooth damped pose state so mid-air tricks & body English glide organically (never snappy!)
  private sCrouch = 0;
  private sLean = 0;
  private sWhip = 0;
  private sTabletop = 0;
  private sSuperman = 0;
  private sNoHander = 0;
  private sBarRelease = 0;
  private sTailHop = 0;
  private sAirTuck = 0;
  private sWheelie = 0;

  constructor(initialLocker: LockerConfig = DEFAULT_LOCKER) {
    this.frameMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialLocker.frameColor),
      roughness: 0.34,
      metalness: 0.42,
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialLocker.accentColor),
      roughness: 0.28,
      metalness: 0.72,
    });
    this.jerseyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialLocker.jerseyColor),
      roughness: 0.82,
      metalness: 0.04,
    });
    this.helmetMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialLocker.helmetColor),
      roughness: 0.35,
      metalness: 0.2,
    });

    this.comPivot.position.set(0, 0.78, 0);
    this.trickPivot.position.set(0, -0.78, 0);
    // Pivot wheelies around the exact rear wheel axle (y = 0.355, z = +0.62) so the rear tire NEVER sinks!
    this.wheeliePivot.position.set(0, 0.355, 0.62);
    this.wheelieOffset.position.set(0, -0.355, -0.62);
    this.root.add(this.comPivot);
    this.comPivot.add(this.trickPivot);
    this.trickPivot.add(this.wheeliePivot);
    this.wheeliePivot.add(this.wheelieOffset);
    this.wheelieOffset.add(this.suspensionGroup);

    this.buildBike();
    this.buildRider();
  }

  public applyLocker(config: LockerConfig): void {
    this.frameMat.color.set(config.frameColor);
    this.frameMat.metalness = config.frameMetalness ?? 0.42;
    this.frameMat.roughness = config.frameRoughness ?? 0.34;
    this.frameMat.needsUpdate = true;
    this.accentMat.color.set(config.accentColor);
    this.jerseyMat.color.set(config.jerseyColor);
    this.helmetMat.color.set(config.helmetColor);
  }

  private buildWheel(isRear: boolean): THREE.Group {
    const wheel = new THREE.Group();
    const radius = 0.355;

    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x1b1c1f,
      roughness: 0.92,
      metalness: 0.05,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x2d3138,
      roughness: 0.45,
      metalness: 0.6,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xc8cfd6,
      roughness: 0.3,
      metalness: 0.85,
    });

    // Fat knobby tire
    const tire = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.055, 0.058, 10, 26), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    tire.receiveShadow = true;
    wheel.add(tire);

    // Subtle tread knobs around the perimeter
    const knobGeo = new THREE.BoxGeometry(0.085, 0.018, 0.025);
    const knobCount = 22;
    for (let i = 0; i < knobCount; i++) {
      const a = (i / knobCount) * Math.PI * 2;
      const knob = new THREE.Mesh(knobGeo, tireMat);
      knob.position.set(0, Math.sin(a) * radius, Math.cos(a) * radius);
      knob.rotation.x = -a;
      wheel.add(knob);
    }

    // Inner deep alloy rim
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.09, 0.022, 8, 22), rimMat);
    rim.rotation.y = Math.PI / 2;
    wheel.add(rim);

    // Hub
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.13, 10), this.accentMat);
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);

    // Brake disc rotor on left side (-X)
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.008, 16), metalMat);
    rotor.rotation.z = Math.PI / 2;
    rotor.position.x = -0.058;
    wheel.add(rotor);

    // Cassette on right side (+X) for rear wheel
    if (isRear) {
      const cassette = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072, 0.095, 0.032, 12),
        metalMat
      );
      cassette.rotation.z = Math.PI / 2;
      cassette.position.x = 0.052;
      wheel.add(cassette);
    }

    // Spokes
    const spokeGeo = new THREE.CylinderGeometry(0.004, 0.004, (radius - 0.09) * 2, 4);
    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(spokeGeo, metalMat);
      spoke.rotation.x = (i / 6) * Math.PI;
      wheel.add(spoke);
    }

    return wheel;
  }

  private buildBike(): void {
    const blackMetal = new THREE.MeshStandardMaterial({
      color: 0x202226,
      roughness: 0.48,
      metalness: 0.65,
    });
    const kashimaGold = new THREE.MeshStandardMaterial({
      color: 0xd9a843,
      roughness: 0.22,
      metalness: 0.86,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x18191b,
      roughness: 0.9,
      metalness: 0.05,
    });
    const silverMat = new THREE.MeshStandardMaterial({
      color: 0xcad0d8,
      roughness: 0.3,
      metalness: 0.85,
    });

    // Head tube coordinates (top-front of frame)
    const headPivotPos = new THREE.Vector3(0, 0.89, -0.42);
    const headTubeAngle = 0.42; // ~24 deg slack enduro head angle

    // --- 1. STEER PIVOT (Fork + Bars + Front Wheel) ---
    // Positive X rotation tilts -Y (fork legs) forward toward -Z (classic slack enduro rake)
    this.steerPivot.position.copy(headPivotPos);
    this.steerPivot.rotation.x = headTubeAngle;
    this.suspensionGroup.add(this.steerPivot);

    // Fork crown
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.07), blackMetal);
    crown.position.set(0, -0.05, 0);
    crown.castShadow = true;
    this.steerPivot.add(crown);

    // Kashima gold upper stanchions (2 legs)
    for (const side of [-1, 1]) {
      const stanchion = new THREE.Mesh(
        new THREE.CylinderGeometry(0.019, 0.019, 0.34, 8),
        kashimaGold
      );
      stanchion.position.set(side * 0.072, -0.22, 0);
      stanchion.castShadow = true;
      this.steerPivot.add(stanchion);
    }

    // Telescoping fork lowers + front wheel
    this.forkLowerGroup.position.set(0, 0, 0);
    this.steerPivot.add(this.forkLowerGroup);

    for (const side of [-1, 1]) {
      const lower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.023, 0.38, 8),
        blackMetal
      );
      lower.position.set(side * 0.072, -0.42, 0);
      lower.castShadow = true;
      this.forkLowerGroup.add(lower);
    }

    // Fork brace arch
    const arch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.04), this.frameMat);
    arch.position.set(0, -0.25, -0.025);
    this.forkLowerGroup.add(arch);

    // Front wheel mounted at bottom of fork lowers
    this.frontWheel.add(this.buildWheel(false));
    this.frontWheel.position.set(0, -0.59, 0);
    this.forkLowerGroup.add(this.frontWheel);

    // Stem + Wide Enduro Riser Handlebars
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.095), this.accentMat);
    stem.position.set(0, 0.095, -0.04);
    stem.castShadow = true;
    this.steerPivot.add(stem);

    const barCenter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, 0.78, 8),
      blackMetal
    );
    barCenter.rotation.z = Math.PI / 2;
    barCenter.position.set(0, 0.115, -0.075);
    barCenter.castShadow = true;
    this.steerPivot.add(barCenter);

    for (const side of [-1, 1]) {
      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.021, 0.021, 0.145, 8),
        rubberMat
      );
      grip.rotation.z = Math.PI / 2;
      grip.position.set(side * 0.34, 0.115, -0.075);
      this.steerPivot.add(grip);

      // Lock-on anodized bar end ring
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(0.023, 0.023, 0.016, 8),
        this.accentMat
      );
      ring.rotation.z = Math.PI / 2;
      ring.position.set(side * 0.27, 0.115, -0.075);
      this.steerPivot.add(ring);
    }

    // --- 2. TAILWHIP PIVOT (Main Frame + Swingarm + Rear Wheel) ---
    this.tailwhipPivot.position.copy(headPivotPos);
    this.tailwhipPivot.rotation.x = headTubeAngle;
    this.suspensionGroup.add(this.tailwhipPivot);

    // Counter-rotate inner frameGroup so frame coordinates stay cleanly in bike space
    const frameUnrot = new THREE.Group();
    frameUnrot.rotation.x = -headTubeAngle;
    this.tailwhipPivot.add(frameUnrot);

    const frameGroup = new THREE.Group();
    frameGroup.position.set(-headPivotPos.x, -headPivotPos.y, -headPivotPos.z);
    frameUnrot.add(frameGroup);

    // Key frame junctions in bike local space
    const headTop = new THREE.Vector3(0, 0.91, -0.41);
    const headBot = new THREE.Vector3(0, 0.77, -0.47);
    const bbPos = new THREE.Vector3(0, 0.33, 0.1); // bottom bracket
    const seatJunction = new THREE.Vector3(0, 0.76, 0.24);
    const saddleTop = new THREE.Vector3(0, 0.92, 0.3);
    const rearAxle = new THREE.Vector3(0, 0.355, 0.62);

    // Head tube
    frameGroup.add(createTubeBetween(headTop, headBot, 0.032, 0.032, this.frameMat, 10));
    // Beefy hydroformed down tube
    frameGroup.add(createTubeBetween(headBot, bbPos, 0.034, 0.039, this.frameMat, 8));
    // Sloped top tube
    frameGroup.add(createTubeBetween(headTop, seatJunction, 0.026, 0.028, this.frameMat, 8));
    // Seat tube
    frameGroup.add(createTubeBetween(bbPos, seatJunction, 0.027, 0.028, this.frameMat, 8));

    // Rear shock + Kashima body + linkage rocker
    const shockTop = new THREE.Vector3(0, 0.69, 0.07);
    const shockBot = new THREE.Vector3(0, 0.46, -0.05);
    frameGroup.add(createTubeBetween(shockTop, shockBot, 0.024, 0.024, blackMetal, 8));
    frameGroup.add(
      createTubeBetween(
        shockTop.clone().lerp(shockBot, 0.55),
        shockBot,
        0.017,
        0.017,
        kashimaGold,
        8
      )
    );
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.17), this.accentMat);
    rocker.position.set(0, 0.69, 0.16);
    frameGroup.add(rocker);

    // Rear chainstays & seatstays (both sides)
    for (const side of [-1, 1]) {
      const bbSide = new THREE.Vector3(side * 0.055, 0.33, 0.1);
      const seatSide = new THREE.Vector3(side * 0.045, 0.69, 0.23);
      const axleSide = new THREE.Vector3(side * 0.078, 0.355, 0.62);
      frameGroup.add(createTubeBetween(bbSide, axleSide, 0.017, 0.015, this.frameMat, 6));
      frameGroup.add(createTubeBetween(seatSide, axleSide, 0.015, 0.013, this.frameMat, 6));
    }

    // Dropper seatpost & slim MTB saddle
    frameGroup.add(createTubeBetween(seatJunction, saddleTop, 0.016, 0.016, blackMetal, 8));
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.042, 0.27), rubberMat);
    saddle.position.copy(saddleTop).add(new THREE.Vector3(0, 0.025, 0.02));
    saddle.rotation.x = 0.08;
    saddle.castShadow = true;
    frameGroup.add(saddle);

    // Bottom bracket, chainring & cranks
    this.crankPivot.position.copy(bbPos);
    frameGroup.add(this.crankPivot);

    const bbShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.12, 10),
      blackMetal
    );
    bbShell.rotation.z = Math.PI / 2;
    this.crankPivot.add(bbShell);

    const chainring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.01, 14),
      silverMat
    );
    chainring.rotation.z = Math.PI / 2;
    chainring.position.x = 0.068;
    this.crankPivot.add(chainring);

    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.18), blackMetal);
      arm.position.set(side * 0.085, 0, side * 0.075);
      this.crankPivot.add(arm);

      const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.018, 0.095), this.accentMat);
      pedal.position.set(side * 0.135, 0, side * 0.155);
      this.crankPivot.add(pedal);
    }

    // Rear wheel
    this.rearWheel.add(this.buildWheel(true));
    this.rearWheel.position.copy(rearAxle);
    frameGroup.add(this.rearWheel);
  }

  private buildRider(): void {
    const shortsMat = new THREE.MeshStandardMaterial({
      color: 0x262930,
      roughness: 0.88,
    });
    const gloveMat = new THREE.MeshStandardMaterial({
      color: 0x1e2024,
      roughness: 0.85,
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: 0x2f343c,
      roughness: 0.85,
    });
    const soleMat = new THREE.MeshStandardMaterial({
      color: 0xc2935b,
      roughness: 0.9,
    });
    const goggleLensMat = new THREE.MeshStandardMaterial({
      color: 0xf4a236,
      roughness: 0.12,
      metalness: 0.92,
    });
    const packMat = new THREE.MeshStandardMaterial({
      color: 0x2a3c35,
      roughness: 0.85,
    });

    // Rider sits/stands centered above bottom bracket
    this.riderRoot.position.set(0, 1.08, 0.18);
    this.suspensionGroup.add(this.riderRoot);

    // Hips / shorts
    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.22), shortsMat);
    hips.castShadow = true;
    this.riderRoot.add(hips);

    // Torso pivot
    this.torsoPivot.position.set(0, 0.08, 0);
    this.riderRoot.add(this.torsoPivot);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.22), this.jerseyMat);
    torso.position.set(0, 0.24, -0.02);
    torso.castShadow = true;
    torso.receiveShadow = true;
    this.torsoPivot.add(torso);

    // Stylish diagonal racing stripe on jersey back
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.08, 0.23), this.frameMat);
    stripe.position.set(0, 0.26, -0.02);
    this.torsoPivot.add(stripe);

    // Hydration trail backpack
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.12), packMat);
    pack.position.set(0, 0.26, 0.13);
    pack.castShadow = true;
    this.torsoPivot.add(pack);

    // Head + Full-Face MTB Helmet
    this.headGroup.position.set(0, 0.56, -0.05);
    this.torsoPivot.add(this.headGroup);

    const helmetShell = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.155, 1),
      this.helmetMat
    );
    helmetShell.scale.set(0.95, 1.0, 1.12);
    helmetShell.castShadow = true;
    this.headGroup.add(helmetShell);

    // Full-face chinbar
    const chinbar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.14), this.helmetMat);
    chinbar.position.set(0, -0.08, -0.11);
    chinbar.castShadow = true;
    this.headGroup.add(chinbar);

    // Helmet peak / visor
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.16), this.frameMat);
    visor.position.set(0, 0.1, -0.14);
    visor.rotation.x = 0.25;
    visor.castShadow = true;
    this.headGroup.add(visor);

    // Iridescent amber MTB goggles
    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.075, 0.07), goggleLensMat);
    goggles.position.set(0, 0.01, -0.135);
    this.headGroup.add(goggles);

    // First-person helmet camera anchor
    this.helmetCamAnchor.position.set(0, 0.06, -0.16);
    this.headGroup.add(this.helmetCamAnchor);

    // Arms
    const buildArm = (
      side: number,
      shoulderPivot: THREE.Group,
      forearmPivot: THREE.Group
    ) => {
      shoulderPivot.position.set(side * 0.21, 0.43, -0.02);
      this.torsoPivot.add(shoulderPivot);

      const upper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.048, 0.3, 7),
        this.jerseyMat
      );
      upper.position.set(0, -0.15, 0);
      upper.castShadow = true;
      shoulderPivot.add(upper);

      forearmPivot.position.set(0, -0.29, 0);
      shoulderPivot.add(forearmPivot);

      const forearm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.046, 0.038, 0.28, 7),
        this.jerseyMat
      );
      forearm.position.set(0, -0.14, 0);
      forearm.castShadow = true;
      forearmPivot.add(forearm);

      const glove = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, 0.085), gloveMat);
      glove.position.set(0, -0.28, 0);
      forearmPivot.add(glove);
    };

    buildArm(-1, this.leftArm, this.leftForearm);
    buildArm(1, this.rightArm, this.rightForearm);

    // Legs
    const buildLeg = (side: number, hipPivot: THREE.Group, shinPivot: THREE.Group) => {
      hipPivot.position.set(side * 0.13, -0.06, 0);
      this.riderRoot.add(hipPivot);

      const thigh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.076, 0.062, 0.38, 7),
        shortsMat
      );
      thigh.position.set(0, -0.18, 0);
      thigh.castShadow = true;
      hipPivot.add(thigh);

      shinPivot.position.set(0, -0.36, 0);
      hipPivot.add(shinPivot);

      const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.065, 7, 7), gloveMat);
      shinPivot.add(kneePad);

      const shin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.044, 0.36, 7),
        shortsMat
      );
      shin.position.set(0, -0.18, 0);
      shin.castShadow = true;
      shinPivot.add(shin);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.085, 0.22), shoeMat);
      shoe.position.set(0, -0.36, -0.04);
      shoe.castShadow = true;
      shinPivot.add(shoe);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.022, 0.225), soleMat);
      sole.position.set(0, -0.4, -0.04);
      shinPivot.add(sole);
    };

    buildLeg(-1, this.leftLeg, this.leftShin);
    buildLeg(1, this.rightLeg, this.rightShin);
  }

  /**
   * Drives suspension travel, wheel spin, carving body English, pump crouch,
   * and silky physics-blended mid-air freestyle tricks!
   */
  public updatePose(p: RiderPoseInput): void {
    const dt = Math.min(p.dt, 0.05);
    const blendFast = 1 - Math.exp(-12 * dt);
    const blendMed = 1 - Math.exp(-8.5 * dt);

    // 1. Wheel rotation (forward motion rolls wheels forward around -X)
    this.frontWheel.rotation.x = -p.wheelSpin;
    this.rearWheel.rotation.x = -p.wheelSpin;

    // 2. Suspension compression: frame & rider squat downward while BOTH wheels stay planted on the ground!
    const totalComp = Math.max(0, Math.min(1, p.suspensionComp + p.pumpCharge * 0.42));
    const drop = totalComp * 0.15;
    this.suspensionGroup.position.y = -drop;
    // Counter-translate fork lowers & rear wheel upward so neither tire ever clips below y = 0
    this.forkLowerGroup.position.y = drop * 1.08;
    this.rearWheel.position.y = 0.355 + drop;

    // 3. Smooth S-curve easing for active tricks (soft launch, graceful hang, soft catch)
    const t = p.trick.type;
    const tp = Math.max(0, Math.min(1, p.trick.progress));
    // Smoothstep S-curve for 360 rotations so spins accelerate & catch naturally
    const easeSpin = tp * tp * (3 - 2 * tp);
    // Soft bell curve with gentle plateau at the peak of style tricks
    const smoothBell = Math.pow(Math.sin(tp * Math.PI), 0.78);

    const barspinAngle = t === 'barspin' ? easeSpin * Math.PI * 2 : 0;
    this.steerPivot.rotation.y = p.steerAngle * 0.55 + barspinAngle;

    const tailwhipAngle = t === 'tailwhip' ? easeSpin * Math.PI * 2 : 0;
    this.tailwhipPivot.rotation.y = tailwhipAngle;

    // Smoothly blend all body & bike trick channels so transitions never look canned or abrupt
    const targetCrouch = p.pumpCharge * 0.2 + totalComp * 0.14;
    const targetAirTuck = p.grounded ? 0 : 0.14;
    this.sCrouch += (targetCrouch - this.sCrouch) * blendFast;
    this.sLean += (p.leanAngle - this.sLean) * blendMed;
    this.sWhip += (p.whipAngle - this.sWhip) * blendMed;
    this.sAirTuck += (targetAirTuck - this.sAirTuck) * blendMed;
    this.sTabletop += ((t === 'tabletop' ? smoothBell : 0) - this.sTabletop) * blendMed;
    this.sSuperman += ((t === 'superman' ? smoothBell : 0) - this.sSuperman) * blendMed;
    this.sNoHander += ((t === 'nohander' ? smoothBell : 0) - this.sNoHander) * blendMed;
    this.sBarRelease += ((t === 'barspin' ? smoothBell : 0) - this.sBarRelease) * blendFast;
    this.sTailHop += ((t === 'tailwhip' ? smoothBell : 0) - this.sTailHop) * blendMed;
    const wheelieBob = p.wheelieAngle > 0.15 ? Math.sin(p.time * 5.2) * 0.035 : 0;
    this.sWheelie += (p.wheelieAngle + wheelieBob - this.sWheelie) * blendFast;

    // Fluid bike fold (Tabletop) + Moto Whip kickout + Rear-Axle Wheelie pitch!
    const tabletopRoll = this.sTabletop * 1.12;
    const whipYaw = this.sWhip * 0.88;
    const whipRoll = -this.sWhip * 0.46;

    this.trickPivot.rotation.y = whipYaw;
    this.trickPivot.rotation.z = whipRoll + tabletopRoll;
    this.wheeliePivot.rotation.x = this.sWheelie;

    // 4. Organic rider body language (natural counterbalance, wheelie lean-back & tucked air stance)
    const crouch = this.sCrouch + this.sAirTuck * 0.55;
    const superman = this.sSuperman;
    const noHander = this.sNoHander;
    const barRelease = this.sBarRelease;
    const tailHop = this.sTailHop;
    const wheelieNorm = Math.min(1, Math.max(0, this.sWheelie / 0.62));

    this.riderRoot.position.x = -this.sLean * 0.1 + this.sWhip * 0.08;
    this.riderRoot.position.y =
      1.07 - crouch - wheelieNorm * 0.09 + tailHop * 0.19 + superman * 0.12;
    this.riderRoot.position.z =
      0.18 + crouch * 0.16 + wheelieNorm * 0.24 + superman * 0.36;

    // Subtle counter-twist on torso & head during whips/tabletops + leaned-back wheelie stance
    this.torsoPivot.rotation.x =
      -0.52 - crouch * 0.5 + wheelieNorm * 0.34 - superman * 0.46 + noHander * 0.42;
    this.torsoPivot.rotation.y = -this.sWhip * 0.28;
    this.torsoPivot.rotation.z = this.sLean * 0.16 - this.sTabletop * 0.25;
    this.headGroup.rotation.x =
      0.42 + crouch * 0.32 - wheelieNorm * 0.26 + superman * 0.3 - noHander * 0.26;
    this.headGroup.rotation.y = -this.sLean * 0.18 + this.sWhip * 0.22;

    const baseShoulderX = 0.72 + crouch * 0.32 + wheelieNorm * 0.28;
    const baseElbowX = 0.48 + crouch * 0.55 - wheelieNorm * 0.32;

    this.leftArm.rotation.set(
      baseShoulderX - noHander * 1.05 - barRelease * 0.32 + superman * 0.38,
      0,
      -0.18 - noHander * 0.95 - barRelease * 0.22
    );
    this.rightArm.rotation.set(
      baseShoulderX - noHander * 1.05 - barRelease * 0.32 + superman * 0.38,
      0,
      0.18 + noHander * 0.95 + barRelease * 0.22
    );
    this.leftForearm.rotation.set(
      baseElbowX - noHander * 0.38 - superman * 0.35,
      0,
      0
    );
    this.rightForearm.rotation.set(
      baseElbowX - noHander * 0.38 - superman * 0.35,
      0,
      0
    );

    const kneeBend = 0.48 + crouch * 1.15 + tailHop * 0.5;
    this.leftLeg.rotation.set(
      0.34 + crouch * 0.6 - superman * 1.35 + tailHop * 0.22,
      0,
      -0.06 - tailHop * 0.22
    );
    this.rightLeg.rotation.set(
      0.18 + crouch * 0.6 - superman * 1.35 + tailHop * 0.22,
      0,
      0.06 + tailHop * 0.22
    );
    this.leftShin.rotation.set(-kneeBend * (1 - superman * 0.85), 0, 0);
    this.rightShin.rotation.set(-(kneeBend - 0.12) * (1 - superman * 0.85), 0, 0);

    // Subtle idle pedal bob when riding
    if (p.grounded && p.speed > 2) {
      this.crankPivot.rotation.x = Math.sin(p.time * 4.5) * 0.12;
    }

    if (p.crashed) {
      this.riderRoot.position.y = 0.98;
      this.torsoPivot.rotation.z = 0.52;
    }
  }
}
