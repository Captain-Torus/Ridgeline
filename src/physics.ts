import * as THREE from 'three';
import { BikeParkCourse, FINISH_Z } from './course';
import { ParticleSystem } from './particles';
import { SoundEngine } from './audio';
import { LiveBountyCheck, PhysicsUpgradeMods } from './progression';
import {
  ActiveTrickState,
  BankEvent,
  LiveTrickEntry,
  TrickFeedItem,
  TrickType,
} from './types';

export interface InputState {
  forward: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  pump: boolean;
  wheelie: boolean;
  barspinRequest: boolean;
  whipLeft: boolean;
  whipRight: boolean;
  shiftTrick: boolean;
  trickRequest: TrickType | null;
}

const TRICK_DEFS: Record<TrickType, { label: string; duration: number; points: number }> = {
  barspin: { label: 'Barspin', duration: 0.56, points: 320 },
  tailwhip: { label: 'Tailwhip', duration: 0.72, points: 460 },
  tabletop: { label: 'Tabletop', duration: 0.82, points: 280 },
  superman: { label: 'Superman', duration: 0.92, points: 420 },
  nohander: { label: 'No-Hander', duration: 0.74, points: 300 },
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class BikePhysics {
  public readonly pos = new THREE.Vector3(0, 148, 2);
  public readonly vel = new THREE.Vector3(0, 0, -6);
  public readonly quat = new THREE.Quaternion();

  public heading = 0; // 0 = pointing along -Z
  public speed = 0;
  public grounded = true;
  public crashed = false;
  public finished = false;

  // Suspension & feel
  public wheelSpin = 0;
  public steerAngle = 0;
  public leanAngle = 0;
  public wheelieAngle = 0;
  public suspensionComp = 0;
  public suspensionVel = 0;
  public pumpCharge = 0;
  public whipAngle = 0;

  private wheelieSeconds = 0;
  private wheelieBarspins = 0;
  private groundBarspinActive = false;

  // Airborne rotation & Cork7-style trick state
  public airTime = 0;
  private airPitch = 0; // local pitch offset (backflip/frontflip)
  private airYaw = 0; // local spin offset (360/720)
  private airRoll = 0; // off-axis cork roll
  private airPitchVel = 0;
  private airYawVel = 0;
  private airRollVel = 0;
  private totalPitchRad = 0;
  private totalYawRad = 0;
  private maxWhipReached = 0;
  private airTricksCompleted: { label: string; points: number }[] = [];
  private airBasePoints = 0;

  public activeTrick: ActiveTrickState = {
    type: null,
    progress: 0,
    duration: 0.5,
    held: false,
    label: '',
    awarded: false,
  };

  // Scoring, streak & bank events
  public score = 0;
  public streakMultiplier = 1;
  private streakTimer = 0;
  public latestBankEvent: BankEvent | null = null;
  private bankSeq = 1;
  public bestScore = 0;
  public bestTimeSec: number | null = null;
  public runTimeSec = 0;
  public runStarted = false;
  public runCrashes = 0;
  public checkpointIndex = 0;
  private upgradeMods: PhysicsUpgradeMods = {
    landingToleranceMult: 1,
    rockRetentionBonus: 0,
    popMult: 1,
    airRotMult: 1,
    pedalMult: 1,
    maxSpeedAddMs: 0,
    turnMult: 1,
    bermDriveMult: 1,
  };
  public exposedZoneName: string | null = null;
  public proFeatureAlert: string | null = null;
  public onCliffWarning = false;
  public cliffFalling = false;
  private cliffFallTimer = 0;
  private takeoffInExposedZone = false;
  private skinnySeconds = 0;
  private wallrideSeconds = 0;
  private offroadSeconds = 0;
  private activeOffroadName: string | null = null;
  private readonly uniqueSideTrailsThisRun = new Set<string>();
  private pendingLandingBounty: LiveBountyCheck['lastLanding'] | undefined;
  private pendingClearedSkinnyLog = false;
  private pendingClearedWallride = false;
  private rockHitCooldown = 0;
  public feed: TrickFeedItem[] = [];
  public lastLandingQuality: 'STOMPED' | 'CLEAN' | 'SKETCHY' | 'BAILED' | null = null;
  public lastLandingTime = -10;
  public lastBailPenalty = 0;

  private feedSeq = 1;
  private prevPumpHeld = false;
  private crashTimer = 0;
  private dustCooldown = 0;
  private skidCooldown = 0;
  private lastSlopePitch = 0;
  private bufferedTrick: TrickType | null = null;
  private bufferedTrickTimer = 0;
  private waitingToDrop = true;
  private airForwardLocked = false;
  private airBrakeLocked = false;
  private brakeHoldSec = 0;
  private readonly smoothNormal = new THREE.Vector3(0, 1, 0);

  constructor(
    private course: BikeParkCourse,
    private readonly particles: ParticleSystem,
    private readonly sound: SoundEngine
  ) {
    this.resetToTop();
  }

  public setCourse(course: BikeParkCourse): void {
    this.course = course;
    this.resetToTop();
  }

  public setUpgradeMods(mods: PhysicsUpgradeMods): void {
    this.upgradeMods = mods;
  }

  public getCheckpointName(): string {
    const cp = this.course.checkpoints[this.checkpointIndex] ?? this.course.checkpoints[0];
    return cp.name;
  }

  public resetToTop(): void {
    this.checkpointIndex = 0;
    this.score = 0;
    this.streakMultiplier = 1;
    this.streakTimer = 0;
    this.latestBankEvent = null;
    this.runTimeSec = 0;
    this.runStarted = false;
    this.runCrashes = 0;
    this.lastBailPenalty = 0;
    this.uniqueSideTrailsThisRun.clear();
    this.pendingLandingBounty = undefined;
    this.pendingClearedSkinnyLog = false;
    this.pendingClearedWallride = false;
    this.finished = false;
    this.feed = [];
    this.respawnAtCheckpoint(0);
  }

  public respawnAtCheckpoint(index = this.checkpointIndex): void {
    const cps = this.course.checkpoints;
    const cp = cps[clamp(index, 0, cps.length - 1)];
    const cx = this.course.getCenterX(cp.z);
    const surf = this.course.sampleSurface(cx, cp.z);

    this.pos.set(cx, surf.height + 0.05, cp.z);
    // Align heading along trail tangent (-Z forward)
    this.heading = Math.atan2(-surf.trailTangent.x, -surf.trailTangent.z);
    this.waitingToDrop = index === 0;
    const startSpeed = index === 0 ? 0 : 10.5;
    this.vel.set(-Math.sin(this.heading) * startSpeed, 0, -Math.cos(this.heading) * startSpeed);
    this.speed = startSpeed;

    this.grounded = true;
    this.crashed = false;
    this.crashTimer = 0;
    this.cliffFalling = false;
    this.cliffFallTimer = 0;
    this.onCliffWarning = false;
    this.takeoffInExposedZone = false;
    this.skinnySeconds = 0;
    this.wallrideSeconds = 0;
    this.offroadSeconds = 0;
    this.activeOffroadName = null;
    this.rockHitCooldown = 0;
    this.airTime = 0;
    this.pumpCharge = 0;
    this.whipAngle = 0;
    this.leanAngle = 0;
    this.wheelieAngle = 0;
    this.wheelieSeconds = 0;
    this.wheelieBarspins = 0;
    this.groundBarspinActive = false;
    this.steerAngle = 0;
    this.suspensionComp = 0.18;
    this.suspensionVel = 0;
    this.bufferedTrick = null;
    this.bufferedTrickTimer = 0;
    this.resetAirCounters();
    this.smoothNormal.copy(surf.normal);
    this.updateGroundQuaternion(surf.normal, 0, 1);
  }

  private resetAirCounters(): void {
    this.airPitch = 0;
    this.airYaw = 0;
    this.airRoll = 0;
    this.airPitchVel = 0;
    this.airYawVel = 0;
    this.airRollVel = 0;
    this.totalPitchRad = 0;
    this.totalYawRad = 0;
    this.maxWhipReached = 0;
    this.airTricksCompleted = [];
    this.airBasePoints = 0;
    this.activeTrick = {
      type: null,
      progress: 0,
      duration: 0.5,
      held: false,
      label: '',
      awarded: false,
    };
  }

  public consumeBountyCheck(finishedNow: boolean): LiveBountyCheck {
    const check: LiveBountyCheck = {
      runId: this.course.runId,
      speedMph: this.speed * 2.23694,
      streakMultiplier: Math.floor(this.streakMultiplier),
      sideTrailsCount: this.uniqueSideTrailsThisRun.size,
      lastLanding: this.pendingLandingBounty,
      clearedSkinnyLog: this.pendingClearedSkinnyLog,
      clearedWallride: this.pendingClearedWallride,
      finishedRun: finishedNow
        ? { score: this.score, crashes: this.runCrashes }
        : undefined,
    };
    this.pendingLandingBounty = undefined;
    this.pendingClearedSkinnyLog = false;
    this.pendingClearedWallride = false;
    return check;
  }

  /**
   * Exponential bail penalty: 1st bail = -500 (-X), 2nd = -1,000 (-2X), 3rd = -2,000 (-4X), etc.
   * Discards any in-progress mid-air trick so bailed tricks NEVER count!
   */
  private applyBailPenalty(label: string, elapsed: number): number {
    this.runCrashes += 1;
    const penalty = 500 * Math.pow(2, Math.min(this.runCrashes - 1, 6));
    this.lastBailPenalty = penalty;
    this.score = Math.max(0, this.score - penalty);
    this.streakMultiplier = 1;
    this.streakTimer = 0;
    this.lastLandingQuality = 'BAILED';
    this.lastLandingTime = elapsed;
    this.latestBankEvent = {
      id: this.bankSeq++,
      points: -penalty,
      label,
      quality: 'BAILED',
      multiplier: 1,
    };
    this.pushFeed(label, -penalty, 'BAILED', elapsed);
    this.wheelieAngle = 0;
    this.wheelieSeconds = 0;
    this.wheelieBarspins = 0;
    this.groundBarspinActive = false;
    this.resetAirCounters();
    return penalty;
  }

  private bankWheelie(elapsed: number): void {
    if (this.wheelieSeconds < 0.45 && this.wheelieBarspins === 0) {
      this.wheelieSeconds = 0;
      this.wheelieBarspins = 0;
      return;
    }
    const basePts =
      Math.round(this.wheelieSeconds * 240) + this.wheelieBarspins * 350;
    const appliedStreak = Math.floor(this.streakMultiplier);
    const totalPts = Math.round(basePts * appliedStreak);
    const label =
      this.wheelieBarspins > 0
        ? this.wheelieBarspins > 1
          ? `Wheelie + ${this.wheelieBarspins}x Barspin`
          : 'Wheelie + Barspin'
        : this.wheelieSeconds >= 2.5
          ? 'Manual Master'
          : 'Wheelie';

    this.wheelieSeconds = 0;
    this.wheelieBarspins = 0;

    if (totalPts <= 0) return;
    this.score += totalPts;
    if (this.score > this.bestScore) this.bestScore = this.score;
    this.streakMultiplier = Math.min(5, this.streakMultiplier + 0.5);
    this.streakTimer = 7.0;
    this.lastLandingQuality = 'CLEAN';
    this.lastLandingTime = elapsed;
    this.latestBankEvent = {
      id: this.bankSeq++,
      points: totalPts,
      label,
      quality: 'CLEAN',
      multiplier: appliedStreak,
    };
    this.pushFeed(label, totalPts, 'CLEAN', elapsed);
    this.sound.playLanding(0.32, true);
  }

  public isWaitingToDrop(): boolean {
    return this.waitingToDrop;
  }

  /**
   * Returns every active mid-air trick with live racking-up points!
   */
  public getLiveTrickBreakdown(): { entries: LiveTrickEntry[]; total: number } {
    if (this.crashed) {
      return { entries: [], total: 0 };
    }

    // Live racking-up Wheelie & Grounded Barspin display!
    if (this.grounded) {
      const entries: LiveTrickEntry[] = [];
      if (this.wheelieSeconds > 0.25) {
        entries.push({
          key: 'wheelie',
          label: this.wheelieSeconds >= 2.5 ? 'Long Wheelie' : 'Wheelie',
          points: Math.round(this.wheelieSeconds * 240),
        });
      }
      if (this.wheelieBarspins > 0) {
        entries.push({
          key: 'w-barspin',
          label:
            this.wheelieBarspins > 1
              ? `${this.wheelieBarspins}x Wheelie Barspin`
              : 'Wheelie Barspin',
          points: this.wheelieBarspins * 350,
        });
      }
      if (this.groundBarspinActive && this.activeTrick.type === 'barspin') {
        const pts = Math.round(
          (this.wheelieSeconds > 0.15 ? 350 : 220) * clamp(this.activeTrick.progress, 0.15, 1)
        );
        entries.push({
          key: 'active-gbar',
          label: this.wheelieSeconds > 0.15 ? 'Wheelie Barspin' : 'Barspin',
          points: pts,
        });
      }
      const total = entries.reduce((sum, e) => sum + e.points, 0);
      return { entries, total };
    }

    const entries: LiveTrickEntry[] = [];
    const absPitchDeg = (Math.abs(this.totalPitchRad) * 180) / Math.PI;
    const absYawDeg = (Math.abs(this.totalYawRad) * 180) / Math.PI;
    const flips = Math.round(Math.abs(this.totalPitchRad) / (Math.PI * 1.62));
    const spins = Math.round(Math.abs(this.totalYawRad) / (Math.PI * 0.82)) * 180;

    // Live racking-up spin / flip / cork points!
    if ((flips >= 1 || absPitchDeg > 130) && (spins >= 360 || absYawDeg > 230)) {
      const dispSpin = Math.max(360, Math.round(absYawDeg / 90) * 90);
      const pts = Math.round(absYawDeg * 2.1 + absPitchDeg * 1.9);
      entries.push({
        key: 'rot',
        label: this.totalPitchRad >= 0 ? `Cork ${dispSpin}` : `Bio ${dispSpin}`,
        points: pts,
      });
    } else {
      if (absPitchDeg > 95) {
        const pts = Math.round(absPitchDeg * 1.85);
        const lbl =
          flips >= 2
            ? this.totalPitchRad > 0
              ? 'Double Backflip'
              : 'Double Frontflip'
            : this.totalPitchRad > 0
              ? 'Backflip'
              : 'Frontflip';
        entries.push({ key: 'flip', label: lbl, points: pts });
      }
      if (absYawDeg > 95) {
        const snapDeg = Math.max(180, Math.round(absYawDeg / 90) * 90);
        const pts = Math.round(absYawDeg * 1.45);
        entries.push({ key: 'spin', label: `${snapDeg} Spin`, points: pts });
      }
    }

    // Live whip racking up as you kick the bike further sideways
    if (this.maxWhipReached > 0.35) {
      const whipPts = Math.round(this.maxWhipReached * 360);
      entries.push({
        key: 'whip',
        label: this.maxWhipReached > 0.82 ? 'Huge Whip' : 'Moto Whip',
        points: whipPts,
      });
    }

    // Completed dedicated style tricks
    this.airTricksCompleted.forEach((t, idx) => {
      entries.push({
        key: `done-${idx}`,
        label: t.label,
        points: t.points,
      });
    });

    // Currently animating dedicated style trick racking up from 0 -> full points!
    if (this.activeTrick.type && !this.activeTrick.awarded) {
      const def = TRICK_DEFS[this.activeTrick.type];
      const livePts = Math.round(def.points * clamp(this.activeTrick.progress, 0.1, 1));
      entries.push({
        key: 'active-trick',
        label: def.label,
        points: livePts,
      });
    }

    // Live Air Time bonus once airborne > 0.45s
    if (this.airTime > 0.45) {
      const airPts = Math.round((this.airTime - 0.3) * 180);
      entries.push({
        key: 'air',
        label: this.airTime > 1.35 ? 'Big Air' : 'Air Time',
        points: airPts,
      });
    }

    const total = entries.reduce((sum, e) => sum + e.points, 0);
    return { entries, total };
  }

  /**
   * Computes ground clearance across the full bike footprint.
   * Because the bike now rotates around its true Center of Mass (y = 0.78m),
   * adding a small inverted-flip clearance ensures neither tires nor helmet
   * can EVER sink below the terrain at ANY flip or lean angle!
   */
  private sampleBikeFloorY(
    x: number,
    z: number,
    heading: number,
    pitchRad = 0,
    rollRad = 0
  ): number {
    const fx = -Math.sin(heading);
    const fz = -Math.cos(heading);
    const rx = Math.cos(heading);
    const rz = -Math.sin(heading);

    const hCenter = this.course.getHeightAt(x, z).height;
    const hFront = this.course.getHeightAt(x + fx * 0.68, z + fz * 0.68).height;
    const hRear = this.course.getHeightAt(x - fx * 0.66, z - fz * 0.66).height;
    const hLeft = this.course.getHeightAt(x - rx * 0.42, z - rz * 0.42).height;
    const hRight = this.course.getHeightAt(x + rx * 0.42, z + rz * 0.42).height;

    const wheelMid = (hFront + hRear) * 0.5;
    const sideMid = (hLeft + hRight) * 0.5;
    const maxEdgeLift = Math.max(0, Math.max(hFront, hRear, hLeft, hRight) - hCenter) * 0.48;
    // Account for inverted helmet/frame radius around CoM (0.78m -> max reach ~0.92m)
    const invertedAmt = (1 - Math.cos(pitchRad) * Math.cos(rollRad)) * 0.5; // 0 upright -> 1 inverted
    const flipLift = invertedAmt * 0.24;

    return Math.max(hCenter, wheelMid, sideMid) + maxEdgeLift + flipLift + 0.03;
  }

  public update(dt: number, elapsed: number, input: InputState): void {
    const safeDt = Math.min(dt, 0.045);

    // Buffer trick key presses briefly so hitting 1-5 / X right at takeoff never drops!
    if (input.trickRequest) {
      this.bufferedTrick = input.trickRequest;
      this.bufferedTrickTimer = 0.28;
    } else if (this.bufferedTrickTimer > 0) {
      this.bufferedTrickTimer -= safeDt;
      if (this.bufferedTrickTimer <= 0) {
        this.bufferedTrick = null;
      }
    }

    // Grounded / Wheelie Handlebar Spin trigger (`X`)!
    if (
      this.grounded &&
      !this.crashed &&
      !this.waitingToDrop &&
      input.barspinRequest &&
      !this.activeTrick.type &&
      this.speed > 2.5
    ) {
      this.activeTrick = {
        type: 'barspin',
        progress: 0,
        duration: 0.46,
        held: false,
        label: 'Barspin',
        awarded: false,
      };
      this.groundBarspinActive = true;
      this.bufferedTrick = null;
      this.bufferedTrickTimer = 0;
      this.sound.playTrickCue();
    }

    // Wait calmly at summit start gate until player presses W / Up / Space to drop in
    if (this.waitingToDrop) {
      if (input.forward || input.pump) {
        this.waitingToDrop = false;
        this.speed = 8.2;
      } else {
        this.sound.updateContinuous(0, true, false, false);
        return;
      }
    }

    // Update checkpoints as rider progresses down the mountain
    const cps = this.course.checkpoints;
    for (let i = this.checkpointIndex + 1; i < cps.length; i++) {
      if (this.pos.z <= cps[i].z) {
        this.checkpointIndex = i;
      }
    }

    if (!this.finished) {
      if (this.pos.z < -8) this.runStarted = true;
      if (this.runStarted) this.runTimeSec += safeDt;
      if (this.pos.z <= FINISH_Z) {
        this.finished = true;
        if (this.score > this.bestScore) this.bestScore = this.score;
        if (this.bestTimeSec === null || this.runTimeSec < this.bestTimeSec) {
          this.bestTimeSec = this.runTimeSec;
        }
      }
    }

    // Streak multiplier cools down gently if you go 7 seconds without landing a trick
    if (this.streakMultiplier > 1 && this.grounded && !this.crashed) {
      this.streakTimer -= safeDt;
      if (this.streakTimer <= 0) {
        this.streakMultiplier = 1;
      }
    }

    // Dramatic physical cliff freefall into the canyon abyss (never an abrupt freeze!)
    if (this.cliffFalling) {
      this.cliffFallTimer += safeDt;
      this.vel.y -= 19.5 * safeDt;
      this.pos.addScaledVector(this.vel, safeDt);
      // Natural slow mid-air tumble as bike plunges into canyon
      this.airPitch += 2.1 * safeDt;
      this.airRoll += 1.6 * safeDt;
      const baseYawQ = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        this.heading + this.airYaw
      );
      const pitchQ = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(1, 0, 0),
        this.airPitch
      );
      const rollQ = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 0, 1),
        this.airRoll
      );
      this.quat.copy(baseYawQ).multiply(pitchQ).multiply(rollQ);
      this.sound.updateContinuous(this.vel.length(), false, false, false);

      if (this.cliffFallTimer > 1.18) {
        this.respawnAtCheckpoint(this.checkpointIndex);
      }
      return;
    }

    // Handle crash recovery cleanly ON TOP of terrain (never buried underground!)
    if (this.crashed) {
      this.crashTimer += safeDt;
      this.vel.multiplyScalar(Math.max(0, 1 - safeDt * 3.4));
      this.pos.addScaledVector(this.vel, safeDt);
      const surf = this.course.sampleSurface(this.pos.x, this.pos.z);
      const floorY = this.sampleBikeFloorY(this.pos.x, this.pos.z, this.heading, 0, 1.35);
      this.pos.y = floorY;
      // Smoothly lay the bike flat on its side flush with the ground slope
      this.updateGroundQuaternion(surf.normal, 1.25, safeDt);
      this.sound.updateContinuous(0, true, false, false);

      if (this.crashTimer > 1.35) {
        this.respawnAtCheckpoint(this.checkpointIndex);
      }
      return;
    }

    // 3 substeps per frame keeps massive 8m+ Pro slopestyle kickers & steep landings 100% sink-proof!
    const substeps = 3;
    const subDt = safeDt / substeps;
    for (let s = 0; s < substeps; s++) {
      if (this.crashed) break;
      const surf = this.course.sampleSurface(this.pos.x, this.pos.z);

      // Suspension spring-damper solver
      const springK = 88;
      const damperC = 14;
      const springAccel = -springK * this.suspensionComp - damperC * this.suspensionVel;
      this.suspensionVel += springAccel * subDt;
      this.suspensionComp = clamp(this.suspensionComp + this.suspensionVel * subDt, -0.1, 1.0);

      if (this.grounded) {
        this.stepGrounded(subDt, elapsed, input, surf);
      } else {
        this.stepAirborne(subDt, elapsed, input);
      }
    }

    // Advance grounded / wheelie Handlebar Spin animation cleanly!
    if (this.grounded && !this.crashed && this.groundBarspinActive && this.activeTrick.type === 'barspin') {
      this.activeTrick.progress += safeDt / this.activeTrick.duration;
      if (this.activeTrick.progress >= 1) {
        this.groundBarspinActive = false;
        this.activeTrick = {
          type: null,
          progress: 0,
          duration: 0.5,
          held: false,
          label: '',
          awarded: true,
        };
        if (this.wheelieSeconds > 0.15 || input.wheelie) {
          this.wheelieBarspins += 1;
          this.sound.playLanding(0.25, true);
        } else {
          // Standalone rolling Barspin banked immediately!
          const appliedStreak = Math.floor(this.streakMultiplier);
          const pts = Math.round(220 * appliedStreak);
          this.score += pts;
          if (this.score > this.bestScore) this.bestScore = this.score;
          this.streakTimer = 7.0;
          this.lastLandingQuality = 'CLEAN';
          this.lastLandingTime = elapsed;
          this.latestBankEvent = {
            id: this.bankSeq++,
            points: pts,
            label: 'Barspin',
            quality: 'CLEAN',
            multiplier: appliedStreak,
          };
          this.pushFeed('Barspin', pts, 'CLEAN', elapsed);
          this.sound.playLanding(0.28, true);
        }
      }
    }

    // Wheelie / Manual (`V` held on ground): lifts front wheel around rear axle, racks up points & holds streak!
    const doingWheelie =
      this.grounded &&
      !this.crashed &&
      !this.finished &&
      input.wheelie &&
      !input.brake &&
      this.speed > 3.5;

    if (doingWheelie) {
      this.wheelieSeconds += safeDt;
      this.streakTimer = Math.max(this.streakTimer, 4.5);
      this.wheelieAngle += (0.62 - this.wheelieAngle) * Math.min(1, safeDt * 9.5);
    } else {
      if (this.grounded && (this.wheelieSeconds > 0 || this.wheelieBarspins > 0)) {
        this.bankWheelie(elapsed);
      }
      const targetW = this.grounded && this.groundBarspinActive ? 0.34 : 0;
      this.wheelieAngle += (targetW - this.wheelieAngle) * Math.min(1, safeDt * 12);
    }

    // Wheel rotation
    this.wheelSpin += (this.speed / 0.355) * safeDt;

    // Track active Exposed Ridge danger zone, Pro feature alerts & cliff/chasm drops!
    const expInfo = this.course.getExposureAt(this.pos.z);
    this.exposedZoneName = expInfo.zoneName;
    this.proFeatureAlert = this.course.getActiveProFeatureAlert(this.pos.z);
    const curSurf = this.course.sampleSurface(this.pos.x, this.pos.z);
    this.onCliffWarning = this.grounded && curSurf.onWarningShoulder;

    // Award Pro Skinny Log & Wallride bonuses when cleanly ridden & exited!
    if (this.grounded && curSurf.onSkinnyLog) {
      this.skinnySeconds += safeDt;
    } else if (this.skinnySeconds > 0.85 && this.grounded && !curSurf.fellIntoChasm) {
      const pts = Math.round(650 + this.skinnySeconds * 260);
      this.skinnySeconds = 0;
      this.score += pts;
      if (this.score > this.bestScore) this.bestScore = this.score;
      this.lastLandingQuality = 'STOMPED';
      this.lastLandingTime = elapsed;
      this.latestBankEvent = {
        id: this.bankSeq++,
        points: pts,
        label: 'Skinny Log Cleared',
        quality: 'STOMPED',
        multiplier: 1,
      };
      this.pushFeed('Skinny Log Cleared', pts, 'STOMPED', elapsed);
      this.pendingClearedSkinnyLog = true;
      this.sound.playLanding(0.5, true);
    } else if (!curSurf.onSkinnyLog) {
      this.skinnySeconds = 0;
    }

    if (this.grounded && curSurf.onWallride) {
      this.wallrideSeconds += safeDt;
    } else if (this.wallrideSeconds > 0.55 && this.grounded) {
      const pts = Math.round(380 + this.wallrideSeconds * 220);
      this.wallrideSeconds = 0;
      this.score += pts;
      if (this.score > this.bestScore) this.bestScore = this.score;
      this.lastLandingQuality = 'CLEAN';
      this.lastLandingTime = elapsed;
      this.latestBankEvent = {
        id: this.bankSeq++,
        points: pts,
        label: 'Timber Wallride',
        quality: 'CLEAN',
        multiplier: 1,
      };
      this.pushFeed('Timber Wallride', pts, 'CLEAN', elapsed);
      this.pendingClearedWallride = true;
      this.sound.playLanding(0.4, true);
    } else if (!curSurf.onWallride) {
      this.wallrideSeconds = 0;
    }

    if (this.rockHitCooldown > 0) this.rockHitCooldown -= safeDt;

    // Specialized Side Trail bonus on Blackwood DH (awards exact side trail name on clean rejoin!)
    if (this.grounded && curSurf.onOffroadTrail) {
      this.offroadSeconds += safeDt;
      const otInfo = this.course.getOffroadTrailOffset(
        this.pos.z,
        this.pos.x - this.course.getCenterX(this.pos.z)
      );
      if (otInfo.trail) {
        this.activeOffroadName = otInfo.trail.name;
      }
    } else if (this.offroadSeconds > 0.95 && this.grounded && !this.crashed) {
      const pts = Math.round(450 + this.offroadSeconds * 180);
      const trailLabel = this.activeOffroadName ?? 'Off-Road Alt Line';
      this.uniqueSideTrailsThisRun.add(trailLabel);
      this.offroadSeconds = 0;
      this.activeOffroadName = null;
      this.score += pts;
      if (this.score > this.bestScore) this.bestScore = this.score;
      this.lastLandingQuality = 'CLEAN';
      this.lastLandingTime = elapsed;
      this.latestBankEvent = {
        id: this.bankSeq++,
        points: pts,
        label: trailLabel,
        quality: 'CLEAN',
        multiplier: 1,
      };
      this.pushFeed(trailLabel, pts, 'CLEAN', elapsed);
      this.sound.playLanding(0.35, true);
    } else if (!curSurf.onOffroadTrail) {
      this.offroadSeconds = 0;
      this.activeOffroadName = null;
    }

    // REAL MTB ROCK PHYSICS (ZERO spring/trampoline launches!):
    // Rocks are heavy solid obstacles: clipping a rock scrubs momentum, knocks your bars/wheel
    // sideways around the boulder, and compresses your fork hard. Slamming dead-center at high speed
    // causes an Over-The-Bars boulder crash. Bunny-hop (Space) or weave clean lines to clear them!
    if (this.grounded && this.rockHitCooldown <= 0 && this.speed > 3.5) {
      const hitRock = this.course.checkRockGardenHit(this.pos.x, this.pos.z, this.pos.y);
      if (hitRock) {
        const dx = this.pos.x - hitRock.x;
        const centerRatio = Math.abs(dx) / Math.max(0.28, hitRock.radius);
        const kickDir = Math.sign(dx) || (Math.random() < 0.5 ? 1 : -1);

        const crashSpeedThresh = 18.5 + this.upgradeMods.rockRetentionBonus * 14;
        if (centerRatio < 0.45 && this.speed > crashSpeedThresh) {
          // High-speed dead-center smash into a boulder -> Over-The-Bars crash + exponential penalty!
          this.rockHitCooldown = 0.55;
          this.crashed = true;
          this.crashTimer = 0;
          this.vel.multiplyScalar(0.24);
          this.speed *= 0.24;
          this.suspensionComp = 1.0;
          this.applyBailPenalty('Smashed Boulder', elapsed);
          this.particles.spawnLandingBurst(this.pos, 1.0);
          this.sound.playCrash();
          return;
        }

        // Real solid-obstacle impact: stay grounded, scrub speed hard, knock wheel around rock, compress fork!
        this.rockHitCooldown = 0.22;
        const impactStrength = 1 - clamp(centerRatio, 0, 1); // 1 = square hit, 0 = glancing clip
        this.suspensionComp = clamp(0.65 + impactStrength * 0.35, 0.65, 1.0);
        this.suspensionVel = 1.8 + impactStrength * 1.6;
        // Heavy realistic momentum loss (Factory Suspension upgrade absorbs more of the hit!)
        const speedRetention =
          0.54 + centerRatio * 0.24 + this.upgradeMods.rockRetentionBonus * 0.35;
        this.speed = Math.max(2.5, this.speed * clamp(speedRetention, 0.52, 0.9));
        // Physical lateral knock deflecting the front wheel around the boulder
        this.pos.x += kickDir * (0.28 + impactStrength * 0.35);
        this.heading += kickDir * (0.11 + impactStrength * 0.17);
        this.leanAngle = clamp(this.leanAngle + kickDir * 0.35, -1, 1);
        this.vel.x = -Math.sin(this.heading) * this.speed;
        this.vel.z = -Math.cos(this.heading) * this.speed;
        this.particles.spawnLandingBurst(this.pos, 0.55 + impactStrength * 0.3);
        this.sound.playLanding(0.75 + impactStrength * 0.25, false);
      }
    }

    // Trigger dramatic physical freefall when blowing off a cliff rim, falling off a skinny log,
    // or dropping short into a mandatory chasm pit!
    const baseYNow = this.course.getBaseTrailY(this.pos.z);
    const fellOffSkinnyOrPit =
      curSurf.fellIntoChasm &&
      this.pos.y < baseYNow - (this.grounded ? 1.6 : 2.8);

    if ((curSurf.offCliffEdge || fellOffSkinnyOrPit) && !this.crashed && !this.cliffFalling) {
      this.cliffFalling = true;
      this.cliffFallTimer = 0;
      this.grounded = false;
      this.onCliffWarning = false;
      this.skinnySeconds = 0;

      const cxEdge = this.course.getCenterX(this.pos.z);
      const outDir = Math.sign(this.pos.x - cxEdge) || 1;
      if (curSurf.offCliffEdge) {
        this.vel.x += outDir * 3.8;
      }
      this.vel.y = Math.min(this.vel.y, 0.5);

      const activeWoodNow = this.course.getActiveWoodFeature(this.pos.z);
      const failLabel = activeWoodNow?.isSkinny
        ? 'Fell Off Log'
        : fellOffSkinnyOrPit
          ? 'Shorted The Gap'
          : 'Over The Edge';

      this.applyBailPenalty(failLabel, elapsed);
      this.particles.spawnLandingBurst(this.pos, 0.8);
      return;
    }

    // Steep Chute towering-basalt canyon wall containment on Blackwood DH (no wall-clipping!)
    const chuteInfo = this.course.getSteepChuteAt(this.pos.z);
    const mandatoryHalfW = this.course.getMandatoryCorridorHalfWidth(this.pos.z);
    const cx = this.course.getCenterX(this.pos.z);
    const lat = this.pos.x - cx;
    const absLat = Math.abs(lat);

    if (chuteInfo.strength > 0.35 && chuteInfo.chute && !this.crashed) {
      const maxChuteLat = chuteInfo.chute.floorHalfW + 2.2;
      if (absLat > maxChuteLat) {
        const wallSide = Math.sign(lat) || 1;
        this.pos.x = cx + wallSide * maxChuteLat;
        this.speed *= 0.9;
        this.vel.x = -wallSide * Math.max(1.8, Math.abs(this.vel.x) * 0.35);
        const trailYaw = Math.atan2(-curSurf.trailTangent.x, -curSurf.trailTangent.z);
        this.heading += normalizeAngle(trailYaw - this.heading) * Math.min(1, safeDt * 10) - wallSide * 0.06;
        this.particles.spawnLandingBurst(this.pos, 0.3);
      }
    } else if (mandatoryHalfW !== null && absLat > mandatoryHalfW) {
      this.pos.x = cx + Math.sign(lat) * mandatoryHalfW;
      this.vel.x *= 0.25;
      const trailYaw = Math.atan2(-curSurf.trailTangent.x, -curSurf.trailTangent.z);
      this.heading += normalizeAngle(trailYaw - this.heading) * Math.min(1, safeDt * 10);
    } else if (expInfo.exposure < 0.35 && !curSurf.onSkinnyLog && !curSurf.fellIntoChasm) {
      const isBlackwood = this.course.runId === 'blackwood-dh';
      const nearOffroad =
        isBlackwood &&
        (curSurf.onOffroadTrail ||
          this.course.getOffroadTrailOffset(this.pos.z, lat).dist < 7.5);
      // Never pull the rider back toward centerline while riding Blackwood's 24-30m deep-forest side trails!
      if (!nearOffroad && absLat > (isBlackwood ? 14.5 : 11.5) && this.grounded && !this.crashed) {
        const pullHeading = Math.atan2(-(-Math.sign(lat) * 0.55), -(-1.0));
        const backDiff = normalizeAngle(pullHeading - this.heading);
        const strength = clamp((absLat - (isBlackwood ? 14.5 : 11.5)) / 14, 0, 1) * 2.0;
        this.heading += backDiff * strength * safeDt;
      }
      const maxOuterLat = isBlackwood ? 46 : 26;
      if (absLat > maxOuterLat) {
        this.pos.x = cx + Math.sign(lat) * maxOuterLat;
        this.vel.x *= 0.4;
      }
    }

    // Continuous procedural MTB audio (louder scree/gravel rattle on the warning shoulder!)
    const drifting =
      this.grounded &&
      ((this.speed > 7 && (input.brake || Math.abs(this.leanAngle) > 0.65)) ||
        curSurf.onWarningShoulder);
    this.sound.updateContinuous(this.speed, this.grounded, input.forward, drifting);
  }

  private stepGrounded(
    dt: number,
    elapsed: number,
    input: InputState,
    surf: ReturnType<BikeParkCourse['sampleSurface']>
  ): void {
    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);

    // Responsive carving turn rate (boosted by Enduro Grip Tires upgrade!)
    const speedFactor = clamp(this.speed / 16, 0.35, 1.15);
    const turnRate = (1.95 / (0.65 + speedFactor * 0.45)) * this.upgradeMods.turnMult;
    this.heading += steerInput * turnRate * dt;

    // Berm-following guidance:
    // - ZERO auto-assist on Skinny Tree Trunks (pure rider balance!)
    // - Raw harsh Blackwood DH (0.08), tight Pro Apex (0.14), Red Rock (0.22), Pine Flow (0.42)
    if (surf.onTrail && !surf.onSkinnyLog) {
      const trailYaw = Math.atan2(-surf.trailTangent.x, -surf.trailTangent.z);
      const yawDiff = normalizeAngle(trailYaw - this.heading);
      if (Math.abs(yawDiff) < 0.85) {
        const assist =
          this.course.runId === 'blackwood-dh'
            ? 0.08
            : this.course.runId === 'apex-slopestyle'
              ? 0.14
              : this.course.runId === 'red-rock'
                ? 0.22
                : 0.42;
        this.heading += yawDiff * assist * dt;
      }
    }

    const fwd = new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading));
    // Project forward onto surface plane
    const slopeFwd = fwd.clone().addScaledVector(surf.normal, -fwd.dot(surf.normal)).normalize();
    const slopePitch = Math.asin(clamp(slopeFwd.y, -0.8, 0.8));

    // Downhill gravity carries strong natural speed (especially steep Rampage chutes!)
    const gravityAlongSlope = -9.81 * this.course.gravityScale * slopeFwd.y;
    let accel = gravityAlongSlope;

    // Responsive acceleration + smooth speed control (boosted by Pro Drivetrain upgrade!)
    const effectiveMaxSpeed = this.course.maxSpeedMs + this.upgradeMods.maxSpeedAddMs;
    if (input.forward && !this.finished) {
      const lowSpeedPunch = this.speed < 12 ? 3.2 : 0;
      const pedalBoost =
        (Math.max(0, 1 - this.speed / (effectiveMaxSpeed * 0.96)) * 11.8 + lowSpeedPunch) *
        this.upgradeMods.pedalMult;
      accel += pedalBoost;
    }
    if (input.brake) {
      this.brakeHoldSec = Math.min(1.0, this.brakeHoldSec + dt * 2.0);
      const gentleBrake = 5.5 + this.brakeHoldSec * 10.5;
      accel -= gentleBrake;
    } else {
      this.brakeHoldSec = 0;
    }

    // Gentle cruise floor on downhill trail so you don't have to spam W before jumps
    const cruiseFloor =
      this.course.runId === 'redbull-airline'
        ? 18.2
        : this.course.runId === 'red-rock' || this.course.runId === 'blackwood-dh'
          ? 16.8
          : this.course.runId === 'apex-slopestyle'
            ? 16.0
            : 13.5;
    if (!input.brake && !this.finished && (surf.onTrail || surf.onWood) && this.speed < cruiseFloor) {
      accel += (cruiseFloor - this.speed) * 0.95;
    }

    // Pumping downhill + exhilarating speed surge on Timber Wallrides & Specialized Speed Berms!
    if (input.pump && slopeFwd.y < -0.05) {
      accel += 2.6 * this.upgradeMods.bermDriveMult;
    }
    if (surf.onWallride) {
      accel += 3.8 * this.upgradeMods.bermDriveMult;
    }
    if (surf.onOffroadTrail && this.course.runId === 'blackwood-dh') {
      const ot = this.course.getOffroadTrailOffset(
        this.pos.z,
        this.pos.x - this.course.getCenterX(this.pos.z)
      );
      if (ot.trail?.isSpeedBerm) {
        accel += 3.2 * this.upgradeMods.bermDriveMult;
      }
    }

    // Rolling resistance + aerodynamic drag
    const dragCoeff =
      surf.onTrail || surf.onWood
        ? this.course.runId === 'redbull-airline'
          ? 0.0122
          : this.course.runId === 'red-rock' || this.course.runId === 'blackwood-dh'
            ? 0.0134
            : this.course.runId === 'apex-slopestyle'
              ? 0.014
              : 0.0162
        : 0.022;
    // Natural rolling resistance — shallow creek splash barely slows you (clean roll-through!)
    const rollResist =
      surf.inStreamWater ? 0.85 : surf.onTrail || surf.onWood ? 0.5 : 1.35;
    accel -= this.speed * this.speed * dragCoeff + rollResist;

    if (this.finished) {
      accel -= 5.8;
    }

    this.speed = clamp(this.speed + accel * dt, 0, effectiveMaxSpeed);

    // Build velocity along slope
    this.vel.copy(slopeFwd).multiplyScalar(this.speed);

    // Pump & Pop charging (`Space`) — Carbon Frame upgrade boosts bunny-hop height!
    if (input.pump) {
      this.pumpCharge = clamp(this.pumpCharge + dt * 2.4, 0, 1);
    } else if (this.prevPumpHeld && this.pumpCharge > 0.12) {
      // Manual Pop / Bunny-hop on release!
      const popVy =
        (5.4 + this.pumpCharge * 4.8 + (surf.onLip ? 2.6 : 0)) * this.upgradeMods.popMult;
      this.launchAirborne(popVy, slopePitch, false, input, elapsed);
      this.prevPumpHeld = false;
      return;
    } else {
      this.pumpCharge = Math.max(0, this.pumpCharge - dt * 4.5);
    }
    this.prevPumpHeld = input.pump;

    // Advance position
    const prevY = this.pos.y;
    this.pos.addScaledVector(this.vel, dt);

    // Keep bike inside cedar side curbs on standard bridges/kickers,
    // BUT NEVER add invisible guardrails on Skinny Tree Trunks or Wallrides!
    const curLat = this.pos.x - this.course.getCenterX(this.pos.z);
    const activeWood = this.course.getActiveWoodFeature(this.pos.z, curLat);
    if (activeWood && surf.onWood && !activeWood.isSkinny && !activeWood.isWallride) {
      const bridgeCx = this.course.getCenterX(this.pos.z) + (activeWood.lateralOffset ?? 0);
      const maxRail = activeWood.width - 0.65;
      const lat = this.pos.x - bridgeCx;
      if (Math.abs(lat) > maxRail) {
        this.pos.x = bridgeCx + Math.sign(lat) * maxRail;
        const trailYaw = Math.atan2(-surf.trailTangent.x, -surf.trailTangent.z);
        this.heading += normalizeAngle(trailYaw - this.heading) * Math.min(1, dt * 8);
      }
    }

    // Re-sample terrain & two-wheel floor clearance at new position
    const nextSurf = this.course.sampleSurface(this.pos.x, this.pos.z);
    const nextFloorY = this.sampleBikeFloorY(this.pos.x, this.pos.z, this.heading);

    // Natural kicker lip / bridge drop / whale-tail launch detection!
    // Never prematurely launch mid-bridge, mid-whale-tail, or mid-skinny-log!
    const expectedY = prevY + this.vel.y * dt;
    const dropGap = expectedY - nextFloorY;
    const midBridge = Boolean(
      activeWood &&
        (activeWood.isDrop ||
          activeWood.isWhaleTail ||
          activeWood.isTrickBox ||
          (activeWood.isSkinny && nextSurf.onSkinnyLog)) &&
        this.pos.z > activeWood.zLip + 0.55
    );

    if (!midBridge && dropGap > 0.22 && this.speed > 7.5) {
      // Automatic kicker / drop launch! Red Bull AirLine Super Big Air booters deliver massive hangtime!
      const isBigAirRedBull =
        this.course.runId === 'redbull-airline' && surf.onWood && !activeWood?.isDrop;
      const proBonus = isBigAirRedBull
        ? (activeWood?.height ?? 0) >= 10.0
          ? 5.4
          : 3.2
        : this.course.runId === 'blackwood-dh' && surf.onWood
          ? 2.2
          : this.course.runId === 'apex-slopestyle' && surf.onWood
            ? 1.45
            : 0;
      const extraPop =
        (this.pumpCharge * (4.6 + proBonus * 0.65) +
          (surf.onLip || surf.onWood ? 2.4 + proBonus : 0)) *
        this.upgradeMods.popMult;
      this.vel.y =
        Math.max(this.vel.y, surf.onWood && activeWood?.isDrop ? 0.9 : 2.3) + extraPop;
      if (isBigAirRedBull && (activeWood?.height ?? 0) >= 10.0) {
        this.vel.x *= 1.1;
        this.vel.z *= 1.1;
      }
      this.launchAirborne(0, this.lastSlopePitch, true, input, elapsed);
      return;
    }

    // Keep tires firmly ON TOP of the dirt / wood ramp (never sinking!)
    this.pos.y = nextFloorY;
    this.lastSlopePitch = slopePitch;

    // Smooth steering, carving lean, and upright whip recovery
    this.steerAngle += (steerInput * 0.65 - this.steerAngle) * Math.min(1, dt * 11);
    const targetLean = clamp(steerInput * clamp(this.speed / 14, 0.2, 1.0) + nextSurf.bankAngle * 0.9, -1, 1);
    this.leanAngle += (targetLean - this.leanAngle) * Math.min(1, dt * 9);
    this.whipAngle *= Math.max(0, 1 - dt * 10);

    this.smoothNormal.lerp(nextSurf.normal, Math.min(1, dt * 12)).normalize();
    this.updateGroundQuaternion(this.smoothNormal, this.leanAngle * 0.42, dt);

    // Visceral loose-scree suspension chatter & heavy dust when riding the 2.2m warning shoulder!
    if (nextSurf.onWarningShoulder && this.speed > 4) {
      this.suspensionComp = clamp(
        this.suspensionComp + Math.sin(elapsed * 46) * 0.08,
        0,
        0.95
      );
    }

    // Roost dust / water spray particles behind rear tire!
    this.dustCooldown -= dt;
    this.skidCooldown -= dt;
    const carvingHard =
      Math.abs(this.leanAngle) > 0.42 ||
      input.brake ||
      nextSurf.onWarningShoulder ||
      nextSurf.inStreamWater;
    if (this.speed > 5.5 && !nextSurf.onWood && this.dustCooldown <= 0) {
      this.dustCooldown = carvingHard ? 0.025 : 0.065;
      const rearWorld = new THREE.Vector3(0, 0.12, 0.65)
        .applyQuaternion(this.quat)
        .add(this.pos);
      const kickVel = fwd
        .clone()
        .multiplyScalar(-this.speed * 0.22)
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 1.8 - this.leanAngle * 2.2,
            0.7 + Math.random() * 1.1,
            (Math.random() - 0.5) * 1.4
          )
        );
      this.particles.spawnDust(
        rearWorld,
        kickVel,
        carvingHard ? 0.55 : 0.35,
        carvingHard ? 2.2 : 1.4,
        carvingHard ? 0.72 : 0.48,
        carvingHard ? 0.55 : 0.32
      );
    }

    if (carvingHard && this.speed > 8 && !nextSurf.onWood && this.skidCooldown <= 0) {
      this.skidCooldown = 0.045;
      const rearWorld = new THREE.Vector3(0, 0.02, 0.62)
        .applyQuaternion(this.quat)
        .add(this.pos);
      this.particles.addSkidMark(rearWorld, nextSurf.normal, this.heading);
    }
  }

  private launchAirborne(
    addVy: number,
    takeoffPitch: number,
    fromLip = false,
    input?: InputState,
    elapsed = 0
  ): void {
    // Bank any active wheelie smoothly before taking flight!
    if (this.wheelieSeconds >= 0.45 || this.wheelieBarspins > 0) {
      this.bankWheelie(elapsed);
    } else {
      this.wheelieSeconds = 0;
      this.wheelieBarspins = 0;
    }
    this.wheelieAngle = 0;
    this.groundBarspinActive = false;
    this.grounded = false;
    this.airTime = 0;
    this.vel.y += addVy;
    // Slight speed boost on lip pop so clearing big gaps feels awesome
    if (fromLip && this.pumpCharge > 0.1) {
      this.vel.x *= 1.07;
      this.vel.z *= 1.07;
    }
    this.pumpCharge = 0;
    this.suspensionComp = -0.06; // fork tops out cleanly on takeoff!
    this.suspensionVel = 0;
    this.resetAirCounters();
    // Prevent accidental frontflip/backflip from holding W/S while riding up a jump lip!
    // Release and press W/S once airborne to intentionally flip.
    this.airForwardLocked = Boolean(input?.forward);
    this.airBrakeLocked = Boolean(input?.brake);
    this.takeoffInExposedZone = this.course.getExposureAt(this.pos.z).exposure > 0.35;
    this.airPitch = clamp(takeoffPitch, -0.25, 0.5);
    this.sound.playPop();
  }

  private stepAirborne(dt: number, elapsed: number, input: InputState): void {
    this.airTime += dt;

    // Release flip lock as soon as player lifts the key they were holding on takeoff
    if (!input.forward) this.airForwardLocked = false;
    if (!input.brake) this.airBrakeLocked = false;

    // Slightly floaty freeride gravity (extra floaty Super Big Air hangtime on Red Bull AirLine!)
    const gravity = this.course.runId === 'redbull-airline' ? 13.8 : 15.8;
    this.vel.y -= gravity * dt;
    this.pos.addScaledVector(this.vel, dt);
    this.speed = Math.hypot(this.vel.x, this.vel.z);

    // --- Cork7-style Smooth Physics-Driven Air Rotation ---
    const canFrontflip = input.forward && !this.airForwardLocked;
    const canBackflip = input.brake && !this.airBrakeLocked;
    const pitchIn = (canBackflip ? 1 : 0) - (canFrontflip ? 1 : 0); // S = Backflip (+), W = Frontflip (-)
    const yawIn = (input.left ? 1 : 0) - (input.right ? 1 : 0); // A = Left spin (+), D = Right spin (-)

    const pitchTarget = pitchIn * 5.6 * this.upgradeMods.airRotMult;
    const yawTarget = yawIn * 6.4 * this.upgradeMods.airRotMult;
    const rotBlend = 1 - Math.exp(-7.5 * dt);

    if (pitchIn !== 0) {
      this.airPitchVel += (pitchTarget - this.airPitchVel) * rotBlend;
    } else {
      this.airPitchVel *= Math.exp(-5.4 * dt);
      const normPitch = normalizeAngle(this.airPitch);
      if (Math.abs(normPitch) < 0.78) {
        this.airPitch -= normPitch * (1 - Math.exp(-3.0 * dt));
      }
    }

    if (yawIn !== 0) {
      this.airYawVel += (yawTarget - this.airYawVel) * rotBlend;
    } else {
      this.airYawVel *= Math.exp(-5.8 * dt);
    }

    // Off-axis Cork roll flows smoothly when spinning + flipping together
    const corkTarget = pitchIn !== 0 && yawIn !== 0 ? pitchIn * yawIn * 2.5 : 0;
    if (corkTarget !== 0) {
      this.airRollVel += (corkTarget - this.airRollVel) * (1 - Math.exp(-6.0 * dt));
    } else {
      this.airRollVel *= Math.exp(-6.2 * dt);
      this.airRoll -= normalizeAngle(this.airRoll) * (1 - Math.exp(-4.4 * dt));
    }

    const dPitch = this.airPitchVel * dt;
    const dYaw = this.airYawVel * dt;
    this.airPitch += dPitch;
    this.airYaw += dYaw;
    this.airRoll += this.airRollVel * dt;

    this.totalPitchRad += dPitch;
    this.totalYawRad += dYaw;

    // Fluid spring-eased Moto Whip (`Q` / `E`)
    const whipTarget = (input.whipRight ? 1 : 0) - (input.whipLeft ? 1 : 0);
    const whipBlend = 1 - Math.exp(-(whipTarget !== 0 ? 7.2 : 6.4) * dt);
    this.whipAngle += (whipTarget - this.whipAngle) * whipBlend;
    this.maxWhipReached = Math.max(this.maxWhipReached, Math.abs(this.whipAngle));

    // Dedicated key-based style tricks (`1`-`5` / `J K L I U` / `Shift` tabletop)
    const wantedTrick = this.bufferedTrick ?? (input.shiftTrick ? 'tabletop' : null);
    if (wantedTrick && !this.activeTrick.type && this.airTime > 0.05) {
      const def = TRICK_DEFS[wantedTrick];
      this.activeTrick = {
        type: wantedTrick,
        progress: 0,
        duration: def.duration,
        held: false,
        label: def.label,
        awarded: false,
      };
      this.bufferedTrick = null;
      this.bufferedTrickTimer = 0;
      this.sound.playTrickCue();
    }

    if (this.activeTrick.type) {
      this.activeTrick.progress += dt / this.activeTrick.duration;
      if (this.activeTrick.progress >= 1) {
        const def = TRICK_DEFS[this.activeTrick.type];
        this.airTricksCompleted.push({ label: def.label, points: def.points });
        this.airBasePoints += def.points;
        this.activeTrick = {
          type: null,
          progress: 0,
          duration: 0.5,
          held: false,
          label: '',
          awarded: true,
        };
      }
    }

    // Build air orientation quaternion
    const baseYawQ = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      this.heading + this.airYaw
    );
    const pitchQ = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(1, 0, 0),
      this.airPitch
    );
    const rollQ = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 0, 1),
      this.airRoll
    );
    this.quat.copy(baseYawQ).multiply(pitchQ).multiply(rollQ);

    // Check terrain touchdown with full tilt clearance so angled landings NEVER sink below ground!
    const surf = this.course.sampleSurface(this.pos.x, this.pos.z);
    const floorY = this.sampleBikeFloorY(
      this.pos.x,
      this.pos.z,
      this.heading + this.airYaw,
      this.airPitch,
      this.airRoll
    );
    if (this.pos.y <= floorY && this.vel.y <= 3.0) {
      this.pos.y = floorY;
      this.handleLanding(surf, elapsed);
    }
  }

  private handleLanding(
    surf: ReturnType<BikeParkCourse['sampleSurface']>,
    elapsed: number
  ): void {
    // Capture live trick breakdown BEFORE resetting grounded/air counters!
    const live = this.getLiveTrickBreakdown();
    const landedHeading = normalizeAngle(this.heading + this.airYaw);

    this.pos.y = this.sampleBikeFloorY(this.pos.x, this.pos.z, landedHeading);
    this.grounded = true;

    const impactSpeed = Math.max(0, -this.vel.y);
    const impactIntensity = clamp(impactSpeed / 15, 0.2, 1.0);

    // Evaluate alignment: allow landing smoothly in the direction you are facing!
    const pitchErr = Math.abs(normalizeAngle(this.airPitch));
    const rollErr = Math.abs(normalizeAngle(this.airRoll));

    const flightHeading =
      this.speed > 2 ? Math.atan2(-this.vel.x, -this.vel.z) : landedHeading;
    const trailHeading = Math.atan2(-surf.trailTangent.x, -surf.trailTangent.z);
    // Landing aligned with EITHER flight direction OR the trail below OR clean 180/360 feels super natural
    const errFlight = Math.abs(normalizeAngle(landedHeading - flightHeading));
    const errTrail = Math.abs(normalizeAngle(landedHeading - trailHeading));
    const yawErr = Math.min(errFlight, errTrail);

    const unfinishedTrick =
      this.activeTrick.type !== null &&
      this.activeTrick.progress > 0.15 &&
      this.activeTrick.progress < 0.82;

    const totalErr =
      pitchErr * 1.15 + yawErr * 0.45 + rollErr * 0.8 + Math.abs(this.whipAngle) * 0.42;

    // LAND IN THE EXACT DIRECTION YOU WERE FACING!
    // Redirect bike velocity smoothly along the bike's landed facing direction.
    this.heading = landedHeading;
    const fwdFlat = new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading));
    const slopeFwd = fwdFlat
      .clone()
      .addScaledVector(surf.normal, -fwdFlat.dot(surf.normal))
      .normalize();
    // Slight momentum scrub only if landing super sideways (> 55 deg) relative to flight path
    const effectiveMaxSpeed = this.course.maxSpeedMs + this.upgradeMods.maxSpeedAddMs;
    const turnScrub = errFlight > 0.95 ? 0.86 : 1.0;
    this.speed = clamp(this.speed * turnScrub, 0, effectiveMaxSpeed);
    this.vel.copy(slopeFwd).multiplyScalar(this.speed);

    const trickNames = live.entries
      .filter((e) => e.key !== 'air' || live.entries.length === 1)
      .map((e) => e.label);
    const hadTrick = live.total > 0 && (trickNames.length > 0 || this.airTime > 0.55);

    // Bail check (Factory Suspension upgrade widens safe landing tolerance!)
    // Bailed trick does NOT count, and score takes exponential penalty (-500, -1000, -2000, -4000...)!
    const landTol = this.upgradeMods.landingToleranceMult;
    if (
      pitchErr > Math.min(1.85, 1.38 * landTol) ||
      (totalErr > 2.35 * landTol && pitchErr > 0.8 * landTol) ||
      (unfinishedTrick && this.activeTrick.type === 'tailwhip')
    ) {
      this.crashed = true;
      this.crashTimer = 0;
      const bailLabel = trickNames.length ? `${trickNames.join(' + ')} (Lost)` : 'Crashed';
      this.applyBailPenalty(bailLabel, elapsed);
      this.particles.spawnLandingBurst(this.pos, 1.0);
      this.sound.playCrash();
      return;
    }

    // Suspension slam + dust plume
    this.suspensionComp = clamp(0.25 + impactIntensity * 0.72, 0.25, 0.98);
    this.suspensionVel = impactIntensity * 2.2;
    this.particles.spawnLandingBurst(this.pos, impactIntensity);

    if (hadTrick) {
      let quality: 'STOMPED' | 'CLEAN' | 'SKETCHY' = 'CLEAN';
      let mult = 1.0;

      if (totalErr < 0.45 * landTol && !unfinishedTrick) {
        quality = 'STOMPED';
        mult = 1.3;
        this.speed = Math.min(effectiveMaxSpeed, this.speed + 2.2);
      } else if (totalErr > 1.05 * landTol || unfinishedTrick) {
        quality = 'SKETCHY';
        mult = 0.7;
        this.speed *= 0.88;
      }

      const appliedStreak = Math.floor(this.streakMultiplier);
      const exposedBonus =
        this.takeoffInExposedZone || surf.exposure > 0.35 ? 2 : 1;
      const finalPts = Math.round(live.total * mult * appliedStreak * exposedBonus);

      // Immediately bank into score + emit fast fly-to-score event!
      this.score += finalPts;
      if (this.score > this.bestScore) this.bestScore = this.score;

      this.streakMultiplier = Math.min(5, this.streakMultiplier + (quality === 'STOMPED' ? 1 : 0.5));
      this.streakTimer = 7.0;
      this.lastLandingQuality = quality;
      this.lastLandingTime = elapsed;

      const labelStr = trickNames.join(' + ');
      this.latestBankEvent = {
        id: this.bankSeq++,
        points: finalPts,
        label: labelStr,
        quality,
        multiplier: appliedStreak,
      };
      this.pushFeed(labelStr, finalPts, quality, elapsed);
      this.sound.playLanding(impactIntensity, quality === 'STOMPED');

      // Record rich landing telemetry for instant live Bounty checks!
      const absPitchDeg = (Math.abs(this.totalPitchRad) * 180) / Math.PI;
      const absYawDeg = (Math.abs(this.totalYawRad) * 180) / Math.PI;
      const flips = Math.round(Math.abs(this.totalPitchRad) / (Math.PI * 1.62));
      const hadAnyCork =
        (flips >= 1 || absPitchDeg > 130) && absYawDeg > 230;
      const hadCork720 = hadAnyCork && absYawDeg >= 630;
      const hadDoubleFlip = flips >= 2;
      this.pendingLandingBounty = {
        points: finalPts,
        airTime: this.airTime,
        trickLabels: trickNames,
        styleTricksCount: this.airTricksCompleted.length,
        hadDoubleFlip,
        hadCork720,
        hadAnyCork,
        inExposedZone: exposedBonus > 1,
        quality,
      };
    } else {
      if (this.airTime >= 3.0) {
        this.pendingLandingBounty = {
          points: 0,
          airTime: this.airTime,
          trickLabels: [],
          styleTricksCount: 0,
          hadDoubleFlip: false,
          hadCork720: false,
          hadAnyCork: false,
          inExposedZone: false,
          quality: 'CLEAN',
        };
      }
      this.sound.playLanding(impactIntensity, false);
    }

    this.resetAirCounters();
    this.smoothNormal.copy(surf.normal);
    this.updateGroundQuaternion(surf.normal, this.leanAngle * 0.35, 1);
  }

  private pushFeed(
    title: string,
    points: number,
    quality: TrickFeedItem['quality'],
    timestamp: number
  ): void {
    this.feed.unshift({
      id: this.feedSeq++,
      title,
      points,
      quality,
      timestamp,
    });
    if (this.feed.length > 4) {
      this.feed.pop();
    }
  }

  private updateGroundQuaternion(
    normal: THREE.Vector3,
    leanRoll: number,
    dt: number
  ): void {
    // Forward vector along heading projected onto ground normal
    const fwdFlat = new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading));
    const right = new THREE.Vector3().crossVectors(fwdFlat, normal).normalize();
    const fwd = new THREE.Vector3().crossVectors(normal, right).normalize();

    // Basis matrix where local -Z = fwd, +Y = normal, +X = right
    const m = new THREE.Matrix4().makeBasis(right, normal, fwd.clone().negate());
    const targetQ = new THREE.Quaternion().setFromRotationMatrix(m);

    // Apply stylish carving lean roll around local forward axis
    const leanQ = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 0, 1),
      leanRoll
    );
    targetQ.multiply(leanQ);

    if (dt >= 0.99) {
      this.quat.copy(targetQ);
    } else {
      this.quat.slerp(targetQ, Math.min(1, dt * 14));
    }
  }
}
