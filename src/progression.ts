import {
  BountyNotification,
  LockerConfig,
  MedalTier,
  RunId,
  RunPayoutSummary,
  UpgradeId,
} from './types';

const STORAGE_KEY = 'ridgeline_career_v1';
const MIGRATE_KEY = 'loam7_career_v2';
const LEGACY_STORAGE_KEYS = ['loam7_career_v1'];

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  tagline: string;
  costs: [number, number, number];
  tierEffects: [string, string, string];
}

export interface ProGearItem {
  id: string;
  name: string;
  slot: 'frame' | 'jersey' | 'helmet' | 'pass';
  color: string;
  accentColor?: string;
  metalness?: number;
  roughness?: number;
  cost: number;
  goldRequired?: number; // auto-unlocked via Gold Medals!
  desc: string;
}

export interface RunRecord {
  bestScore: number;
  bestTimeSec: number | null;
  bestMedal: MedalTier;
  cleanClears: number;
}

export interface BountyDef {
  id: string;
  title: string;
  desc: string;
  category: 'TRICK' | 'RUN' | 'MASTER';
  reward: number;
  runId?: RunId;
}

export interface LiveBountyCheck {
  runId: RunId;
  speedMph: number;
  streakMultiplier: number;
  sideTrailsCount: number;
  lastLanding?: {
    points: number;
    airTime: number;
    trickLabels: string[];
    styleTricksCount: number;
    hadDoubleFlip: boolean;
    hadCork720: boolean;
    hadAnyCork: boolean;
    inExposedZone: boolean;
    quality: 'STOMPED' | 'CLEAN' | 'SKETCHY';
  };
  clearedSkinnyLog?: boolean;
  clearedWallride?: boolean;
  finishedRun?: {
    score: number;
    crashes: number;
  };
}

export const BOUNTY_CATALOG: BountyDef[] = [
  {
    id: 'first-cork',
    title: 'Cork Screw',
    desc: 'Land any off-axis Cork or Bio spin',
    category: 'TRICK',
    reward: 350,
  },
  {
    id: 'speed-70',
    title: 'Terminal Velocity',
    desc: 'Hit 70+ MPH on any mountain run',
    category: 'TRICK',
    reward: 450,
  },
  {
    id: 'streak-x4',
    title: 'Unstoppable Flow',
    desc: 'Build up a 4x trick streak multiplier',
    category: 'TRICK',
    reward: 500,
  },
  {
    id: 'apex-wall',
    title: 'Wallrunner',
    desc: 'Carve cleanly across any banked Timber Wallride',
    category: 'RUN',
    reward: 500,
  },
  {
    id: 'triple-combo',
    title: 'Style Chain',
    desc: 'Land 2 or more style tricks (1-5) in a single jump',
    category: 'TRICK',
    reward: 550,
  },
  {
    id: 'pine-clean',
    title: 'Pine Park Perfection',
    desc: 'Finish Pine Line with 0 crashes',
    category: 'RUN',
    reward: 550,
    runId: 'pine-line',
  },
  {
    id: 'mega-jump-3k',
    title: 'Big Air Specialist',
    desc: 'Bank 3,500+ points from a single jump',
    category: 'TRICK',
    reward: 600,
  },
  {
    id: 'air-3sec',
    title: 'Hangtime Hero',
    desc: 'Stay airborne 3.0+ seconds and land cleanly',
    category: 'TRICK',
    reward: 650,
  },
  {
    id: 'redrock-ridge',
    title: 'Knife-Edge Daredevil',
    desc: 'Land a 2x Exposed Ridge trick on Red Rock Ridge',
    category: 'RUN',
    reward: 650,
    runId: 'red-rock',
  },
  {
    id: 'apex-log',
    title: 'Narrow Margin',
    desc: 'Balance cleanly across a Fallen Cedar Gorge log on Apex',
    category: 'RUN',
    reward: 650,
    runId: 'apex-slopestyle',
  },
  {
    id: 'cork-720',
    title: 'Cork 7 Club',
    desc: 'Land a Cork 720 or bigger rotation',
    category: 'TRICK',
    reward: 700,
  },
  {
    id: 'double-flip',
    title: 'Double Vision',
    desc: 'Stomp a Double Backflip or Double Frontflip',
    category: 'MASTER',
    reward: 850,
  },
  {
    id: 'redrock-clean',
    title: 'Rampage Survivor',
    desc: 'Finish Red Rock Ridge with 0 crashes',
    category: 'MASTER',
    reward: 900,
    runId: 'red-rock',
  },
  {
    id: 'blackwood-trails',
    title: 'Trailblazer',
    desc: 'Ride 3 different deep-forest side trails in one Blackwood DH run',
    category: 'MASTER',
    reward: 950,
    runId: 'blackwood-dh',
  },
  {
    id: 'mega-jump-6k',
    title: 'Festival Legend',
    desc: 'Bank 6,500+ points from a single mega jump',
    category: 'MASTER',
    reward: 1200,
  },
  {
    id: 'redbull-gold',
    title: 'King of AirLine',
    desc: 'Score 45,000+ (Gold Medal) on Red Bull AirLine',
    category: 'MASTER',
    reward: 1800,
    runId: 'redbull-airline',
  },
];

export interface CareerProfile {
  money: number;
  lifetimeEarned: number;
  runsCompleted: number;
  upgrades: Record<UpgradeId, number>;
  ownedGear: string[];
  completedBounties: string[];
  locker: LockerConfig;
  records: Partial<Record<RunId, RunRecord>>;
}

export interface PhysicsUpgradeMods {
  landingToleranceMult: number;
  rockRetentionBonus: number;
  popMult: number;
  airRotMult: number;
  pedalMult: number;
  maxSpeedAddMs: number;
  turnMult: number;
  bermDriveMult: number;
}

export const RUN_MEDAL_TARGETS: Record<
  RunId,
  { bronze: number; silver: number; gold: number }
> = {
  'pine-line': { bronze: 6000, silver: 14000, gold: 24000 },
  'red-rock': { bronze: 9000, silver: 18000, gold: 30000 },
  'apex-slopestyle': { bronze: 10000, silver: 20000, gold: 32000 },
  'blackwood-dh': { bronze: 11000, silver: 22000, gold: 35000 },
  'redbull-airline': { bronze: 14000, silver: 28000, gold: 45000 },
};

export const UPGRADE_CATALOG: UpgradeDef[] = [
  {
    id: 'suspension',
    name: 'Factory Suspension',
    tagline: 'Wider safe landing window & absorbs rock-garden hits',
    costs: [2500, 6500, 14000],
    tierEffects: [
      '+15% Landing Forgiveness · +10% Rock Absorption',
      '+28% Landing Forgiveness · +20% Rock Absorption',
      '+40% Landing Forgiveness · +30% Rock Absorption',
    ],
  },
  {
    id: 'frame',
    name: 'Carbon Frame',
    tagline: 'Higher jump pop & faster mid-air spin/flip speed',
    costs: [2500, 6500, 14000],
    tierEffects: [
      '+10% Pop Height · +8% Air Spin & Flip Speed',
      '+20% Pop Height · +16% Air Spin & Flip Speed',
      '+30% Pop Height · +25% Air Spin & Flip Speed',
    ],
  },
  {
    id: 'drivetrain',
    name: 'Pro Drivetrain',
    tagline: 'Faster acceleration punch & higher downhill top speed',
    costs: [2500, 6500, 14000],
    tierEffects: [
      '+12% Pedal Punch · +3 MPH Top Speed',
      '+24% Pedal Punch · +6 MPH Top Speed',
      '+36% Pedal Punch · +9 MPH Top Speed',
    ],
  },
  {
    id: 'tires',
    name: 'Enduro Grip Tires',
    tagline: 'Sharper carving & stronger berm / wallride drive',
    costs: [2500, 6500, 14000],
    tierEffects: [
      '+10% Carving Grip · +15% Berm Exit Drive',
      '+20% Carving Grip · +30% Berm Exit Drive',
      '+30% Carving Grip · +45% Berm Exit Drive',
    ],
  },
];

export const PRO_GEAR_CATALOG: ProGearItem[] = [
  {
    id: 'pass-redbull',
    name: 'Invitational VIP Pass',
    slot: 'pass',
    color: '#d92638',
    cost: 5000,
    desc: 'Instantly unlocks the hidden Red Bull AirLine stadium run (or earn 2 Medals)',
  },
  {
    id: 'frame-carbon',
    name: 'Raw Carbon Weave',
    slot: 'frame',
    color: '#1b1f26',
    accentColor: '#f25c2a',
    metalness: 0.36,
    roughness: 0.24,
    cost: 4500,
    desc: 'Stealth matte-gloss factory carbon frame finish',
  },
  {
    id: 'frame-chrome',
    name: 'Mirror Chrome',
    slot: 'frame',
    color: '#d8e2eb',
    accentColor: '#1f8a96',
    metalness: 0.92,
    roughness: 0.14,
    cost: 7500,
    desc: 'Polished raw-aluminum & chrome pro team frame',
  },
  {
    id: 'frame-crimson',
    name: 'Anodized Crimson',
    slot: 'frame',
    color: '#c9212a',
    accentColor: '#f0bf44',
    metalness: 0.78,
    roughness: 0.22,
    cost: 9500,
    desc: 'Deep metallic race-red anodized alloy finish',
  },
  {
    id: 'frame-gold',
    name: 'Factory 24K Gold',
    slot: 'frame',
    color: '#ebb62d',
    accentColor: '#1a1d22',
    metalness: 0.88,
    roughness: 0.18,
    cost: 15000,
    desc: 'Championship gold-plated freeride frame',
  },
  {
    id: 'helmet-glacier',
    name: 'Glacier Pearl Lid',
    slot: 'helmet',
    color: '#76d0de',
    cost: 3500,
    desc: 'High-visibility alpine glacier full-face shell',
  },
  {
    id: 'helmet-gold',
    name: '24K Pro Lid',
    slot: 'helmet',
    color: '#e8b632',
    cost: 6000,
    desc: 'Gold metallic pro rampage full-face helmet',
  },
  {
    id: 'jersey-factory',
    name: 'Factory Blackout Kit',
    slot: 'jersey',
    color: '#16191f',
    cost: 3000,
    desc: 'All-black World Cup DH race jersey',
  },
  {
    id: 'jersey-champion',
    name: 'Champion Gold Jersey',
    slot: 'jersey',
    color: '#e5b12d',
    cost: 0,
    goldRequired: 4,
    desc: 'Auto-unlocked by earning Gold on all 4 runs',
  },
];

const MEDAL_RANK: Record<MedalTier, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

const MEDAL_CASH: Record<Exclude<MedalTier, 'none'>, number> = {
  bronze: 400,
  silver: 900,
  gold: 1800,
};

function createDefaultProfile(): CareerProfile {
  return {
    money: 0,
    lifetimeEarned: 0,
    runsCompleted: 0,
    upgrades: {
      suspension: 0,
      frame: 0,
      drivetrain: 0,
      tires: 0,
    },
    ownedGear: [],
    completedBounties: [],
    locker: {
      frameColor: '#e85d2a',
      accentColor: '#e5b84b',
      jerseyColor: '#ede6d6',
      helmetColor: '#222428',
      frameMetalness: 0.42,
      frameRoughness: 0.34,
    },
    records: {},
  };
}

export class CareerManager {
  public profile: CareerProfile;
  private bountySeq = 1;
  public latestBounty: BountyNotification | null = null;

  constructor() {
    this.profile = this.load();
  }

  private load(): CareerProfile {
    const def = createDefaultProfile();
    try {
      for (const oldKey of LEGACY_STORAGE_KEYS) {
        window.localStorage.removeItem(oldKey);
      }
      let raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const migrated = window.localStorage.getItem(MIGRATE_KEY);
        if (migrated) {
          raw = migrated;
          window.localStorage.setItem(STORAGE_KEY, migrated);
          window.localStorage.removeItem(MIGRATE_KEY);
        }
      }
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<CareerProfile>;
      return {
        money: typeof parsed.money === 'number' ? Math.max(0, Math.floor(parsed.money)) : 0,
        lifetimeEarned:
          typeof parsed.lifetimeEarned === 'number' ? Math.max(0, Math.floor(parsed.lifetimeEarned)) : 0,
        runsCompleted:
          typeof parsed.runsCompleted === 'number' ? Math.max(0, Math.floor(parsed.runsCompleted)) : 0,
        upgrades: {
          suspension: Math.min(3, Math.max(0, parsed.upgrades?.suspension ?? 0)),
          frame: Math.min(3, Math.max(0, parsed.upgrades?.frame ?? 0)),
          drivetrain: Math.min(3, Math.max(0, parsed.upgrades?.drivetrain ?? 0)),
          tires: Math.min(3, Math.max(0, parsed.upgrades?.tires ?? 0)),
        },
        ownedGear: Array.isArray(parsed.ownedGear) ? parsed.ownedGear : [],
        completedBounties: Array.isArray(parsed.completedBounties)
          ? parsed.completedBounties
          : [],
        locker: {
          ...def.locker,
          ...(parsed.locker ?? {}),
        },
        records: parsed.records ?? {},
      };
    } catch {
      return def;
    }
  }

  public save(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.profile));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  /**
   * Smart non-destructive merge when logging into a cloud account:
   * preserves whichever side has higher cash, upgrades, medals, gear, and bounties
   * so guest riders NEVER lose progress when creating an account!
   */
  public mergeFromCloud(cloud: Partial<CareerProfile>): CareerProfile {
    const local = this.profile;
    const mergedRecords: Partial<Record<RunId, RunRecord>> = { ...local.records };

    if (cloud.records) {
      for (const [key, cRec] of Object.entries(cloud.records)) {
        if (!cRec) continue;
        const runId = key as RunId;
        const lRec = mergedRecords[runId];
        if (!lRec) {
          mergedRecords[runId] = { ...cRec };
        } else {
          const bestMedal =
            MEDAL_RANK[cRec.bestMedal] > MEDAL_RANK[lRec.bestMedal]
              ? cRec.bestMedal
              : lRec.bestMedal;
          const bestTimeSec =
            lRec.bestTimeSec === null
              ? cRec.bestTimeSec
              : cRec.bestTimeSec === null
                ? lRec.bestTimeSec
                : Math.min(lRec.bestTimeSec, cRec.bestTimeSec);
          mergedRecords[runId] = {
            bestScore: Math.max(lRec.bestScore, cRec.bestScore),
            bestTimeSec,
            bestMedal,
            cleanClears: Math.max(lRec.cleanClears ?? 0, cRec.cleanClears ?? 0),
          };
        }
      }
    }

    const ownedGear = Array.from(
      new Set([...local.ownedGear, ...(Array.isArray(cloud.ownedGear) ? cloud.ownedGear : [])])
    );
    const completedBounties = Array.from(
      new Set([
        ...local.completedBounties,
        ...(Array.isArray(cloud.completedBounties) ? cloud.completedBounties : []),
      ])
    );

    const cloudHasSave =
      typeof cloud.runsCompleted === 'number' && cloud.runsCompleted > 0;

    this.profile = {
      money: Math.max(local.money, typeof cloud.money === 'number' ? cloud.money : 0),
      lifetimeEarned: Math.max(
        local.lifetimeEarned,
        typeof cloud.lifetimeEarned === 'number' ? cloud.lifetimeEarned : 0
      ),
      runsCompleted: Math.max(
        local.runsCompleted,
        typeof cloud.runsCompleted === 'number' ? cloud.runsCompleted : 0
      ),
      upgrades: {
        suspension: Math.max(local.upgrades.suspension, cloud.upgrades?.suspension ?? 0),
        frame: Math.max(local.upgrades.frame, cloud.upgrades?.frame ?? 0),
        drivetrain: Math.max(local.upgrades.drivetrain, cloud.upgrades?.drivetrain ?? 0),
        tires: Math.max(local.upgrades.tires, cloud.upgrades?.tires ?? 0),
      },
      ownedGear,
      completedBounties,
      locker: cloudHasSave && cloud.locker ? { ...local.locker, ...cloud.locker } : local.locker,
      records: mergedRecords,
    };

    this.save();
    return this.profile;
  }

  public resetCareer(): void {
    this.profile = createDefaultProfile();
    this.latestBounty = null;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      for (const oldKey of LEGACY_STORAGE_KEYS) {
        window.localStorage.removeItem(oldKey);
      }
    } catch {
      // Ignore storage errors
    }
    this.save();
  }

  public getRunRecord(runId: RunId): RunRecord {
    return (
      this.profile.records[runId] ?? {
        bestScore: 0,
        bestTimeSec: null,
        bestMedal: 'none',
        cleanClears: 0,
      }
    );
  }

  public getMedalForScore(runId: RunId, score: number): MedalTier {
    const t = RUN_MEDAL_TARGETS[runId];
    if (score >= t.gold) return 'gold';
    if (score >= t.silver) return 'silver';
    if (score >= t.bronze) return 'bronze';
    return 'none';
  }

  public getCompletedBountyCount(): number {
    return this.profile.completedBounties.length;
  }

  public isBountyDone(id: string): boolean {
    return this.profile.completedBounties.includes(id);
  }

  /**
   * Checks live mid-run & finish conditions against all incomplete bounties,
   * pays instant Loam Bucks ($) immediately, saves profile, and returns newly completed bounties!
   */
  public evaluateBounties(ev: LiveBountyCheck): BountyNotification[] {
    const newlyCompleted: BountyNotification[] = [];

    const award = (id: string) => {
      if (this.profile.completedBounties.includes(id)) return;
      const def = BOUNTY_CATALOG.find((b) => b.id === id);
      if (!def) return;
      this.profile.completedBounties.push(id);
      this.profile.money += def.reward;
      this.profile.lifetimeEarned += def.reward;
      const note: BountyNotification = {
        id: def.id,
        title: def.title,
        desc: def.desc,
        reward: def.reward,
        seq: this.bountySeq++,
      };
      this.latestBounty = note;
      newlyCompleted.push(note);
    };

    if (ev.speedMph >= 70) award('speed-70');
    if (ev.streakMultiplier >= 4) award('streak-x4');
    if (ev.clearedWallride) award('apex-wall');
    if (ev.clearedSkinnyLog && ev.runId === 'apex-slopestyle') award('apex-log');
    if (ev.runId === 'blackwood-dh' && ev.sideTrailsCount >= 3) award('blackwood-trails');

    if (ev.lastLanding) {
      const l = ev.lastLanding;
      if (l.hadAnyCork) award('first-cork');
      if (l.hadCork720) award('cork-720');
      if (l.hadDoubleFlip) award('double-flip');
      if (l.styleTricksCount >= 2) award('triple-combo');
      if (l.points >= 3500) award('mega-jump-3k');
      if (l.points >= 6500) award('mega-jump-6k');
      if (l.airTime >= 3.0) award('air-3sec');
      if (l.inExposedZone && ev.runId === 'red-rock' && l.points > 0) award('redrock-ridge');
    }

    if (ev.finishedRun) {
      const f = ev.finishedRun;
      if (ev.runId === 'pine-line' && f.crashes === 0) award('pine-clean');
      if (ev.runId === 'red-rock' && f.crashes === 0) award('redrock-clean');
      if (ev.runId === 'redbull-airline' && f.score >= RUN_MEDAL_TARGETS['redbull-airline'].gold) {
        award('redbull-gold');
      }
    }

    if (newlyCompleted.length > 0) {
      this.save();
    }
    return newlyCompleted;
  }

  public isRunUnlocked(runId: RunId): boolean {
    if (runId !== 'redbull-airline') return true;
    return (
      this.getTotalMedals() >= 2 ||
      this.profile.ownedGear.includes('pass-redbull')
    );
  }

  public unlockSecretRun(): boolean {
    if (this.profile.ownedGear.includes('pass-redbull')) return false;
    this.profile.ownedGear.push('pass-redbull');
    this.save();
    return true;
  }

  public getTotalMedals(): number {
    let count = 0;
    for (const r of Object.values(this.profile.records)) {
      if (!r) continue;
      count += MEDAL_RANK[r.bestMedal];
    }
    return count;
  }

  public getGoldMedalCount(): number {
    let count = 0;
    for (const r of Object.values(this.profile.records)) {
      if (r && r.bestMedal === 'gold') count++;
    }
    return count;
  }

  public recordRunFinish(
    runId: RunId,
    score: number,
    runTimeSec: number,
    crashes: number
  ): RunPayoutSummary {
    const prev = this.getRunRecord(runId);
    const earnedMedal = this.getMedalForScore(runId, score);

    // Base trick-score cash ($1 per 10 pts, minimum $150 for completing any 2.5km descent!)
    const baseCash = Math.max(150, Math.round(score / 10));

    // Stack first-time medal bonuses if jumping straight to Silver or Gold!
    let newMedalBonus = 0;
    const prevRank = MEDAL_RANK[prev.bestMedal];
    const newRank = MEDAL_RANK[earnedMedal];
    if (newRank > prevRank) {
      if (prevRank < 1 && newRank >= 1) newMedalBonus += MEDAL_CASH.bronze;
      if (prevRank < 2 && newRank >= 2) newMedalBonus += MEDAL_CASH.silver;
      if (prevRank < 3 && newRank >= 3) newMedalBonus += MEDAL_CASH.gold;
    }

    const cleanRunBonus = crashes === 0 ? 750 : 0;
    const isNewBest = score > prev.bestScore && score > 0;
    const pbBonus = isNewBest && prev.bestScore > 0 ? 300 : 0;

    const totalEarned = baseCash + newMedalBonus + cleanRunBonus + pbBonus;

    this.profile.money += totalEarned;
    this.profile.lifetimeEarned += totalEarned;
    this.profile.runsCompleted += 1;
    this.profile.records[runId] = {
      bestScore: Math.max(prev.bestScore, score),
      bestTimeSec:
        prev.bestTimeSec === null ? runTimeSec : Math.min(prev.bestTimeSec, runTimeSec),
      bestMedal: newRank > prevRank ? earnedMedal : prev.bestMedal,
      cleanClears: prev.cleanClears + (crashes === 0 ? 1 : 0),
    };

    // Auto-unlock Champion Gold Jersey once player holds 4 Gold Medals!
    let unlockedChampionGear = false;
    if (
      this.getGoldMedalCount() >= 4 &&
      !this.profile.ownedGear.includes('jersey-champion')
    ) {
      this.profile.ownedGear.push('jersey-champion');
      unlockedChampionGear = true;
    }

    this.save();

    return {
      baseCash,
      medalEarned: earnedMedal,
      newMedalBonus,
      cleanRunBonus,
      pbBonus,
      totalEarned,
      newBalance: this.profile.money,
      crashes,
      unlockedChampionGear,
    };
  }

  public buyUpgrade(id: UpgradeId): boolean {
    const def = UPGRADE_CATALOG.find((u) => u.id === id);
    if (!def) return false;
    const current = this.profile.upgrades[id];
    if (current >= 3) return false;
    const cost = def.costs[current];
    if (this.profile.money < cost) return false;

    this.profile.money -= cost;
    this.profile.upgrades[id] = current + 1;
    this.save();
    return true;
  }

  public buyOrEquipGear(gearId: string): { changed: boolean; equipped: boolean } {
    const item = PRO_GEAR_CATALOG.find((g) => g.id === gearId);
    if (!item) return { changed: false, equipped: false };

    const alreadyOwned = this.profile.ownedGear.includes(gearId);
    if (!alreadyOwned) {
      if (item.goldRequired && this.getGoldMedalCount() < item.goldRequired) {
        return { changed: false, equipped: false };
      }
      if (this.profile.money < item.cost) {
        return { changed: false, equipped: false };
      }
      this.profile.money -= item.cost;
      this.profile.ownedGear.push(gearId);
    }

    // Equip immediately onto Locker (VIP passes unlock hidden runs instead of changing colors!)
    if (item.slot === 'pass') {
      this.save();
      return { changed: true, equipped: false };
    }
    if (item.slot === 'frame') {
      this.profile.locker = {
        ...this.profile.locker,
        frameColor: item.color,
        accentColor: item.accentColor ?? this.profile.locker.accentColor,
        frameMetalness: item.metalness ?? 0.42,
        frameRoughness: item.roughness ?? 0.34,
      };
    } else if (item.slot === 'jersey') {
      this.profile.locker = { ...this.profile.locker, jerseyColor: item.color };
    } else if (item.slot === 'helmet') {
      this.profile.locker = { ...this.profile.locker, helmetColor: item.color };
    }

    this.save();
    return { changed: true, equipped: true };
  }

  public isGearEquipped(item: ProGearItem): boolean {
    if (item.slot === 'pass') {
      return this.profile.ownedGear.includes(item.id) || this.isRunUnlocked('redbull-airline');
    }
    const l = this.profile.locker;
    if (item.slot === 'frame') {
      return (
        l.frameColor.toLowerCase() === item.color.toLowerCase() &&
        Math.abs((l.frameMetalness ?? 0.42) - (item.metalness ?? 0.42)) < 0.08
      );
    }
    if (item.slot === 'jersey') {
      return l.jerseyColor.toLowerCase() === item.color.toLowerCase();
    }
    return l.helmetColor.toLowerCase() === item.color.toLowerCase();
  }

  public setLocker(cfg: LockerConfig): void {
    this.profile.locker = { ...cfg };
    this.save();
  }

  public getPhysicsModifiers(): PhysicsUpgradeMods {
    const u = this.profile.upgrades;
    const suspSteps = [1.0, 1.15, 1.28, 1.4];
    const rockSteps = [0, 0.1, 0.2, 0.3];
    const popSteps = [1.0, 1.1, 1.2, 1.3];
    const rotSteps = [1.0, 1.08, 1.16, 1.25];
    const pedalSteps = [1.0, 1.12, 1.24, 1.36];
    const speedSteps = [0, 1.35, 2.7, 4.05]; // +0 / +3 / +6 / +9 MPH
    const turnSteps = [1.0, 1.1, 1.2, 1.3];
    const bermSteps = [1.0, 1.15, 1.3, 1.45];

    return {
      landingToleranceMult: suspSteps[u.suspension],
      rockRetentionBonus: rockSteps[u.suspension],
      popMult: popSteps[u.frame],
      airRotMult: rotSteps[u.frame],
      pedalMult: pedalSteps[u.drivetrain],
      maxSpeedAddMs: speedSteps[u.drivetrain],
      turnMult: turnSteps[u.tires],
      bermDriveMult: bermSteps[u.tires],
    };
  }
}
