import * as THREE from 'three';
import { RunId, SurfaceSample } from './types';
import { BiomeStyle } from './atmosphere';
import {
  createBannerTexture,
  createTerrainDetailTexture,
  createWoodPlankTexture,
} from './textures';

export interface JumpFeature {
  name: string;
  zStart: number; // uphill edge (less negative)
  zLip: number; // launch peak (or far end of skinny log / wallride)
  zLandStart: number; // downhill landing knuckle
  zLandEnd: number; // landing runout
  height: number; // ramp height above base trail
  width: number; // half-width
  isWood?: boolean;
  isDrop?: boolean;
  isWhaleTail?: boolean; // signature Pro Crankworx double-crested elevated timber deck
  isSkinny?: boolean; // narrow cedar tree trunk spanning a sheer -24m chasm (NO guardrails!)
  mandatoryGap?: boolean; // walled stadium mandatory pit gap — zero optional bypasses!
  isWallride?: boolean; // curved 48-deg banked pro timber wallride on outer side!
  wallSide?: 1 | -1; // which side (+X right or -X left) the timber wallride banks up on
  isTrickBox?: boolean; // elevated cedar slopestyle trick pad / bonk box in middle of trail!
  lateralOffset?: number; // optional side-hit hip offset from trail center (+X / -X)
}

export interface CheckpointDef {
  name: string;
  z: number;
}

export interface ExposedZoneDef {
  name: string;
  zStart: number; // uphill entrance (less negative)
  zEnd: number; // downhill exit (more negative)
}

export interface OffroadTrailDef {
  name: string;
  specialty: string;
  zStart: number;
  zEnd: number;
  side: 1 | -1; // +1 right, -1 left
  maxOffset: number; // lateral distance from main centerline
  halfWidth: number;
  isSpeedBerm?: boolean;
}

export interface SteepChuteDef {
  name: string;
  zStart: number; // uphill entry (less negative)
  zEnd: number; // downhill exit (more negative)
  extraDrop: number; // extra vertical plunge across chute (makes it REALLY steep!)
  wallHeight: number; // impossibly tall sheer basalt walls on both sides (+38m..+46m!)
  floorHalfW: number; // chute floor half-width before sheer walls rocket skyward
}

export interface RockHazard {
  x: number;
  z: number;
  radius: number;
  height: number;
}

const BLACKWOOD_STEEP_CHUTES: SteepChuteDef[] = [];

const BLACKWOOD_OFFROAD_TRAILS: OffroadTrailDef[] = [
  { name: 'Slab Trick Line', specialty: 'Double Rock-Slab Hits', zStart: -138, zEnd: -312, side: -1, maxOffset: 26, halfWidth: 3.1 },
  { name: 'Berm & Bonk Line', specialty: 'Speed Berm + Cedar Kicker', zStart: -318, zEnd: -454, side: 1, maxOffset: 24, halfWidth: 3.1, isSpeedBerm: true },
  { name: 'Slopestyle Box Park', specialty: 'Trick Pad + Transfer', zStart: -660, zEnd: -820, side: -1, maxOffset: 27, halfWidth: 3.1 },
  { name: 'Twin Hip Transfer', specialty: 'Double Dirt Hip Combo', zStart: -836, zEnd: -996, side: 1, maxOffset: 28, halfWidth: 3.1 },
  { name: 'Wallride & Launch', specialty: 'Cedar Wallride + Popper', zStart: -1004, zEnd: -1134, side: -1, maxOffset: 25, halfWidth: 3.1 },
  { name: 'DarkFEST Secret Line', specialty: 'Step-Up + 7.2m Mega', zStart: -1355, zEnd: -1540, side: 1, maxOffset: 30, halfWidth: 3.1 },
  { name: 'Trick Spine & Rollers', specialty: 'Spine + Double Rollers + Kicker', zStart: -1560, zEnd: -1795, side: -1, maxOffset: 27, halfWidth: 3.1 },
  { name: 'Finale Freestyle Line', specialty: 'Trick Pad + 6.2m Booster', zStart: -2038, zEnd: -2238, side: 1, maxOffset: 28, halfWidth: 3.1 },
];

const BLACKWOOD_CHECKPOINTS: CheckpointDef[] = [
  { name: 'Blackwood Summit', z: 2 },
  { name: 'Hemlock Step-Down', z: -468 },
  { name: 'Darkwood Split', z: -828 },
  { name: 'Blackwood Gap Mega', z: -1148 },
  { name: 'DarkFEST Monster', z: -1348 },
  { name: 'Pump Track Split', z: -1550 },
  { name: 'Old-Growth Monster', z: -1825 },
  { name: 'Blackwood Finale', z: -2030 },
];

const REDBULL_CHECKPOINTS: CheckpointDef[] = [
  { name: 'Red Bull Drop Tower', z: 2 },
  { name: 'Joyride Wallride', z: -320 },
  { name: 'Whale Tail Arena', z: -620 },
  { name: 'Big Air Booter I', z: -955 },
  { name: 'Twin Hip Plaza', z: -1245 },
  { name: 'Hardline 11M Monster', z: -1575 },
  { name: 'Festival Drop Deck', z: -1905 },
  { name: 'Red Bull 12M Finale', z: -2185 },
];

const RED_ROCK_EXPOSED_ZONES: ExposedZoneDef[] = [
  { name: 'UPPER KNIFE-EDGE', zStart: -338, zEnd: -572 },
  { name: 'SCORPION SPINE', zStart: -975, zEnd: -1275 },
  { name: 'BADLANDS RAZOR', zStart: -1512, zEnd: -1798 },
  { name: 'FINAL RIDGE', zStart: -2090, zEnd: -2336 },
];

// Apex Slopestyle has its own distinct Pro hazards (Skinny Tree-Trunk Chasms, Mandatory Pit Gaps & Wallrides)
// instead of duplicating Red Rock's cliff zones!
const APEX_EXPOSED_ZONES: ExposedZoneDef[] = [];

// 3x longer epic ~2.5km freeride mountain descent!
export const FINISH_Z = -2480;

export const CHECKPOINTS: CheckpointDef[] = [
  { name: 'Summit Deck', z: 2 },
  { name: 'Cedar Drop', z: -230 },
  { name: 'Cork 7 Mega', z: -575 },
  { name: 'Timber Alley', z: -960 },
  { name: 'Alpine Bowl', z: -1360 },
  { name: 'Slopestyle Line', z: -1780 },
  { name: 'Joyride Finale', z: -2160 },
];

const RED_ROCK_CHECKPOINTS: CheckpointDef[] = [
  { name: 'Summit Chute', z: 2 },
  { name: 'Lily Pad Drop', z: -230 },
  { name: 'Canyon Gap I', z: -560 },
  { name: 'Scorpion Spine', z: -960 },
  { name: 'Red Mesa Plunge', z: -1360 },
  { name: 'Canyon Gap II', z: -1780 },
  { name: 'Rampage Finale', z: -2160 },
];

const APEX_CHECKPOINTS: CheckpointDef[] = [
  { name: 'Alpine Summit', z: 2 },
  { name: 'Whale Tail I', z: -280 },
  { name: 'Fallen Cedar Gorge I', z: -585 },
  { name: 'Cedar Wallride Right', z: -875 },
  { name: 'Glacier Ravine Gap', z: -1245 },
  { name: 'Fallen Cedar Gorge II', z: -1635 },
  { name: 'Cedar Wallride Left', z: -1895 },
  { name: 'Apex Mega Finale', z: -2110 },
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number): number {
  let v = 0;
  let amp = 0.55;
  let freq = 1;
  for (let i = 0; i < 3; i++) {
    v += amp * (valueNoise2D(x * freq, y * freq) * 2 - 1);
    freq *= 2.05;
    amp *= 0.48;
  }
  return v;
}

export class BikeParkCourse {
  public readonly runId: RunId;
  public readonly runName: string;
  public readonly biome: BiomeStyle;
  public readonly checkpoints: CheckpointDef[];
  public readonly exposedZones: ExposedZoneDef[];
  public readonly offroadTrails: OffroadTrailDef[];
  public readonly steepChutes: SteepChuteDef[];
  public readonly rockHazards: RockHazard[] = [];
  public readonly maxSpeedMs: number;
  public readonly gravityScale: number;
  public readonly startY: number;

  public readonly group = new THREE.Group();
  public readonly jumps: JumpFeature[];
  private readonly flagMeshes: { mesh: THREE.Mesh; phase: number; baseRotY: number }[] = [];
  private readonly woodMat: THREE.MeshStandardMaterial;
  private readonly darkWoodMat: THREE.MeshStandardMaterial;

  constructor(runId: RunId = 'pine-line') {
    this.runId = runId;
    const isDesert = runId === 'red-rock';
    const isApex = runId === 'apex-slopestyle';
    const isBlackwood = runId === 'blackwood-dh';
    const isRedBull = runId === 'redbull-airline';

    this.runName = isDesert
      ? 'Red Rock Ridge'
      : isApex
        ? 'Apex Slopestyle'
        : isBlackwood
          ? 'Blackwood DH'
          : isRedBull
            ? 'Red Bull AirLine'
            : 'Pine Line';
    this.biome = isDesert
      ? 'desert'
      : isApex
        ? 'alpine-pro'
        : isBlackwood
          ? 'blackwood'
          : isRedBull
            ? 'redbull'
            : 'pine';
    this.checkpoints = isDesert
      ? RED_ROCK_CHECKPOINTS
      : isApex
        ? APEX_CHECKPOINTS
        : isBlackwood
          ? BLACKWOOD_CHECKPOINTS
          : isRedBull
            ? REDBULL_CHECKPOINTS
            : CHECKPOINTS;
    this.exposedZones = isDesert
      ? RED_ROCK_EXPOSED_ZONES
      : isApex
        ? APEX_EXPOSED_ZONES
        : [];
    this.offroadTrails = isBlackwood ? BLACKWOOD_OFFROAD_TRAILS : [];
    this.steepChutes = isBlackwood ? BLACKWOOD_STEEP_CHUTES : [];
    // Red Bull AirLine: high-speed man-made festival stadium (~79 MPH, 10.6m-12.2m Super Big Air jumps!)
    this.maxSpeedMs = isRedBull
      ? 35.2
      : isDesert
        ? 34.0
        : isBlackwood
          ? 34.4
          : isApex
            ? 29.8
            : 28.0;
    this.gravityScale = isDesert
      ? 2.55
      : isBlackwood
        ? 2.55
        : isRedBull
          ? 2.48
          : isApex
            ? 2.35
            : 2.25;
    this.startY = isDesert
      ? 795
      : isBlackwood
        ? 740
        : isRedBull
          ? 610
          : isApex
            ? 470
            : 435;

    this.jumps = isRedBull
      ? [
          // 1. Towering man-made Red Bull Start Scaffolding Drop-In!
          { name: 'Red Bull Tower Drop', zStart: -42, zLip: -76, zLandStart: -104, zLandEnd: -138, height: 6.4, width: 5.4, isWood: true, isDrop: true },
          // 2. Sculpted Man-Made Quarter-Spine Warmup
          { name: 'Festival Quarter-Spine', zStart: -195, zLip: -222, zLandStart: -250, zLandEnd: -286, height: 5.2, width: 5.4 },
          // 3. Giant Curved Stadium Timber Wallride Right
          { name: 'Joyride Wallride Right', zStart: -355, zLip: -435, zLandStart: -437, zLandEnd: -450, height: 7.2, width: 5.6, isWood: true, isWallride: true, wallSide: 1 },
          // 4. Audi Nines Elevated Timber Bonk Box
          { name: 'Audi Nines Trick Box', zStart: -492, zLip: -536, zLandStart: -540, zLandEnd: -570, height: 3.0, width: 3.4, isWood: true, isTrickBox: true },
          // 5. Iconic Double-Crest Red Bull Whale Tail!
          { name: 'Red Bull Whale Tail', zStart: -660, zLip: -724, zLandStart: -764, zLandEnd: -808, height: 7.6, width: 5.6, isWood: true, isWhaleTail: true },
          // 6. High-Speed Dirt Step-Up Style Booter
          { name: 'Step-Up Style Booter', zStart: -846, zLip: -872, zLandStart: -904, zLandEnd: -940, height: 6.2, width: 5.4 },
          // 7. SUPER BIG AIR #1 — 10.6m Tall Launch, 58m Stadium Mega Gap!
          { name: 'Big Air Booter I', zStart: -992, zLip: -1032, zLandStart: -1090, zLandEnd: -1152, height: 10.6, width: 6.0, isWood: true },
          // 8-9. Twin Side-by-Side Festival Hip Transfers (Pick Left or Right!)
          { name: 'Left Festival Hip', zStart: -1278, zLip: -1304, zLandStart: -1332, zLandEnd: -1366, height: 5.6, width: 3.4, lateralOffset: -3.2 },
          { name: 'Right Festival Hip', zStart: -1278, zLip: -1304, zLandStart: -1332, zLandEnd: -1366, height: 5.6, width: 3.4, lateralOffset: 3.2 },
          // 10. Giant Curved Stadium Timber Wallride Left
          { name: 'Joyride Wallride Left', zStart: -1430, zLip: -1512, zLandStart: -1514, zLandEnd: -1528, height: 7.4, width: 5.6, isWood: true, isWallride: true, wallSide: -1 },
          // 11. SUPER BIG AIR #2 — 11.4m Hardline Monster, 64m Gap!
          { name: 'Hardline 11M Monster', zStart: -1615, zLip: -1658, zLandStart: -1722, zLandEnd: -1790, height: 11.4, width: 6.2, isWood: true },
          // 12. Man-Made Elevated Festival Scaffold Drop Deck
          { name: 'Festival Drop Deck', zStart: -1935, zLip: -1982, zLandStart: -2016, zLandEnd: -2058, height: 7.0, width: 5.6, isWood: true, isDrop: true },
          // 13. Mid-Bowl Festival Trick Box II
          { name: 'Festival Trick Box II', zStart: -2082, zLip: -2120, zLandStart: -2124, zLandEnd: -2152, height: 2.8, width: 3.4, isWood: true, isTrickBox: true },
          // 14. SUPER BIG AIR #3 — 12.2M RED BULL FINALE, 70m Mega Gap into the Arena!
          { name: 'Red Bull 12M Finale', zStart: -2224, zLip: -2272, zLandStart: -2342, zLandEnd: -2420, height: 12.2, width: 6.4, isWood: true },
        ]
      : isBlackwood
      ? [
          // 1. Opening steep darkwood drop
          { name: 'Blackwood Chute Drop', zStart: -48, zLip: -76, zLandStart: -98, zLandEnd: -128, height: 4.8, width: 4.8, isWood: true, isDrop: true },
          // Side Trail #1 (26m Left): 2-hit Slab Trick Line!
          { name: 'Slab Warmup Hip', zStart: -176, zLip: -190, zLandStart: -198, zLandEnd: -212, height: 3.4, width: 2.8, lateralOffset: -26 },
          { name: 'Rock-Slab Sender', zStart: -220, zLip: -238, zLandStart: -256, zLandEnd: -274, height: 5.2, width: 2.9, lateralOffset: -26 },
          // Main Line: DarkFEST Step-Up Mega
          { name: 'DarkFEST Step-Up Mega', zStart: -338, zLip: -366, zLandStart: -404, zLandEnd: -440, height: 7.8, width: 5.0, isWood: true },
          // Side Trail #2 (24m Right): Speed Berm -> Cedar Bonk Kicker!
          { name: 'Cedar Bonk Kicker', zStart: -378, zLip: -396, zLandStart: -412, zLandEnd: -428, height: 4.5, width: 2.8, isWood: true, lateralOffset: 24 },
          // Main Line: Hemlock Step-Down
          { name: 'Hemlock Step-Down', zStart: -504, zLip: -538, zLandStart: -564, zLandEnd: -598, height: 6.4, width: 5.0, isWood: true, isDrop: true },
          // Main Line: Timberline Mega
          { name: 'Timberline Mega', zStart: -690, zLip: -718, zLandStart: -758, zLandEnd: -796, height: 7.8, width: 5.0, isWood: true },
          // Side Trail #3 (27m Left): Slopestyle Box Park (Trick Pad -> Transfer Kicker!)
          { name: 'Woods Trick Pad', zStart: -692, zLip: -724, zLandStart: -728, zLandEnd: -742, height: 2.5, width: 2.5, isWood: true, isTrickBox: true, lateralOffset: -27 },
          { name: 'Woods Transfer Kicker', zStart: -748, zLip: -764, zLandStart: -778, zLandEnd: -792, height: 4.8, width: 2.8, lateralOffset: -27 },
          // Side Trail #4 (28m Right): Twin Dirt Hip Combo!
          { name: 'Darkwood Entry Hip', zStart: -868, zLip: -884, zLandStart: -896, zLandEnd: -910, height: 4.0, width: 2.8, lateralOffset: 28 },
          { name: 'Big Darkwood Hip', zStart: -916, zLip: -934, zLandStart: -950, zLandEnd: -968, height: 5.4, width: 2.9, lateralOffset: 28 },
          // Side Trail #5 (25m Left): 48-Degree Banked Cedar Wallride -> Exit Popper!
          { name: 'Blackwood Wallride', zStart: -1024, zLip: -1074, zLandStart: -1076, zLandEnd: -1082, height: 5.8, width: 5.4, isWood: true, isWallride: true, wallSide: -1, lateralOffset: -25 },
          { name: 'Wallride Exit Popper', zStart: -1082, zLip: -1094, zLandStart: -1102, zLandEnd: -1114, height: 3.8, width: 2.8, lateralOffset: -25 },
          // Main Line: Blackwood Gap Mega
          { name: 'Blackwood Gap Mega', zStart: -1180, zLip: -1210, zLandStart: -1252, zLandEnd: -1294, height: 8.4, width: 5.2, isWood: true },
          // Main Line: THE DARKFEST MONSTER — 9.2m tall, 50m CRAZY Pro Mega-Jump!
          { name: 'DarkFEST Monster', zStart: -1382, zLip: -1416, zLandStart: -1466, zLandEnd: -1516, height: 9.2, width: 5.4, isWood: true },
          // Side Trail #6 (30m Right): DarkFEST Secret Line (Step-Up -> 7.2m Secret Woods Mega!)
          { name: 'Woods Step-Up', zStart: -1386, zLip: -1402, zLandStart: -1414, zLandEnd: -1428, height: 4.6, width: 2.9, lateralOffset: 30 },
          { name: 'Secret Woods Mega', zStart: -1434, zLip: -1458, zLandStart: -1484, zLandEnd: -1508, height: 7.2, width: 3.1, isWood: true, lateralOffset: 30 },
          // Main Line: Hemlock Double Mega
          { name: 'Hemlock Double', zStart: -1625, zLip: -1652, zLandStart: -1688, zLandEnd: -1724, height: 6.4, width: 4.8, isWood: true },
          // Side Trail #7 (27m Left): Freestyle Spine + Double Trick Rollers + Exit Kicker!
          { name: 'Forest Trick Spine', zStart: -1604, zLip: -1618, zLandStart: -1626, zLandEnd: -1640, height: 3.6, width: 2.8, lateralOffset: -27 },
          { name: 'Pump Roller I', zStart: -1646, zLip: -1659, zLandStart: -1665, zLandEnd: -1678, height: 3.0, width: 2.8, lateralOffset: -27 },
          { name: 'Pump Roller II', zStart: -1684, zLip: -1697, zLandStart: -1703, zLandEnd: -1716, height: 3.4, width: 2.8, lateralOffset: -27 },
          { name: 'Roller Exit Kicker', zStart: -1722, zLip: -1738, zLandStart: -1750, zLandEnd: -1764, height: 4.6, width: 2.9, lateralOffset: -27 },
          // Main Line: Old-Growth Monster Sender
          { name: 'Old-Growth Monster', zStart: -1862, zLip: -1894, zLandStart: -1938, zLandEnd: -1982, height: 8.6, width: 5.4, isWood: true },
          // Main Line: Steep Old-Growth Step-Down Drop!
          { name: "Devil's Step-Down", zStart: -2055, zLip: -2094, zLandStart: -2132, zLandEnd: -2176, height: 7.8, width: 5.2, isWood: true, isDrop: true },
          // Side Trail #8 (28m Right): Finale Freestyle Line (Trick Pad -> 6.2m Booster Mega!)
          { name: 'Finale Trick Pad', zStart: -2074, zLip: -2106, zLandStart: -2110, zLandEnd: -2124, height: 2.4, width: 2.5, isWood: true, isTrickBox: true, lateralOffset: 28 },
          { name: 'Finale Booster Mega', zStart: -2130, zLip: -2152, zLandStart: -2176, zLandEnd: -2200, height: 6.2, width: 3.0, isWood: true, lateralOffset: 28 },
          // BLACKWOOD FINALE MEGA — 9.4m DarkFEST Final Monster Sender!
          { name: 'Blackwood Finale Mega', zStart: -2296, zLip: -2332, zLandStart: -2382, zLandEnd: -2436, height: 9.4, width: 5.8, isWood: true },
        ]
      : isApex
      ? [
          // ACT 1: Opening drop -> Playful Cedar Trick Box -> Whale Tail I
          { name: 'Summit Step-Down', zStart: -46, zLip: -74, zLandStart: -96, zLandEnd: -124, height: 4.4, width: 5.0, isWood: true, isDrop: true, mandatoryGap: true },
          { name: 'Alpine Trick Box', zStart: -188, zLip: -222, zLandStart: -226, zLandEnd: -248, height: 2.2, width: 2.7, isWood: true, isTrickBox: true },
          { name: 'Whale Tail I', zStart: -312, zLip: -368, zLandStart: -400, zLandEnd: -436, height: 5.8, width: 5.0, isWood: true, isWhaleTail: true, mandatoryGap: true },
          // ACT 2: Poppy Granite Trick Spine -> Fallen Cedar Gorge I -> Side-Hit Hip -> Cedar Wallride Right
          { name: 'Granite Trick Spine', zStart: -488, zLip: -508, zLandStart: -528, zLandEnd: -552, height: 3.5, width: 4.4 },
          { name: 'Fallen Cedar Gorge I', zStart: -620, zLip: -676, zLandStart: -678, zLandEnd: -692, height: 0.42, width: 0.72, isWood: true, isSkinny: true },
          { name: 'Right Side-Hit Hip', zStart: -754, zLip: -774, zLandStart: -796, zLandEnd: -822, height: 3.6, width: 2.8, lateralOffset: 1.7 },
          { name: 'Cedar Wallride Right', zStart: -916, zLip: -992, zLandStart: -994, zLandEnd: -1008, height: 5.5, width: 5.4, isWood: true, isWallride: true, wallSide: 1 },
          // ACT 3: Slopestyle Trick Box II -> Fast switchbacks -> Glacier Ravine Gap -> Glacier Trick Spine -> Fallen Cedar Gorge II
          { name: 'Slopestyle Trick Box', zStart: -1072, zLip: -1110, zLandStart: -1114, zLandEnd: -1140, height: 2.4, width: 2.7, isWood: true, isTrickBox: true },
          { name: 'Glacier Ravine Gap', zStart: -1290, zLip: -1322, zLandStart: -1366, zLandEnd: -1408, height: 7.4, width: 5.2, isWood: true, mandatoryGap: true },
          { name: 'Glacier Trick Spine', zStart: -1488, zLip: -1508, zLandStart: -1530, zLandEnd: -1556, height: 3.6, width: 4.4 },
          { name: 'Fallen Cedar Gorge II', zStart: -1668, zLip: -1730, zLandStart: -1732, zLandEnd: -1748, height: 0.42, width: 0.64, isWood: true, isSkinny: true },
          // ACT 4: Left Side-Hit Hip -> Cedar Wallride Left -> Whale Tail II -> Apex Mega Finale
          { name: 'Left Side-Hit Hip', zStart: -1798, zLip: -1818, zLandStart: -1838, zLandEnd: -1862, height: 3.6, width: 2.8, lateralOffset: -1.7 },
          { name: 'Cedar Wallride Left', zStart: -1932, zLip: -2010, zLandStart: -2012, zLandEnd: -2026, height: 5.6, width: 5.4, isWood: true, isWallride: true, wallSide: -1 },
          { name: 'Whale Tail II', zStart: -2148, zLip: -2204, zLandStart: -2238, zLandEnd: -2274, height: 6.2, width: 5.2, isWood: true, isWhaleTail: true, mandatoryGap: true },
          { name: 'Apex Mega Finale', zStart: -2332, zLip: -2364, zLandStart: -2406, zLandEnd: -2448, height: 8.2, width: 5.6, isWood: true, mandatoryGap: true },
        ]
      : isDesert
      ? [
          // Zone 1: Upper Rampage Chute
          { name: 'Summit Plunge', zStart: -46, zLip: -68, zLandStart: -82, zLandEnd: -102, height: 2.8, width: 5.0, isWood: true, isDrop: true },
          { name: 'Sandstone Spine', zStart: -136, zLip: -158, zLandStart: -178, zLandEnd: -202, height: 4.0, width: 5.0 },
          // Zone 2: Lily Pad Drop & Mesa
          { name: 'Lily Pad Drop', zStart: -252, zLip: -288, zLandStart: -310, zLandEnd: -338, height: 5.0, width: 5.2, isWood: true, isDrop: true },
          { name: 'Mesa Step-Down', zStart: -385, zLip: -408, zLandStart: -432, zLandEnd: -460, height: 4.5, width: 5.0 },
          // Zone 3: Canyon Gap I
          { name: 'Canyon Gap I', zStart: -592, zLip: -620, zLandStart: -658, zLandEnd: -694, height: 6.6, width: 5.4, isWood: true },
          { name: 'Rattler Kicker', zStart: -755, zLip: -778, zLandStart: -802, zLandEnd: -830, height: 4.4, width: 5.0 },
          { name: 'Scorpion Drop', zStart: -878, zLip: -912, zLandStart: -932, zLandEnd: -956, height: 4.6, width: 5.2, isWood: true, isDrop: true },
          // Zone 4: Scorpion Spine & Fast Ridge
          { name: 'Spine Transfer', zStart: -1012, zLip: -1036, zLandStart: -1060, zLandEnd: -1090, height: 4.8, width: 5.0 },
          { name: 'Ochre Sender', zStart: -1158, zLip: -1184, zLandStart: -1216, zLandEnd: -1248, height: 5.8, width: 5.2, isWood: true },
          { name: 'Red Roller', zStart: -1290, zLip: -1312, zLandStart: -1332, zLandEnd: -1356, height: 3.4, width: 5.2 },
          // Zone 5: Red Mesa Plunge
          { name: 'Mesa Bridge', zStart: -1404, zLip: -1442, zLandStart: -1466, zLandEnd: -1496, height: 5.4, width: 5.2, isWood: true, isDrop: true },
          { name: 'Badlands Hip', zStart: -1560, zLip: -1584, zLandStart: -1610, zLandEnd: -1640, height: 4.6, width: 5.0 },
          { name: 'Highwall Kicker', zStart: -1684, zLip: -1708, zLandStart: -1734, zLandEnd: -1764, height: 5.0, width: 5.2 },
          // Zone 6: Canyon Gap II
          { name: 'Canyon Gap II', zStart: -1820, zLip: -1850, zLandStart: -1890, zLandEnd: -1928, height: 7.2, width: 5.6, isWood: true },
          { name: 'Gorge Step-Up', zStart: -1992, zLip: -2016, zLandStart: -2042, zLandEnd: -2072, height: 4.8, width: 5.2 },
          // Zone 7: Rampage Finale
          { name: 'Pro Sender', zStart: -2205, zLip: -2232, zLandStart: -2266, zLandEnd: -2300, height: 6.4, width: 5.4, isWood: true },
          { name: 'Rampage Finale', zStart: -2346, zLip: -2376, zLandStart: -2414, zLandEnd: -2450, height: 7.4, width: 5.8, isWood: true },
        ]
      : [
          // Zone 1: Upper Pine Flow
          { name: 'Warmup Roller', zStart: -52, zLip: -66, zLandStart: -74, zLandEnd: -90, height: 1.8, width: 5.6 },
          { name: 'Pine Tabletop', zStart: -126, zLip: -146, zLandStart: -166, zLandEnd: -188, height: 3.3, width: 5.4 },
          // Zone 2: Cedar Drop & Step-Up
          { name: 'Cedar Drop', zStart: -258, zLip: -292, zLandStart: -310, zLandEnd: -334, height: 3.6, width: 5.6, isWood: true, isDrop: true },
          { name: 'Loam Step-Up', zStart: -386, zLip: -408, zLandStart: -430, zLandEnd: -454, height: 3.9, width: 5.4 },
          { name: 'Birch Whip', zStart: -492, zLip: -512, zLandStart: -534, zLandEnd: -558, height: 3.8, width: 5.4 },
          // Zone 3: Cork 7 Slopestyle
          { name: 'Cork 7 Mega', zStart: -608, zLip: -634, zLandStart: -666, zLandEnd: -698, height: 5.8, width: 5.6, isWood: true },
          { name: 'Spruce Table', zStart: -764, zLip: -786, zLandStart: -808, zLandEnd: -834, height: 4.1, width: 5.4 },
          { name: 'Creek Bridge', zStart: -876, zLip: -910, zLandStart: -930, zLandEnd: -954, height: 3.9, width: 5.6, isWood: true, isDrop: true },
          // Zone 4: Timber Alley
          { name: 'Timber Kicker', zStart: -1010, zLip: -1036, zLandStart: -1066, zLandEnd: -1096, height: 5.2, width: 5.6, isWood: true },
          { name: 'Moss Double', zStart: -1165, zLip: -1188, zLandStart: -1212, zLandEnd: -1238, height: 4.3, width: 5.4 },
          { name: 'Flow Roller', zStart: -1278, zLip: -1298, zLandStart: -1318, zLandEnd: -1342, height: 2.8, width: 5.6 },
          // Zone 5: Alpine Bowl
          { name: 'Ridge Drop', zStart: -1404, zLip: -1440, zLandStart: -1462, zLandEnd: -1488, height: 4.4, width: 5.6, isWood: true, isDrop: true },
          { name: 'Glacier Hip', zStart: -1556, zLip: -1580, zLandStart: -1604, zLandEnd: -1632, height: 4.4, width: 5.4 },
          { name: 'Summit Table', zStart: -1680, zLip: -1704, zLandStart: -1728, zLandEnd: -1756, height: 4.2, width: 5.4 },
          // Zone 6: Pro Slopestyle Line
          { name: 'Mega Sender', zStart: -1824, zLip: -1852, zLandStart: -1886, zLandEnd: -1920, height: 6.2, width: 5.8, isWood: true },
          { name: 'Berm Launch', zStart: -2010, zLip: -2034, zLandStart: -2058, zLandEnd: -2086, height: 4.5, width: 5.4 },
          // Zone 7: Joyride Finale
          { name: 'Whistler Step', zStart: -2206, zLip: -2232, zLandStart: -2262, zLandEnd: -2292, height: 5.4, width: 5.6, isWood: true },
          { name: 'Joyride Finale', zStart: -2346, zLip: -2374, zLandStart: -2408, zLandEnd: -2444, height: 6.4, width: 5.8, isWood: true },
        ];

    const woodTex = createWoodPlankTexture();
    woodTex.repeat.set(2, 4);
    this.woodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: isDesert
        ? 0xcfb08a
        : isBlackwood
          ? 0x998068
          : isApex
            ? 0xd9ccb8
            : 0xffffff,
      roughness: 0.86,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    this.darkWoodMat = new THREE.MeshStandardMaterial({
      color: isDesert
        ? 0x6b472b
        : isBlackwood
          ? 0x382a20
          : isApex
            ? 0x453b34
            : 0x5c3e26,
      roughness: 0.92,
      metalness: 0.04,
    });

    this.buildTerrainMesh();
    this.buildWoodFeatures();
    this.buildStartAndFinish();
    this.buildTrailFlags();
    if (isDesert) {
      this.buildDesertScenery();
    } else if (isApex) {
      this.buildApexScenery();
    } else if (isBlackwood) {
      this.buildBlackwoodScenery();
    } else if (isRedBull) {
      this.buildRedBullScenery();
    } else {
      this.buildForestAndRocks();
    }
  }

  /**
   * Evaluates smooth blend [0..1] for Blackwood DH's 3 REALLY steep, towering-wall rock chutes!
   */
  public getSteepChuteAt(z: number): {
    strength: number;
    chute: SteepChuteDef | null;
  } {
    for (const c of this.steepChutes) {
      if (z <= c.zStart + 16 && z >= c.zEnd - 16) {
        const enter = smoothstep(c.zStart + 16, c.zStart - 12, z);
        const exit = 1 - smoothstep(c.zEnd + 12, c.zEnd - 16, z);
        const strength = clamp(enter * exit, 0, 1);
        return { strength, chute: c };
      }
    }
    return { strength: 0, chute: null };
  }

  /**
   * Evaluates whether (x, z) lies on one of Blackwood DH's 8 deep-forest specialized side trails
   * (branching 24m–30m far off the main track into secluded wooded corridors and rejoining smoothly).
   */
  public getOffroadTrailOffset(z: number, lat: number): {
    onOffroad: boolean;
    dist: number;
    centerLat: number;
    blend: number;
    trail: OffroadTrailDef | null;
  } {
    for (const ot of this.offroadTrails) {
      if (z <= ot.zStart && z >= ot.zEnd) {
        const u = (ot.zStart - z) / (ot.zStart - ot.zEnd);
        // Smooth branch out to full deep-woods trick corridor across middle 60%, then smooth rejoin!
        const arch = smoothstep(0, 0.2, u) * (1 - smoothstep(0.8, 1.0, u));
        const centerLat = ot.side * (2.6 + arch * (ot.maxOffset - 2.6));
        const dist = Math.abs(lat - centerLat);
        // Wide, gentle forest slope transition (NO steep trench walls!)
        const blend = 1 - smoothstep(ot.halfWidth * 0.85, ot.halfWidth + 7.5, dist);
        if (blend > 0.01) {
          return { onOffroad: dist <= ot.halfWidth + 0.55, dist, centerLat, blend, trail: ot };
        }
      }
    }
    return { onOffroad: false, dist: 999, centerLat: 0, blend: 0, trail: null };
  }

  public getCenterX(z: number): number {
    const s = Math.max(0, -z);
    const fadeIn = smoothstep(14, 84, s);
    const fadeOut = 1 - smoothstep(2380, 2470, s);
    const env = fadeIn * fadeOut;

    if (this.runId === 'redbull-airline') {
      // Wide, rhythmic man-made Red Bull stadium sweepers for confident 60-70m Big Air approaches!
      const bend1 = Math.sin(s * 0.0082) * 20;
      const bend2 = Math.cos(s * 0.0185 + 0.4) * 8;
      return (bend1 + bend2) * env;
    }

    if (this.runId === 'blackwood-dh') {
      const bend1 = Math.sin(s * 0.012) * 28;
      const bend2 = Math.cos(s * 0.027 - 0.7) * 12;
      const bend3 = Math.sin(s * 0.054 + 0.4) * 5.0;
      // Straighten curves smoothly inside the 3 steep walled chutes for wide, crisp forward visibility!
      const chuteStraighten = this.getSteepChuteAt(z).strength;
      const rawX = (bend1 + bend2 + bend3) * env;
      return rawX * (1 - chuteStraighten * 0.55);
    }

    if (this.runId === 'apex-slopestyle') {
      // Sweeping natural alpine S-curves & berms between major features!
      const bend1 = Math.sin(s * 0.0105) * 26;
      const bend2 = Math.cos(s * 0.023 + 0.6) * 11;
      const bend3 = Math.sin(s * 0.044 - 0.5) * 4.5;
      return (bend1 + bend2 + bend3) * env;
    }

    if (this.runId === 'red-rock') {
      const bend1 = Math.sin(s * 0.011) * 32;
      const bend2 = Math.cos(s * 0.025 + 0.5) * 14;
      const bend3 = Math.sin(s * 0.048 - 0.8) * 6.5;
      return (bend1 + bend2 + bend3) * env;
    }

    const bend1 = Math.sin(s * 0.0095) * 28;
    const bend2 = Math.sin(s * 0.022 - 1.1) * 12;
    const bend3 = Math.cos(s * 0.041 + 0.6) * 5.5;
    return (bend1 + bend2 + bend3) * env;
  }

  public getCenterDXDZ(z: number): number {
    const eps = 0.25;
    return (this.getCenterX(z + eps) - this.getCenterX(z - eps)) / (2 * eps);
  }

  public getCenterCurvature(z: number): number {
    const eps = 0.6;
    return (
      (this.getCenterX(z + eps) - 2 * this.getCenterX(z) + this.getCenterX(z - eps)) /
      (eps * eps)
    );
  }

  public getBaseTrailY(z: number): number {
    const s = clamp(-z, -25, 2560);
    // Flat summit start platform for z >= 0 so the wooden start deck sits 100% flush!
    if (s <= 0) return this.startY;

    if (this.runId === 'redbull-airline') {
      // Smooth, high-speed ~22.6% man-made alpine festival stadium descent (~560m vertical drop!)
      const mainDrop = s * 0.226;
      const waves = Math.sin(s * 0.012) * 3.4 * smoothstep(0, 75, s);
      const finishFlat = smoothstep(2445, 2525, s);
      const endBaseY = this.startY - 2480 * 0.226;
      const flatY = endBaseY - (s - 2480) * 0.035;
      const slopedY = this.startY - mainDrop + waves;
      return slopedY * (1 - finishFlat) + flatY * finishFlat;
    }

    if (this.runId === 'blackwood-dh') {
      // Steep, fast ~28.2% Pacific Northwest forest DH descent (~700m vertical drop!)
      const mainDrop = s * 0.282;
      const chutes = Math.sin(s * 0.017) * 5.6 * smoothstep(0, 75, s);
      const finishFlat = smoothstep(2445, 2525, s);
      const endBaseY = this.startY - 2480 * 0.282;
      const flatY = endBaseY - (s - 2480) * 0.04;
      const slopedY = this.startY - mainDrop + chutes;
      return slopedY * (1 - finishFlat) + flatY * finishFlat;
    }

    if (this.runId === 'apex-slopestyle') {
      // Controlled, precision Crankworx slopestyle stadium grade (~17.8% — totally different rhythm from Red Rock!)
      const mainDrop = s * 0.178;
      const rollers = Math.sin(s * 0.013) * 2.8 * smoothstep(0, 80, s);
      const finishFlat = smoothstep(2445, 2525, s);
      const endBaseY = this.startY - 2480 * 0.178;
      const flatY = endBaseY - (s - 2480) * 0.04;
      const slopedY = this.startY - mainDrop + rollers;
      return slopedY * (1 - finishFlat) + flatY * finishFlat;
    }

    if (this.runId === 'red-rock') {
      // Steep ~31% Red Bull Rampage plunge over 2.5km (~775m vertical drop!)
      const mainDrop = s * 0.308;
      const chutes = Math.sin(s * 0.014) * 7.5 * smoothstep(0, 80, s);
      const finishFlat = smoothstep(2445, 2525, s);
      const endBaseY = this.startY - 2480 * 0.308;
      const flatY = endBaseY - (s - 2480) * 0.04;
      const slopedY = this.startY - mainDrop + chutes;
      return slopedY * (1 - finishFlat) + flatY * finishFlat;
    }

    // Smooth ~16.6% Whistler downhill flow (~412m vertical drop!)
    const mainDrop = s * 0.166;
    const wave = Math.sin(s * 0.012) * 3.5 * smoothstep(0, 80, s);
    const finishFlat = smoothstep(2445, 2525, s);
    const endBaseY = this.startY - 2480 * 0.166;
    const flatY = endBaseY - (s - 2480) * 0.035;
    const slopedY = this.startY - mainDrop + wave;
    return slopedY * (1 - finishFlat) + flatY * finishFlat;
  }

  public getTrailHalfWidth(z: number): number {
    const s = -z;
    if (this.runId === 'redbull-airline') {
      if (s < 20) return 6.4;
      if (s > 2425) return 12.5;
      return 5.5 + Math.sin(s * 0.019) * 0.45;
    }
    if (this.runId === 'blackwood-dh') {
      if (s < 18) return 5.6;
      if (s > 2430) return 10.5;
      return 3.9 + Math.sin(s * 0.029) * 0.45;
    }
    if (this.runId === 'apex-slopestyle') {
      if (s < 18) return 5.8;
      if (s > 2430) return 11.0;
      return 4.5 + Math.sin(s * 0.023) * 0.45;
    }
    if (this.runId === 'red-rock') {
      if (s < 18) return 5.8;
      if (s > 2430) return 10.5;
      return 4.4 + Math.sin(s * 0.025) * 0.5;
    }
    if (s < 18) return 6.2;
    if (s > 2430) return 10.5;
    return 5.6 + Math.sin(s * 0.021) * 0.55;
  }

  private evalJumpOffset(
    z: number,
    lat: number,
    includeWoodDeck = true
  ): {
    offset: number;
    onWood: boolean;
    onLip: boolean;
    onSkinnyLog: boolean;
    fellIntoChasm: boolean;
    onWallride: boolean;
  } {
    let bestOffset = 0;
    let onWood = false;
    let onLip = false;
    let onSkinnyLog = false;
    let fellIntoChasm = false;
    let onWallride = false;
    const isDesert = this.runId === 'red-rock';
    const isApex = this.runId === 'apex-slopestyle';
    const isBlackwood = this.runId === 'blackwood-dh';
    const isRedBull = this.runId === 'redbull-airline';

    for (const j of this.jumps) {
      if (z > j.zStart + 2 || z < j.zLandEnd - 2) continue;

      const absLat = Math.abs(lat);

      // --- 1. REALISTIC FALLEN OLD-GROWTH CEDAR TRUNK OVER NATURAL ROCKY RAVINE! ---
      if (j.isSkinny) {
        if (z <= j.zStart + 5 && z >= j.zLip - 5) {
          const u = clamp((j.zStart - z) / (j.zStart - j.zLip), 0, 1);
          // Natural craggy V-shaped granite ravine carved unevenly across the mountainside!
          const vWall = Math.sin(smoothstep(0, 0.22, u) * Math.PI * 0.5) *
            Math.sin(smoothstep(1, 0.78, u) * Math.PI * 0.5);
          const cragLedges =
            fbm((lat + 10) * 0.09, z * 0.09) * 3.8 +
            Math.sin(lat * 0.28 + z * 0.14) * 1.1;
          // Realistic compact creek ravine on Blackwood (-7.5m) vs deep alpine gorge on Apex (-22.5m)
          const baseDepth = isBlackwood ? 7.5 : 22.5;
          const extraOut = isBlackwood ? 2.5 : 10.0;
          const gorgeDepth =
            -(baseDepth + Math.min(extraOut, absLat * 0.25)) * Math.pow(vWall, 0.85) +
            cragLedges * (isBlackwood ? 0.45 : 1.0) * vWall;

          if (includeWoodDeck && z <= j.zStart && z >= j.zLip && absLat <= j.width + 0.08) {
            const endBlend = smoothstep(0, 0.08, u) * (1 - smoothstep(0.92, 1.0, u));
            bestOffset = j.height * endBlend;
            onWood = true;
            onSkinnyLog = u > 0.06 && u < 0.94;
            fellIntoChasm = false;
            return { offset: bestOffset, onWood, onLip, onSkinnyLog, fellIntoChasm, onWallride };
          } else {
            bestOffset = gorgeDepth;
            if (u > 0.09 && u < 0.91 && absLat > j.width + 0.25) {
              fellIntoChasm = true;
            }
            return { offset: bestOffset, onWood: false, onLip: false, onSkinnyLog: false, fellIntoChasm, onWallride };
          }
        }
        continue;
      }

      // --- 2. CURVED 48-DEGREE BANKED PRO TIMBER WALLRIDE (supports lateralOffset!) ---
      if (j.isWallride) {
        if (z <= j.zStart && z >= j.zLip) {
          const u = (j.zStart - z) / (j.zStart - j.zLip);
          const env = smoothstep(0, 0.18, u) * (1 - smoothstep(0.82, 1.0, u));
          const side = j.wallSide ?? 1;
          const localWallLat = lat - (j.lateralOffset ?? 0);
          const sideCoord = localWallLat * side; // positive toward the banked timber wall
          if (includeWoodDeck && sideCoord > 0.6 && sideCoord < 7.2 && env > 0.02) {
            const wT = clamp((sideCoord - 0.6) / 6.0, 0, 1);
            const wallH = Math.pow(wT, 1.65) * j.height * env;
            if (wallH > bestOffset) {
              bestOffset = wallH;
              onWood = wT > 0.12;
              onWallride = wT > 0.22;
            }
          }
        }
        continue;
      }

      // --- 3. PRO SLOPESTYLE CEDAR TRICK BOX / STEP-ON-STEP-OFF PAD! ---
      if (j.isTrickBox) {
        const localLat = lat - (j.lateralOffset ?? 0);
        const absLocal = Math.abs(localLat);
        if (z <= j.zStart && z >= j.zLandEnd && absLocal <= j.width + 1.4) {
          const sideT = 1 - smoothstep(j.width * 0.88, j.width + 1.3, absLocal);
          if (includeWoodDeck && z <= j.zStart && z >= j.zLip && absLocal <= j.width * 1.02) {
            const u = (j.zStart - z) / (j.zStart - j.zLip); // 0 -> 1
            // Smooth roll-up onto flat elevated cedar trick deck, finishing with a poppy kicker lip!
            const rampUp = smoothstep(0, 0.28, u) * j.height * 0.85;
            const endKick = Math.pow(clamp((u - 0.72) / 0.28, 0, 1), 1.5) * j.height * 0.45;
            const boxH = rampUp + endKick;
            if (boxH > bestOffset) {
              bestOffset = boxH;
              onWood = true;
              onLip = u > 0.8;
            }
          } else if (z < j.zLip && z >= j.zLandEnd) {
            // Smooth dirt landing ramp right past the trick box
            const u = (j.zLip - z) / (j.zLip - j.zLandEnd);
            const landH = (1 - smoothstep(0, 1, u)) * j.height * 0.55 * sideT;
            if (landH > bestOffset) bestOffset = landH;
          }
        }
        continue;
      }

      const localLat = lat - (j.lateralOffset ?? 0);
      const absLocalLat = Math.abs(localLat);
      const sideBlend = 1 - smoothstep(j.width * 0.85, j.width + 2.4, absLocalLat);
      if (sideBlend <= 0.001 && !j.mandatoryGap) continue;

      let profile = 0;
      let woodFlag = false;
      let lipFlag = false;

      if (j.isWood) {
        const landPeak =
          j.height * (isRedBull ? 0.68 : isDesert ? 0.58 : isApex ? 0.64 : 0.64);
        const frontRampLen = j.mandatoryGap ? 4.8 : isRedBull ? 7.5 : 6.0;

        if (z <= j.zLip && z > j.zLandStart + frontRampLen) {
          const gapSpan = Math.max(1, j.zLip - (j.zLandStart + frontRampLen));
          const u = clamp((j.zLip - z) / gapSpan, 0, 1);
          // Natural wooded hollow / sculpted festival gap
          const dipDepth = j.mandatoryGap
            ? 15.5
            : isRedBull
              ? j.isDrop
                ? 2.8
                : 3.4
              : isBlackwood
                ? j.isDrop
                  ? 3.8
                  : 4.2
                : isDesert
                  ? j.isDrop
                    ? 4.8
                    : 6.4
                  : j.isDrop
                    ? 2.2
                    : 1.2;
          profile = -Math.sin(u * Math.PI) * dipDepth;
          if (j.mandatoryGap && u > 0.12 && u < 0.88) {
            fellIntoChasm = true;
          }
        } else if (z <= j.zLandStart + frontRampLen && z > j.zLandStart) {
          const u = (j.zLandStart + frontRampLen - z) / frontRampLen;
          profile = smoothstep(0, 1, u) * landPeak;
        } else if (z <= j.zLandStart && z >= j.zLandEnd) {
          const u = (j.zLandStart - z) / (j.zLandStart - j.zLandEnd);
          profile = (1 - smoothstep(0, 1, u)) * landPeak;
        }

        if (includeWoodDeck && z <= j.zStart && z >= j.zLip && absLocalLat <= j.width * 1.02) {
          const u = (j.zStart - z) / (j.zStart - j.zLip);
          let deckH: number;
          if (j.isWhaleTail) {
            const rise = smoothstep(0, 0.36, u) * j.height * 0.72;
            const tailKick = Math.pow(clamp((u - 0.55) / 0.45, 0, 1), 1.6) * j.height * 0.34;
            const saddle = -Math.sin(clamp((u - 0.32) / 0.32, 0, 1) * Math.PI) * 0.42;
            deckH = rise + tailKick + saddle;
          } else if (j.isDrop) {
            deckH = smoothstep(0, 0.7, u) * j.height;
          } else {
            deckH = Math.pow(u, 1.48) * j.height;
          }
          if (deckH >= profile) {
            profile = deckH;
            woodFlag = true;
            lipFlag = !j.isDrop && u > 0.78;
            fellIntoChasm = false;
          }
        }
      } else {
        const deckHeight = j.height * 0.84;
        const lipRollLen = 2.6;

        if (z <= j.zStart && z >= j.zLip) {
          const u = (j.zStart - z) / (j.zStart - j.zLip);
          profile = Math.pow(u, 1.48) * j.height;
          lipFlag = u > 0.76 && absLocalLat < j.width * 0.95;
        } else if (z < j.zLip && z >= j.zLip - lipRollLen) {
          const u = (j.zLip - z) / lipRollLen;
          profile = j.height + (deckHeight - j.height) * smoothstep(0, 1, u);
        } else if (z < j.zLip - lipRollLen && z > j.zLandStart) {
          profile = deckHeight;
        } else if (z <= j.zLandStart && z >= j.zLandEnd) {
          const u = (j.zLandStart - z) / (j.zLandStart - j.zLandEnd);
          profile = (1 - smoothstep(0, 1, u)) * deckHeight;
        }
      }

      const eff = profile * (woodFlag || j.mandatoryGap ? 1 : sideBlend);
      if (Math.abs(eff) > Math.abs(bestOffset)) {
        bestOffset = eff;
        onWood = woodFlag;
        onLip = lipFlag;
      }
    }

    return { offset: bestOffset, onWood, onLip, onSkinnyLog, fellIntoChasm, onWallride };
  }

  /**
   * Returns smooth exposure factor [0..1] and active zone name for
   * Red Rock Ridge's 4 marked Exposed Knife-Edge cliff zones!
   */
  public getExposureAt(z: number): { exposure: number; zoneName: string | null } {
    for (const ez of this.exposedZones) {
      if (z <= ez.zStart + 18 && z >= ez.zEnd - 18) {
        const enter = smoothstep(ez.zStart + 18, ez.zStart - 8, z);
        const exit = 1 - smoothstep(ez.zEnd + 8, ez.zEnd - 18, z);
        const exp = clamp(enter * exit, 0, 1);
        return { exposure: exp, zoneName: exp > 0.35 ? ez.name : null };
      }
    }
    return { exposure: 0, zoneName: null };
  }

  public getHeightAt(
    x: number,
    z: number,
    includeWoodDeck = true
  ): {
    height: number;
    onTrail: boolean;
    onWood: boolean;
    onLip: boolean;
    trailDist: number;
    bankAngle: number;
    exposure: number;
    onWarningShoulder: boolean;
    offCliffEdge: boolean;
    onSkinnyLog: boolean;
    fellIntoChasm: boolean;
    onWallride: boolean;
    inStreamWater: boolean;
    onOffroadTrail: boolean;
  } {
    const cx = this.getCenterX(z);
    const lat = x - cx;
    const absLat = Math.abs(lat);
    const halfW = this.getTrailHalfWidth(z);
    const baseY = this.getBaseTrailY(z);
    const isDesert = this.runId === 'red-rock';
    const isApex = this.runId === 'apex-slopestyle';
    const isBlackwood = this.runId === 'blackwood-dh';
    const isRedBull = this.runId === 'redbull-airline';
    const { exposure } = this.getExposureAt(z);
    const offroad = isBlackwood
      ? this.getOffroadTrailOffset(z, lat)
      : { onOffroad: false, dist: 999, centerLat: 0, blend: 0, trail: null };
    const steepChute = isBlackwood
      ? this.getSteepChuteAt(z)
      : { strength: 0, chute: null };

    const effHalfW = halfW - exposure * 0.45;
    const warningOuter = effHalfW + 2.2;

    const curv = this.getCenterCurvature(z);
    const bankStrength = clamp(curv * 340, -1, 1);
    const trailMask = 1 - smoothstep(effHalfW * 0.75, effHalfW + 2.6, absLat);
    const outerSide = -Math.sign(bankStrength) * lat;
    const bermLift =
      outerSide > 0
        ? Math.pow(clamp(outerSide / (effHalfW + 1.1), 0, 1.35), 1.85) *
          Math.abs(bankStrength) *
          (isDesert || isApex || isBlackwood ? 2.9 * (1 - exposure * 0.55) : 3.4) *
          (1 - smoothstep(effHalfW + 0.4, effHalfW + 4.8, absLat))
        : 0;
    const bankAngle = -bankStrength * (isDesert || isApex || isBlackwood ? 0.32 : 0.34) * trailMask;

    const rutPos = Math.abs(absLat - 0.8);
    const rutDip = -Math.exp(-rutPos * rutPos * 4.2) * 0.08 * trailMask;

    const jump = this.evalJumpOffset(z, lat, includeWoodDeck);

    const pastEdge = Math.max(0, absLat - effHalfW - 0.35);
    const offTrailBlend = smoothstep(effHalfW + 0.2, effHalfW + 12.0, absLat);

    let offTrailRelief = 0;
    let inStreamWater = false;

    if (isRedBull) {
      // Wide sunlit man-made alpine amphitheater bowl flanks!
      const catchBank = Math.pow(pastEdge, 1.18) * 0.16;
      const meadowNoise =
        (fbm(x * 0.022, z * 0.022) * 4.5 + fbm(x * 0.065, z * 0.065) * 0.85) *
        smoothstep(effHalfW + 7.5, effHalfW + 30.0, absLat);
      offTrailRelief = catchBank + meadowNoise;
    } else if (isBlackwood) {
      // Gentle rolling forest hillsides (NO steep trench walls around the 8 deep-woods trick trails!)
      const catchBank = Math.pow(pastEdge, 1.06) * 0.085;
      const rootNoise =
        (fbm(x * 0.032, z * 0.032) * 3.8 + fbm(x * 0.09, z * 0.09) * 0.85) *
        smoothstep(effHalfW + 5.0, effHalfW + 26.0, absLat);
      let normalRelief = (catchBank + rootNoise) * (1 - offroad.blend);

      // Specialized Berm & Bonk Line (Side Trail #2): smooth sweeping outer speed berm!
      if (offroad.trail?.isSpeedBerm && offroad.blend > 0.02 && z > -382) {
        const outerBermDist = (lat - offroad.centerLat) * offroad.trail.side;
        if (outerBermDist > -0.4) {
          const bT = clamp((outerBermDist + 0.4) / 3.2, 0, 1);
          normalRelief += Math.pow(bT, 1.5) * 1.9 * offroad.blend;
        }
      }

      // 3 Steep Rock Gorges with wide, naturally slanted (~38-deg) rocky canyon walls rising +34m..+42m!
      if (steepChute.strength > 0.001 && steepChute.chute) {
        const c = steepChute.chute;
        const pastChuteFloor = Math.max(0, absLat - c.floorHalfW);
        const slantedWall =
          Math.min(c.wallHeight, Math.pow(pastChuteFloor, 1.08) * 0.78) +
          fbm(x * 0.055, z * 0.055) * 2.4 * smoothstep(2.0, 14.0, pastChuteFloor);
        offTrailRelief =
          normalRelief * (1 - steepChute.strength) + slantedWall * steepChute.strength;
      } else {
        offTrailRelief = normalRelief;
      }
    } else if (isDesert || isApex) {
      const catchBank = Math.pow(pastEdge, 1.36) * (isApex ? 0.3 : 0.34);
      const stepDetail = Math.sin(pastEdge * 0.26) * 0.75 * offTrailBlend;
      const cragNoise =
        (fbm(x * 0.03, z * 0.03) * 6.5 + fbm(x * 0.085, z * 0.085) * 1.4) *
        smoothstep(effHalfW + 6.0, effHalfW + 28.0, absLat);
      const chuteRelief = catchBank + stepDetail + cragNoise;

      if (exposure > 0.001) {
        let cliffRelief = 0;
        if (absLat <= warningOuter) {
          const wT = smoothstep(effHalfW, warningOuter, absLat);
          cliffRelief = -wT * 0.28;
        } else {
          const pastRim = absLat - warningOuter;
          const sheerPlunge = -Math.min(38, Math.pow(pastRim, 1.42) * 2.15 + 0.28);
          const farWall = Math.pow(Math.max(0, absLat - 42), 1.42) * 0.85;
          const gorgeNoise =
            fbm(x * 0.035, z * 0.035) * 5.2 * smoothstep(0, 8, pastRim);
          cliffRelief = sheerPlunge + farWall + gorgeNoise;
        }
        offTrailRelief = chuteRelief * (1 - exposure) + cliffRelief * exposure;
      } else {
        offTrailRelief = chuteRelief;
      }
    } else {
      const catchBank = Math.pow(pastEdge, 1.3) * 0.26;
      const hillNoise =
        (fbm(x * 0.026, z * 0.026) * 6.8 + fbm(x * 0.075, z * 0.075) * 1.3) *
        smoothstep(effHalfW + 5.0, effHalfW + 24.0, absLat);
      offTrailRelief = catchBank + hillNoise;
    }

    const height = jump.onWood
      ? baseY + jump.offset
      : baseY +
        (jump.fellIntoChasm ? 0 : bermLift + rutDip) +
        jump.offset +
        (jump.fellIntoChasm ? 0 : offTrailRelief);

    const onWarningShoulder =
      !jump.onWood && exposure > 0.45 && absLat > effHalfW - 0.1 && absLat <= warningOuter + 0.15;
    const offCliffEdge =
      !jump.onWood && exposure > 0.5 && absLat > warningOuter + 0.35;

    return {
      height,
      onTrail: absLat <= effHalfW + 0.6 || jump.onWood || offroad.onOffroad,
      onWood: jump.onWood,
      onLip: jump.onLip,
      trailDist: absLat,
      bankAngle: jump.onWood ? 0 : bankAngle,
      exposure,
      onWarningShoulder,
      offCliffEdge,
      onSkinnyLog: jump.onSkinnyLog,
      fellIntoChasm: jump.fellIntoChasm,
      onWallride: jump.onWallride,
      inStreamWater,
      onOffroadTrail: offroad.onOffroad,
    };
  }

  public checkRockGardenHit(x: number, z: number, y: number): RockHazard | null {
    if (this.rockHazards.length === 0) return null;
    for (const r of this.rockHazards) {
      if (Math.abs(z - r.z) > r.radius + 0.6) continue;
      const dx = x - r.x;
      const dz = z - r.z;
      if (dx * dx + dz * dz < (r.radius + 0.35) * (r.radius + 0.35)) {
        const groundY = this.getHeightAt(r.x, r.z, false).height;
        if (y < groundY + r.height + 0.25) {
          return r;
        }
      }
    }
    return null;
  }

  public getActiveProFeatureAlert(z: number): string | null {
    if (
      this.runId !== 'apex-slopestyle' &&
      this.runId !== 'blackwood-dh' &&
      this.runId !== 'redbull-airline'
    ) {
      return null;
    }
    if (this.runId === 'redbull-airline') {
      if (z <= -1245 && z >= -1305) {
        return 'TWIN FESTIVAL HIPS · PICK LEFT OR RIGHT';
      }
      for (const j of this.jumps) {
        if (z <= j.zStart + 40 && z >= j.zLip - 4) {
          if (j.height >= 10.0) return `${j.name.toUpperCase()} · ${j.height.toFixed(1)}M SUPER BIG AIR`;
          if (j.isWhaleTail) return `${j.name.toUpperCase()} · FESTIVAL WHALE TAIL`;
          if (j.isWallride) return `${j.name.toUpperCase()} · STADIUM WALLRIDE`;
          if (j.isTrickBox) return `${j.name.toUpperCase()} · TRICK BONK BOX`;
          if (j.isDrop) return `${j.name.toUpperCase()} · TOWER DROP-IN`;
        }
      }
      return null;
    }
    if (this.runId === 'blackwood-dh') {
      // Announce the 3 REALLY steep, towering-wall rock chutes ahead & during descent!
      for (const c of this.steepChutes) {
        if (z <= c.zStart + 36 && z >= c.zEnd + 18) {
          return `${c.name} · STEEP WALLED ROCK CHUTE`;
        }
      }
      // Announce each of the 8 specialized side trails right at its fork!
      for (const ot of this.offroadTrails) {
        if (z <= ot.zStart + 26 && z >= ot.zStart - 34) {
          const dir = ot.side < 0 ? 'LEFT ALT' : 'RIGHT ALT';
          return `${dir}: ${ot.name.toUpperCase()} · ${ot.specialty.toUpperCase()}`;
        }
      }
    }
    for (const j of this.jumps) {
      if (z <= j.zStart + 34 && z >= j.zLip - 4) {
        if (j.isSkinny) return `${j.name.toUpperCase()} · BALANCE ACROSS LOG`;
        if (j.isWallride) return `${j.name.toUpperCase()} · CARVE HIGH ON WALL`;
        if (j.isTrickBox) return `${j.name.toUpperCase()} · TRICK PAD`;
        if (j.isWhaleTail) return `${j.name.toUpperCase()} · CLEAR THE GORGE`;
        if (j.mandatoryGap) return `${j.name.toUpperCase()} · MANDATORY GORGE GAP`;
      }
    }
    return null;
  }

  public getMandatoryCorridorHalfWidth(_z: number): number | null {
    // Natural rocky ravines span the entire corridor width — no artificial fence clamping needed!
    return null;
  }

  public getActiveWoodFeature(z: number, lat?: number): JumpFeature | null {
    let best: JumpFeature | null = null;
    let bestDist = Infinity;
    for (const j of this.jumps) {
      if (j.isWood && z <= j.zStart && z >= j.zLip) {
        const d = lat === undefined ? Math.abs(j.lateralOffset ?? 0) : Math.abs(lat - (j.lateralOffset ?? 0));
        if (d < bestDist) {
          bestDist = d;
          best = j;
        }
      }
    }
    return best;
  }

  public sampleSurface(x: number, z: number): SurfaceSample {
    const eps = 0.32;
    const c = this.getHeightAt(x, z);
    const hx = this.getHeightAt(x + eps, z, c.onWood).height;
    const hz = this.getHeightAt(x, z + eps, c.onWood).height;

    const dxSlope = c.onSkinnyLog ? 0 : clamp((c.height - hx) / eps, -1.1, 1.1);
    const dzSlope = clamp((c.height - hz) / eps, -0.85, 0.85);
    const normal = new THREE.Vector3(dxSlope, 1, dzSlope).normalize();

    const dxdz = this.getCenterDXDZ(z);
    const baseSlopeY =
      this.runId === 'red-rock'
        ? -0.31
        : this.runId === 'blackwood-dh'
          ? -0.282
          : this.runId === 'redbull-airline'
            ? -0.226
            : this.runId === 'apex-slopestyle'
              ? -0.178
              : -0.166;
    const trailTangent = new THREE.Vector3(-dxdz, baseSlopeY, -1).normalize();
    const trailRight = new THREE.Vector3(1, 0, -dxdz).normalize();
    const trailT = clamp(-z / Math.abs(FINISH_Z), 0, 1);

    return {
      height: c.height,
      normal,
      onTrail: c.onTrail,
      onWood: c.onWood,
      onLip: c.onLip,
      trailDist: c.trailDist,
      trailT,
      trailTangent,
      trailRight,
      bankAngle: c.bankAngle,
      exposure: c.exposure,
      onWarningShoulder: c.onWarningShoulder,
      offCliffEdge: c.offCliffEdge,
      onSkinnyLog: c.onSkinnyLog,
      fellIntoChasm: c.fellIntoChasm,
      onWallride: c.onWallride,
      inStreamWater: c.inStreamWater,
      onOffroadTrail: c.onOffroadTrail,
    };
  }

  private buildTerrainMesh(): void {
    const zMin = -2540;
    const zMax = 28;
    const segZ = 1600; // ~1.6m Z resolution across full 2.5km descent
    const segX = this.runId === 'blackwood-dh' ? 78 : 62; // higher lateral detail for 25-30m deep-forest side trails!
    const halfSpan = 88;
    const isDesert = this.runId === 'red-rock';
    const isApex = this.runId === 'apex-slopestyle';
    const isBlackwood = this.runId === 'blackwood-dh';
    const isRedBull = this.runId === 'redbull-airline';

    const vertCount = (segZ + 1) * (segX + 1);
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);

    const latOffsets: number[] = [];
    for (let ix = 0; ix <= segX; ix++) {
      const u = (ix / segX) * 2 - 1;
      const shaped = isBlackwood
        ? Math.sign(u) * (Math.abs(u) * 0.42 + Math.pow(Math.abs(u), 1.95) * 0.58)
        : Math.sign(u) * (Math.abs(u) * 0.27 + Math.pow(Math.abs(u), 2.1) * 0.73);
      latOffsets.push(shaped * halfSpan);
    }

    const colDirt = new THREE.Color(0x966742);
    const colRut = new THREE.Color(0x6b4528);
    const colShoulder = new THREE.Color(0xb08a62);
    const colLip = new THREE.Color(0xe6cba0);
    const colMossA = new THREE.Color(0x3f5b34);
    const colMossB = new THREE.Color(0x556c3b);
    const colNeedles = new THREE.Color(0x5d4f33);
    const colRock = new THREE.Color(0x6c7278);

    const colRedTrail = new THREE.Color(0xd18a58);
    const colRedRut = new THREE.Color(0x8c4223);
    const colRedEdge = new THREE.Color(0xe3ad7b);
    const colRedLip = new THREE.Color(0xf6ead6);
    const colStrataA = new THREE.Color(0xb84e2c);
    const colStrataB = new THREE.Color(0x8e361d);
    const colStrataC = new THREE.Color(0xd6854d);
    const colCanyonShade = new THREE.Color(0x6b2c1a);

    // High-alpine Apex Slopestyle palette (packed Crankworx clay + glacier slate + snow ledges!)
    const colApexTrail = new THREE.Color(0xb08358);
    const colApexRut = new THREE.Color(0x734d2e);
    const colApexLip = new THREE.Color(0xf6f7f9);
    const colGraniteA = new THREE.Color(0x55606b);
    const colGraniteB = new THREE.Color(0x737e88);
    const colAlpineSnow = new THREE.Color(0xe5edf2);
    const colAlpineTundra = new THREE.Color(0x526149);

    // Moody PNW Blackwood DH palette (dark wet espresso loam, towering basalt canyon cliffs, rich moss!)
    const colDarkLoam = new THREE.Color(0x5a3e2b);
    const colDarkRut = new THREE.Color(0x3a2518);
    const colDarkOffroad = new THREE.Color(0x825d3d);
    const colDarkMossA = new THREE.Color(0x213924);
    const colDarkMossB = new THREE.Color(0x2e4c2b);
    const colWetBasalt = new THREE.Color(0x2f353c);
    const colBasaltVein = new THREE.Color(0x525b63);

    // Sun-drenched man-made Red Bull AirLine stadium dirt + manicured alpine meadow palette!
    const colRbDirt = new THREE.Color(0xc49562);
    const colRbRut = new THREE.Color(0x91663c);
    const colRbEdge = new THREE.Color(0xdbc096);
    const colRbLip = new THREE.Color(0xfaf8f2);
    const colRbMeadowA = new THREE.Color(0x4a7538);
    const colRbMeadowB = new THREE.Color(0x638c45);
    const colRbShale = new THREE.Color(0x7c858c);

    const tmpColor = new THREE.Color();

    let vIdx = 0;
    for (let iz = 0; iz <= segZ; iz++) {
      const tz = iz / segZ;
      const z = zMax + (zMin - zMax) * tz;
      const cx = this.getCenterX(z);
      const halfW = this.getTrailHalfWidth(z);

      for (let ix = 0; ix <= segX; ix++) {
        const lat = latOffsets[ix];
        const x = cx + lat;
        const sample = this.getHeightAt(x, z, false);
        const meshY = sample.height;

        positions[vIdx * 3] = x;
        positions[vIdx * 3 + 1] = meshY;
        positions[vIdx * 3 + 2] = z;

        uvs[vIdx * 2] = (lat + halfSpan) / (halfSpan * 2);
        uvs[vIdx * 2 + 1] = tz * 3;

        const absLat = Math.abs(lat);
        const nVal = valueNoise2D(x * 0.14, z * 0.14);
        const nFine = valueNoise2D(x * 0.45, z * 0.45);

        if (isDesert) {
          const effHalfW = halfW - sample.exposure * 0.45;
          const warnOuter = effHalfW + 2.2;
          if (absLat < effHalfW + 0.5) {
            const edgeT = smoothstep(effHalfW - 0.9, effHalfW + 0.5, absLat);
            tmpColor.copy(colRedTrail).lerp(colRedEdge, edgeT * 0.72);
            const rutFactor = Math.exp(-Math.pow(absLat - 0.8, 2) * 2.8);
            tmpColor.lerp(colRedRut, rutFactor * 0.45);
            if (sample.onLip) tmpColor.lerp(colRedLip, 0.78);
          } else if (sample.exposure > 0.35 && absLat <= warnOuter + 0.4) {
            // Distinct pale gravelly loose-scree warning shoulder + crimson rim warning strip!
            const rimWarn = smoothstep(warnOuter - 0.65, warnOuter + 0.1, absLat);
            tmpColor
              .setHex(0xe8c79b)
              .lerp(new THREE.Color(0xd13a26), rimWarn * 0.75 * sample.exposure);
          } else {
            const band1 = Math.sin(meshY * 0.24 + nVal * 1.4) * 0.5 + 0.5;
            const band2 = Math.sin(meshY * 0.62) * 0.5 + 0.5;
            tmpColor.copy(colStrataB).lerp(colStrataA, band1);
            tmpColor.lerp(colStrataC, band2 * 0.44);
            const wallShade = smoothstep(effHalfW + 4, effHalfW + 28, absLat);
            tmpColor.lerp(colCanyonShade, wallShade * (1 - band1) * 0.46);
          }
        } else if (isRedBull) {
          if (absLat < halfW + 1.4) {
            const edgeT = smoothstep(halfW - 1.0, halfW + 1.4, absLat);
            tmpColor.copy(colRbDirt).lerp(colRbEdge, edgeT * 0.72);
            const rutFactor = Math.exp(-Math.pow(absLat - 0.9, 2) * 2.2);
            tmpColor.lerp(colRbRut, rutFactor * 0.36);
            if (sample.onLip) tmpColor.lerp(colRbLip, 0.86);
          } else {
            tmpColor.copy(colRbMeadowA).lerp(colRbMeadowB, nVal);
            const outerShale =
              smoothstep(24, 58, absLat) * smoothstep(0.45, 0.78, nVal);
            tmpColor.lerp(colRbShale, outerShale * 0.65);
          }
        } else if (isBlackwood) {
          const effHalfW = halfW;
          const chuteInfo = this.getSteepChuteAt(z);
          if (chuteInfo.strength > 0.25 && chuteInfo.chute && absLat > chuteInfo.chute.floorHalfW - 0.1) {
            // Dramatic towering dark basalt canyon walls with horizontal stone strata!
            const strata = Math.sin(meshY * 0.42 + nVal * 2.2) * 0.5 + 0.5;
            tmpColor.copy(colWetBasalt).lerp(colBasaltVein, strata * 0.52);
            const crevice = smoothstep(chuteInfo.chute.floorHalfW, chuteInfo.chute.floorHalfW + 10, absLat);
            tmpColor.multiplyScalar(0.74 + crevice * 0.28);
          } else if (sample.onOffroadTrail) {
            tmpColor.copy(colDarkOffroad).lerp(colDarkRut, nFine * 0.42);
            if (sample.onLip) tmpColor.lerp(colLip, 0.78);
          } else if (absLat < effHalfW + 0.9) {
            const edgeT = smoothstep(effHalfW - 0.8, effHalfW + 0.9, absLat);
            tmpColor.copy(colDarkLoam).lerp(colNeedles, edgeT * 0.55);
            const rutFactor = Math.exp(-Math.pow(absLat - 0.8, 2) * 2.8);
            tmpColor.lerp(colDarkRut, rutFactor * 0.52);
            if (chuteInfo.strength > 0.25) {
              // Dark rocky slate chute floor
              tmpColor.lerp(colWetBasalt, chuteInfo.strength * 0.42);
            }
            if (sample.onLip) tmpColor.lerp(colLip, 0.78);
          } else {
            tmpColor.copy(colDarkMossA).lerp(colDarkMossB, nVal);
            const rockOutcrop = smoothstep(0.45, 0.78, nVal) * smoothstep(effHalfW + 1.5, effHalfW + 18, absLat);
            tmpColor.lerp(colWetBasalt, rockOutcrop * 0.72);
          }
        } else if (isApex) {
          const effHalfW = halfW - sample.exposure * 0.45;
          if (sample.fellIntoChasm) {
            // Deep shadowy wet alpine granite inside natural chasm ravines!
            const gorgeDark = new THREE.Color(0x303840).lerp(colGraniteA, nVal * 0.55);
            tmpColor.copy(gorgeDark);
          } else if (absLat < effHalfW + 0.6) {
            const edgeT = smoothstep(effHalfW - 0.9, effHalfW + 0.6, absLat);
            tmpColor.copy(colApexTrail).lerp(colShoulder, edgeT * 0.68);
            const rutFactor = Math.exp(-Math.pow(absLat - 0.8, 2) * 2.6);
            tmpColor.lerp(colApexRut, rutFactor * 0.48);
            if (sample.onLip) tmpColor.lerp(colApexLip, 0.82);
          } else {
            tmpColor.copy(colGraniteA).lerp(colGraniteB, nVal);
            const tundra = smoothstep(0.58, 0.84, nFine) * (1 - smoothstep(14, 34, absLat));
            tmpColor.lerp(colAlpineTundra, tundra * 0.45);
            const snowPatch =
              smoothstep(0.46, 0.74, nVal + (absLat > 16 ? 0.14 : -0.08)) *
              smoothstep(effHalfW + 2.5, effHalfW + 14, absLat);
            tmpColor.lerp(colAlpineSnow, snowPatch * 0.82);
          }
        } else {
          if (absLat < halfW + 1.8) {
            const edgeT = smoothstep(halfW - 1.1, halfW + 1.5, absLat);
            tmpColor.copy(colDirt).lerp(colShoulder, edgeT * 0.72);
            const rutFactor = Math.exp(-Math.pow(absLat - 0.85, 2) * 2.4);
            tmpColor.lerp(colRut, rutFactor * 0.48);
            if (sample.onLip) tmpColor.lerp(colLip, 0.72);
            const outerFade = smoothstep(halfW + 0.1, halfW + 1.8, absLat);
            if (outerFade > 0) tmpColor.lerp(colNeedles, outerFade);
          } else {
            tmpColor.copy(colMossA).lerp(colMossB, nVal);
            const needlePatch = smoothstep(0.55, 0.82, nFine);
            tmpColor.lerp(colNeedles, needlePatch * 0.55);
            const rockPatch = smoothstep(20, 52, absLat) * smoothstep(0.45, 0.75, nVal);
            tmpColor.lerp(colRock, rockPatch * 0.65);
            const nearTrail = 1 - smoothstep(halfW + 1.8, halfW + 6.5, absLat);
            tmpColor.lerp(colNeedles, nearTrail * 0.55);
          }
        }

        const micro = 0.92 + nFine * 0.16;
        colors[vIdx * 3] = tmpColor.r * micro;
        colors[vIdx * 3 + 1] = tmpColor.g * micro;
        colors[vIdx * 3 + 2] = tmpColor.b * micro;
        vIdx++;
      }
    }

    const indices: number[] = [];
    const stride = segX + 1;
    for (let iz = 0; iz < segZ; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iz * stride + ix;
        const b = a + 1;
        const c = (iz + 1) * stride + ix;
        const d = c + 1;
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const detailTex = createTerrainDetailTexture();
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      bumpMap: detailTex,
      bumpScale: isDesert ? 0.2 : 0.14,
      roughnessMap: detailTex,
      roughness: 0.93,
      metalness: 0.02,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    this.group.add(mesh);
  }

  private buildWoodFeatures(): void {
    // Natural earthy / festival lip trim (NO neon blue/cyan bars!)
    const railMat = new THREE.MeshStandardMaterial({
      color:
        this.runId === 'red-rock' || this.runId === 'redbull-airline'
          ? 0xd92638
          : 0xd96b2b,
      roughness: 0.62,
    });
    const barkMat = new THREE.MeshStandardMaterial({
      color: 0x4c3523,
      roughness: 0.95,
      flatShading: true,
    });
    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x435b38,
      roughness: 0.94,
      flatShading: true,
    });
    const cliffRockMat = new THREE.MeshStandardMaterial({
      color: 0x56616b,
      roughness: 0.93,
      flatShading: true,
    });

    for (const j of this.jumps) {
      if (!j.isWood) continue;

      // --- A. REALISTIC FALLEN OLD-GROWTH CEDAR TRUNK OVER ROCKY RAVINE! ---
      if (j.isSkinny) {
        const steps = 26;
        const dz = (j.zLip - j.zStart) / steps;
        const halfW = j.width;

        // Build tapered organic bark trunk (thicker root end uphill, tapering downhill!)
        // + hand-adzed timber top strip + dead weathered branches on lower underside!
        for (let i = 0; i < steps; i++) {
          const z0 = j.zStart + dz * i;
          const z1 = j.zStart + dz * (i + 1);
          const x0 = this.getCenterX(z0);
          const x1 = this.getCenterX(z1);
          const u0 = i / steps;
          const u1 = (i + 1) / steps;
          const b0 = smoothstep(0, 0.08, u0) * (1 - smoothstep(0.92, 1.0, u0));
          const b1 = smoothstep(0, 0.08, u1) * (1 - smoothstep(0.92, 1.0, u1));
          const y0 = this.getBaseTrailY(z0) + j.height * b0;
          const y1 = this.getBaseTrailY(z1) + j.height * b1;

          // Organic taper: thicker old-growth base at uphill bank -> narrower tip downhill
          const r0 = halfW * (1.28 - u0 * 0.34);
          const r1 = halfW * (1.28 - u1 * 0.34);
          const p0 = new THREE.Vector3(x0, y0 - r0 * 0.78, z0);
          const p1 = new THREE.Vector3(x1, y1 - r1 * 0.78, z1);
          const dir = new THREE.Vector3().subVectors(p1, p0);
          const segLen = dir.length();

          const logMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(r1, r0, segLen + 0.14, 9),
            barkMat
          );
          logMesh.position.copy(p0).add(p1).multiplyScalar(0.5);
          logMesh.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            dir.clone().normalize()
          );
          logMesh.castShadow = true;
          logMesh.receiveShadow = true;
          this.group.add(logMesh);

          // Hand-adzed flat timber tire track milled into the top of the fallen cedar
          const topStrip = new THREE.Mesh(
            new THREE.BoxGeometry(halfW * 1.98, 0.13, segLen + 0.08),
            this.woodMat
          );
          topStrip.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 - 0.045, (z0 + z1) * 0.5);
          const segYaw = Math.atan2(x0 - x1, z0 - z1);
          const segPitch = Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0));
          topStrip.rotation.set(segPitch, segYaw, 0, 'YXZ');
          topStrip.castShadow = true;
          topStrip.receiveShadow = true;
          this.group.add(topStrip);

          // Natural broken deadwood branch stubs jutting safely BELOW the rideable top surface
          if (i > 2 && i < steps - 2 && i % 4 === 0) {
            const side = (i / 4) % 2 === 0 ? 1 : -1;
            const branchLen = 1.4 + hash2(i, j.zStart) * 1.4;
            const branch = new THREE.Mesh(
              new THREE.CylinderGeometry(0.08, 0.22, branchLen, 6),
              barkMat
            );
            branch.position.set(
              (x0 + x1) * 0.5 + side * (r0 * 0.9 + branchLen * 0.32),
              (y0 + y1) * 0.5 - r0 * 0.95,
              (z0 + z1) * 0.5
            );
            branch.rotation.z = side * 1.15;
            branch.rotation.x = 0.25;
            branch.castShadow = true;
            this.group.add(branch);
          }
        }

        // Gnarled uprooted root-wad buttress & mossy boulders gripping both cliff banks!
        const startCx = this.getCenterX(j.zStart);
        const startY = this.getBaseTrailY(j.zStart);
        for (let r = 0; r < 5; r++) {
          const ang = -1.1 + r * 0.55;
          const root = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.34, 2.8, 6),
            r % 2 === 0 ? barkMat : mossMat
          );
          root.position.set(
            startCx + Math.sin(ang) * (halfW + 0.95),
            startY - 0.65,
            j.zStart + 0.8
          );
          root.rotation.set(0.5, 0, -Math.sin(ang) * 0.95);
          root.castShadow = true;
          this.group.add(root);
        }

        // Dramatic jagged granite boulders clinging to the ravine cliff lips & gorge walls!
        const boulderGeo = new THREE.DodecahedronGeometry(1.4, 0);
        for (let b = 0; b < 22; b++) {
          const bu = hash2(b + 40, j.zStart);
          const bz = j.zStart + (j.zLip - j.zStart) * bu;
          const bcx = this.getCenterX(bz);
          const bSide = b % 2 === 0 ? 1 : -1;
          const bDist = 2.8 + hash2(b + 80, j.zStart) * 14.0;
          const bx = bcx + bSide * bDist;
          const by = this.getHeightAt(bx, bz, false).height;
          const bs = 0.9 + hash2(b + 120, j.zStart) * 2.2;

          const rock = new THREE.Mesh(boulderGeo, b % 4 === 0 ? mossMat : cliffRockMat);
          rock.position.set(bx, by + bs * 0.25, bz);
          rock.rotation.set(hash2(b, 1.1) * 3, hash2(b, 2.2) * 3, hash2(b, 3.3) * 3);
          rock.scale.set(bs * 1.3, bs * 0.9, bs);
          rock.castShadow = true;
          rock.receiveShadow = true;
          this.group.add(rock);
        }
        continue;
      }

      // --- B. CURVED 48-DEGREE BANKED NATURAL CEDAR WALLRIDE (supports lateralOffset!) ---
      if (j.isWallride) {
        const steps = 34;
        const wSteps = 10;
        const dz = (j.zLip - j.zStart) / steps;
        const side = j.wallSide ?? 1;
        const latOff = j.lateralOffset ?? 0;

        const verts: number[] = [];
        const uvs: number[] = [];
        const indices: number[] = [];

        for (let iz = 0; iz <= steps; iz++) {
          const z = j.zStart + dz * iz;
          const cx = this.getCenterX(z) + latOff;
          for (let iw = 0; iw <= wSteps; iw++) {
            const wt = iw / wSteps;
            const lat = side * (0.7 + wt * 6.0);
            const x = cx + lat;
            const y = this.getHeightAt(x, z, true).height + 0.03;
            verts.push(x, y, z);
            uvs.push(wt * 2.5, (iz / steps) * 6);
          }
        }

        const stride = wSteps + 1;
        for (let iz = 0; iz < steps; iz++) {
          for (let iw = 0; iw < wSteps; iw++) {
            const a = iz * stride + iw;
            const b = a + 1;
            const c = (iz + 1) * stride + iw;
            const d = c + 1;
            if (side > 0) {
              indices.push(a, b, c, b, d, c);
            } else {
              indices.push(a, c, b, b, c, d);
            }
          }
        }

        const wGeo = new THREE.BufferGeometry();
        wGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        wGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        wGeo.setIndex(indices);
        wGeo.computeVertexNormals();

        const wallMesh = new THREE.Mesh(wGeo, this.woodMat);
        wallMesh.castShadow = true;
        wallMesh.receiveShadow = true;
        this.group.add(wallMesh);

        // Natural dark-timber rear A-frame support posts & weathered cedar top beam (no neon blue!)
        for (let iz = 2; iz < steps - 1; iz += 3) {
          const z = j.zStart + dz * iz;
          const cx = this.getCenterX(z) + latOff;
          const xTop = cx + side * 6.6;
          const yTop = this.getHeightAt(xTop, z, true).height;
          const yBase = this.getBaseTrailY(z) - 1.5;
          const postH = Math.max(1.2, yTop - yBase);

          const strut = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, postH, 0.32),
            this.darkWoodMat
          );
          strut.position.set(xTop + side * 0.2, yBase + postH * 0.5, z);
          strut.castShadow = true;
          this.group.add(strut);

          const coping = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.24, Math.abs(dz) * 3.2),
            this.darkWoodMat
          );
          coping.position.set(xTop, yTop + 0.12, z);
          this.group.add(coping);
        }
        continue;
      }

      // --- C. NATURAL TIMBER KICKER / DROP / WHALE TAIL / TRICK PAD (supports lateralOffset!) ---
      const steps = 34;
      const dz = (j.zLip - j.zStart) / steps;
      const halfW = j.width * 0.98;
      const latOff = j.lateralOffset ?? 0;

      const deckVerts: number[] = [];
      const deckUvs: number[] = [];
      const deckIndices: number[] = [];

      for (let i = 0; i <= steps; i++) {
        const z = j.zStart + dz * i;
        const cx = this.getCenterX(z) + latOff;
        const yDeck = this.getHeightAt(cx, z, true).height + 0.02;
        const vCoord = (i / steps) * 5;

        deckVerts.push(cx - halfW, yDeck, z, cx + halfW, yDeck, z);
        deckUvs.push(0, vCoord, 1, vCoord);

        if (i < steps) {
          const base = i * 2;
          deckIndices.push(base, base + 1, base + 2);
          deckIndices.push(base + 1, base + 3, base + 2);
        }
      }

      const deckGeo = new THREE.BufferGeometry();
      deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckVerts, 3));
      deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(deckUvs, 2));
      deckGeo.setIndex(deckIndices);
      deckGeo.computeVertexNormals();

      const deckMesh = new THREE.Mesh(deckGeo, this.woodMat);
      deckMesh.castShadow = true;
      deckMesh.receiveShadow = true;
      this.group.add(deckMesh);

      const postGeo = new THREE.BoxGeometry(0.36, 1, 0.36);
      for (let i = 2; i <= steps; i += 2) {
        const z = j.zStart + dz * i;
        const cx = this.getCenterX(z) + latOff;
        const groundY = this.getHeightAt(cx, z, false).height - 2.0;

        for (const side of [-1, 1]) {
          const x = cx + side * (halfW - 0.18);
          const topY = this.getHeightAt(cx, z, true).height;
          const postH = Math.max(0.8, topY - groundY);

          const post = new THREE.Mesh(postGeo, this.darkWoodMat);
          post.scale.set(1, postH, 1);
          post.position.set(x, groundY + postH * 0.5, z);
          post.castShadow = true;
          post.receiveShadow = true;
          this.group.add(post);

          const curb = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.24, Math.abs(dz) * 2.1),
            i >= steps - 2 ? railMat : this.darkWoodMat
          );
          curb.position.set(x, topY + 0.16, z);
          curb.castShadow = true;
          this.group.add(curb);
        }
      }

      const lipCx = this.getCenterX(j.zLip) + latOff;
      const lipY = this.getHeightAt(lipCx, j.zLip, true).height + 0.05;
      const lipBar = new THREE.Mesh(
        new THREE.BoxGeometry(halfW * 2.04, 0.22, 0.42),
        railMat
      );
      lipBar.position.set(lipCx, lipY, j.zLip);
      lipBar.castShadow = true;
      this.group.add(lipBar);
    }
  }

  private buildStartAndFinish(): void {
    const isDesert = this.runId === 'red-rock';
    const isApex = this.runId === 'apex-slopestyle';
    const isBlackwood = this.runId === 'blackwood-dh';
    const isRedBull = this.runId === 'redbull-airline';

    const buildArch = (
      z: number,
      width: number,
      height: number,
      title: string,
      subtitle: string
    ) => {
      const cx = this.getCenterX(z);
      const y = this.getHeightAt(cx, z).height;
      const arch = new THREE.Group();
      arch.position.set(cx, y, z);

      const postGeo = new THREE.CylinderGeometry(0.24, 0.3, height, 8);
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, this.darkWoodMat);
        post.position.set(side * (width * 0.5), height * 0.5 - 0.5, 0);
        post.castShadow = true;
        post.receiveShadow = true;
        arch.add(post);

        const brace = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 2.4, 0.2),
          this.darkWoodMat
        );
        brace.position.set(side * (width * 0.5 - 0.75), height - 1.5, 0);
        brace.rotation.z = side * 0.72;
        brace.castShadow = true;
        arch.add(brace);
      }

      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(width + 1.8, 0.45, 0.65),
        this.darkWoodMat
      );
      beam.position.set(0, height - 0.2, 0);
      beam.castShadow = true;
      arch.add(beam);

      const bannerTex = createBannerTexture(title, subtitle);
      const bannerMat = new THREE.MeshStandardMaterial({
        map: bannerTex,
        roughness: 0.6,
        metalness: 0.05,
      });
      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(width - 0.6, 1.9, 0.16),
        bannerMat
      );
      banner.position.set(0, height - 1.35, 0);
      banner.castShadow = true;
      arch.add(banner);

      this.group.add(arch);
    };

    buildArch(
      -8,
      isDesert ? 11.2 : isRedBull ? 13.0 : 11.8,
      isRedBull ? 7.6 : 6.8,
      isDesert
        ? 'RED ROCK'
        : isBlackwood
          ? 'BLACKWOOD'
          : isRedBull
            ? 'RED BULL'
            : isApex
              ? 'APEX PRO'
              : 'RIDGELINE',
      isDesert
        ? 'UTAH FREERIDE RAMPAGE · 2.5KM'
        : isBlackwood
          ? 'DARKFEST PRO DOWNHILL · 2.5KM'
          : isRedBull
            ? 'AIRLINE INVITATIONAL · SUPER BIG AIR'
            : isApex
              ? 'ALPINE PRO SLOPESTYLE · 2.5KM'
              : 'WHISTLER PINE LINE · 2.5KM'
    );
    buildArch(
      FINISH_Z,
      isRedBull ? 16.0 : 14.5,
      isRedBull ? 8.4 : 7.6,
      'FINISH',
      isDesert
        ? 'RED ROCK CANYON CORRAL'
        : isBlackwood
          ? 'BLACKWOOD VALLEY CORRAL'
          : isRedBull
            ? 'RED BULL FESTIVAL ARENA'
            : isApex
              ? 'APEX SLOPESTYLE ARENA'
              : 'PINE PARK SLOPESTYLE'
    );

    // Dramatic EXPOSED RIDGE warning portal gates at the entrance of each knife-edge zone!
    for (const ez of this.exposedZones) {
      buildArch(ez.zStart, 10.2, 6.2, ez.name, 'EXPOSED RIDGE · 2X SCORE');
    }

    // Flush wooden summit start deck strictly on the flat z = [0..+12] platform!
    // Top of deck sits cleanly at startY - 0.02 so the bike NEVER sinks into it!
    const deck = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.3, 12.0), this.woodMat);
    deck.position.set(0, this.startY - 0.17, 6.0);
    deck.receiveShadow = true;
    deck.castShadow = true;
    this.group.add(deck);
  }

  private buildTrailFlags(): void {
    const isDesert = this.runId === 'red-rock';
    const poleGeo = new THREE.CylinderGeometry(0.045, 0.055, 2.7, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.7 });
    const flagGeo = new THREE.PlaneGeometry(0.95, 0.58, 3, 1);
    flagGeo.translate(0.48, 0, 0);

    const orangeMat = new THREE.MeshStandardMaterial({
      color: isDesert ? 0xd92b2b : 0xf25c2a,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const tealMat = new THREE.MeshStandardMaterial({
      color: isDesert ? 0xf2b53b : 0x269b99,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: isDesert ? 0xf5f0e6 : 0xebb23b,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });

    const addFlag = (x: number, z: number, mat: THREE.Material, phase: number) => {
      const y = this.getHeightAt(x, z, false).height;
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(x, y + 1.25, z);
      pole.castShadow = true;
      this.group.add(pole);

      const flag = new THREE.Mesh(flagGeo, mat);
      flag.position.set(x, y + 2.25, z);
      const baseRotY = Math.PI * 0.15 + (phase % 1) * 0.4;
      flag.rotation.y = baseRotY;
      flag.castShadow = true;
      this.group.add(flag);
      this.flagMeshes.push({ mesh: flag, phase, baseRotY });
    };

    this.jumps.forEach((j, idx) => {
      if (j.isSkinny || j.isWallride || j.isTrickBox) return;
      const lipCx = this.getCenterX(j.zLip) + (j.lateralOffset ?? 0);
      addFlag(lipCx - j.width - 0.5, j.zLip, orangeMat, idx * 1.3);
      addFlag(lipCx + j.width + 0.5, j.zLip, orangeMat, idx * 1.3 + 0.7);

      const landCx = this.getCenterX(j.zLandStart) + (j.lateralOffset ?? 0);
      addFlag(landCx - j.width - 0.6, j.zLandStart, tealMat, idx * 2.1);
      addFlag(landCx + j.width + 0.6, j.zLandStart, tealMat, idx * 2.1 + 0.5);
    });

    // Dense crimson cliff-edge danger markers along BOTH rims of every Exposed Ridge zone!
    for (const ez of this.exposedZones) {
      for (let z = ez.zStart - 12; z >= ez.zEnd + 10; z -= 22) {
        const cx = this.getCenterX(z);
        const rimOffset = this.getTrailHalfWidth(z) - 0.45 + 2.05;
        addFlag(cx - rimOffset, z, orangeMat, Math.abs(z) * 0.19);
        addFlag(cx + rimOffset, z, orangeMat, Math.abs(z) * 0.19 + 1.1);
      }
    }

    const stepZ = isDesert ? 42 : 48;
    for (let z = -34; z > -2440; z -= stepZ) {
      const curv = this.getCenterCurvature(z);
      if (!isDesert && Math.abs(curv) < 0.0008) continue;
      const cx = this.getCenterX(z);
      const halfW = this.getTrailHalfWidth(z);
      const side = Math.abs(curv) > 0.0004 ? -Math.sign(curv) : z % 84 === 0 ? 1 : -1;
      addFlag(cx + side * (halfW + 0.9), z, goldMat, Math.abs(z) * 0.13);
    }
  }

  /**
   * GPU-instanced High-Altitude Alpine Summit scenery for Apex Slopestyle:
   * jagged glacier granite crags, snow-dusted boulders, and sparse windswept timberline spruces.
   */
  /**
   * Builds man-made Red Bull AirLine festival stadium architecture:
   * start drop-in steel scaffolding, spectator/broadcast towers, 18m stadium floodlight trusses,
   * crimson & gold festival A-frame sponsor boards, and sunlit alpine pines framing the valley!
   */
  private buildRedBullScenery(): void {
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x2d3238,
      roughness: 0.55,
      metalness: 0.55,
    });
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xd92638,
      roughness: 0.52,
      metalness: 0.12,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf2b53b,
      roughness: 0.48,
      metalness: 0.25,
    });
    const navyMat = new THREE.MeshStandardMaterial({
      color: 0x16243d,
      roughness: 0.58,
      metalness: 0.14,
    });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: 0xffe4a8,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });

    // 1. Towering Man-Made Start Drop-In Scaffolding Structure flanking z = +8..-4
    for (const side of [-1, 1]) {
      const sx = side * 6.4;
      const baseY = this.startY;
      for (const zOff of [8, 2, -4]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 9.5, 0.42), steelMat);
        post.position.set(sx, baseY + 3.2, zOff);
        post.castShadow = true;
        this.group.add(post);
      }
      const header = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.35, 13.0), redMat);
      header.position.set(sx, baseY + 6.8, 2);
      header.castShadow = true;
      this.group.add(header);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 13.0), goldMat);
      stripe.position.set(sx, baseY + 6.0, 2);
      this.group.add(stripe);
    }

    // 2. Spectator Scaffolding & Broadcast Towers flanking the key Big Air & Slopestyle zones!
    const towerZs = [
      -120, -395, -695, -1015, -1095, -1310, -1475, -1645, -1730, -1965, -2255, -2360, -2455,
    ];
    towerZs.forEach((z, idx) => {
      const side = idx % 2 === 0 ? 1 : -1;
      const cx = this.getCenterX(z);
      const x = cx + side * (17.5 + (idx % 3) * 2.2);
      const y = this.getHeightAt(x, z, false).height;
      const towerH = 10 + (idx % 3) * 3.2;

      const tower = new THREE.Group();
      tower.position.set(x, y - 1.5, z);

      // 4 steel corner truss posts
      for (const ox of [-2.2, 2.2]) {
        for (const oz of [-2.2, 2.2]) {
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.32, towerH, 0.32), steelMat);
          p.position.set(ox, towerH * 0.5, oz);
          p.castShadow = true;
          tower.add(p);
        }
      }
      // Viewing deck + red/navy festival banner skirts
      const deck = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.35, 5.0), this.woodMat);
      deck.position.set(0, towerH - 2.2, 0);
      deck.castShadow = true;
      tower.add(deck);

      const skirt = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 1.55, 5.2),
        idx % 2 === 0 ? redMat : navyMat
      );
      skirt.position.set(0, towerH - 1.25, 0);
      skirt.castShadow = true;
      tower.add(skirt);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(5.32, 0.26, 5.32), goldMat);
      trim.position.set(0, towerH - 0.45, 0);
      tower.add(trim);

      this.group.add(tower);
    });

    // 3. Towering 18m Stadium Floodlight Trusses around the 3 Super Big Air Bowls & Finish Arena!
    const lightZs = [-1020, -1085, -1645, -1725, -2255, -2345, -2465];
    for (const z of lightZs) {
      const cx = this.getCenterX(z);
      for (const side of [-1, 1]) {
        const x = cx + side * 14.5;
        const y = this.getHeightAt(x, z, false).height;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 18.5, 6), steelMat);
        pole.position.set(x, y + 8.5, z);
        pole.castShadow = true;
        this.group.add(pole);

        const head = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.4, 0.6), steelMat);
        head.position.set(x - side * 0.5, y + 17.6, z);
        head.rotation.z = side * 0.32;
        this.group.add(head);

        const lamp = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.1, 0.18), lampMat);
        lamp.position.set(x - side * 0.8, y + 17.45, z);
        lamp.rotation.z = side * 0.32;
        this.group.add(lamp);
      }
    }

    // 4. Clean Red & Gold Festival A-Frame Course Boards spaced along outer stadium grass!
    const boardGeo = new THREE.BoxGeometry(0.22, 1.15, 4.6);
    const stripeGeo = new THREE.BoxGeometry(0.26, 0.24, 4.6);
    for (let z = -35; z > -2450; z -= 54) {
      const cx = this.getCenterX(z);
      const halfW = this.getTrailHalfWidth(z);
      for (const side of [-1, 1]) {
        const x = cx + side * (halfW + 4.8);
        const y = this.getHeightAt(x, z, false).height;
        const b = new THREE.Mesh(boardGeo, (Math.abs(z) / 54) % 2 < 1 ? redMat : navyMat);
        b.position.set(x, y + 0.52, z);
        b.castShadow = true;
        this.group.add(b);

        const st = new THREE.Mesh(stripeGeo, goldMat);
        st.position.set(x, y + 0.96, z);
        this.group.add(st);
      }
    }

    // 5. Sunlit Alpine Conifers framing the distant outer valley ridges (absLat > 26m)
    const treeCount = 1150;
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 3.2, 6);
    trunkGeo.translate(0, 1.5, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x523724,
      roughness: 0.94,
      flatShading: true,
    });
    const tier1Geo = new THREE.ConeGeometry(2.3, 4.6, 7);
    tier1Geo.translate(0, 4.6, 0);
    const tier2Geo = new THREE.ConeGeometry(1.75, 4.2, 7);
    tier2Geo.translate(0, 7.2, 0);
    const tier3Geo = new THREE.ConeGeometry(1.15, 3.4, 7);
    tier3Geo.translate(0, 9.6, 0);
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      flatShading: true,
    });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const tier1 = new THREE.InstancedMesh(tier1Geo, foliageMat, treeCount);
    const tier2 = new THREE.InstancedMesh(tier2Geo, foliageMat, treeCount);
    const tier3 = new THREE.InstancedMesh(tier3Geo, foliageMat, treeCount);
    trunks.castShadow = true;
    tier1.castShadow = true;
    tier2.castShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const alpineGreens = [0x2a4e32, 0x355c37, 0x3f663a, 0x2f533e];
    for (let i = 0; i < treeCount; i++) {
      const z = 14 - hash2(i + 710, 1.4) * 2520;
      const cx = this.getCenterX(z);
      const side = hash2(i + 710, 4.8) < 0.5 ? -1 : 1;
      const dist = 26.5 + Math.pow(hash2(i + 710, 8.9), 1.15) * 56;
      const x = cx + side * dist;
      const y = this.getHeightAt(x, z, false).height;

      const sXZ = 0.78 + hash2(i + 710, 12.6) * 0.85;
      const sY = 0.85 + hash2(i + 710, 17.2) * 0.95;
      dummy.position.set(x, y - 0.4, z);
      dummy.rotation.set(0, hash2(i, 22.1) * Math.PI * 2, 0);
      dummy.scale.set(sXZ, sY, sXZ);
      dummy.updateMatrix();

      trunks.setMatrixAt(i, dummy.matrix);
      tier1.setMatrixAt(i, dummy.matrix);
      tier2.setMatrixAt(i, dummy.matrix);
      tier3.setMatrixAt(i, dummy.matrix);

      color.setHex(alpineGreens[i % alpineGreens.length]);
      color.multiplyScalar(0.86 + hash2(i, 31.4) * 0.3);
      tier1.setColorAt(i, color);
      color.multiplyScalar(1.1);
      tier2.setColorAt(i, color);
      color.multiplyScalar(1.1);
      tier3.setColorAt(i, color);
    }
    trunks.instanceMatrix.needsUpdate = true;
    tier1.instanceMatrix.needsUpdate = true;
    tier2.instanceMatrix.needsUpdate = true;
    tier3.instanceMatrix.needsUpdate = true;
    if (tier1.instanceColor) tier1.instanceColor.needsUpdate = true;
    if (tier2.instanceColor) tier2.instanceColor.needsUpdate = true;
    if (tier3.instanceColor) tier3.instanceColor.needsUpdate = true;
    this.group.add(trunks, tier1, tier2, tier3);
  }

  /**
   * Builds Blackwood DH's physical rock-filled forest DH gardens, 8 specialized side-trail fork markers,
   */
  private buildBlackwoodScenery(): void {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    // 1. PHYSICAL BASALT & GRANITE ROCK GARDENS along the main forest DH track!
    const rockGardenZones = [
      { zStart: -165, zEnd: -285, count: 16, spread: 3.1, minRad: 0.48, maxRad: 0.88 },
      { zStart: -608, zEnd: -662, count: 10, spread: 3.0, minRad: 0.48, maxRad: 0.86 },
      { zStart: -860, zEnd: -975, count: 16, spread: 3.1, minRad: 0.48, maxRad: 0.88 },
      { zStart: -1302, zEnd: -1352, count: 10, spread: 3.0, minRad: 0.48, maxRad: 0.86 },
      { zStart: -1585, zEnd: -1615, count: 6, spread: 3.0, minRad: 0.46, maxRad: 0.82 },
      { zStart: -1730, zEnd: -1775, count: 8, spread: 3.0, minRad: 0.48, maxRad: 0.86 },
      { zStart: -1992, zEnd: -2036, count: 10, spread: 3.0, minRad: 0.48, maxRad: 0.86 },
    ];

    const rgGeo = new THREE.DodecahedronGeometry(0.68, 0);
    const rgMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.1,
      flatShading: true,
    });

    const totalRg = rockGardenZones.reduce((s, z) => s + z.count, 0);
    const rgMesh = new THREE.InstancedMesh(rgGeo, rgMat, totalRg);
    rgMesh.castShadow = true;
    rgMesh.receiveShadow = true;

    const hazardPalette = [0x58626b, 0x677078, 0x4b545c, 0x737b82, 0x5d645e];
    let rgIdx = 0;
    rockGardenZones.forEach((zone, zIdx) => {
      for (let i = 0; i < zone.count; i++) {
        const u = (i + 0.5) / zone.count;
        const z = zone.zStart + (zone.zEnd - zone.zStart) * u;
        const cx = this.getCenterX(z);
        // Stagger rocks into weaveable S-slots so skilled lines stay open (never an impossible wall!)
        const weaveLane = Math.sin(u * Math.PI * 5 + zIdx * 1.7) * 1.6;
        const slot = ((i * 7 + zIdx * 3) % 5) - 2; // -2..+2
        let lat = slot * (zone.spread * 0.44) + (hash2(i + zIdx * 31, 4.1) - 0.5) * 0.85;
        // Keep a clean ~1.6m sinusoidal pro line threadable through the rocks!
        if (Math.abs(lat - weaveLane) < 1.15) {
          lat += (lat >= weaveLane ? 1 : -1) * 1.35;
        }
        lat = clamp(lat, -zone.spread, zone.spread);

        const x = cx + lat;
        const groundY = this.getHeightAt(x, z, false).height;
        const rad = zone.minRad + hash2(i + zIdx * 19, 8.7) * (zone.maxRad - zone.minRad);
        const h = 0.42 + hash2(i + zIdx * 19, 12.2) * 0.36;

        this.rockHazards.push({ x, z, radius: rad, height: h });

        dummy.position.set(x, groundY + h * 0.34, z);
        dummy.rotation.set(
          hash2(i, 1.3) * 3,
          hash2(i, 2.7) * 3,
          hash2(i, 4.1) * 3
        );
        dummy.scale.set(rad * 1.48, h * 1.32, rad * 1.38);
        dummy.updateMatrix();
        rgMesh.setMatrixAt(rgIdx, dummy.matrix);

        color.setHex(hazardPalette[(i + zIdx) % hazardPalette.length]);
        color.multiplyScalar(0.88 + hash2(i + zIdx * 11, 5.5) * 0.28);
        rgMesh.setColorAt(rgIdx, color);
        rgIdx++;
      }
    });
    rgMesh.instanceMatrix.needsUpdate = true;
    if (rgMesh.instanceColor) rgMesh.instanceColor.needsUpdate = true;
    this.group.add(rgMesh);

    // 2. Crisp Wooden Trail-Fork Signs + guide markers leading into all 8 Deep-Forest Freestyle Trick Lines!
    const signBoardMat = new THREE.MeshStandardMaterial({
      color: 0xe3a83c,
      roughness: 0.72,
    });
    const guideMat = new THREE.MeshStandardMaterial({
      color: 0xf2b53b,
      roughness: 0.6,
    });
    for (const ot of this.offroadTrails) {
      const zMark = ot.zStart - 4;
      const xMark = this.getCenterX(zMark) + ot.side * 4.4;
      const yMark = this.getHeightAt(xMark, zMark, false).height;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.11, 2.2, 6),
        this.darkWoodMat
      );
      post.position.set(xMark, yMark + 1.05, zMark);
      post.castShadow = true;
      this.group.add(post);

      const sign = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.36, 0.09), signBoardMat);
      sign.position.set(xMark + ot.side * 0.42, yMark + 1.85, zMark);
      sign.rotation.z = -ot.side * 0.22;
      sign.castShadow = true;
      this.group.add(sign);

      // Subtle wooden guide stakes tracing the branch-out & reconnect curves deep into the woods!
      for (const u of [0.08, 0.18, 0.35, 0.65, 0.84, 0.93]) {
        const zg = ot.zStart - u * (ot.zStart - ot.zEnd);
        const arch = smoothstep(0, 0.2, u) * (1 - smoothstep(0.8, 1.0, u));
        const gLat = ot.side * (2.6 + arch * (ot.maxOffset - 2.6)) + ot.side * (ot.halfWidth + 0.6);
        const xg = this.getCenterX(zg) + gLat;
        const yg = this.getHeightAt(xg, zg, false).height;
        const stake = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.065, 1.35, 5),
          guideMat
        );
        stake.position.set(xg, yg + 0.62, zg);
        this.group.add(stake);
      }
    }

    // 4. Towering Dark Old-Growth Hemlock & Cedar Forest (clear of main trail, all 8 side trails & sheer chute walls!)
    const treeCount = 1750;
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.42, 4.0, 6);
    trunkGeo.translate(0, 2.0, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x35251a,
      roughness: 0.96,
      flatShading: true,
    });
    const tier1Geo = new THREE.ConeGeometry(2.6, 5.4, 7);
    tier1Geo.translate(0, 5.8, 0);
    const tier2Geo = new THREE.ConeGeometry(2.0, 5.0, 7);
    tier2Geo.translate(0, 9.0, 0);
    const tier3Geo = new THREE.ConeGeometry(1.3, 4.0, 7);
    tier3Geo.translate(0, 12.0, 0);
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      flatShading: true,
    });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const tier1 = new THREE.InstancedMesh(tier1Geo, foliageMat, treeCount);
    const tier2 = new THREE.InstancedMesh(tier2Geo, foliageMat, treeCount);
    const tier3 = new THREE.InstancedMesh(tier3Geo, foliageMat, treeCount);
    trunks.castShadow = true;
    tier1.castShadow = true;
    tier2.castShadow = true;
    tier3.castShadow = true;

    const darkPines = [0x162b1f, 0x1c3525, 0x223d28, 0x183028, 0x29422b];
    let placed = 0;
    let seed = 100;
    while (placed < treeCount && seed < treeCount * 10) {
      seed++;
      const z = 14 - hash2(seed, 1.3) * 2530;
      const cx = this.getCenterX(z);
      const halfW = this.getTrailHalfWidth(z);
      const side = hash2(seed, 4.7) < 0.5 ? -1 : 1;
      const distFromEdge = 9.5 + Math.pow(hash2(seed, 8.9), 1.15) * 70;
      const x = cx + side * (halfW + distFromEdge);

      // Keep clear of all 8 deep-forest trick lines, wallride & slanted rocky gorge slopes!
      const lat = x - cx;
      if (this.getOffroadTrailOffset(z, lat).blend > 0.01) continue;
      if (z <= -1020 && z >= -1116 && lat < -19 && lat > -36) continue;
      if (this.getSteepChuteAt(z).strength > 0.08 && Math.abs(lat) < 34.0) continue;

      const y = this.getHeightAt(x, z, false).height;
      const sXZ = 0.85 + hash2(seed, 13.4) * 0.95;
      const sY = 0.95 + hash2(seed, 19.1) * 1.15;

      dummy.position.set(x, y - 0.5, z);
      dummy.rotation.set(
        (hash2(seed, 21.2) - 0.5) * 0.08,
        hash2(seed, 25.6) * Math.PI * 2,
        (hash2(seed, 29.4) - 0.5) * 0.08
      );
      dummy.scale.set(sXZ, sY, sXZ);
      dummy.updateMatrix();

      trunks.setMatrixAt(placed, dummy.matrix);
      tier1.setMatrixAt(placed, dummy.matrix);
      tier2.setMatrixAt(placed, dummy.matrix);
      tier3.setMatrixAt(placed, dummy.matrix);

      color.setHex(darkPines[Math.floor(hash2(seed, 33.9) * darkPines.length)]);
      color.multiplyScalar(0.84 + hash2(seed, 39.2) * 0.34);
      tier1.setColorAt(placed, color);
      color.multiplyScalar(1.1);
      tier2.setColorAt(placed, color);
      color.multiplyScalar(1.1);
      tier3.setColorAt(placed, color);
      placed++;
    }

    trunks.count = placed;
    tier1.count = placed;
    tier2.count = placed;
    tier3.count = placed;
    trunks.instanceMatrix.needsUpdate = true;
    tier1.instanceMatrix.needsUpdate = true;
    tier2.instanceMatrix.needsUpdate = true;
    tier3.instanceMatrix.needsUpdate = true;
    if (tier1.instanceColor) tier1.instanceColor.needsUpdate = true;
    if (tier2.instanceColor) tier2.instanceColor.needsUpdate = true;
    if (tier3.instanceColor) tier3.instanceColor.needsUpdate = true;
    this.group.add(trunks, tier1, tier2, tier3);

    // 5. Large mossy off-trail forest & cliff basalt boulders
    const boulderCount = 720;
    const bGeo = new THREE.DodecahedronGeometry(1.25, 0);
    const bMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      flatShading: true,
    });
    const boulders = new THREE.InstancedMesh(bGeo, bMat, boulderCount);
    boulders.castShadow = true;
    boulders.receiveShadow = true;

    let bPlaced = 0;
    for (let i = 0; i < boulderCount * 3 && bPlaced < boulderCount; i++) {
      const z = 12 - hash2(i + 4100, 2.3) * 2520;
      const cx = this.getCenterX(z);
      const halfW = this.getTrailHalfWidth(z);
      const side = hash2(i + 4100, 5.1) < 0.5 ? -1 : 1;
      const dist = 3.8 + Math.pow(hash2(i + 4100, 8.8), 1.35) * 48;
      const x = cx + side * (halfW + dist);
      const lat = x - cx;
      if (this.getOffroadTrailOffset(z, lat).blend > 0.04) continue;
      if (this.getSteepChuteAt(z).strength > 0.1 && Math.abs(lat) < 12) continue;

      const y = this.getHeightAt(x, z, false).height;
      const s = 0.55 + hash2(i + 4100, 12.4) * 1.75;
      dummy.position.set(x, y + s * 0.2 - 0.3, z);
      dummy.rotation.set(hash2(i, 1.4) * 3, hash2(i, 2.8) * 3, hash2(i, 4.2) * 3);
      dummy.scale.set(s * 1.3, s * 0.78, s);
      dummy.updateMatrix();
      boulders.setMatrixAt(bPlaced, dummy.matrix);

      color.setHex(i % 3 === 0 ? 0x2f4332 : 0x444c52);
      color.multiplyScalar(0.85 + hash2(i, 7.1) * 0.3);
      boulders.setColorAt(bPlaced, color);
      bPlaced++;
    }
    boulders.count = bPlaced;
    boulders.instanceMatrix.needsUpdate = true;
    if (boulders.instanceColor) boulders.instanceColor.needsUpdate = true;
    this.group.add(boulders);
  }

  private buildApexScenery(): void {
    const spireCount = 320;
    const boulderCount = 720;
    const treeCount = 620;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const cragGeo = new THREE.ConeGeometry(3.6, 13.5, 5);
    cragGeo.translate(0, 6.2, 0);
    const cragMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    });
    const crags = new THREE.InstancedMesh(cragGeo, cragMat, spireCount);
    crags.castShadow = true;
    crags.receiveShadow = true;

    const graniteColors = [0x58636e, 0x6a7580, 0x7d8791, 0xcfd9e2, 0x4b5560];
    for (let i = 0; i < spireCount; i++) {
      const z = 14 - hash2(i + 310, 1.9) * 2520;
      const cx = this.getCenterX(z);
      const halfW = this.getTrailHalfWidth(z);
      const side = hash2(i + 310, 4.7) < 0.5 ? -1 : 1;
      const dist = 16 + Math.pow(hash2(i + 310, 8.1), 1.15) * 62;
      const x = cx + side * (halfW + dist);
      const y = this.getHeightAt(x, z, false).height;

      const sXZ = 0.9 + hash2(i + 310, 11.4) * 2.1;
      const sY = 0.8 + hash2(i + 310, 15.2) * 2.5;
      dummy.position.set(x, y - 3.0, z);
      dummy.rotation.set(
        (hash2(i, 1.3) - 0.5) * 0.16,
        hash2(i, 3.1) * Math.PI * 2,
        (hash2(i, 5.7) - 0.5) * 0.16
      );
      dummy.scale.set(sXZ, sY, sXZ * (0.75 + hash2(i, 8.8) * 0.5));
      dummy.updateMatrix();
      crags.setMatrixAt(i, dummy.matrix);

      color.setHex(graniteColors[Math.floor(hash2(i, 17.7) * graniteColors.length)]);
      color.multiplyScalar(0.86 + hash2(i, 21.1) * 0.28);
      crags.setColorAt(i, color);
    }
    crags.instanceMatrix.needsUpdate = true;
    if (crags.instanceColor) crags.instanceColor.needsUpdate = true;
    this.group.add(crags);

    const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.04,
      flatShading: true,
    });
    const boulders = new THREE.InstancedMesh(rockGeo, rockMat, boulderCount);
    boulders.castShadow = true;
    boulders.receiveShadow = true;

    for (let i = 0; i < boulderCount; i++) {
      const z = 14 - hash2(i + 910, 2.3) * 2520;
      const cx = this.getCenterX(z);
      const halfW = this.getTrailHalfWidth(z);
      const { exposure } = this.getExposureAt(z);
      const side = hash2(i + 910, 5.1) < 0.5 ? -1 : 1;
      const minClear = exposure > 0.2 ? 9.5 : 4.6;
      const dist = minClear + Math.pow(hash2(i + 910, 8.6), 1.4) * 52;
      const x = cx + side * (halfW + dist);
      const y = this.getHeightAt(x, z, false).height;

      const s = 0.5 + hash2(i + 910, 12.8) * 1.7;
      dummy.position.set(x, y + s * 0.2 - 0.3, z);
      dummy.rotation.set(
        hash2(i, 2.2) * Math.PI,
        hash2(i, 4.4) * Math.PI,
        hash2(i, 6.6) * Math.PI
      );
      dummy.scale.set(s * 1.25, s * 0.74, s);
      dummy.updateMatrix();
      boulders.setMatrixAt(i, dummy.matrix);

      color.setHex(i % 4 === 0 ? 0xdbe3ea : graniteColors[i % graniteColors.length]);
      color.multiplyScalar(0.86 + hash2(i, 8.9) * 0.26);
      boulders.setColorAt(i, color);
    }
    boulders.instanceMatrix.needsUpdate = true;
    if (boulders.instanceColor) boulders.instanceColor.needsUpdate = true;
    this.group.add(boulders);

    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.28, 2.6, 6);
    trunkGeo.translate(0, 1.3, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x4a3b30,
      roughness: 0.94,
      flatShading: true,
    });
    const tier1Geo = new THREE.ConeGeometry(1.9, 4.0, 7);
    tier1Geo.translate(0, 4.0, 0);
    const tier2Geo = new THREE.ConeGeometry(1.3, 3.6, 7);
    tier2Geo.translate(0, 6.6, 0);
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      flatShading: true,
    });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const tier1 = new THREE.InstancedMesh(tier1Geo, foliageMat, treeCount);
    const tier2 = new THREE.InstancedMesh(tier2Geo, foliageMat, treeCount);
    trunks.castShadow = true;
    tier1.castShadow = true;
    tier2.castShadow = true;

    let placed = 0;
    for (let i = 0; i < treeCount; i++) {
      const z = 14 - hash2(i + 2100, 1.5) * 2520;
      const { exposure } = this.getExposureAt(z);
      if (exposure > 0.25) continue;

      const cx = this.getCenterX(z);
      const halfW = this.getTrailHalfWidth(z);
      const side = hash2(i + 2100, 4.9) < 0.5 ? -1 : 1;
      const dist = 12 + Math.pow(hash2(i + 2100, 8.3), 1.15) * 65;
      const x = cx + side * (halfW + dist);
      const y = this.getHeightAt(x, z, false).height;

      const sXZ = 0.65 + hash2(i + 2100, 12.1) * 0.72;
      const sY = 0.72 + hash2(i + 2100, 16.4) * 0.85;
      dummy.position.set(x, y - 0.35, z);
      dummy.rotation.set(0, hash2(i, 19.8) * Math.PI * 2, 0);
      dummy.scale.set(sXZ, sY, sXZ);
      dummy.updateMatrix();

      trunks.setMatrixAt(placed, dummy.matrix);
      tier1.setMatrixAt(placed, dummy.matrix);
      tier2.setMatrixAt(placed, dummy.matrix);

      color.setHex(i % 3 === 0 ? 0x2d463e : 0x355144);
      tier1.setColorAt(placed, color);
      color.lerp(new THREE.Color(0xdbe6ee), 0.38);
      tier2.setColorAt(placed, color);
      placed++;
    }

    trunks.count = placed;
    tier1.count = placed;
    tier2.count = placed;
    trunks.instanceMatrix.needsUpdate = true;
    tier1.instanceMatrix.needsUpdate = true;
    tier2.instanceMatrix.needsUpdate = true;
    if (tier1.instanceColor) tier1.instanceColor.needsUpdate = true;
    if (tier2.instanceColor) tier2.instanceColor.needsUpdate = true;
    this.group.add(trunks, tier1, tier2);
  }

  private buildDesertScenery(): void {
    const spireCount = 380;
    const boulderCount = 820;
    const scrubCount = 620;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const spireGeo = new THREE.CylinderGeometry(1.6, 4.2, 12, 6);
    spireGeo.translate(0, 5.5, 0);
    const spireMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
    });
    const spires = new THREE.InstancedMesh(spireGeo, spireMat, spireCount);
    spires.castShadow = true;
    spires.receiveShadow = true;

    const desertRocks = [0xb64f2c, 0x993c21, 0xc96c3d, 0x8a331c, 0xd4854e];
    for (let i = 0; i < spireCount; i++) {
      const z = 12 - hash2(i + 200, 1.7) * 2520;
      const cx = this.getCenterX(z);
      const halfW = this.getTrailHalfWidth(z);
      const side = hash2(i + 200, 4.3) < 0.5 ? -1 : 1;
      const dist = 16 + Math.pow(hash2(i + 200, 7.9), 1.15) * 62;
      const x = cx + side * (halfW + dist);
      const y = this.getHeightAt(x, z, false).height;

      const sXZ = 1.0 + hash2(i + 200, 11.1) * 2.4;
      const sY = 0.9 + hash2(i + 200, 15.6) * 2.8;
      dummy.position.set(x, y - 3.5, z);
      dummy.rotation.set(
        (hash2(i, 1.9) - 0.5) * 0.14,
        hash2(i, 3.7) * Math.PI * 2,
        (hash2(i, 5.3) - 0.5) * 0.14
      );
      dummy.scale.set(sXZ, sY, sXZ * (0.7 + hash2(i, 9.1) * 0.6));
      dummy.updateMatrix();
      spires.setMatrixAt(i, dummy.matrix);

      color.setHex(desertRocks[Math.floor(hash2(i, 17.3) * desertRocks.length)]);
      color.multiplyScalar(0.86 + hash2(i, 21.4) * 0.28);
      spires.setColorAt(i, color);
    }
    spires.instanceMatrix.needsUpdate = true;
    if (spires.instanceColor) spires.instanceColor.needsUpdate = true;
    this.group.add(spires);

    const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.93,
      metalness: 0.03,
      flatShading: true,
    });
    const boulders = new THREE.InstancedMesh(rockGeo, rockMat, boulderCount);
    boulders.castShadow = true;
    boulders.receiveShadow = true;

    for (let i = 0; i < boulderCount; i++) {
      const z = 14 - hash2(i + 800, 2.3) * 2520;
      const cx = this.getCenterX(z);
      const halfW = this.getTrailHalfWidth(z);
      const { exposure } = this.getExposureAt(z);
      const side = hash2(i + 800, 5.1) < 0.5 ? -1 : 1;
      // Keep boulders clear of the exposed ridge warning shoulder!
      const minClear = exposure > 0.2 ? 9.5 : 4.5;
      const dist = minClear + Math.pow(hash2(i + 800, 8.6), 1.4) * 52;
      const x = cx + side * (halfW + dist);
      const y = this.getHeightAt(x, z, false).height;

      const s = 0.5 + hash2(i + 800, 12.8) * 1.85;
      dummy.position.set(x, y + s * 0.2 - 0.35, z);
      dummy.rotation.set(
        hash2(i, 2.2) * Math.PI,
        hash2(i, 4.4) * Math.PI,
        hash2(i, 6.6) * Math.PI
      );
      dummy.scale.set(s * 1.35, s * 0.72, s);
      dummy.updateMatrix();
      boulders.setMatrixAt(i, dummy.matrix);

      color.setHex(desertRocks[i % desertRocks.length]);
      color.multiplyScalar(0.84 + hash2(i, 8.9) * 0.3);
      boulders.setColorAt(i, color);
    }
    boulders.instanceMatrix.needsUpdate = true;
    if (boulders.instanceColor) boulders.instanceColor.needsUpdate = true;
    this.group.add(boulders);

    const scrubGeo = new THREE.IcosahedronGeometry(0.58, 0);
    const scrubMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      flatShading: true,
    });
    const scrub = new THREE.InstancedMesh(scrubGeo, scrubMat, scrubCount);
    scrub.receiveShadow = true;

    for (let i = 0; i < scrubCount; i++) {
      const z = 10 - hash2(i + 1700, 3.1) * 2510;
      const cx = this.getCenterX(z);
      const halfW = this.getTrailHalfWidth(z);
      const side = hash2(i + 1700, 6.4) < 0.5 ? -1 : 1;
      const dist = 3.2 + Math.pow(hash2(i + 1700, 9.2), 1.5) * 42;
      const x = cx + side * (halfW + dist);
      const y = this.getHeightAt(x, z, false).height;

      const s = 0.55 + hash2(i + 1700, 11.7) * 0.9;
      dummy.position.set(x, y + s * 0.16, z);
      dummy.rotation.set(0, hash2(i + 1700, 14.1) * Math.PI * 2, 0);
      dummy.scale.set(s * 1.3, s * 0.62, s * 1.3);
      dummy.updateMatrix();
      scrub.setMatrixAt(i, dummy.matrix);

      color.setHex(i % 2 === 0 ? 0x7a825d : 0x948d65);
      color.multiplyScalar(0.85 + hash2(i, 16.5) * 0.28);
      scrub.setColorAt(i, color);
    }
    scrub.instanceMatrix.needsUpdate = true;
    if (scrub.instanceColor) scrub.instanceColor.needsUpdate = true;
    this.group.add(scrub);
  }

  private buildForestAndRocks(): void {
    // Airy, open alpine forest density stretched across the full 2.5km descent
    const treeCount = 1550;
    const rockCount = 640;
    const bushCount = 680;

    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 3.2, 6);
    trunkGeo.translate(0, 1.5, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x523724,
      roughness: 0.94,
      flatShading: true,
    });

    const tier1Geo = new THREE.ConeGeometry(2.35, 4.6, 7);
    tier1Geo.translate(0, 4.6, 0);
    const tier2Geo = new THREE.ConeGeometry(1.85, 4.2, 7);
    tier2Geo.translate(0, 7.2, 0);
    const tier3Geo = new THREE.ConeGeometry(1.2, 3.4, 7);
    tier3Geo.translate(0, 9.6, 0);

    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.02,
      flatShading: true,
    });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const tier1 = new THREE.InstancedMesh(tier1Geo, foliageMat, treeCount);
    const tier2 = new THREE.InstancedMesh(tier2Geo, foliageMat, treeCount);
    const tier3 = new THREE.InstancedMesh(tier3Geo, foliageMat, treeCount);

    trunks.castShadow = true;
    trunks.receiveShadow = true;
    tier1.castShadow = true;
    tier1.receiveShadow = true;
    tier2.castShadow = true;
    tier2.receiveShadow = true;
    tier3.castShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const pinePalette = [0x24422c, 0x2d4f32, 0x375933, 0x2a4a38, 0x455e34];

    let placed = 0;
    let seed = 1;
    while (placed < treeCount && seed < treeCount * 6) {
      seed++;
      const r1 = hash2(seed, 1.13);
      const r2 = hash2(seed, 4.71);
      const r3 = hash2(seed, 8.93);
      const r4 = hash2(seed, 13.37);

      const z = 18 - r1 * 2530;
      const cx = this.getCenterX(z);
      const halfW = this.getTrailHalfWidth(z);

      const side = r2 < 0.5 ? -1 : 1;
      const distFromEdge = 9.0 + Math.pow(r3, 1.2) * 72;
      const x = cx + side * (halfW + distFromEdge);
      const y = this.getHeightAt(x, z, false).height;

      const scaleXZ = 0.72 + r4 * 0.82;
      const scaleY = 0.78 + hash2(seed, 19.2) * 0.95;

      dummy.position.set(x, y - 0.35, z);
      dummy.rotation.set(
        (hash2(seed, 21.1) - 0.5) * 0.09,
        hash2(seed, 25.4) * Math.PI * 2,
        (hash2(seed, 29.8) - 0.5) * 0.09
      );
      dummy.scale.set(scaleXZ, scaleY, scaleXZ);
      dummy.updateMatrix();

      trunks.setMatrixAt(placed, dummy.matrix);
      tier1.setMatrixAt(placed, dummy.matrix);
      tier2.setMatrixAt(placed, dummy.matrix);
      tier3.setMatrixAt(placed, dummy.matrix);

      const baseHex = pinePalette[Math.floor(hash2(seed, 33.7) * pinePalette.length)];
      color.setHex(baseHex);
      const shade = 0.85 + hash2(seed, 39.1) * 0.34;
      color.multiplyScalar(shade);
      tier1.setColorAt(placed, color);
      color.multiplyScalar(1.12);
      tier2.setColorAt(placed, color);
      color.multiplyScalar(1.1);
      tier3.setColorAt(placed, color);

      placed++;
    }

    trunks.count = placed;
    tier1.count = placed;
    tier2.count = placed;
    tier3.count = placed;
    trunks.instanceMatrix.needsUpdate = true;
    tier1.instanceMatrix.needsUpdate = true;
    tier2.instanceMatrix.needsUpdate = true;
    tier3.instanceMatrix.needsUpdate = true;
    if (tier1.instanceColor) tier1.instanceColor.needsUpdate = true;
    if (tier2.instanceColor) tier2.instanceColor.needsUpdate = true;
    if (tier3.instanceColor) tier3.instanceColor.needsUpdate = true;

    this.group.add(trunks, tier1, tier2, tier3);

    const rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rocks.castShadow = true;
    rocks.receiveShadow = true;

    for (let i = 0; i < rockCount; i++) {
      const z = 14 - hash2(i + 500, 2.1) * 2520;
      const cx = this.getCenterX(z);
      const halfW = this.getTrailHalfWidth(z);
      const side = hash2(i + 500, 5.4) < 0.5 ? -1 : 1;
      const dist = 4.2 + Math.pow(hash2(i + 500, 9.7), 1.5) * 48;
      const x = cx + side * (halfW + dist);
      const y = this.getHeightAt(x, z, false).height;

      const s = 0.45 + hash2(i + 500, 12.2) * 1.45;
      dummy.position.set(x, y + s * 0.25 - 0.25, z);
      dummy.rotation.set(
        hash2(i, 1.4) * Math.PI,
        hash2(i, 2.8) * Math.PI,
        hash2(i, 4.2) * Math.PI
      );
      dummy.scale.set(s * 1.25, s * 0.78, s);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);

      color.setHex(i % 3 === 0 ? 0x6b7068 : 0x7d8084);
      color.multiplyScalar(0.84 + hash2(i, 7.7) * 0.3);
      rocks.setColorAt(i, color);
    }
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    this.group.add(rocks);

    const bushGeo = new THREE.IcosahedronGeometry(0.68, 0);
    const bushMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      flatShading: true,
    });
    const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    bushes.receiveShadow = true;

    for (let i = 0; i < bushCount; i++) {
      const z = 14 - hash2(i + 1500, 3.3) * 2510;
      const cx = this.getCenterX(z);
      const halfW = this.getTrailHalfWidth(z);
      const side = hash2(i + 1500, 6.2) < 0.5 ? -1 : 1;
      const dist = 2.6 + Math.pow(hash2(i + 1500, 8.8), 1.6) * 32;
      const x = cx + side * (halfW + dist);
      const y = this.getHeightAt(x, z, false).height;

      const s = 0.55 + hash2(i + 1500, 11.4) * 0.95;
      dummy.position.set(x, y + s * 0.22, z);
      dummy.rotation.set(0, hash2(i + 1500, 14.5) * Math.PI * 2, 0);
      dummy.scale.set(s * 1.25, s * 0.65, s * 1.25);
      dummy.updateMatrix();
      bushes.setMatrixAt(i, dummy.matrix);

      color.setHex(i % 2 === 0 ? 0x4c6f37 : 0x677c3a);
      color.multiplyScalar(0.86 + hash2(i + 1500, 17.9) * 0.28);
      bushes.setColorAt(i, color);
    }
    bushes.instanceMatrix.needsUpdate = true;
    if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
    this.group.add(bushes);
  }

  public update(elapsedSec: number): void {
    for (const f of this.flagMeshes) {
      f.mesh.rotation.y =
        f.baseRotY + Math.sin(elapsedSec * 4.4 + f.phase) * 0.22;
      f.mesh.rotation.z = Math.cos(elapsedSec * 6.2 + f.phase * 1.7) * 0.06;
    }
  }
}
