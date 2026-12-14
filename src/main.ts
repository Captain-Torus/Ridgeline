import * as THREE from 'three';
import './style.css';
import { AtmosphereSystem } from './atmosphere';
import { BikeParkCourse, FINISH_Z } from './course';
import { BikeRiderRig } from './bikeRider';
import { ParticleSystem } from './particles';
import { SoundEngine } from './audio';
import { BikePhysics, InputState } from './physics';
import { CareerManager } from './progression';
import { CloudService } from './cloud';
import { GameUI } from './ui';
import {
  AtmospherePresetId,
  CameraMode,
  RunId,
  RunPayoutSummary,
  TrickType,
} from './types';

const ATMOSPHERE_ORDER: AtmospherePresetId[] = ['alpine', 'golden', 'sunset'];
const CAMERA_ORDER: CameraMode[] = ['chase', 'close', 'helmet', 'orbit'];

class RidgelineGame {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly atmosphere: AtmosphereSystem;
  private readonly courses = new Map<RunId, BikeParkCourse>();
  private course: BikeParkCourse;
  private readonly rig: BikeRiderRig;
  private readonly particles: ParticleSystem;
  private readonly sound: SoundEngine;
  private readonly career: CareerManager;
  private readonly cloud: CloudService;
  private readonly physics: BikePhysics;
  private readonly ui: GameUI;

  private readonly keys = new Set<string>();
  private pendingTrick: TrickType | null = null;
  private pendingBarspin = false;

  private atmosphereIdx = 0;
  private cameraIdx = 0;
  private bloomEnabled = true;
  private lockerOrbiting = false;
  private shopOpen = false;
  private bountyOpen = false;
  private cloudModalOpen = false;
  private homeOpen = true;
  private orbitAngle = 0.65;
  private lastPayout: RunPayoutSummary | null = null;

  // Smooth chase camera state
  private readonly camPos = new THREE.Vector3(0, 152, 8);
  private readonly camLookAt = new THREE.Vector3(0, 149, -6);
  private camYaw = 0;
  private currentFov = 64;

  // Timing & FPS
  private lastTime = performance.now();
  private elapsed = 0;
  private fps = 60;

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      64,
      window.innerWidth / window.innerHeight,
      0.15,
      1900
    );

    // Core systems (Morning default + lazy-cached multi-run courses!)
    this.atmosphere = new AtmosphereSystem(this.renderer, this.scene, this.camera);
    this.course = new BikeParkCourse('pine-line');
    this.courses.set('pine-line', this.course);
    this.scene.add(this.course.group);
    this.atmosphere.setBiome(this.course.biome);

    this.career = new CareerManager();
    this.cloud = new CloudService();
    this.rig = new BikeRiderRig(this.career.profile.locker);
    this.scene.add(this.rig.root);

    this.particles = new ParticleSystem();
    this.scene.add(this.particles.group);

    this.sound = new SoundEngine();
    this.physics = new BikePhysics(this.course, this.particles, this.sound);
    this.physics.setUpgradeMods(this.career.getPhysicsModifiers());

    // Sync initial bike & camera position cleanly
    this.rig.root.position.copy(this.physics.pos);
    this.rig.comPivot.quaternion.copy(this.physics.quat);
    this.camPos.copy(this.physics.pos).add(new THREE.Vector3(0, 3.6, 7.2));
    this.camLookAt.copy(this.physics.pos).add(new THREE.Vector3(0, 1.4, -6));

    // HUD, Pro Bike Shop, Bounties, Cloud Account & Locker UI
    this.ui = new GameUI(container, this.career, this.cloud, {
      onCycleAtmosphere: () => this.cycleAtmosphere(),
      onCycleCamera: () => this.cycleCamera(),
      onToggleSound: () => this.sound.setEnabled(!this.sound.enabled),
      onToggleMusic: () => {
        this.sound.unlock();
        this.sound.setMusicEnabled(!this.sound.musicEnabled);
      },
      onToggleBloom: () => {
        this.bloomEnabled = !this.bloomEnabled;
        this.atmosphere.setBloomEnabled(this.bloomEnabled);
      },
      onResetRun: () => {
        this.lastPayout = null;
        this.physics.resetToTop();
        this.snapCameraBehindBike();
      },
      onRespawnCheckpoint: () => {
        this.physics.respawnAtCheckpoint();
        this.snapCameraBehindBike();
      },
      onLockerChange: (cfg) => {
        this.rig.applyLocker(cfg);
        this.cloud.scheduleProfileSave(this.career.profile);
      },
      onLockerToggle: (open) => {
        this.lockerOrbiting = open;
        if (!open && !this.homeOpen && !this.shopOpen && !this.cloudModalOpen) {
          this.snapCameraBehindBike();
        }
      },
      onShopToggle: (open) => {
        this.shopOpen = open;
        this.keys.clear();
        if (!open && !this.homeOpen && !this.lockerOrbiting && !this.bountyOpen && !this.cloudModalOpen) {
          this.snapCameraBehindBike();
        }
      },
      onBountyToggle: (open) => {
        this.bountyOpen = open;
        this.keys.clear();
        if (!open && !this.homeOpen && !this.lockerOrbiting && !this.shopOpen && !this.cloudModalOpen) {
          this.snapCameraBehindBike();
        }
      },
      onCloudModalToggle: (open) => {
        this.cloudModalOpen = open;
        this.keys.clear();
        if (!open && !this.homeOpen && !this.lockerOrbiting && !this.shopOpen && !this.bountyOpen) {
          this.snapCameraBehindBike();
        }
      },
      onCareerUpdated: () => {
        this.physics.setUpgradeMods(this.career.getPhysicsModifiers());
        this.cloud.scheduleProfileSave(this.career.profile);
      },
      onHomeToggle: (open) => {
        this.homeOpen = open;
        this.keys.clear();
        if (!open && !this.lockerOrbiting && !this.shopOpen && !this.cloudModalOpen) {
          this.snapCameraBehindBike();
        }
      },
      onSelectRun: (runId) => {
        this.switchRun(runId);
      },
    });

    // Boot Supabase auth & live cloud profile sync (gracefully stays in Guest Mode if unconfigured!)
    this.cloud.init(
      (cloudState) => {
        this.ui.updateCloudState(cloudState);
      },
      (cloudData) => {
        const merged = this.career.mergeFromCloud(cloudData);
        this.rig.applyLocker(merged.locker);
        this.physics.setUpgradeMods(this.career.getPhysicsModifiers());
        this.ui.refreshCareerUI();
        void this.cloud.saveProfileNow(merged);
        // Sync any personal bests onto the global leaderboard!
        for (const [rId, rec] of Object.entries(merged.records)) {
          if (rec && rec.bestScore > 0) {
            void this.cloud.submitLeaderboardScore(
              rId as RunId,
              rec.bestScore,
              rec.bestTimeSec
            );
          }
        }
      }
    );

    this.bindEvents();
    this.animate();
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.atmosphere.resize(w, h);
    });

    window.addEventListener('pointerdown', () => this.sound.unlock(), { once: false });

    window.addEventListener('keydown', (e) => {
      // Never intercept typing inside Account email/password/username inputs!
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.code === 'Escape' && this.ui.accountOpen) {
          this.ui.setAccountOpen(false);
        }
        return;
      }

      this.sound.unlock();
      if (
        ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)
      ) {
        e.preventDefault();
      }

      // While first-page Sign-In Gate is open, block all game hotkeys (must Sign In or click Try It Out!)
      if (this.ui.entryGateOpen) {
        return;
      }

      // Account modal ESC close
      if (this.ui.accountOpen) {
        if (e.code === 'Escape' && !e.repeat) {
          this.ui.setAccountOpen(false);
        }
        return;
      }

      // Global Leaderboard keyboard navigation
      if (this.ui.leaderboardOpen) {
        if (!e.repeat) {
          this.ui.handleLeaderboardKey(e.code);
        }
        return;
      }

      // If Bounty Board is open, route keys directly to keyboard Bounty navigation!
      if (this.ui.bountyOpen) {
        if (!e.repeat) {
          this.ui.handleBountyKey(e.code);
        }
        return;
      }

      // If Pro Bike Shop is open, route keys directly to keyboard Shop navigation!
      if (this.ui.shopOpen) {
        if (!e.repeat) {
          this.ui.handleShopKey(e.code);
        }
        return;
      }

      // If Home / Mountain screen is open, route keys cleanly!
      if (this.ui.homeOpen) {
        if (!e.repeat) {
          // Secret instant-unlock shortcut for the hidden Red Bull AirLine run (Shift + U on Home!)
          if (e.code === 'KeyU' && e.shiftKey) {
            this.career.unlockSecretRun();
            this.ui.refreshCareerUI();
            this.ui.selectRun(4);
            return;
          }
          if (this.ui.handleHomeKey(e.code)) {
            return;
          }
          if (e.code === 'KeyP') {
            this.ui.setShopOpen(true);
          } else if (e.code === 'KeyT') {
            this.ui.setBountyOpen(true);
          } else if (e.code === 'KeyO') {
            this.ui.setLeaderboardOpen(true);
          } else if (e.code === 'KeyL') {
            this.ui.setLockerOpen(true);
          } else if (e.code === 'KeyG') {
            this.cycleAtmosphere();
          } else if (e.code === 'KeyN') {
            this.sound.setMusicEnabled(!this.sound.musicEnabled);
          } else if (e.code === 'KeyM') {
            this.sound.setEnabled(!this.sound.enabled);
          }
        }
        return;
      }

      // If Locker is open, route keys directly to keyboard Locker navigation!
      if (this.ui.lockerOpen) {
        if (!e.repeat && this.ui.handleLockerKey(e.code)) {
          return;
        }
      }

      // ESC opens Home / Controls pause overlay anytime during a run
      if (e.code === 'Escape' && !e.repeat) {
        this.ui.setHomeOpen(true);
        return;
      }

      // If Finish modal is open, P opens Pro Shop, Enter/Space/F restarts immediately
      if (this.physics.finished && !e.repeat) {
        if (e.code === 'KeyP') {
          this.ui.setShopOpen(true);
          return;
        }
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyF') {
          this.lastPayout = null;
          this.physics.resetToTop();
          this.snapCameraBehindBike();
          return;
        }
      }

      this.keys.add(e.code);
      if (e.repeat) return;

      // Dedicated trick triggers (X = Handlebar Spin anywhere, 1-5 or J K I U)
      if (e.code === 'KeyX') {
        this.pendingTrick = 'barspin';
        this.pendingBarspin = true;
      }
      if (e.code === 'Digit1' || e.code === 'KeyJ') {
        this.pendingTrick = 'barspin';
        this.pendingBarspin = true;
      }
      if (e.code === 'Digit2' || e.code === 'KeyK') this.pendingTrick = 'tailwhip';
      if (e.code === 'Digit3') this.pendingTrick = 'tabletop';
      if (e.code === 'Digit4' || e.code === 'KeyI') this.pendingTrick = 'superman';
      if (e.code === 'Digit5' || e.code === 'KeyU') this.pendingTrick = 'nohander';

      // Full keyboard UI & utility controls (zero mouse required)
      if (e.code === 'KeyC') this.cycleCamera();
      if (e.code === 'KeyH') this.ui.toggleControls();
      if (e.code === 'KeyG') this.cycleAtmosphere();
      if (e.code === 'KeyP') this.ui.setShopOpen(!this.ui.shopOpen);
      if (e.code === 'KeyT') this.ui.setBountyOpen(!this.ui.bountyOpen);
      if (e.code === 'KeyO') this.ui.setLeaderboardOpen(!this.ui.leaderboardOpen);
      if (e.code === 'KeyL') this.ui.setLockerOpen(!this.ui.lockerOpen);
      if (e.code === 'KeyB') {
        this.bloomEnabled = !this.bloomEnabled;
        this.atmosphere.setBloomEnabled(this.bloomEnabled);
      }
      if (e.code === 'KeyM') {
        this.sound.setEnabled(!this.sound.enabled);
      }
      if (e.code === 'KeyN') {
        this.sound.setMusicEnabled(!this.sound.musicEnabled);
      }
      if (e.code === 'KeyF') {
        this.lastPayout = null;
        this.physics.resetToTop();
        this.snapCameraBehindBike();
      }
      if (e.code === 'KeyR') {
        if (e.shiftKey) {
          this.physics.resetToTop();
        } else {
          this.physics.respawnAtCheckpoint();
        }
        this.snapCameraBehindBike();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  private switchRun(runId: RunId): void {
    if (this.course.runId === runId) return;

    this.scene.remove(this.course.group);
    let next = this.courses.get(runId);
    if (!next) {
      next = new BikeParkCourse(runId);
      this.courses.set(runId, next);
    }
    this.course = next;
    this.scene.add(this.course.group);

    this.atmosphere.setBiome(this.course.biome);
    this.particles.setBiome(this.course.biome);
    this.lastPayout = null;
    this.physics.setCourse(this.course);
    this.rig.root.position.copy(this.physics.pos);
    this.rig.comPivot.quaternion.copy(this.physics.quat);
    this.snapCameraBehindBike();
  }

  private cycleAtmosphere(): void {
    this.atmosphereIdx = (this.atmosphereIdx + 1) % ATMOSPHERE_ORDER.length;
    this.atmosphere.applyPreset(ATMOSPHERE_ORDER[this.atmosphereIdx]);
  }

  private cycleCamera(): void {
    this.cameraIdx = (this.cameraIdx + 1) % CAMERA_ORDER.length;
  }

  private snapCameraBehindBike(): void {
    this.camYaw = this.physics.heading;
    const back = new THREE.Vector3(
      Math.sin(this.camYaw),
      0,
      Math.cos(this.camYaw)
    );
    this.camPos
      .copy(this.physics.pos)
      .addScaledVector(back, 6.2)
      .add(new THREE.Vector3(0, 2.8, 0));
    this.camLookAt.copy(this.physics.pos).addScaledVector(back, -5);
  }

  private sampleInput(): InputState {
    const req = this.pendingTrick;
    const barReq = this.pendingBarspin;
    this.pendingTrick = null;
    this.pendingBarspin = false;
    return {
      forward: this.keys.has('KeyW') || this.keys.has('ArrowUp'),
      brake: this.keys.has('KeyS') || this.keys.has('ArrowDown'),
      left: this.keys.has('KeyA') || this.keys.has('ArrowLeft'),
      right: this.keys.has('KeyD') || this.keys.has('ArrowRight'),
      pump: this.keys.has('Space'),
      wheelie: this.keys.has('KeyV'),
      barspinRequest: barReq,
      whipLeft: this.keys.has('KeyQ'),
      whipRight: this.keys.has('KeyE'),
      shiftTrick: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      trickRequest: req,
    };
  }

  private updateCamera(dt: number): void {
    const p = this.physics;

    // Cork7-style sweeping panoramic Mountain Home camera!
    // Runs behind both the First-Page Sign-In Gate and the Mountain Home Screen!
    if (this.homeOpen || this.ui.entryGateOpen) {
      const sway = Math.sin(this.elapsed * 0.16) * 28;
      const isSteep = this.course.runId !== 'pine-line';
      const desired = new THREE.Vector3(
        (isSteep ? 42 : 34) + sway,
        this.course.startY + (isSteep ? 36 : 30) + Math.sin(this.elapsed * 0.22) * 3.5,
        isSteep ? -18 : -12
      );
      const lookTarget = new THREE.Vector3(
        -4,
        this.course.startY -
          (this.course.runId === 'red-rock'
            ? 95
            : this.course.runId === 'blackwood-dh'
              ? 86
              : this.course.runId === 'redbull-airline'
                ? 72
                : this.course.runId === 'apex-slopestyle'
                ? 56
                : 42),
        -310
      );
      this.camPos.lerp(desired, Math.min(1, dt * 3.6));
      this.camLookAt.lerp(lookTarget, Math.min(1, dt * 3.6));
      this.camera.position.copy(this.camPos);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.camLookAt);
      this.currentFov += (56 - this.currentFov) * Math.min(1, dt * 4);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
      return;
    }

    const mode: CameraMode =
      this.lockerOrbiting || this.shopOpen ? 'orbit' : CAMERA_ORDER[this.cameraIdx];

    if (mode === 'orbit') {
      // Smooth turntable showcase around the bike (great for Locker & inspecting graphics!)
      this.orbitAngle += dt * 0.55;
      const dist = 3.55;
      const desired = new THREE.Vector3(
        p.pos.x + Math.sin(this.orbitAngle) * dist,
        p.pos.y + 1.45,
        p.pos.z + Math.cos(this.orbitAngle) * dist
      );
      this.camPos.lerp(desired, Math.min(1, dt * 7));
      this.camLookAt.lerp(
        new THREE.Vector3(p.pos.x, p.pos.y + 0.95, p.pos.z),
        Math.min(1, dt * 8)
      );
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLookAt);
      this.currentFov += (50 - this.currentFov) * Math.min(1, dt * 6);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
      return;
    }

    if (mode === 'helmet') {
      // First-person GoPro / Helmet POV!
      const anchorWorld = new THREE.Vector3();
      this.rig.helmetCamAnchor.getWorldPosition(anchorWorld);
      const fwd = new THREE.Vector3(0, -0.08, -1).applyQuaternion(p.quat);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(p.quat);
      this.camera.position.copy(anchorWorld);
      this.camera.up.lerp(up, Math.min(1, dt * 10)).normalize();
      this.camera.lookAt(anchorWorld.clone().addScaledVector(fwd, 12));
      const targetFov = 78 + Math.min(14, p.speed * 0.55);
      this.currentFov += (targetFov - this.currentFov) * Math.min(1, dt * 6);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
      return;
    }

    // Dramatic freefall camera perched up at the canyon rim watching you plummet!
    if (p.cliffFalling) {
      const lookBlend = 1 - Math.exp(-8.5 * dt);
      this.camLookAt.lerp(p.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), lookBlend);
      // Pull gently up & back above the rim for dramatic vertical depth
      this.camPos.y += 2.2 * dt;
      this.camera.position.copy(this.camPos);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.camLookAt);
      return;
    }

    // Reset up vector smoothly when returning from helmet cam
    this.camera.up.lerp(new THREE.Vector3(0, 1, 0), 1 - Math.exp(-10 * dt)).normalize();

    // Silky spring-damped Chase & Close Shred cameras!
    // Smoothly glides behind turns instead of whipping when you steer or land a spin.
    const isClose = mode === 'close';
    const followDist = isClose ? 4.4 : 6.25;
    const followHeight = isClose ? 2.2 : 2.95;

    // Determine ideal camera yaw:
    // - Airborne: lock cleanly to flight trajectory so 360s/Corks frame cinematically
    // - Grounded: blend velocity direction + heading with gentle exponential angular lag
    let targetYaw = p.heading;
    if (p.speed > 3.5) {
      const velYaw = Math.atan2(-p.vel.x, -p.vel.z);
      if (!p.grounded) {
        targetYaw = velYaw;
      } else {
        let diff = p.heading - velYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        targetYaw = velYaw + diff * 0.35;
      }
    }

    let yawDelta = targetYaw - this.camYaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    // Ultra-smooth angular follow rate when turning or landing out of a spin
    const yawRate = p.grounded ? 3.2 : 2.4;
    this.camYaw += yawDelta * (1 - Math.exp(-yawRate * dt));

    const travelDir = new THREE.Vector3(
      -Math.sin(this.camYaw),
      0,
      -Math.cos(this.camYaw)
    );

    // Pull camera slightly wider/higher during huge airtime so Cork 7s frame cinematically
    const airLift = p.grounded ? 0 : Math.min(1.5, p.airTime * 1.0);
    const chuteInfo = this.course.getSteepChuteAt(p.pos.z);
    const desiredPos = p.pos
      .clone()
      .addScaledVector(travelDir, -(followDist + airLift * 0.85))
      .add(new THREE.Vector3(0, followHeight + airLift * 0.5 + chuteInfo.strength * 0.85, 0));

    // Inside steep walled chutes, keep chase camera cleanly inside the canyon walls (never blocked!)
    if (chuteInfo.strength > 0.2 && chuteInfo.chute) {
      const camCx = this.course.getCenterX(desiredPos.z);
      const maxCamLat = chuteInfo.chute.floorHalfW - 0.6;
      const camLat = desiredPos.x - camCx;
      if (Math.abs(camLat) > maxCamLat) {
        desiredPos.x = camCx + Math.sign(camLat) * maxCamLat;
      }
    }

    // Keep camera safely above local terrain surface
    const camGroundY = this.course.getHeightAt(desiredPos.x, desiredPos.z).height;
    desiredPos.y = Math.max(desiredPos.y, camGroundY + 1.2);

    const desiredLook = p.pos
      .clone()
      .addScaledVector(travelDir, isClose ? 3.8 : 5.6 + chuteInfo.strength * 2.8)
      .add(new THREE.Vector3(0, 1.32 - chuteInfo.strength * 1.35, 0));

    // Framerate-independent exponential smoothing for silky camera glide
    const posBlend = 1 - Math.exp(-(p.grounded ? 6.2 : 4.8) * dt);
    const lookBlend = 1 - Math.exp(-9.0 * dt);
    this.camPos.lerp(desiredPos, posBlend);
    this.camLookAt.lerp(desiredLook, lookBlend);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLookAt);

    // Smooth dynamic FOV for downhill speed feel
    const targetFov = (isClose ? 65 : 62) + Math.min(16, p.speed * 0.62) + (p.grounded ? 0 : 3.5);
    this.currentFov += (targetFov - this.currentFov) * (1 - Math.exp(-4.5 * dt));
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();
  }

  private animate = (): void => {
    requestAnimationFrame(this.animate);

    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    if (dt > 0.0001) {
      const instFps = 1 / dt;
      this.fps += (instFps - this.fps) * 0.08;
    }

    // Pause physics cleanly while any overlay/modal or first-page sign-in gate is open
    if (
      !this.ui.entryGateOpen &&
      !this.lockerOrbiting &&
      !this.homeOpen &&
      !this.shopOpen &&
      !this.bountyOpen &&
      !this.cloudModalOpen
    ) {
      const wasFinished = this.physics.finished;
      const input = this.sampleInput();
      this.physics.update(dt, this.elapsed, input);
      const justFinished = !wasFinished && this.physics.finished;

      // Evaluate live mid-run & finish Bounties immediately and queue instant cash toasts!
      const newBounties = this.career.evaluateBounties(
        this.physics.consumeBountyCheck(justFinished)
      );
      if (newBounties.length > 0) {
        for (const b of newBounties) {
          this.ui.queueBountyToast(b);
        }
        this.cloud.scheduleProfileSave(this.career.profile);
        this.ui.refreshCareerUI();
      }

      if (justFinished) {
        this.lastPayout = this.career.recordRunFinish(
          this.course.runId,
          this.physics.score,
          this.physics.runTimeSec,
          this.physics.runCrashes
        );
        this.cloud.scheduleProfileSave(this.career.profile);
        const rec = this.career.getRunRecord(this.course.runId);
        void this.cloud.submitLeaderboardScore(
          this.course.runId,
          rec.bestScore,
          rec.bestTimeSec
        );
        this.ui.refreshCareerUI();
      }
    }

    // Update 3D bike & rider rig (rotates around true Center of Mass comPivot so flips never sink!)
    this.rig.root.position.copy(this.physics.pos);
    this.rig.comPivot.quaternion.copy(this.physics.quat);
    this.rig.updatePose({
      dt,
      wheelSpin: this.physics.wheelSpin,
      steerAngle: this.physics.steerAngle,
      leanAngle: this.physics.leanAngle,
      wheelieAngle: this.physics.wheelieAngle,
      suspensionComp: this.physics.suspensionComp,
      pumpCharge: this.physics.pumpCharge,
      whipAngle: this.physics.whipAngle,
      grounded: this.physics.grounded,
      speed: this.physics.speed,
      trick: this.physics.activeTrick,
      crashed: this.physics.crashed,
      time: this.elapsed,
    });

    // Update environment animations, particles, camera & follow-shadows
    this.course.update(this.elapsed);
    this.particles.update(dt, this.elapsed, this.physics.pos);
    this.updateCamera(dt);
    this.atmosphere.update(this.physics.pos, this.camera.position);

    // Render with post-processing bloom & ACES tone mapping
    this.atmosphere.composer.render();

    // Update HUD with live per-trick breakdown & fast fly-to-score events
    const progressPct = Math.max(0, Math.min(1, -this.physics.pos.z / Math.abs(FINISH_Z)));
    const live = this.physics.getLiveTrickBreakdown();
    this.ui.update(
      {
        runId: this.course.runId,
        runName: this.course.runName,
        checkpointName: this.physics.getCheckpointName(),
        speedMph: this.physics.speed * 2.23694,
        score: this.physics.score,
        streakMultiplier: this.physics.streakMultiplier,
        liveTricks: live.entries,
        liveTotalPoints: live.total,
        latestBankEvent: this.physics.latestBankEvent,
        airTime: this.physics.airTime,
        pumpCharge: this.physics.pumpCharge,
        grounded: this.physics.grounded,
        crashed: this.physics.crashed,
        progressPct,
        runTimeSec: this.physics.runTimeSec,
        finished: this.physics.finished,
        bestScore: this.physics.bestScore,
        bestTimeSec: this.physics.bestTimeSec,
        cameraMode: CAMERA_ORDER[this.cameraIdx],
        atmosphere: ATMOSPHERE_ORDER[this.atmosphereIdx],
        soundEnabled: this.sound.enabled,
        musicEnabled: this.sound.musicEnabled,
        bloomEnabled: this.bloomEnabled,
        fps: this.fps,
        feed: this.physics.feed,
        lastLandingQuality: this.physics.lastLandingQuality,
        lastLandingTime: this.physics.lastLandingTime,
        lastBailPenalty: this.physics.lastBailPenalty,
        checkpointIndex: this.physics.checkpointIndex,
        waitingToDrop: this.physics.isWaitingToDrop(),
        exposedZoneName: this.physics.exposedZoneName,
        onCliffWarning: this.physics.onCliffWarning,
        cliffFalling: this.physics.cliffFalling,
        proFeatureAlert: this.physics.proFeatureAlert,
        money: this.career.profile.money,
        runCrashes: this.physics.runCrashes,
        lastPayout: this.lastPayout,
        latestBounty: this.career.latestBounty,
      },
      this.elapsed,
      dt
    );
  };
  public dispose(): void {
    this.sound.dispose();
    this.renderer.dispose();
  }
}

const app = document.getElementById('app');
let gameInstance: RidgelineGame | null = null;
if (app) {
  app.innerHTML = '';
  gameInstance = new RidgelineGame(app);
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    gameInstance?.dispose();
    if (app) app.innerHTML = '';
  });
}
