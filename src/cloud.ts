import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import { CareerProfile } from './progression';
import { RunId } from './types';

export interface CloudUserState {
  configured: boolean;
  userId: string | null;
  email: string | null;
  username: string | null;
  syncStatus: 'offline' | 'guest' | 'syncing' | 'synced' | 'error';
  lastError: string | null;
}

export interface LeaderboardEntry {
  username: string;
  best_score: number;
  best_time_sec: number | null;
  isCurrentUser: boolean;
}

export class CloudService {
  private readonly client: SupabaseClient | null;
  public readonly configured: boolean;
  public state: CloudUserState;
  private saveTimer: number | null = null;
  private onStateChange?: (state: CloudUserState) => void;
  private onCloudProfileLoaded?: (cloudProfile: Partial<CareerProfile>) => void;

  constructor() {
    const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
    const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

    this.configured = Boolean(url && anonKey && !url.includes('YOUR_PROJECT_ID'));
    this.client = this.configured ? createClient(url!, anonKey!) : null;
    this.state = {
      configured: this.configured,
      userId: null,
      email: null,
      username: null,
      syncStatus: this.configured ? 'guest' : 'offline',
      lastError: null,
    };
  }

  public init(
    onStateChange: (state: CloudUserState) => void,
    onCloudProfileLoaded: (cloudProfile: Partial<CareerProfile>) => void
  ): void {
    this.onStateChange = onStateChange;
    this.onCloudProfileLoaded = onCloudProfileLoaded;
    this.emit();

    if (!this.client) return;

    this.client.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        void this.handleAuthenticatedUser(data.session.user);
      }
    });

    this.client.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        void this.handleAuthenticatedUser(session.user);
      } else {
        this.state = {
          configured: true,
          userId: null,
          email: null,
          username: null,
          syncStatus: 'guest',
          lastError: null,
        };
        this.emit();
      }
    });
  }

  private emit(): void {
    this.onStateChange?.({ ...this.state });
  }

  private sanitizeUsername(raw: string, fallbackEmail?: string | null): string {
    const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 18);
    if (cleaned.length >= 2) return cleaned;
    const prefix = (fallbackEmail ?? 'Rider').split('@')[0].replace(/[^a-zA-Z0-9_-]/g, '');
    return (prefix.slice(0, 14) || 'Rider') + Math.floor(10 + Math.random() * 89);
  }

  private usernameToAuthEmail(username: string): string {
    const clean = username.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 18);
    return `${clean.toLowerCase()}@ridgeline.app`;
  }

  private async handleAuthenticatedUser(user: User): Promise<void> {
    if (!this.client) return;

    this.state = {
      ...this.state,
      userId: user.id,
      email: user.email ?? null,
      syncStatus: 'syncing',
      lastError: null,
    };
    this.emit();

    const { data, error } = await this.client
      .from('profiles')
      .select('username, career_data')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      this.state.syncStatus = 'error';
      this.state.lastError = error.message;
      this.emit();
      return;
    }

    if (data) {
      this.state.username = data.username;
      this.state.syncStatus = 'synced';
      this.emit();
      if (data.career_data && typeof data.career_data === 'object') {
        this.onCloudProfileLoaded?.(data.career_data as Partial<CareerProfile>);
      }
    } else {
      // First login for this user — create profile row cleanly (supports Google display names too!)
      const metaName =
        typeof user.user_metadata?.username === 'string'
          ? user.user_metadata.username
          : typeof user.user_metadata?.full_name === 'string'
            ? user.user_metadata.full_name
            : typeof user.user_metadata?.name === 'string'
              ? user.user_metadata.name
              : '';
      const chosen = this.sanitizeUsername(metaName, user.email);
      this.state.username = chosen;
      this.state.syncStatus = 'synced';
      this.emit();
      this.onCloudProfileLoaded?.({});
    }
  }

  public async signUp(
    username: string,
    password: string
  ): Promise<{ ok: boolean; message: string }> {
    if (!this.client) {
      return { ok: false, message: 'Cloud not configured yet (add Supabase env keys).' };
    }
    const cleanName = username.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 18);
    if (cleanName.length < 2) {
      return { ok: false, message: 'Rider Name must be 2-18 letters or numbers.' };
    }
    if (password.length < 6) {
      return { ok: false, message: 'Password must be at least 6 characters.' };
    }

    const syntheticEmail = this.usernameToAuthEmail(cleanName);
    const { data, error } = await this.client.auth.signUp({
      email: syntheticEmail,
      password,
      options: {
        data: { username: cleanName },
      },
    });

    if (error) {
      const msg = error.message.toLowerCase().includes('already registered')
        ? `Rider Name "${cleanName}" is already taken — try Sign In or pick another name.`
        : error.message;
      return { ok: false, message: msg };
    }
    if (data.user && !data.session) {
      return {
        ok: false,
        message: 'Turn OFF "Confirm email" in Supabase -> Auth -> Email so instant login works.',
      };
    }
    return { ok: true, message: `Welcome, @${cleanName}! Cloud save active.` };
  }

  public async signIn(
    username: string,
    password: string
  ): Promise<{ ok: boolean; message: string }> {
    if (!this.client) {
      return { ok: false, message: 'Cloud not configured yet (add Supabase env keys).' };
    }
    const trimmed = username.trim();
    const authEmail = trimmed.includes('@')
      ? trimmed
      : this.usernameToAuthEmail(trimmed);
    const { error } = await this.client.auth.signInWithPassword({
      email: authEmail,
      password,
    });
    if (error) {
      return { ok: false, message: 'Wrong Rider Name or password. Try again or Create Account.' };
    }
    return { ok: true, message: 'Signed in! Loading your cloud save...' };
  }

  public async signOut(): Promise<void> {
    if (!this.client) return;
    await this.client.auth.signOut();
  }

  /**
   * Debounced background cloud save so finishing runs, buying upgrades, and completing
   * bounties sync smoothly without spamming requests.
   */
  public scheduleProfileSave(profile: CareerProfile): void {
    if (!this.client || !this.state.userId) return;
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
    }
    this.state.syncStatus = 'syncing';
    this.emit();
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      void this.saveProfileNow(profile);
    }, 650);
  }

  public async saveProfileNow(profile: CareerProfile): Promise<boolean> {
    if (!this.client || !this.state.userId) return false;
    const username = this.state.username ?? this.sanitizeUsername('', this.state.email);

    const { error } = await this.client.from('profiles').upsert(
      {
        id: this.state.userId,
        username,
        career_data: profile,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    if (error) {
      // Handle rare duplicate-username collision cleanly by appending digits
      if (error.code === '23505') {
        const fallback = `${username.slice(0, 13)}${Math.floor(100 + Math.random() * 899)}`;
        this.state.username = fallback;
        const retry = await this.client.from('profiles').upsert(
          {
            id: this.state.userId,
            username: fallback,
            career_data: profile,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
        if (!retry.error) {
          this.state.syncStatus = 'synced';
          this.state.lastError = null;
          this.emit();
          return true;
        }
      }
      this.state.syncStatus = 'error';
      this.state.lastError = error.message;
      this.emit();
      return false;
    }

    this.state.syncStatus = 'synced';
    this.state.lastError = null;
    this.emit();
    return true;
  }

  public async submitLeaderboardScore(
    runId: RunId,
    bestScore: number,
    bestTimeSec: number | null
  ): Promise<void> {
    if (!this.client || !this.state.userId || !this.state.username) return;
    if (bestScore <= 0 && bestTimeSec === null) return;

    await this.client.from('leaderboard_scores').upsert(
      {
        user_id: this.state.userId,
        username: this.state.username,
        run_id: runId,
        best_score: Math.floor(bestScore),
        best_time_sec: bestTimeSec,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,run_id' }
    );
  }

  public async fetchLeaderboard(
    runId: RunId,
    sortBy: 'score' | 'time' = 'score'
  ): Promise<{ entries: LeaderboardEntry[]; error: string | null }> {
    if (!this.client) {
      return {
        entries: [],
        error: 'Cloud leaderboards offline — connect Supabase to compete globally.',
      };
    }

    let query = this.client
      .from('leaderboard_scores')
      .select('user_id, username, best_score, best_time_sec')
      .eq('run_id', runId);

    if (sortBy === 'time') {
      query = query.not('best_time_sec', 'is', null).order('best_time_sec', { ascending: true });
    } else {
      query = query.order('best_score', { ascending: false });
    }

    const { data, error } = await query.limit(10);
    if (error) {
      return { entries: [], error: error.message };
    }

    const entries: LeaderboardEntry[] = (data ?? []).map((row) => ({
      username: row.username as string,
      best_score: Number(row.best_score ?? 0),
      best_time_sec: row.best_time_sec !== null ? Number(row.best_time_sec) : null,
      isCurrentUser: row.user_id === this.state.userId,
    }));

    return { entries, error: null };
  }
}
