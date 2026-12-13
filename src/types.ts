import * as THREE from 'three';

export type AtmospherePresetId = 'golden' | 'sunset' | 'alpine';
export type RunId =
  | 'pine-line'
  | 'red-rock'
  | 'apex-slopestyle'
  | 'blackwood-dh'
  | 'redbull-airline';
export type CameraMode = 'chase' | 'close' | 'helmet' | 'orbit';
export type UpgradeId = 'suspension' | 'frame' | 'drivetrain' | 'tires';
export type MedalTier = 'none' | 'bronze' | 'silver' | 'gold';
export type TrickType =
  | 'barspin'
  | 'tailwhip'
  | 'tabletop'
  | 'superman'
  | 'nohander';

export interface LockerConfig {
  frameColor: string;
  accentColor: string;
  jerseyColor: string;
  helmetColor: string;
  frameMetalness?: number;
  frameRoughness?: number;
}

export interface BountyNotification {
  id: string;
  title: string;
  desc: string;
  reward: number;
  seq: number;
}

export interface RunPayoutSummary {
  baseCash: number;
  medalEarned: MedalTier;
  newMedalBonus: number;
  cleanRunBonus: number;
  pbBonus: number;
  totalEarned: number;
  newBalance: number;
  crashes: number;
  unlockedChampionGear: boolean;
}

export interface AtmospherePreset {
  id: AtmospherePresetId;
  label: string;
  sunDir: THREE.Vector3;
  sunColor: number;
  sunIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  fogColor: number;
  fogDensity: number;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  sunHaloColor: number;
  bloomStrength: number;
  exposure: number;
}

export interface SurfaceSample {
  height: number;
  normal: THREE.Vector3;
  onTrail: boolean;
  onWood: boolean;
  onLip: boolean;
  trailDist: number;
  trailT: number;
  trailTangent: THREE.Vector3;
  trailRight: THREE.Vector3;
  bankAngle: number;
  exposure: number; // 0 = safe canyon chute, 1 = exposed knife-edge cliff ridge!
  onWarningShoulder: boolean; // riding on the 2.2m loose scree warning ledge before cliff drop!
  offCliffEdge: boolean; // past the cliff rim into the open canyon abyss!
  onSkinnyLog: boolean; // balancing on a narrow tree trunk over a chasm!
  fellIntoChasm: boolean; // dropped off a skinny log or fell short into a mandatory chasm pit!
  onWallride: boolean; // carving high up a banked wooden wallride!
  inStreamWater: boolean; // splashing across a shallow rocky mountain stream!
  onOffroadTrail: boolean; // riding a narrow off-road risk/reward singletrack line!
}

export interface ActiveTrickState {
  type: TrickType | null;
  progress: number; // 0..1
  duration: number;
  held: boolean;
  label: string;
  awarded: boolean;
}

export interface LiveTrickEntry {
  key: string;
  label: string;
  points: number;
}

export interface BankEvent {
  id: number;
  points: number;
  label: string;
  quality: 'STOMPED' | 'CLEAN' | 'SKETCHY' | 'BAILED';
  multiplier: number;
}

export interface TrickFeedItem {
  id: number;
  title: string;
  points: number;
  quality: 'STOMPED' | 'CLEAN' | 'SKETCHY' | 'BAILED';
  timestamp: number;
}

export interface GameHudState {
  runId: RunId;
  runName: string;
  checkpointName: string;
  speedMph: number;
  score: number;
  streakMultiplier: number;
  liveTricks: LiveTrickEntry[];
  liveTotalPoints: number;
  latestBankEvent: BankEvent | null;
  airTime: number;
  pumpCharge: number; // 0..1
  grounded: boolean;
  crashed: boolean;
  progressPct: number;
  runTimeSec: number;
  finished: boolean;
  bestScore: number;
  bestTimeSec: number | null;
  cameraMode: CameraMode;
  atmosphere: AtmospherePresetId;
  soundEnabled: boolean;
  musicEnabled: boolean;
  bloomEnabled: boolean;
  fps: number;
  feed: TrickFeedItem[];
  lastLandingQuality: 'STOMPED' | 'CLEAN' | 'SKETCHY' | 'BAILED' | null;
  lastLandingTime: number;
  lastBailPenalty: number;
  checkpointIndex: number;
  waitingToDrop: boolean;
  exposedZoneName: string | null;
  onCliffWarning: boolean;
  cliffFalling: boolean;
  proFeatureAlert: string | null;
  money: number;
  runCrashes: number;
  lastPayout: RunPayoutSummary | null;
  latestBounty: BountyNotification | null;
}

export const FRAME_SWATCHES = [
  { name: 'Whistler Ember', color: '#e85d2a' },
  { name: 'Pine Emerald', color: '#2b9365' },
  { name: 'Glacier Teal', color: '#1b8a99' },
  { name: 'Raw Titanium', color: '#b4bcc4' },
  { name: 'Cobalt Shred', color: '#2f65d6' },
  { name: 'Sunset Gold', color: '#e0a526' },
  { name: 'Matte Stealth', color: '#272a30' },
];

export const JERSEY_SWATCHES = [
  { name: 'Cream Topo', color: '#ede6d6' },
  { name: 'Forest Sage', color: '#3b6e52' },
  { name: 'Clay Terracotta', color: '#c45b3b' },
  { name: 'Slate Blue', color: '#395575' },
  { name: 'Mustard Gold', color: '#d89f2c' },
  { name: 'Charcoal', color: '#2c3038' },
];

export const HELMET_SWATCHES = [
  { name: 'Chalk White', color: '#f2f0ea' },
  { name: 'Carbon Black', color: '#222428' },
  { name: 'Signal Orange', color: '#ef6028' },
  { name: 'Alpine Mint', color: '#58b39a' },
  { name: 'Crimson', color: '#c43235' },
];

export const DEFAULT_LOCKER: LockerConfig = {
  frameColor: '#e85d2a',
  accentColor: '#e5b84b',
  jerseyColor: '#ede6d6',
  helmetColor: '#222428',
};
