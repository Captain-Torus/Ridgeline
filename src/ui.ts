import {
  AtmospherePresetId,
  BankEvent,
  BountyNotification,
  CameraMode,
  FRAME_SWATCHES,
  GameHudState,
  HELMET_SWATCHES,
  JERSEY_SWATCHES,
  LockerConfig,
  MedalTier,
  RunId,
  RunPayoutSummary,
} from './types';
import {
  BOUNTY_CATALOG,
  CareerManager,
  PRO_GEAR_CATALOG,
  RUN_MEDAL_TARGETS,
  UPGRADE_CATALOG,
} from './progression';
import { CloudService, CloudUserState } from './cloud';

export interface UiCallbacks {
  onCycleAtmosphere: () => void;
  onCycleCamera: () => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onToggleBloom: () => void;
  onResetRun: () => void;
  onRespawnCheckpoint: () => void;
  onLockerChange: (config: LockerConfig) => void;
  onLockerToggle: (open: boolean) => void;
  onShopToggle: (open: boolean) => void;
  onBountyToggle: (open: boolean) => void;
  onCloudModalToggle: (open: boolean) => void;
  onCareerUpdated: () => void;
  onHomeToggle: (open: boolean) => void;
  onSelectRun: (runId: RunId) => void;
}

interface MountainRunDef {
  id: RunId;
  name: string;
  badge: string;
  badgeClass?: string;
  hidden?: boolean;
  meta: string;
  elevation: string;
}

const MOUNTAIN_RUNS: MountainRunDef[] = [
  {
    id: 'pine-line',
    name: 'Pine Line',
    badge: 'FLOW',
    meta: '2.5km Alpine Pine Park · 18 Features, Cedar Bridges & Cork 7 Mega Kickers',
    elevation: 'LENGTH 2.5KM · DROP 415M',
  },
  {
    id: 'red-rock',
    name: 'Red Rock Ridge',
    badge: 'HARD',
    badgeClass: 'hard',
    meta: '2.5km Utah Rampage Steep DH · Exposed Ridges, Lily Pad Drops & Twin Canyon Gaps',
    elevation: 'LENGTH 2.5KM · DROP 775M · STEEP',
  },
  {
    id: 'apex-slopestyle',
    name: 'Apex Slopestyle',
    badge: 'PRO',
    badgeClass: 'pro',
    meta: '2.5km Alpine Pro Slopestyle · Fallen Cedar Gorges, Timber Wallrides, Trick Pads & Whale Tails',
    elevation: 'LENGTH 2.5KM · DROP 445M · PRO',
  },
  {
    id: 'blackwood-dh',
    name: 'Blackwood DH',
    badge: 'EXTREME',
    badgeClass: 'extreme',
    meta: '2.5km Harsh DarkFEST DH · 8 Deep-Forest Freestyle Side Trails, Basalt Rock Gardens & 9.4m Mega Gaps',
    elevation: 'LENGTH 2.5KM · DROP 700M · EXTREME',
  },
  {
    id: 'redbull-airline',
    name: 'Red Bull AirLine',
    badge: 'BIG AIR',
    badgeClass: 'redbull',
    hidden: true,
    meta: '2.5km Man-Made Festival Stadium · 12.2m Super Big Air Kickers, Whale Tail, Twin Wallrides & Trick Boxes',
    elevation: 'LENGTH 2.5KM · DROP 560M · SUPER BIG AIR',
  },
];

const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'Chase',
  close: 'Close',
  helmet: 'Helmet',
  orbit: 'Orbit',
};

const ATMO_LABELS: Record<AtmospherePresetId, string> = {
  golden: 'Golden Hour',
  sunset: 'Sunset',
  alpine: 'Morning',
};

interface SwatchRowDef {
  field: keyof LockerConfig;
  items: { name: string; color: string }[];
  groupEl: HTMLElement;
  buttons: HTMLButtonElement[];
  selectedIdx: number;
}

function formatTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem.toFixed(1)}`;
}

function formatMoney(n: number): string {
  return `$${Math.floor(n).toLocaleString()}`;
}

function formatShortScore(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}K` : `${n}`;
}

function medalLabel(m: MedalTier): string {
  if (m === 'gold') return 'GOLD MEDAL';
  if (m === 'silver') return 'SILVER MEDAL';
  if (m === 'bronze') return 'BRONZE MEDAL';
  return 'NO MEDAL';
}

export class GameUI {
  private readonly root: HTMLDivElement;
  private readonly scoreCardEl: HTMLElement;
  private readonly toolbarEl: HTMLElement;
  private readonly hudBottomEl: HTMLElement;
  private readonly scoreEl: HTMLElement;
  private readonly streakEl: HTMLElement;
  private readonly timerEl: HTMLElement;
  private readonly hudWalletEl: HTMLElement;
  private readonly progressFillEl: HTMLElement;
  private readonly cpLabelEl: HTMLElement;
  private readonly pctLabelEl: HTMLElement;

  // Live per-trick rack + flying bank animation
  private readonly trickRackEl: HTMLElement;
  private readonly trickRackListEl: HTMLElement;
  private readonly trickRackTotalEl: HTMLElement;
  private readonly landingBadgeEl: HTMLElement;
  private readonly exposureBannerEl: HTMLElement;
  private readonly cliffWarnEl: HTMLElement;
  private readonly pumpWrapEl: HTMLElement;
  private readonly pumpFillEl: HTMLElement;
  private readonly dropPromptEl: HTMLElement;
  private readonly speedNumEl: HTMLElement;
  private readonly fpsTagEl: HTMLElement;
  private readonly feedEl: HTMLElement;
  private readonly controlsCardEl: HTMLElement;
  private readonly lockerPanelEl: HTMLElement;
  private readonly finishModalEl: HTMLElement;
  private readonly finishKickerEl: HTMLElement;
  private readonly finishMedalEl: HTMLElement;
  private readonly finishScoreEl: HTMLElement;
  private readonly finishTimeEl: HTMLElement;
  private readonly finishPayoutEl: HTMLElement;
  private readonly homeOverlayEl: HTMLElement;
  private readonly homeStartBtn: HTMLButtonElement;
  private readonly homeAtmoBtn: HTMLButtonElement;
  private readonly homeMusicBtn: HTMLButtonElement;
  private readonly homeWalletEl: HTMLElement;
  private readonly mountainElevEl: HTMLElement;
  private readonly runButtons: HTMLButtonElement[] = [];

  // Pro Bike Shop elements & state
  private readonly shopOverlayEl: HTMLElement;
  private readonly shopWalletEl: HTMLElement;
  private readonly shopListEl: HTMLElement;
  private readonly shopFeedbackEl: HTMLElement;
  private readonly shopTabUpgradesBtn: HTMLButtonElement;
  private readonly shopTabGearBtn: HTMLButtonElement;
  private shopTab: 'upgrades' | 'gear' = 'upgrades';
  private shopSelectedIdx = 0;
  private shopOpenedFromHome = false;
  private resetConfirmArmed = false;

  // Bounty Board elements & live toast queue
  private readonly bountyOverlayEl: HTMLElement;
  private readonly bountySummaryEl: HTMLElement;
  private readonly bountyProgressFillEl: HTMLElement;
  private readonly bountyListEl: HTMLElement;
  private readonly bountyTabBtns: Record<'all' | 'active' | 'done', HTMLButtonElement>;
  private readonly bountyToastEl: HTMLElement;
  private readonly bountyToastTitleEl: HTMLElement;
  private readonly bountyToastDescEl: HTMLElement;
  private readonly bountyToastRewardEl: HTMLElement;
  private readonly homeBountyBtn: HTMLButtonElement;
  private readonly bountyBtn: HTMLButtonElement;
  private bountyFilter: 'all' | 'active' | 'done' = 'all';
  private bountySelectedIdx = 0;
  private bountyOpenedFromHome = false;
  private bountyToastQueue: BountyNotification[] = [];
  private bountyToastTimer = 0;
  private lastBountySeq = 0;

  // First-page Sign-In Gate elements & state
  private readonly entryGateEl: HTMLElement;
  private readonly entryTabSignUpBtn: HTMLButtonElement;
  private readonly entryTabSignInBtn: HTMLButtonElement;
  private readonly entryUserInput: HTMLInputElement;
  private readonly entryPassInput: HTMLInputElement;
  private readonly entrySubmitBtn: HTMLButtonElement;
  private readonly entryStatusEl: HTMLElement;
  private entryMode: 'signup' | 'signin' = 'signup';

  // Cloud Account & Global Leaderboard elements & state
  private readonly homeAccountBtn: HTMLButtonElement;
  private readonly accountOverlayEl: HTMLElement;
  private readonly authModeSignInBtn: HTMLButtonElement;
  private readonly authModeSignUpBtn: HTMLButtonElement;
  private readonly authFormWrapEl: HTMLElement;
  private readonly authSignedInWrapEl: HTMLElement;
  private readonly authUsernameInput: HTMLInputElement;
  private readonly authPassInput: HTMLInputElement;
  private readonly authSubmitBtn: HTMLButtonElement;
  private readonly authStatusEl: HTMLElement;
  private readonly acctHandleEl: HTMLElement;
  private readonly acctSyncLabelEl: HTMLElement;
  private authMode: 'signin' | 'signup' = 'signup';
  private accountOpenedFromHome = false;

  private readonly lbOverlayEl: HTMLElement;
  private readonly lbRunTabsEl: HTMLElement;
  private readonly lbSortScoreBtn: HTMLButtonElement;
  private readonly lbSortTimeBtn: HTMLButtonElement;
  private readonly lbTableEl: HTMLElement;
  private readonly lbStatusEl: HTMLElement;
  private lbRunId: RunId = 'pine-line';
  private lbSort: 'score' | 'time' = 'score';
  private lbOpenedFromHome = false;

  private readonly atmoBtn: HTMLButtonElement;
  private readonly camBtn: HTMLButtonElement;
  private readonly soundBtn: HTMLButtonElement;
  private readonly musicBtn: HTMLButtonElement;
  private readonly bloomBtn: HTMLButtonElement;
  private readonly lockerBtn: HTMLButtonElement;
  private readonly shopBtn: HTMLButtonElement;

  private lockerConfig: LockerConfig;
  private lockerRows: SwatchRowDef[] = [];
  private activeLockerRow = 0;
  private selectedRunIdx = 0;

  public lockerOpen = false;
  public shopOpen = false;
  public bountyOpen = false;
  public accountOpen = false;
  public leaderboardOpen = false;
  public entryGateOpen = true;
  public homeOpen = false;
  private hasDroppedIn = false;
  private controlsVisible = false;
  private lastFeedKey = '';
  private lastPayoutKey = '';

  // Smooth rolling score & fast fly-to-score state
  private displayedScore = 0;
  private targetDisplayedScore = 0;
  private pendingFlyingPoints = 0;
  private lastBankEventId = 0;
  private scorePopTimer = 0;

  constructor(
    container: HTMLElement,
    private readonly career: CareerManager,
    private readonly cloud: CloudService,
    private readonly cb: UiCallbacks
  ) {
    this.lockerConfig = { ...career.profile.locker };
    this.root = document.createElement('div');
    this.root.className = 'hud-layer';
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="glass-panel score-card hud-hidden-on-home" data-el="scoreCard">
          <div class="brand-row">
            <span class="brand-title">RIDGELINE</span>
            <span class="hud-wallet-tag" data-el="hudWallet">$0</span>
            <span class="run-timer" data-el="timer">0:00.0</span>
          </div>
          <div class="score-row">
            <span class="score-value" data-el="score">0</span>
            <span class="streak-pill" data-el="streak">STREAK x2</span>
          </div>
          <div class="progress-wrap">
            <div class="progress-meta">
              <span data-el="cp">Summit Start</span>
              <span data-el="pct">0%</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" data-el="progress"></div>
            </div>
          </div>
        </div>

        <div class="toolbar hud-hidden-on-home" data-el="toolbar">
          <button class="tool-btn" data-btn="shop"><span>Pro Shop</span><span class="key-tag">P</span></button>
          <button class="tool-btn" data-btn="bounties"><span>Bounties</span><span class="key-tag">T</span></button>
          <button class="tool-btn" data-btn="atmo"><span>Morning</span><span class="key-tag">G</span></button>
          <button class="tool-btn" data-btn="cam"><span>Chase</span><span class="key-tag">C</span></button>
          <button class="tool-btn" data-btn="locker"><span>Locker</span><span class="key-tag">L</span></button>
          <button class="tool-btn active" data-btn="bloom"><span>Bloom</span><span class="key-tag">B</span></button>
          <button class="tool-btn active" data-btn="music"><span>Music</span><span class="key-tag">N</span></button>
          <button class="tool-btn active" data-btn="sound"><span>SFX</span><span class="key-tag">M</span></button>
          <button class="tool-btn" data-btn="cp-reset"><span>Respawn</span><span class="key-tag">R</span></button>
          <button class="tool-btn" data-btn="top-reset"><span>Summit</span><span class="key-tag">F</span></button>
          <button class="tool-btn" data-btn="help"><span>Keys</span><span class="key-tag">H</span></button>
          <button class="tool-btn" data-btn="home"><span>Mountain</span><span class="key-tag">ESC</span></button>
        </div>
      </div>

      <div class="exposure-banner-wrap">
        <div class="exposure-banner" data-el="exposureBanner">EXPOSED RIDGE · 2X SCORE</div>
        <div class="cliff-warn-pill" data-el="cliffWarn">CLIFF EDGE — CARVE IN</div>
      </div>

      <div class="trick-rack-stage">
        <div class="trick-rack" data-el="trickRack">
          <div class="trick-rack-list" data-el="trickRackList"></div>
          <div class="trick-rack-total" data-el="trickRackTotal">+0</div>
        </div>
        <div class="landing-badge" data-el="landing"></div>
      </div>

      <div class="drop-prompt" data-el="dropPrompt">PRESS W OR SPACE TO DROP IN</div>

      <div class="pump-wrap" data-el="pumpWrap">
        <div class="pump-label">PUMP / POP</div>
        <div class="pump-bar"><div class="pump-fill" data-el="pumpFill"></div></div>
      </div>

      <div class="hud-bottom hud-hidden-on-home" data-el="hudBottom">
        <div class="glass-panel controls-card hidden" data-el="controls">
          <div class="ctrl-grid">
            <span class="kbd">W / S</span><span class="ctrl-desc">Pedal / Speed-Check · Fresh air press = Flip</span>
            <span class="kbd">A / D</span><span class="ctrl-desc">Carve · Air Spin (w/ S = Cork, w/ W = Bio)</span>
            <span class="kbd">SPACE</span><span class="ctrl-desc">Hold to Pump into lips, release to Pop</span>
            <span class="kbd">V / X</span><span class="ctrl-desc">Hold V: Wheelie · Tap X: Handlebar Spin (Air or Wheelie)</span>
            <span class="kbd">Q / E</span><span class="ctrl-desc">Mid-air Moto Whip · SHIFT Tabletop</span>
            <span class="kbd">1 - 5</span><span class="ctrl-desc">Barspin · Tailwhip · Tabletop · Superman · No-Hander</span>
            <span class="kbd">R / F / ESC</span><span class="ctrl-desc">Checkpoint · Summit · Mountain Menu</span>
          </div>
        </div>

        <div class="right-bottom">
          <div class="trick-feed" data-el="feed"></div>
          <div class="glass-panel speed-card">
            <div class="speed-block">
              <span class="speed-num" data-el="speed">0</span>
              <span class="speed-unit">MPH</span>
            </div>
            <span class="fps-tag" data-el="fps">60 FPS</span>
          </div>
        </div>
      </div>

      <div class="glass-panel locker-panel" data-el="lockerPanel">
        <div class="locker-header">
          <span class="locker-title">BIKE &amp; RIDER LOCKER</span>
          <button class="tool-btn" data-btn="closeLocker" style="padding:4px 8px">ESC</button>
        </div>
        <div class="swatch-group active-row" data-group="frame">
          <div class="swatch-label">Frame Paint</div>
          <div class="swatch-row" data-swatches="frame"></div>
        </div>
        <div class="swatch-group" data-group="jersey">
          <div class="swatch-label">Jersey Color</div>
          <div class="swatch-row" data-swatches="jersey"></div>
        </div>
        <div class="swatch-group" data-group="helmet" style="margin-bottom:2px">
          <div class="swatch-label">Full-Face Helmet</div>
          <div class="swatch-row" data-swatches="helmet"></div>
        </div>
        <div class="locker-hint">
          <span class="kbd">W/S</span> or <span class="kbd">UP/DOWN</span> row ·
          <span class="kbd">A/D</span> or <span class="kbd">LEFT/RIGHT</span> color ·
          <span class="kbd">ESC</span> close
        </div>
      </div>

      <div class="bounty-toast" data-el="bountyToast">
        <div class="bounty-toast-text">
          <span class="bounty-toast-kicker">BOUNTY COMPLETE</span>
          <span class="bounty-toast-title" data-el="bountyToastTitle">CORK 7 CLUB</span>
          <span class="bounty-toast-desc" data-el="bountyToastDesc">Land a Cork 720 or bigger</span>
        </div>
        <span class="bounty-toast-reward" data-el="bountyToastReward">+$700</span>
      </div>

      <div class="entry-gate open" data-el="entryGate">
        <div class="entry-card">
          <div class="entry-brand">
            <div class="home-eyebrow">COAST RANGE FREERIDE MOUNTAIN</div>
            <div class="entry-wordmark">RIDGELINE</div>
            <div class="entry-sub">Sign in to save money, bike upgrades, medals &amp; global rankings.</div>
          </div>

          <div class="shop-tabs">
            <button class="shop-tab-btn active" data-btn="entryTabSignUp">CREATE ACCOUNT</button>
            <button class="shop-tab-btn" data-btn="entryTabSignIn">SIGN IN</button>
          </div>

          <form class="auth-form" data-el="entryForm">
            <div class="auth-field">
              <label>Rider Name (no email needed)</label>
              <input class="auth-input" type="text" required minlength="2" maxlength="18" placeholder="CaptainTorus" data-el="entryUsername" />
            </div>
            <div class="auth-field">
              <label>Password (6+ characters)</label>
              <input class="auth-input" type="password" required minlength="6" placeholder="Make up any password" data-el="entryPass" />
            </div>
            <div class="auth-status" data-el="entryStatus"></div>
            <button class="primary-btn" type="submit" data-btn="entrySubmit" style="width:100%;padding:12px 18px;font-size:20px">CREATE ACCOUNT &amp; RIDE</button>
          </form>

          <div class="auth-divider" style="margin:14px 0 12px"><span>OR</span></div>

          <button class="try-btn" type="button" data-btn="tryItOut">TRY IT OUT — NO LOGIN</button>
          <div class="try-note">Drops straight into normal riding on Pine Line · Sign in anytime to save</div>
        </div>
      </div>

      <div class="bounty-overlay" data-el="accountOverlay">
        <div class="bounty-panel" style="width:450px">
          <div class="shop-header">
            <div class="shop-title-wrap">
              <span class="shop-eyebrow">RIDGELINE CLOUD ACCOUNT</span>
              <span class="shop-title">SAVE &amp; LOGIN</span>
            </div>
            <button class="tool-btn" data-btn="closeAccount" style="padding:6px 10px">ESC</button>
          </div>

          <div data-el="authFormWrap">
            <div class="shop-tabs">
              <button class="shop-tab-btn active" data-btn="authTabSignUp">CREATE ACCOUNT</button>
              <button class="shop-tab-btn" data-btn="authTabSignIn">SIGN IN</button>
            </div>
            <form class="auth-form" data-el="authForm">
              <div class="auth-field">
                <label>Rider Name (no email needed)</label>
                <input class="auth-input" type="text" required minlength="2" maxlength="18" placeholder="CaptainTorus" data-el="authUsername" />
              </div>
              <div class="auth-field">
                <label>Password (make up any 6+ chars)</label>
                <input class="auth-input" type="password" required minlength="6" placeholder="6+ characters" data-el="authPass" />
              </div>
              <div class="auth-status" data-el="authStatus"></div>
              <button class="primary-btn" type="submit" data-btn="authSubmit" style="width:100%;padding:11px 18px;font-size:19px">CREATE ACCOUNT</button>
            </form>
            <div class="shop-footer" style="margin-top:12px">
              Saves money, upgrades, gear, medals &amp; bounties to the cloud across any device.
            </div>
          </div>

          <div data-el="authSignedInWrap" style="display:none">
            <div class="account-card-box">
              <div class="account-handle" data-el="acctHandle">@Rider</div>
              <div class="shop-item-effect" data-el="acctSyncLabel">CLOUD SYNCED</div>
            </div>
            <div class="finish-actions">
              <button class="secondary-btn" data-btn="syncNow" style="flex:1;font-size:16px">SYNC NOW</button>
              <button class="secondary-btn" data-btn="signOut" style="flex:1;font-size:16px">SIGN OUT</button>
            </div>
          </div>
        </div>
      </div>

      <div class="bounty-overlay" data-el="lbOverlay">
        <div class="bounty-panel">
          <div class="shop-header">
            <div class="shop-title-wrap">
              <span class="shop-eyebrow">WORLDWIDE MOUNTAIN RANKINGS</span>
              <span class="shop-title">GLOBAL LEADERBOARD</span>
            </div>
            <button class="tool-btn" data-btn="closeLb" style="padding:6px 10px">ESC</button>
          </div>
          <div class="lb-run-tabs" data-el="lbRunTabs"></div>
          <div class="shop-tabs" style="margin-bottom:10px">
            <button class="shop-tab-btn active" data-btn="lbSortScore">HIGH SCORES</button>
            <button class="shop-tab-btn" data-btn="lbSortTime">FASTEST TIMES</button>
          </div>
          <div class="lb-table" data-el="lbTable"></div>
          <div class="shop-footer">
            <div><span class="kbd">A/D</span> mountain · <span class="kbd">TAB</span> score/time · <span class="kbd">ESC</span> close</div>
            <div class="shop-feedback" data-el="lbStatus"></div>
          </div>
        </div>
      </div>

      <div class="bounty-overlay" data-el="bountyOverlay">
        <div class="bounty-panel">
          <div class="shop-header">
            <div class="shop-title-wrap">
              <span class="shop-eyebrow" data-el="bountySummary">0 / 16 COMPLETE · $0 EARNED</span>
              <span class="shop-title">CHALLENGE &amp; BOUNTY BOARD</span>
            </div>
            <button class="tool-btn" data-btn="closeBounty" style="padding:6px 10px">ESC</button>
          </div>
          <div class="bounty-progress-bar">
            <div class="bounty-progress-fill" data-el="bountyProgressFill"></div>
          </div>
          <div class="shop-tabs">
            <button class="shop-tab-btn active" data-btn="bTabAll">ALL</button>
            <button class="shop-tab-btn" data-btn="bTabActive">ACTIVE</button>
            <button class="shop-tab-btn" data-btn="bTabDone">COMPLETED</button>
          </div>
          <div class="shop-list" data-el="bountyList"></div>
          <div class="shop-footer">
            <div>
              <span class="kbd">W/S</span> scroll · <span class="kbd">A/D</span> or <span class="kbd">TAB</span> filter ·
              <span class="kbd">ESC</span> / <span class="kbd">T</span> close
            </div>
            <div class="shop-feedback">BOUNTIES PAY INSTANT CASH MID-RUN</div>
          </div>
        </div>
      </div>

      <div class="shop-overlay" data-el="shopOverlay">
        <div class="shop-panel">
          <div class="shop-header">
            <div class="shop-title-wrap">
              <span class="shop-eyebrow">RIDGELINE PERFORMANCE &amp; CUSTOMS</span>
              <span class="shop-title">PRO BIKE SHOP</span>
            </div>
            <div style="display:flex;align-items:center;gap:8px">
              <div class="wallet-pill" data-el="shopWallet">$0</div>
              <button class="tool-btn" data-btn="resetSave" style="padding:6px 10px">Reset Save</button>
              <button class="tool-btn" data-btn="closeShop" style="padding:6px 10px">ESC</button>
            </div>
          </div>
          <div class="shop-tabs">
            <button class="shop-tab-btn active" data-btn="tabUpgrades">BIKE UPGRADES</button>
            <button class="shop-tab-btn" data-btn="tabGear">PRO GEAR</button>
          </div>
          <div class="shop-list" data-el="shopList"></div>
          <div class="shop-footer">
            <div>
              <span class="kbd">W/S</span> select · <span class="kbd">A/D</span> tab ·
              <span class="kbd">ENTER</span> buy / equip · <span class="kbd">ESC</span> close
            </div>
            <div class="shop-feedback" data-el="shopFeedback"></div>
          </div>
        </div>
      </div>

      <div class="finish-modal" data-el="finishModal">
        <div class="finish-card">
          <div class="finish-kicker" data-el="finKicker">PINE LINE COMPLETE</div>
          <div class="finish-title">RUN STOMPED</div>
          <div class="finish-medal-banner" data-el="finMedal">BRONZE MEDAL</div>
          <div class="finish-stats">
            <div class="stat-box">
              <div class="stat-lbl">Run Score</div>
              <div class="stat-val" data-el="finScore">0</div>
            </div>
            <div class="stat-box">
              <div class="stat-lbl">Time</div>
              <div class="stat-val" data-el="finTime">0:00.0</div>
            </div>
          </div>
          <div class="payout-box" data-el="finPayout"></div>
          <div class="finish-actions">
            <button class="primary-btn" data-btn="shredAgain" style="flex:1">SHRED AGAIN [ENTER]</button>
            <button class="secondary-btn" data-btn="finishShop">SHOP [P]</button>
          </div>
        </div>
      </div>

      <div class="home-overlay" data-el="homeOverlay">
        <div class="home-top-bar">
          <div class="home-brand">
            <div class="home-eyebrow">COAST RANGE FREERIDE MOUNTAIN</div>
            <div class="home-wordmark">RIDGELINE</div>
          </div>
          <div class="home-top-actions">
            <button class="account-pill" data-btn="homeAccount">
              <span class="sync-dot"></span><span>SIGN IN</span>
            </button>
            <div class="wallet-pill" data-el="homeWallet">$0</div>
            <button class="tool-btn active" data-btn="homeMusic"><span>Music</span><span class="key-tag">N</span></button>
            <button class="tool-btn" data-btn="homeAtmo"><span>Morning</span><span class="key-tag">G</span></button>
          </div>
        </div>

        <div class="home-main">
          <div class="mountain-panel">
            <div class="panel-kicker">
              <span>SELECT MOUNTAIN RUN</span>
              <span>UP / DOWN</span>
            </div>
            <div class="run-list" data-el="runList"></div>
          </div>

          <div class="home-controls-panel">
            <div class="panel-kicker">
              <span>KEYBOARD CONTROLS</span>
              <span>NO MOUSE NEEDED</span>
            </div>
            <div class="home-key-group">
              <div class="home-key-list">
                <span class="kbd">W / UP</span><span class="ctrl-desc">Gentle pedal (coasting auto-flows downhill)</span>
                <span class="kbd">S / DOWN</span><span class="ctrl-desc">Smooth speed-check brake before jumps</span>
                <span class="kbd">A / D</span><span class="ctrl-desc">Carve berms &amp; spin in air (or LEFT / RIGHT)</span>
                <span class="kbd">SPACE</span><span class="ctrl-desc">Hold to Pump into lips, release to Pop</span>
                <span class="kbd">V / X</span><span class="ctrl-desc">Hold V: Wheelie (keeps streak!) · Tap X: Handlebar Spin</span>
              </div>
            </div>
            <div class="home-key-group">
              <div class="home-key-list">
                <span class="kbd">W / S</span><span class="ctrl-desc">Fresh press mid-air: Frontflip / Backflip</span>
                <span class="kbd">S + A/D</span><span class="ctrl-desc">Off-axis Cork · <span class="kbd">W + A/D</span> Bio Spin</span>
                <span class="kbd">Q / E</span><span class="ctrl-desc">Moto Whip · <span class="kbd">SHIFT</span> Tabletop</span>
                <span class="kbd">1 - 5</span><span class="ctrl-desc">Barspin · Tailwhip · Tabletop · Superman · No-Hander</span>
                <span class="kbd">R / F</span><span class="ctrl-desc">Checkpoint / Summit · <span class="kbd">C</span> Cam · <span class="kbd">ESC</span> Mountain</span>
              </div>
            </div>
            <div class="home-tip">
              Holding W off a jump lip will not accidentally flip. Land turns and spins in the exact direction your bike is facing.
            </div>
          </div>
        </div>

        <div class="home-bottom-bar">
          <div class="home-cta-group">
            <button class="primary-btn" data-btn="homeStart">DROP IN — PINE LINE [ENTER]</button>
            <button class="secondary-btn" data-btn="homeShop">PRO SHOP [P]</button>
            <button class="secondary-btn" data-btn="homeLocker">LOCKER [L]</button>
            <button class="secondary-btn" data-btn="homeBounties">BOUNTIES 0/16 [T]</button>
            <button class="secondary-btn" data-btn="homeRankings">RANKINGS [O]</button>
          </div>
          <div class="mountain-elev-tag" data-el="mountainElev">ELEV 1,840M · DROP 148M</div>
        </div>
      </div>
    `;

    container.appendChild(this.root);

    const q = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!;
    this.scoreCardEl = q('[data-el="scoreCard"]');
    this.toolbarEl = q('[data-el="toolbar"]');
    this.hudBottomEl = q('[data-el="hudBottom"]');
    this.scoreEl = q('[data-el="score"]');
    this.streakEl = q('[data-el="streak"]');
    this.timerEl = q('[data-el="timer"]');
    this.hudWalletEl = q('[data-el="hudWallet"]');
    this.progressFillEl = q('[data-el="progress"]');
    this.cpLabelEl = q('[data-el="cp"]');
    this.pctLabelEl = q('[data-el="pct"]');
    this.trickRackEl = q('[data-el="trickRack"]');
    this.trickRackListEl = q('[data-el="trickRackList"]');
    this.trickRackTotalEl = q('[data-el="trickRackTotal"]');
    this.landingBadgeEl = q('[data-el="landing"]');
    this.exposureBannerEl = q('[data-el="exposureBanner"]');
    this.cliffWarnEl = q('[data-el="cliffWarn"]');
    this.pumpWrapEl = q('[data-el="pumpWrap"]');
    this.pumpFillEl = q('[data-el="pumpFill"]');
    this.dropPromptEl = q('[data-el="dropPrompt"]');
    this.speedNumEl = q('[data-el="speed"]');
    this.fpsTagEl = q('[data-el="fps"]');
    this.feedEl = q('[data-el="feed"]');
    this.controlsCardEl = q('[data-el="controls"]');
    this.lockerPanelEl = q('[data-el="lockerPanel"]');
    this.finishModalEl = q('[data-el="finishModal"]');
    this.finishKickerEl = q('[data-el="finKicker"]');
    this.finishMedalEl = q('[data-el="finMedal"]');
    this.finishScoreEl = q('[data-el="finScore"]');
    this.finishTimeEl = q('[data-el="finTime"]');
    this.finishPayoutEl = q('[data-el="finPayout"]');
    this.homeOverlayEl = q('[data-el="homeOverlay"]');
    this.homeStartBtn = q('[data-btn="homeStart"]');
    this.homeAtmoBtn = q('[data-btn="homeAtmo"]');
    this.homeMusicBtn = q('[data-btn="homeMusic"]');
    this.homeWalletEl = q('[data-el="homeWallet"]');
    this.mountainElevEl = q('[data-el="mountainElev"]');

    this.shopOverlayEl = q('[data-el="shopOverlay"]');
    this.shopWalletEl = q('[data-el="shopWallet"]');
    this.shopListEl = q('[data-el="shopList"]');
    this.shopFeedbackEl = q('[data-el="shopFeedback"]');
    this.shopTabUpgradesBtn = q('[data-btn="tabUpgrades"]');
    this.shopTabGearBtn = q('[data-btn="tabGear"]');

    this.bountyOverlayEl = q('[data-el="bountyOverlay"]');
    this.bountySummaryEl = q('[data-el="bountySummary"]');
    this.bountyProgressFillEl = q('[data-el="bountyProgressFill"]');
    this.bountyListEl = q('[data-el="bountyList"]');
    this.bountyTabBtns = {
      all: q('[data-btn="bTabAll"]'),
      active: q('[data-btn="bTabActive"]'),
      done: q('[data-btn="bTabDone"]'),
    };
    this.bountyToastEl = q('[data-el="bountyToast"]');
    this.bountyToastTitleEl = q('[data-el="bountyToastTitle"]');
    this.bountyToastDescEl = q('[data-el="bountyToastDesc"]');
    this.bountyToastRewardEl = q('[data-el="bountyToastReward"]');
    this.homeBountyBtn = q('[data-btn="homeBounties"]');
    this.bountyBtn = q('[data-btn="bounties"]');

    this.entryGateEl = q('[data-el="entryGate"]');
    this.entryTabSignUpBtn = q('[data-btn="entryTabSignUp"]');
    this.entryTabSignInBtn = q('[data-btn="entryTabSignIn"]');
    this.entryUserInput = q<HTMLInputElement>('[data-el="entryUsername"]');
    this.entryPassInput = q<HTMLInputElement>('[data-el="entryPass"]');
    this.entrySubmitBtn = q('[data-btn="entrySubmit"]');
    this.entryStatusEl = q('[data-el="entryStatus"]');

    this.homeAccountBtn = q('[data-btn="homeAccount"]');
    this.accountOverlayEl = q('[data-el="accountOverlay"]');
    this.authModeSignInBtn = q('[data-btn="authTabSignIn"]');
    this.authModeSignUpBtn = q('[data-btn="authTabSignUp"]');
    this.authFormWrapEl = q('[data-el="authFormWrap"]');
    this.authSignedInWrapEl = q('[data-el="authSignedInWrap"]');
    this.authUsernameInput = q<HTMLInputElement>('[data-el="authUsername"]');
    this.authPassInput = q<HTMLInputElement>('[data-el="authPass"]');
    this.authSubmitBtn = q('[data-btn="authSubmit"]');
    this.authStatusEl = q('[data-el="authStatus"]');
    this.acctHandleEl = q('[data-el="acctHandle"]');
    this.acctSyncLabelEl = q('[data-el="acctSyncLabel"]');

    this.lbOverlayEl = q('[data-el="lbOverlay"]');
    this.lbRunTabsEl = q('[data-el="lbRunTabs"]');
    this.lbSortScoreBtn = q('[data-btn="lbSortScore"]');
    this.lbSortTimeBtn = q('[data-btn="lbSortTime"]');
    this.lbTableEl = q('[data-el="lbTable"]');
    this.lbStatusEl = q('[data-el="lbStatus"]');

    this.atmoBtn = q('[data-btn="atmo"]');
    this.camBtn = q('[data-btn="cam"]');
    this.soundBtn = q('[data-btn="sound"]');
    this.musicBtn = q('[data-btn="music"]');
    this.bloomBtn = q('[data-btn="bloom"]');
    this.lockerBtn = q('[data-btn="locker"]');
    this.shopBtn = q('[data-btn="shop"]');

    // Build Cork7-style mountain run selector cards (with live Medal & Best Score badges!)
    const runListEl = q('[data-el="runList"]');
    MOUNTAIN_RUNS.forEach((run, idx) => {
      const btn = document.createElement('button');
      btn.className = `run-item${idx === 0 ? ' selected' : ''}`;
      btn.addEventListener('click', () => {
        this.selectRun(idx);
      });
      this.runButtons.push(btn);
      runListEl.appendChild(btn);
    });
    this.renderRunCards();

    this.atmoBtn.addEventListener('click', () => this.cb.onCycleAtmosphere());
    this.homeAtmoBtn.addEventListener('click', () => this.cb.onCycleAtmosphere());
    this.camBtn.addEventListener('click', () => this.cb.onCycleCamera());
    this.soundBtn.addEventListener('click', () => this.cb.onToggleSound());
    this.musicBtn.addEventListener('click', () => this.cb.onToggleMusic());
    this.homeMusicBtn.addEventListener('click', () => this.cb.onToggleMusic());
    this.bloomBtn.addEventListener('click', () => this.cb.onToggleBloom());
    q('[data-btn="cp-reset"]').addEventListener('click', () => this.cb.onRespawnCheckpoint());
    q('[data-btn="top-reset"]').addEventListener('click', () => this.cb.onResetRun());
    q('[data-btn="help"]').addEventListener('click', () => this.toggleControls());
    q('[data-btn="home"]').addEventListener('click', () => this.setHomeOpen(!this.homeOpen));
    this.homeStartBtn.addEventListener('click', () => this.tryLaunchSelectedRun());
    q('[data-btn="homeLocker"]').addEventListener('click', () => this.setLockerOpen(true));
    q('[data-btn="homeShop"]').addEventListener('click', () => this.setShopOpen(true));
    this.shopBtn.addEventListener('click', () => this.setShopOpen(!this.shopOpen));
    q('[data-btn="closeShop"]').addEventListener('click', () => this.setShopOpen(false));
    const resetSaveBtn = q<HTMLButtonElement>('[data-btn="resetSave"]');
    resetSaveBtn.addEventListener('click', () => {
      if (!this.resetConfirmArmed) {
        this.resetConfirmArmed = true;
        resetSaveBtn.textContent = 'Confirm Reset?';
        this.shopFeedbackEl.textContent = 'CLICK AGAIN TO WIPE MONEY, SHOP & BOUNTIES';
        return;
      }
      this.resetConfirmArmed = false;
      resetSaveBtn.textContent = 'Reset Save';
      this.career.resetCareer();
      this.lockerConfig = { ...this.career.profile.locker };
      this.cb.onLockerChange(this.lockerConfig);
      this.cb.onCareerUpdated();
      this.shopFeedbackEl.textContent = 'CAREER RESET — $0 WALLET, 0 UPGRADES, 0 BOUNTIES';
      this.refreshCareerUI();
    });
    q('[data-btn="finishShop"]').addEventListener('click', () => this.setShopOpen(true));
    this.shopTabUpgradesBtn.addEventListener('click', () => this.setShopTab('upgrades'));
    this.shopTabGearBtn.addEventListener('click', () => this.setShopTab('gear'));
    this.homeBountyBtn.addEventListener('click', () => this.setBountyOpen(true));
    this.bountyBtn.addEventListener('click', () => this.setBountyOpen(!this.bountyOpen));
    q('[data-btn="closeBounty"]').addEventListener('click', () => this.setBountyOpen(false));
    this.bountyTabBtns.all.addEventListener('click', () => this.setBountyFilter('all'));
    this.bountyTabBtns.active.addEventListener('click', () => this.setBountyFilter('active'));
    this.bountyTabBtns.done.addEventListener('click', () => this.setBountyFilter('done'));
    this.entryTabSignUpBtn.addEventListener('click', () => this.setEntryMode('signup'));
    this.entryTabSignInBtn.addEventListener('click', () => this.setEntryMode('signin'));
    q<HTMLFormElement>('[data-el="entryForm"]').addEventListener('submit', (e) => {
      e.preventDefault();
      void this.submitEntryForm();
    });
    q('[data-btn="tryItOut"]').addEventListener('click', () => {
      this.enterAsGuestRide();
    });

    this.homeAccountBtn.addEventListener('click', () => this.setAccountOpen(true));
    q('[data-btn="closeAccount"]').addEventListener('click', () => this.setAccountOpen(false));
    this.authModeSignInBtn.addEventListener('click', () => this.setAuthMode('signin'));
    this.authModeSignUpBtn.addEventListener('click', () => this.setAuthMode('signup'));
    q<HTMLFormElement>('[data-el="authForm"]').addEventListener('submit', (e) => {
      e.preventDefault();
      void this.submitAuthForm();
    });
    q('[data-btn="syncNow"]').addEventListener('click', () => {
      this.acctSyncLabelEl.textContent = 'SYNCING...';
      void this.cloud.saveProfileNow(this.career.profile).then((ok) => {
        this.acctSyncLabelEl.textContent = ok ? 'CLOUD SYNCED' : 'SYNC FAILED — CHECK CONNECTION';
      });
    });
    q('[data-btn="signOut"]').addEventListener('click', () => {
      void this.cloud.signOut().then(() => {
        this.setAccountOpen(false);
        this.showEntryGate();
      });
    });

    q('[data-btn="homeRankings"]').addEventListener('click', () => this.setLeaderboardOpen(true));
    q('[data-btn="closeLb"]').addEventListener('click', () => this.setLeaderboardOpen(false));
    this.lbSortScoreBtn.addEventListener('click', () => {
      this.lbSort = 'score';
      this.lbSortScoreBtn.classList.add('active');
      this.lbSortTimeBtn.classList.remove('active');
      void this.refreshLeaderboard();
    });
    this.lbSortTimeBtn.addEventListener('click', () => {
      this.lbSort = 'time';
      this.lbSortTimeBtn.classList.add('active');
      this.lbSortScoreBtn.classList.remove('active');
      void this.refreshLeaderboard();
    });
    this.buildLeaderboardTabs();
    this.lockerBtn.addEventListener('click', () => this.setLockerOpen(!this.lockerOpen));
    q('[data-btn="closeLocker"]').addEventListener('click', () => this.setLockerOpen(false));
    q('[data-btn="shredAgain"]').addEventListener('click', () => this.cb.onResetRun());

    this.populateSwatches(q('[data-group="frame"]'), q('[data-swatches="frame"]'), FRAME_SWATCHES, 'frameColor');
    this.populateSwatches(q('[data-group="jersey"]'), q('[data-swatches="jersey"]'), JERSEY_SWATCHES, 'jerseyColor');
    this.populateSwatches(q('[data-group="helmet"]'), q('[data-swatches="helmet"]'), HELMET_SWATCHES, 'helmetColor');
    this.refreshCareerUI();
  }

  private setEntryMode(mode: 'signup' | 'signin'): void {
    this.entryMode = mode;
    this.entryTabSignUpBtn.classList.toggle('active', mode === 'signup');
    this.entryTabSignInBtn.classList.toggle('active', mode === 'signin');
    this.entrySubmitBtn.textContent =
      mode === 'signup' ? 'CREATE ACCOUNT & RIDE' : 'SIGN IN & RIDE';
    this.entryStatusEl.textContent = '';
  }

  private async submitEntryForm(): Promise<void> {
    this.entrySubmitBtn.disabled = true;
    this.entryStatusEl.className = 'auth-status';
    this.entryStatusEl.textContent =
      this.entryMode === 'signup' ? 'Creating account...' : 'Signing in...';

    const res =
      this.entryMode === 'signup'
        ? await this.cloud.signUp(this.entryUserInput.value, this.entryPassInput.value)
        : await this.cloud.signIn(this.entryUserInput.value, this.entryPassInput.value);

    this.entrySubmitBtn.disabled = false;
    this.entryStatusEl.className = `auth-status ${res.ok ? 'ok' : 'err'}`;
    this.entryStatusEl.textContent = res.message;

    if (res.ok) {
      this.entryPassInput.value = '';
      this.dismissEntryGateToHome();
    }
  }

  public showEntryGate(): void {
    this.entryGateOpen = true;
    this.homeOpen = false;
    this.entryGateEl.classList.add('open');
    this.homeOverlayEl.classList.remove('open');
    this.scoreCardEl.classList.add('hud-hidden-on-home');
    this.toolbarEl.classList.add('hud-hidden-on-home');
    this.hudBottomEl.classList.add('hud-hidden-on-home');
    this.cb.onHomeToggle(true);
  }

  private dismissEntryGateToHome(): void {
    if (!this.entryGateOpen) return;
    this.entryGateOpen = false;
    this.entryGateEl.classList.remove('open');
    this.setHomeOpen(true);
  }

  private enterAsGuestRide(): void {
    this.entryGateOpen = false;
    this.entryGateEl.classList.remove('open');
    this.selectRun(0);
    this.setHomeOpen(false);
  }

  public updateCloudState(cs: CloudUserState): void {
    const dotClass =
      cs.syncStatus === 'synced'
        ? 'synced'
        : cs.syncStatus === 'syncing'
          ? 'syncing'
          : cs.syncStatus === 'error'
            ? 'error'
            : '';

    if (cs.userId && cs.username) {
      // Returning signed-in rider -> auto-skip Sign-In Gate straight to Mountain Home!
      if (this.entryGateOpen) {
        this.dismissEntryGateToHome();
      }
      this.homeAccountBtn.classList.add('signed-in');
      const statusTxt = cs.syncStatus === 'syncing' ? 'SYNCING' : 'CLOUD';
      this.homeAccountBtn.innerHTML = `<span class="sync-dot ${dotClass}"></span><span>@${cs.username} · ${statusTxt}</span>`;
      this.authFormWrapEl.style.display = 'none';
      this.authSignedInWrapEl.style.display = 'block';
      this.acctHandleEl.textContent = `@${cs.username}`;
      this.acctSyncLabelEl.textContent =
        cs.syncStatus === 'syncing'
          ? 'SYNCING TO CLOUD...'
          : cs.syncStatus === 'error'
            ? `SYNC ERROR: ${cs.lastError ?? 'RETRY'}`
            : 'CLOUD SAVE & LEADERBOARDS ACTIVE';
    } else {
      this.homeAccountBtn.classList.remove('signed-in');
      this.homeAccountBtn.innerHTML = `<span class="sync-dot"></span><span>${cs.configured ? 'SIGN IN / SAVE' : 'GUEST MODE'}</span>`;
      this.authFormWrapEl.style.display = 'block';
      this.authSignedInWrapEl.style.display = 'none';
      if (!cs.configured) {
        this.authStatusEl.className = 'auth-status';
        this.authStatusEl.textContent =
          'Cloud not connected yet — add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY to .env.local or GitHub Secrets.';
      }
    }
  }

  private setAuthMode(mode: 'signin' | 'signup'): void {
    this.authMode = mode;
    this.authModeSignInBtn.classList.toggle('active', mode === 'signin');
    this.authModeSignUpBtn.classList.toggle('active', mode === 'signup');
    this.authSubmitBtn.textContent = mode === 'signup' ? 'CREATE ACCOUNT' : 'SIGN IN';
    this.authStatusEl.textContent = '';
  }

  private async submitAuthForm(): Promise<void> {
    this.authSubmitBtn.disabled = true;
    this.authStatusEl.className = 'auth-status';
    this.authStatusEl.textContent =
      this.authMode === 'signup' ? 'Creating account...' : 'Signing in...';

    const res =
      this.authMode === 'signup'
        ? await this.cloud.signUp(
            this.authUsernameInput.value,
            this.authPassInput.value
          )
        : await this.cloud.signIn(
            this.authUsernameInput.value,
            this.authPassInput.value
          );

    this.authSubmitBtn.disabled = false;
    this.authStatusEl.className = `auth-status ${res.ok ? 'ok' : 'err'}`;
    this.authStatusEl.textContent = res.message;
    if (res.ok) {
      this.authPassInput.value = '';
    }
  }

  public setAccountOpen(open: boolean): void {
    if (open) {
      this.accountOpenedFromHome = this.homeOpen;
      if (this.homeOpen) {
        this.homeOpen = false;
        this.homeOverlayEl.classList.remove('open');
        this.cb.onHomeToggle(false);
      }
      if (this.leaderboardOpen) this.setLeaderboardOpen(false);
      if (this.shopOpen) this.setShopOpen(false);
      if (this.bountyOpen) this.setBountyOpen(false);
      this.updateCloudState(this.cloud.state);
    }

    this.accountOpen = open;
    this.accountOverlayEl.classList.toggle('open', open);
    this.scoreCardEl.classList.toggle('hud-hidden-on-home', open || this.homeOpen);
    this.toolbarEl.classList.toggle('hud-hidden-on-home', open || this.homeOpen);
    this.hudBottomEl.classList.toggle('hud-hidden-on-home', open || this.homeOpen);

    if (!open && this.accountOpenedFromHome) {
      this.accountOpenedFromHome = false;
      this.setHomeOpen(true);
    }
    this.cb.onCloudModalToggle(this.accountOpen || this.leaderboardOpen);
  }

  private buildLeaderboardTabs(): void {
    this.lbRunTabsEl.innerHTML = '';
    MOUNTAIN_RUNS.forEach((run) => {
      const btn = document.createElement('button');
      btn.className = `lb-run-tab${run.id === this.lbRunId ? ' active' : ''}`;
      btn.textContent = run.name;
      btn.dataset.runId = run.id;
      btn.addEventListener('click', () => {
        this.lbRunId = run.id;
        this.syncLbTabs();
        void this.refreshLeaderboard();
      });
      this.lbRunTabsEl.appendChild(btn);
    });
  }

  private syncLbTabs(): void {
    this.lbRunTabsEl.querySelectorAll<HTMLButtonElement>('.lb-run-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.runId === this.lbRunId);
    });
  }

  public setLeaderboardOpen(open: boolean): void {
    if (open) {
      this.lbOpenedFromHome = this.homeOpen;
      if (this.homeOpen) {
        this.homeOpen = false;
        this.homeOverlayEl.classList.remove('open');
        this.cb.onHomeToggle(false);
      }
      if (this.accountOpen) {
        this.accountOpen = false;
        this.accountOverlayEl.classList.remove('open');
      }
      if (this.shopOpen) this.setShopOpen(false);
      if (this.bountyOpen) this.setBountyOpen(false);
      this.lbRunId = MOUNTAIN_RUNS[this.selectedRunIdx]?.id ?? 'pine-line';
      this.syncLbTabs();
      void this.refreshLeaderboard();
    }

    this.leaderboardOpen = open;
    this.lbOverlayEl.classList.toggle('open', open);
    this.scoreCardEl.classList.toggle('hud-hidden-on-home', open || this.homeOpen);
    this.toolbarEl.classList.toggle('hud-hidden-on-home', open || this.homeOpen);
    this.hudBottomEl.classList.toggle('hud-hidden-on-home', open || this.homeOpen);

    if (!open && this.lbOpenedFromHome) {
      this.lbOpenedFromHome = false;
      this.setHomeOpen(true);
    }
    this.cb.onCloudModalToggle(this.accountOpen || this.leaderboardOpen);
  }

  private async refreshLeaderboard(): Promise<void> {
    this.lbStatusEl.textContent = 'LOADING...';
    this.lbTableEl.innerHTML = `<div class="shop-item"><div class="shop-item-desc">Fetching global scores...</div></div>`;

    const { entries, error } = await this.cloud.fetchLeaderboard(this.lbRunId, this.lbSort);
    if (error) {
      this.lbStatusEl.textContent = 'OFFLINE';
      this.lbTableEl.innerHTML = `<div class="shop-item"><div class="shop-item-desc">${error}</div></div>`;
      return;
    }

    this.lbStatusEl.textContent = `${entries.length} RANKED RIDERS`;
    if (entries.length === 0) {
      this.lbTableEl.innerHTML = `<div class="shop-item"><div class="shop-item-desc">No signed-in scores posted on this mountain yet — sign in and set the first record!</div></div>`;
      return;
    }

    this.lbTableEl.innerHTML = entries
      .map((row, idx) => {
        const rCls = idx === 0 ? 'r1' : idx === 1 ? 'r2' : idx === 2 ? 'r3' : '';
        const timeStr = row.best_time_sec !== null ? formatTime(row.best_time_sec) : '--:--.-';
        return `
          <div class="lb-row${row.isCurrentUser ? ' me' : ''}">
            <span class="lb-rank ${rCls}">#${idx + 1}</span>
            <span class="lb-name">${row.username}${row.isCurrentUser ? ' (YOU)' : ''}</span>
            <span class="lb-score">${row.best_score.toLocaleString()}</span>
            <span class="lb-time">${timeStr}</span>
          </div>
        `;
      })
      .join('');
  }

  public handleLeaderboardKey(code: string): boolean {
    if (!this.leaderboardOpen) return false;
    if (code === 'Escape' || code === 'KeyO') {
      this.setLeaderboardOpen(false);
      return true;
    }
    if (code === 'Tab') {
      this.lbSort = this.lbSort === 'score' ? 'time' : 'score';
      this.lbSortScoreBtn.classList.toggle('active', this.lbSort === 'score');
      this.lbSortTimeBtn.classList.toggle('active', this.lbSort === 'time');
      void this.refreshLeaderboard();
      return true;
    }
    const idx = MOUNTAIN_RUNS.findIndex((r) => r.id === this.lbRunId);
    if (code === 'ArrowRight' || code === 'KeyD') {
      this.lbRunId = MOUNTAIN_RUNS[(idx + 1) % MOUNTAIN_RUNS.length].id;
      this.syncLbTabs();
      void this.refreshLeaderboard();
      return true;
    }
    if (code === 'ArrowLeft' || code === 'KeyA') {
      this.lbRunId = MOUNTAIN_RUNS[(idx - 1 + MOUNTAIN_RUNS.length) % MOUNTAIN_RUNS.length].id;
      this.syncLbTabs();
      void this.refreshLeaderboard();
      return true;
    }
    return false;
  }

  public refreshCareerUI(): void {
    const moneyStr = formatMoney(this.career.profile.money);
    const totalMedals = this.career.getTotalMedals();
    const maxMedals = MOUNTAIN_RUNS.length * 3;
    const walletHtml = `${moneyStr}<span class="medal-count">MEDALS ${totalMedals}/${maxMedals}</span>`;
    this.homeWalletEl.innerHTML = walletHtml;
    this.shopWalletEl.innerHTML = walletHtml;
    this.hudWalletEl.textContent = moneyStr;

    const doneCount = this.career.getCompletedBountyCount();
    this.homeBountyBtn.textContent = `BOUNTIES ${doneCount}/${BOUNTY_CATALOG.length} [T]`;
    this.bountyBtn.innerHTML = `<span>Bounties ${doneCount}/${BOUNTY_CATALOG.length}</span><span class="key-tag">T</span>`;

    this.renderRunCards();
    this.syncSelectedRunCta();
    if (this.shopOpen) {
      this.renderShopList();
    }
    if (this.bountyOpen) {
      this.renderBountyList();
    }
  }

  public queueBountyToast(note: BountyNotification): void {
    this.bountyToastQueue.push(note);
  }

  public setBountyOpen(open: boolean): void {
    if (open) {
      this.bountyOpenedFromHome = this.homeOpen;
      if (this.homeOpen) {
        this.homeOpen = false;
        this.homeOverlayEl.classList.remove('open');
        this.cb.onHomeToggle(false);
      }
      if (this.shopOpen) {
        this.shopOpen = false;
        this.shopOverlayEl.classList.remove('open');
        this.shopBtn.classList.remove('active');
        this.cb.onShopToggle(false);
      }
      if (this.lockerOpen) {
        this.lockerOpen = false;
        this.lockerPanelEl.classList.remove('open');
        this.lockerBtn.classList.remove('active');
        this.cb.onLockerToggle(false);
      }
      this.bountySelectedIdx = 0;
    }

    this.bountyOpen = open;
    this.bountyOverlayEl.classList.toggle('open', open);
    this.bountyBtn.classList.toggle('active', open);
    this.scoreCardEl.classList.toggle('hud-hidden-on-home', open || this.homeOpen || this.shopOpen);
    this.toolbarEl.classList.toggle('hud-hidden-on-home', open || this.homeOpen || this.shopOpen);
    this.hudBottomEl.classList.toggle('hud-hidden-on-home', open || this.homeOpen || this.shopOpen);

    if (open) {
      this.renderBountyList();
    } else if (this.bountyOpenedFromHome) {
      this.bountyOpenedFromHome = false;
      this.setHomeOpen(true);
    }
    this.cb.onBountyToggle(open);
  }

  private setBountyFilter(filter: 'all' | 'active' | 'done'): void {
    this.bountyFilter = filter;
    this.bountySelectedIdx = 0;
    this.bountyTabBtns.all.classList.toggle('active', filter === 'all');
    this.bountyTabBtns.active.classList.toggle('active', filter === 'active');
    this.bountyTabBtns.done.classList.toggle('active', filter === 'done');
    this.renderBountyList();
  }

  private getFilteredBounties() {
    return BOUNTY_CATALOG.filter((b) => {
      const done = this.career.isBountyDone(b.id);
      if (this.bountyFilter === 'active') return !done;
      if (this.bountyFilter === 'done') return done;
      return true;
    });
  }

  private renderBountyList(): void {
    const doneCount = this.career.getCompletedBountyCount();
    const totalCount = BOUNTY_CATALOG.length;
    const earnedTotal = BOUNTY_CATALOG.reduce(
      (sum, b) => sum + (this.career.isBountyDone(b.id) ? b.reward : 0),
      0
    );
    const maxTotal = BOUNTY_CATALOG.reduce((sum, b) => sum + b.reward, 0);
    this.bountySummaryEl.textContent = `${doneCount} / ${totalCount} COMPLETE · ${formatMoney(earnedTotal)} / ${formatMoney(maxTotal)} EARNED`;
    this.bountyProgressFillEl.style.width = `${Math.round((doneCount / totalCount) * 100)}%`;

    const items = this.getFilteredBounties();
    this.bountyListEl.innerHTML = '';

    if (items.length === 0) {
      this.bountyListEl.innerHTML = `<div class="shop-item"><div class="shop-item-desc">No bounties in this filter yet.</div></div>`;
      return;
    }

    if (this.bountySelectedIdx >= items.length) {
      this.bountySelectedIdx = 0;
    }

    items.forEach((b, idx) => {
      const done = this.career.isBountyDone(b.id);
      const row = document.createElement('div');
      row.className = `shop-item${done ? ' bounty-done' : ''}${idx === this.bountySelectedIdx ? ' selected' : ''}`;
      row.innerHTML = `
        <div class="shop-item-left">
          <div class="shop-item-info">
            <div class="shop-item-name">${b.title}<span class="bounty-cat ${b.category}">${b.category}</span></div>
            <div class="shop-item-desc">${b.desc}</div>
          </div>
        </div>
        <span class="shop-action-pill ${done ? 'owned' : 'can-buy'}">${done ? 'COMPLETE' : `+${formatMoney(b.reward)}`}</span>
      `;
      row.addEventListener('click', () => {
        this.bountySelectedIdx = idx;
        this.renderBountyList();
      });
      this.bountyListEl.appendChild(row);
      if (idx === this.bountySelectedIdx) {
        row.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  public handleBountyKey(code: string): boolean {
    if (!this.bountyOpen) return false;
    if (code === 'Escape' || code === 'KeyT') {
      this.setBountyOpen(false);
      return true;
    }
    const order: ('all' | 'active' | 'done')[] = ['all', 'active', 'done'];
    const curTabIdx = order.indexOf(this.bountyFilter);
    if (code === 'Tab' || code === 'ArrowRight' || code === 'KeyD') {
      this.setBountyFilter(order[(curTabIdx + 1) % order.length]);
      return true;
    }
    if (code === 'ArrowLeft' || code === 'KeyA') {
      this.setBountyFilter(order[(curTabIdx - 1 + order.length) % order.length]);
      return true;
    }
    const items = this.getFilteredBounties();
    if (items.length === 0) return true;
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.bountySelectedIdx = (this.bountySelectedIdx - 1 + items.length) % items.length;
      this.renderBountyList();
      return true;
    }
    if (code === 'ArrowDown' || code === 'KeyS') {
      this.bountySelectedIdx = (this.bountySelectedIdx + 1) % items.length;
      this.renderBountyList();
      return true;
    }
    return false;
  }

  private renderRunCards(): void {
    MOUNTAIN_RUNS.forEach((run, idx) => {
      const btn = this.runButtons[idx];
      if (!btn) return;
      const unlocked = this.career.isRunUnlocked(run.id);
      btn.classList.toggle('locked', !unlocked);
      btn.classList.toggle('hidden-run', Boolean(run.hidden && !unlocked));

      if (!unlocked) {
        const medalsNow = this.career.getTotalMedals();
        btn.innerHTML = `
          <div class="run-item-top">
            <span class="run-name">??? · CLASSIFIED LINE</span>
            <span class="run-badge hidden-badge">HIDDEN</span>
          </div>
          <div class="run-meta">Man-Made Secret Invitational · Earn 2 Medals (${medalsNow}/2) or buy VIP Pass ($5,000) in Pro Shop</div>
        `;
        return;
      }

      const rec = this.career.getRunRecord(run.id);
      const targets = RUN_MEDAL_TARGETS[run.id];
      const mClass = rec.bestMedal !== 'none' ? ` ${rec.bestMedal}` : '';
      const bestStr = rec.bestScore > 0 ? `BEST ${rec.bestScore.toLocaleString()}` : 'UNRIDDEN';
      btn.innerHTML = `
        <div class="run-item-top">
          <span class="run-name">${run.name}</span>
          <span class="run-badge${run.badgeClass ? ` ${run.badgeClass}` : ''}">${run.badge}</span>
        </div>
        <div class="run-meta">${run.meta}</div>
        <div class="run-record-row">
          <span>${bestStr} · GOLD ${formatShortScore(targets.gold)}</span>
          <span class="medal-tag${mClass}">${medalLabel(rec.bestMedal)}</span>
        </div>
      `;
    });
  }

  public setShopOpen(open: boolean): void {
    if (open) {
      this.shopOpenedFromHome = this.homeOpen;
      if (this.homeOpen) {
        this.homeOpen = false;
        this.homeOverlayEl.classList.remove('open');
        this.cb.onHomeToggle(false);
      }
      if (this.lockerOpen) {
        this.lockerOpen = false;
        this.lockerPanelEl.classList.remove('open');
        this.lockerBtn.classList.remove('active');
        this.cb.onLockerToggle(false);
      }
      this.shopFeedbackEl.textContent = '';
      this.shopSelectedIdx = 0;
    }

    this.shopOpen = open;
    this.shopOverlayEl.classList.toggle('open', open);
    this.shopBtn.classList.toggle('active', open);
    this.scoreCardEl.classList.toggle('hud-hidden-on-home', open || this.homeOpen);
    this.toolbarEl.classList.toggle('hud-hidden-on-home', open || this.homeOpen);
    this.hudBottomEl.classList.toggle('hud-hidden-on-home', open || this.homeOpen);

    if (open) {
      this.refreshCareerUI();
      this.renderShopList();
    } else if (this.shopOpenedFromHome) {
      this.shopOpenedFromHome = false;
      this.setHomeOpen(true);
    }
    this.cb.onShopToggle(open);
  }

  private setShopTab(tab: 'upgrades' | 'gear'): void {
    this.shopTab = tab;
    this.shopSelectedIdx = 0;
    this.shopFeedbackEl.textContent = '';
    this.shopTabUpgradesBtn.classList.toggle('active', tab === 'upgrades');
    this.shopTabGearBtn.classList.toggle('active', tab === 'gear');
    this.renderShopList();
  }

  private renderShopList(): void {
    const money = this.career.profile.money;
    this.shopListEl.innerHTML = '';

    if (this.shopTab === 'upgrades') {
      UPGRADE_CATALOG.forEach((upg, idx) => {
        const lvl = this.career.profile.upgrades[upg.id];
        const maxed = lvl >= 3;
        const cost = maxed ? 0 : upg.costs[lvl];
        const canAfford = !maxed && money >= cost;
        const pips = [0, 1, 2]
          .map((i) => `<span class="tier-pip${i < lvl ? ' filled' : ''}"></span>`)
          .join('');
        const effectText = maxed
          ? upg.tierEffects[2]
          : `NEXT LVL ${lvl + 1}: ${upg.tierEffects[lvl]}`;
        const pillClass = maxed ? 'equipped' : canAfford ? 'can-buy' : '';
        const pillLabel = maxed ? 'MAXED' : formatMoney(cost);

        const btn = document.createElement('button');
        btn.className = `shop-item${idx === this.shopSelectedIdx ? ' selected' : ''}`;
        btn.innerHTML = `
          <div class="shop-item-left">
            <div class="shop-item-info">
              <div class="shop-item-name">${upg.name} <span style="opacity:0.55;font-size:14px">LVL ${lvl}/3</span></div>
              <div class="shop-item-desc">${upg.tagline}</div>
              <div class="shop-item-effect">${effectText}</div>
              <div class="tier-pips">${pips}</div>
            </div>
          </div>
          <span class="shop-action-pill ${pillClass}">${pillLabel}</span>
        `;
        btn.addEventListener('click', () => {
          this.shopSelectedIdx = idx;
          this.activateSelectedShopItem();
        });
        this.shopListEl.appendChild(btn);
      });
    } else {
      const golds = this.career.getGoldMedalCount();
      PRO_GEAR_CATALOG.forEach((item, idx) => {
        const owned = this.career.profile.ownedGear.includes(item.id);
        const equipped = owned && this.career.isGearEquipped(item);
        const goldLocked = Boolean(item.goldRequired && golds < item.goldRequired && !owned);
        const canAfford = !owned && !goldLocked && money >= item.cost;

        let pillClass = '';
        let pillLabel = formatMoney(item.cost);
        if (equipped) {
          pillClass = 'equipped';
          pillLabel = 'EQUIPPED';
        } else if (owned) {
          pillClass = 'owned';
          pillLabel = 'EQUIP';
        } else if (goldLocked) {
          pillLabel = `${item.goldRequired} GOLD MEDALS`;
        } else if (canAfford) {
          pillClass = 'can-buy';
        }

        const btn = document.createElement('button');
        btn.className = `shop-item${idx === this.shopSelectedIdx ? ' selected' : ''}`;
        btn.innerHTML = `
          <div class="shop-item-left">
            <div class="shop-swatch" style="background:${item.color}"></div>
            <div class="shop-item-info">
              <div class="shop-item-name">${item.name} <span style="opacity:0.55;font-size:13px">${item.slot.toUpperCase()}</span></div>
              <div class="shop-item-desc">${item.desc}</div>
            </div>
          </div>
          <span class="shop-action-pill ${pillClass}">${pillLabel}</span>
        `;
        btn.addEventListener('click', () => {
          this.shopSelectedIdx = idx;
          this.activateSelectedShopItem();
        });
        this.shopListEl.appendChild(btn);
      });
    }
  }

  private activateSelectedShopItem(): void {
    if (this.shopTab === 'upgrades') {
      const upg = UPGRADE_CATALOG[this.shopSelectedIdx];
      if (!upg) return;
      const lvl = this.career.profile.upgrades[upg.id];
      if (lvl >= 3) {
        this.shopFeedbackEl.textContent = `${upg.name.toUpperCase()} ALREADY MAXED`;
        this.renderShopList();
        return;
      }
      const cost = upg.costs[lvl];
      if (this.career.buyUpgrade(upg.id)) {
        this.shopFeedbackEl.textContent = `INSTALLED ${upg.name.toUpperCase()} LVL ${lvl + 1}`;
        this.cb.onCareerUpdated();
        this.refreshCareerUI();
      } else {
        this.shopFeedbackEl.textContent = `NEED ${formatMoney(cost)} — FINISH RUNS TO EARN`;
        this.renderShopList();
      }
    } else {
      const item = PRO_GEAR_CATALOG[this.shopSelectedIdx];
      if (!item) return;
      const res = this.career.buyOrEquipGear(item.id);
      if (res.changed) {
        if (item.slot === 'pass') {
          this.cb.onCareerUpdated();
          this.shopFeedbackEl.textContent = `UNLOCKED RED BULL AIRLINE! SELECT IT ON MOUNTAIN HOME`;
          this.refreshCareerUI();
        } else {
          this.lockerConfig = { ...this.career.profile.locker };
          this.cb.onLockerChange(this.lockerConfig);
          this.cb.onCareerUpdated();
          this.shopFeedbackEl.textContent = `EQUIPPED ${item.name.toUpperCase()}`;
          this.refreshCareerUI();
        }
      } else if (item.goldRequired && this.career.getGoldMedalCount() < item.goldRequired) {
        this.shopFeedbackEl.textContent = `EARN ${item.goldRequired} GOLD MEDALS TO UNLOCK`;
        this.renderShopList();
      } else {
        this.shopFeedbackEl.textContent = `NEED ${formatMoney(item.cost)} — FINISH RUNS TO EARN`;
        this.renderShopList();
      }
    }
  }

  public handleShopKey(code: string): boolean {
    if (!this.shopOpen) return false;
    if (code === 'Escape' || code === 'KeyP') {
      this.setShopOpen(false);
      return true;
    }
    if (code === 'Tab' || code === 'ArrowLeft' || code === 'ArrowRight' || code === 'KeyA' || code === 'KeyD') {
      this.setShopTab(this.shopTab === 'upgrades' ? 'gear' : 'upgrades');
      return true;
    }
    const len = this.shopTab === 'upgrades' ? UPGRADE_CATALOG.length : PRO_GEAR_CATALOG.length;
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.shopSelectedIdx = (this.shopSelectedIdx - 1 + len) % len;
      this.renderShopList();
      return true;
    }
    if (code === 'ArrowDown' || code === 'KeyS') {
      this.shopSelectedIdx = (this.shopSelectedIdx + 1) % len;
      this.renderShopList();
      return true;
    }
    if (code === 'Enter' || code === 'Space') {
      this.activateSelectedShopItem();
      return true;
    }
    return false;
  }

  private syncSelectedRunCta(): void {
    const run = MOUNTAIN_RUNS[this.selectedRunIdx];
    if (!run) return;
    const unlocked = this.career.isRunUnlocked(run.id);
    if (unlocked) {
      this.mountainElevEl.textContent = run.elevation;
      this.homeStartBtn.disabled = false;
      this.homeStartBtn.textContent = `DROP IN — ${run.name.toUpperCase()} [ENTER]`;
    } else {
      this.mountainElevEl.textContent = 'CLASSIFIED · EARN 2 MEDALS OR BUY VIP PASS ($5,000)';
      this.homeStartBtn.disabled = false;
      this.homeStartBtn.textContent = 'UNLOCK IN PRO SHOP [ENTER]';
    }
  }

  public selectRun(idx: number): void {
    const wrapped = (idx + MOUNTAIN_RUNS.length) % MOUNTAIN_RUNS.length;
    this.selectedRunIdx = wrapped;
    this.runButtons.forEach((b, i) => b.classList.toggle('selected', i === wrapped));
    const run = MOUNTAIN_RUNS[wrapped];
    if (this.career.isRunUnlocked(run.id)) {
      this.cb.onSelectRun(run.id);
    }
    this.syncSelectedRunCta();
  }

  public tryLaunchSelectedRun(): void {
    const run = MOUNTAIN_RUNS[this.selectedRunIdx];
    if (!this.career.isRunUnlocked(run.id)) {
      // Send player straight to Pro Shop -> Pro Gear tab where the VIP Pass sits at the top!
      this.setShopOpen(true);
      this.setShopTab('gear');
      return;
    }
    this.cb.onSelectRun(run.id);
    this.setHomeOpen(false);
  }

  public handleHomeKey(code: string): boolean {
    if (!this.homeOpen) return false;
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.selectRun(this.selectedRunIdx - 1);
      return true;
    }
    if (code === 'ArrowDown' || code === 'KeyS') {
      this.selectRun(this.selectedRunIdx + 1);
      return true;
    }
    if (code === 'Enter' || code === 'Space') {
      this.tryLaunchSelectedRun();
      return true;
    }
    if (code === 'Escape' && this.hasDroppedIn) {
      this.setHomeOpen(false);
      return true;
    }
    return false;
  }

  private populateSwatches(
    groupEl: HTMLElement,
    row: HTMLElement,
    items: { name: string; color: string }[],
    field: keyof LockerConfig
  ): void {
    const buttons: HTMLButtonElement[] = [];
    const rowDef: SwatchRowDef = {
      field,
      items,
      groupEl,
      buttons,
      selectedIdx: 0,
    };

    items.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.className = 'swatch-btn';
      btn.style.background = item.color;
      btn.title = item.name;
      if (this.lockerConfig[field] === item.color) {
        btn.classList.add('selected');
        rowDef.selectedIdx = idx;
      }

      btn.addEventListener('click', () => {
        this.selectLockerSwatch(this.lockerRows.indexOf(rowDef), idx);
      });
      buttons.push(btn);
      row.appendChild(btn);
    });

    this.lockerRows.push(rowDef);
  }

  private selectLockerSwatch(rowIdx: number, swatchIdx: number): void {
    const row = this.lockerRows[rowIdx];
    if (!row) return;
    const wrapped = (swatchIdx + row.items.length) % row.items.length;
    row.selectedIdx = wrapped;
    row.buttons.forEach((b, i) => b.classList.toggle('selected', i === wrapped));
    this.lockerConfig = {
      ...this.lockerConfig,
      [row.field]: row.items[wrapped].color,
      ...(row.field === 'frameColor'
        ? { frameMetalness: 0.42, frameRoughness: 0.34 }
        : {}),
    };
    this.activeLockerRow = rowIdx;
    this.syncLockerRowHighlight();
    this.career.setLocker(this.lockerConfig);
    this.cb.onLockerChange(this.lockerConfig);
  }

  private syncLockerRowHighlight(): void {
    this.lockerRows.forEach((r, idx) => {
      r.groupEl.classList.toggle('active-row', idx === this.activeLockerRow);
    });
  }

  public handleLockerKey(code: string): boolean {
    if (!this.lockerOpen) return false;
    if (code === 'Escape' || code === 'KeyL' || code === 'Enter') {
      this.setLockerOpen(false);
      return true;
    }
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.activeLockerRow =
        (this.activeLockerRow - 1 + this.lockerRows.length) % this.lockerRows.length;
      this.syncLockerRowHighlight();
      return true;
    }
    if (code === 'ArrowDown' || code === 'KeyS') {
      this.activeLockerRow = (this.activeLockerRow + 1) % this.lockerRows.length;
      this.syncLockerRowHighlight();
      return true;
    }
    if (code === 'ArrowLeft' || code === 'KeyA') {
      const row = this.lockerRows[this.activeLockerRow];
      this.selectLockerSwatch(this.activeLockerRow, row.selectedIdx - 1);
      return true;
    }
    if (code === 'ArrowRight' || code === 'KeyD') {
      const row = this.lockerRows[this.activeLockerRow];
      this.selectLockerSwatch(this.activeLockerRow, row.selectedIdx + 1);
      return true;
    }
    return false;
  }

  public toggleControls(): void {
    this.controlsVisible = !this.controlsVisible;
    this.controlsCardEl.classList.toggle('hidden', !this.controlsVisible);
  }

  public setHomeOpen(open: boolean): void {
    this.homeOpen = open;
    if (!open) {
      this.hasDroppedIn = true;
    }
    this.selectRun(this.selectedRunIdx);
    this.homeOverlayEl.classList.toggle('open', open);
    this.scoreCardEl.classList.toggle('hud-hidden-on-home', open);
    this.toolbarEl.classList.toggle('hud-hidden-on-home', open);
    this.hudBottomEl.classList.toggle('hud-hidden-on-home', open);
    this.cb.onHomeToggle(open);
  }

  public setLockerOpen(open: boolean): void {
    if (open && this.homeOpen) {
      this.homeOpen = false;
      this.homeOverlayEl.classList.remove('open');
      this.scoreCardEl.classList.remove('hud-hidden-on-home');
      this.toolbarEl.classList.remove('hud-hidden-on-home');
      this.hudBottomEl.classList.remove('hud-hidden-on-home');
      this.cb.onHomeToggle(false);
    }
    this.lockerOpen = open;
    this.lockerPanelEl.classList.toggle('open', open);
    this.lockerBtn.classList.toggle('active', open);
    this.syncLockerRowHighlight();
    this.cb.onLockerToggle(open);
  }

  /**
   * Launches a glowing points pill fast from the center trick rack straight
   * into the top-left Score Counter, then pops & rolls up the score on arrival!
   */
  private triggerFlyToScore(ev: BankEvent): void {
    if (ev.quality === 'BAILED' || ev.points <= 0) return;

    this.pendingFlyingPoints += ev.points;

    const pill = document.createElement('div');
    pill.className = `flying-score-pill${ev.quality === 'STOMPED' ? ' stomped' : ''}`;
    pill.textContent = `+${ev.points.toLocaleString()}`;

    const startX = window.innerWidth * 0.5;
    const startY = window.innerHeight * 0.24;
    pill.style.left = `${startX}px`;
    pill.style.top = `${startY}px`;
    document.body.appendChild(pill);

    const targetRect = this.scoreEl.getBoundingClientRect();
    const endX = targetRect.left + targetRect.width * 0.55;
    const endY = targetRect.top + targetRect.height * 0.5;

    const holdMs = 150;
    const flyMs = 310;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      if (elapsed < holdMs) {
        // Brief punchy scale pop before zipping to the score
        const h = elapsed / holdMs;
        const s = 1 + Math.sin(h * Math.PI) * 0.16;
        pill.style.transform = `translate(-50%, -50%) scale(${s.toFixed(3)})`;
        requestAnimationFrame(step);
        return;
      }

      const u = Math.min(1, (elapsed - holdMs) / flyMs);
      // Fast accelerating ease-in-out curve with slight upward arc
      const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      const x = startX + (endX - startX) * ease;
      const arcLift = Math.sin(u * Math.PI) * 42;
      const y = startY + (endY - startY) * ease - arcLift;
      const scale = 1 - ease * 0.58;
      const opacity = u > 0.85 ? 1 - (u - 0.85) / 0.15 : 1;

      pill.style.left = `${x}px`;
      pill.style.top = `${y}px`;
      pill.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
      pill.style.opacity = `${opacity.toFixed(2)}`;

      if (u < 1) {
        requestAnimationFrame(step);
      } else {
        pill.remove();
        this.pendingFlyingPoints = Math.max(0, this.pendingFlyingPoints - ev.points);
        this.scorePopTimer = 0.22;
      }
    };

    requestAnimationFrame(step);
  }

  public update(state: GameHudState, elapsedSec: number, dt: number): void {
    // Handle new trick bank events (fast fly-to-score!)
    if (state.latestBankEvent && state.latestBankEvent.id !== this.lastBankEventId) {
      this.lastBankEventId = state.latestBankEvent.id;
      this.triggerFlyToScore(state.latestBankEvent);
    }

    // Reset displayed score immediately when run resets to 0
    if (state.score === 0) {
      this.displayedScore = 0;
      this.pendingFlyingPoints = 0;
    }

    // Smoothly roll displayedScore up once flying points land in the score counter!
    this.targetDisplayedScore = Math.max(0, state.score - this.pendingFlyingPoints);
    if (this.displayedScore < this.targetDisplayedScore) {
      const diff = this.targetDisplayedScore - this.displayedScore;
      const step = Math.max(diff * Math.min(1, dt * 16), 240 * dt);
      this.displayedScore = Math.min(this.targetDisplayedScore, this.displayedScore + step);
    } else if (this.displayedScore > this.targetDisplayedScore) {
      this.displayedScore = this.targetDisplayedScore;
    }

    this.scoreEl.textContent = Math.round(this.displayedScore).toLocaleString();
    if (this.scorePopTimer > 0) {
      this.scorePopTimer -= dt;
      this.scoreEl.classList.add('pop');
    } else {
      this.scoreEl.classList.remove('pop');
    }

    this.timerEl.textContent = formatTime(state.runTimeSec);

    const streakInt = Math.floor(state.streakMultiplier);
    if (streakInt > 1) {
      this.streakEl.textContent = `STREAK x${streakInt}`;
      this.streakEl.classList.add('active');
    } else {
      this.streakEl.classList.remove('active');
    }

    const pct = Math.round(state.progressPct * 100);
    this.progressFillEl.style.width = `${pct}%`;
    this.pctLabelEl.textContent = `${pct}%`;
    this.cpLabelEl.textContent = `${state.runName} · ${state.checkpointName}`;

    // Speed (MPH) & FPS
    this.speedNumEl.textContent = `${Math.round(state.speedMph)}`;
    this.fpsTagEl.textContent = `${Math.round(state.fps)} FPS`;

    // Standing start drop-in prompt (hidden while any modal or entry gate is open)
    this.dropPromptEl.classList.toggle(
      'visible',
      state.waitingToDrop &&
        !this.entryGateOpen &&
        !this.lockerOpen &&
        !this.homeOpen &&
        !this.shopOpen &&
        !this.bountyOpen &&
        !this.accountOpen &&
        !this.leaderboardOpen
    );

    // Live mid-run Bounty Completion Toast Queue!
    if (state.latestBounty && state.latestBounty.seq > this.lastBountySeq) {
      this.lastBountySeq = state.latestBounty.seq;
    }
    if (this.bountyToastTimer > 0) {
      this.bountyToastTimer -= dt;
      if (this.bountyToastTimer <= 0) {
        this.bountyToastEl.classList.remove('visible');
      }
    } else if (this.bountyToastQueue.length > 0) {
      const next = this.bountyToastQueue.shift()!;
      this.bountyToastTitleEl.textContent = next.title.toUpperCase();
      this.bountyToastDescEl.textContent = next.desc;
      this.bountyToastRewardEl.textContent = `+${formatMoney(next.reward)}`;
      this.bountyToastEl.classList.add('visible');
      this.bountyToastTimer = 3.1;
    }

    // Exposed Ridge 2x banner (Red Rock) OR Pro Obstacle Alert (Apex Slopestyle Skinnies / Wallrides / Mandatory Gaps!)
    if (!this.homeOpen && state.exposedZoneName) {
      this.exposureBannerEl.textContent = `${state.exposedZoneName} · 2X SCORE`;
      this.exposureBannerEl.className = 'exposure-banner visible';
    } else if (!this.homeOpen && state.proFeatureAlert) {
      this.exposureBannerEl.textContent = state.proFeatureAlert;
      this.exposureBannerEl.className = 'exposure-banner pro-alert visible';
    } else {
      this.exposureBannerEl.className = 'exposure-banner';
    }

    this.cliffWarnEl.classList.toggle(
      'visible',
      !this.homeOpen && state.onCliffWarning && !state.cliffFalling
    );

    // Live mid-air per-trick breakdown & racking-up total!
    if (!this.homeOpen && state.liveTricks.length > 0 && state.liveTotalPoints > 0) {
      this.trickRackEl.classList.add('visible');
      this.trickRackListEl.innerHTML = state.liveTricks
        .map(
          (t) => `
          <div class="trick-chip">
            <span class="trick-chip-name">${t.label}</span>
            <span class="trick-chip-pts">+${t.points.toLocaleString()}</span>
          </div>`
        )
        .join('');
      const totalMult = streakInt * (state.exposedZoneName ? 2 : 1);
      const multSuffix = totalMult > 1 ? ` x${totalMult}` : '';
      this.trickRackTotalEl.textContent = `+${state.liveTotalPoints.toLocaleString()}${multSuffix}`;
    } else {
      this.trickRackEl.classList.remove('visible');
    }

    // Landing quality stamp (shows exponential bail penalty when crashed!)
    const sinceLand = elapsedSec - state.lastLandingTime;
    if (!this.homeOpen && state.lastLandingQuality && sinceLand < 1.35) {
      this.landingBadgeEl.textContent =
        state.lastLandingQuality === 'STOMPED'
          ? 'STOMPED +30%'
          : state.lastLandingQuality === 'BAILED' && state.lastBailPenalty > 0
            ? `BAILED -${state.lastBailPenalty.toLocaleString()}`
            : state.lastLandingQuality;
      this.landingBadgeEl.className = `landing-badge visible ${state.lastLandingQuality}`;
    } else {
      this.landingBadgeEl.classList.remove('visible');
    }

    // Pump bar
    if (!this.homeOpen && state.pumpCharge > 0.04 && state.grounded) {
      this.pumpWrapEl.classList.add('visible');
      this.pumpFillEl.style.width = `${Math.round(state.pumpCharge * 100)}%`;
    } else {
      this.pumpWrapEl.classList.remove('visible');
    }

    // Clean emoji-free toolbar sync
    this.atmoBtn.innerHTML = `<span>${ATMO_LABELS[state.atmosphere]}</span><span class="key-tag">G</span>`;
    this.homeAtmoBtn.innerHTML = `<span>${ATMO_LABELS[state.atmosphere]}</span><span class="key-tag">G</span>`;
    this.camBtn.innerHTML = `<span>${CAMERA_LABELS[state.cameraMode]}</span><span class="key-tag">C</span>`;
    this.bloomBtn.classList.toggle('active', state.bloomEnabled);
    this.musicBtn.classList.toggle('active', state.musicEnabled);
    this.homeMusicBtn.classList.toggle('active', state.musicEnabled);
    const musicMarkup = `<span>${state.musicEnabled ? 'Music On' : 'Music Off'}</span><span class="key-tag">N</span>`;
    this.musicBtn.innerHTML = musicMarkup;
    this.homeMusicBtn.innerHTML = musicMarkup;
    this.soundBtn.classList.toggle('active', state.soundEnabled);
    this.soundBtn.innerHTML = `<span>${state.soundEnabled ? 'SFX On' : 'SFX Off'}</span><span class="key-tag">M</span>`;

    // Trick feed
    const feedKey = state.feed.map((f) => f.id).join(',');
    if (feedKey !== this.lastFeedKey) {
      this.lastFeedKey = feedKey;
      this.feedEl.innerHTML = state.feed
        .map(
          (f) => `
          <div class="feed-item">
            <span class="feed-name">${f.title}</span>
            <span class="feed-pts ${f.quality === 'BAILED' ? 'bail' : ''}">
              ${
                f.quality === 'BAILED'
                  ? f.points < 0
                    ? `BAILED ${f.points.toLocaleString()}`
                    : 'BAILED'
                  : `+${f.points.toLocaleString()}`
              }
            </span>
          </div>`
        )
        .join('');
    }

    // Live wallet sync
    this.hudWalletEl.textContent = formatMoney(state.money);

    // Finish overlay + itemized Loam Bucks payout receipt!
    const showFinish = state.finished && !this.shopOpen && !this.homeOpen && !this.bountyOpen;
    this.finishModalEl.classList.toggle('open', showFinish);
    if (showFinish) {
      this.finishKickerEl.textContent = `${state.runName.toUpperCase()} COMPLETE`;
      this.finishScoreEl.textContent = state.score.toLocaleString();
      this.finishTimeEl.textContent = formatTime(state.runTimeSec);

      const pay = state.lastPayout;
      const pKey = pay ? `${pay.totalEarned}-${pay.newBalance}-${pay.medalEarned}` : 'none';
      if (pay && pKey !== this.lastPayoutKey) {
        this.lastPayoutKey = pKey;
        this.renderFinishPayout(pay);
      }
    } else if (!state.finished) {
      this.lastPayoutKey = '';
    }
  }

  private renderFinishPayout(pay: RunPayoutSummary): void {
    const mClass = pay.medalEarned !== 'none' ? ` ${pay.medalEarned}` : '';
    this.finishMedalEl.className = `finish-medal-banner${mClass}`;
    this.finishMedalEl.textContent =
      pay.medalEarned !== 'none'
        ? medalLabel(pay.medalEarned)
        : `FINISHED · ${pay.crashes} ${pay.crashes === 1 ? 'CRASH' : 'CRASHES'}`;

    const rows: string[] = [
      `<div class="payout-row"><span>Trick Score Payout</span><span class="val">+${formatMoney(pay.baseCash)}</span></div>`,
    ];
    if (pay.newMedalBonus > 0) {
      rows.push(
        `<div class="payout-row"><span>New Medal Bonus</span><span class="val">+${formatMoney(pay.newMedalBonus)}</span></div>`
      );
    }
    if (pay.cleanRunBonus > 0) {
      rows.push(
        `<div class="payout-row"><span>Clean Run Bonus (0 Crashes)</span><span class="val">+${formatMoney(pay.cleanRunBonus)}</span></div>`
      );
    }
    if (pay.pbBonus > 0) {
      rows.push(
        `<div class="payout-row"><span>Personal Best Bonus</span><span class="val">+${formatMoney(pay.pbBonus)}</span></div>`
      );
    }
    if (pay.unlockedChampionGear) {
      rows.push(
        `<div class="payout-row"><span>4 GOLD MEDALS REWARD</span><span class="val">CHAMPION JERSEY UNLOCKED</span></div>`
      );
    }
    rows.push(
      `<div class="payout-total"><span>TOTAL EARNED (+${formatMoney(pay.totalEarned)})</span><span>WALLET ${formatMoney(pay.newBalance)}</span></div>`
    );
    this.finishPayoutEl.innerHTML = rows.join('');
  }
}
