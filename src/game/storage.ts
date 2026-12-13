import { ActivePuzzleState, AudioSettings, ECONOMY, PlayerProgress } from './types';

const PROGRESS_KEY = 'aamoza_player_progress_v1';
const AUDIO_KEY = 'aamoza_audio_settings_v1';
const ACTIVE_PUZZLE_KEY = 'aamoza_active_puzzle_v1';

export const DEFAULT_PROGRESS: PlayerProgress = {
  playerName: 'ماجراجو',
  coins: ECONOMY.INITIAL_COINS,
  unlockedLevel: 1,
  levelStars: {},
  totalWordsFound: 0,
  totalBonusFound: 0,
  dailyChallengesCompleted: [],
  weeklyDay: 0,
  lastWeeklyClaimDate: '',
  adsWatchedDate: '',
  adsWatchedCount: 0,
  piggyProgress: 0,
  lastSpinDate: '',
  spinsUsedToday: 0,
  claimedLandmarks: [],
  ratedPromptDismissed: false,
};

export const DEFAULT_AUDIO: AudioSettings = {
  musicEnabled: true,
  musicVolume: 0.35,
  sfxEnabled: true,
  sfxVolume: 0.7,
  sfxPitch: 1.0,
  hapticsEnabled: true,
  boardMode: 'CROSSWORD',
};

export function loadProgress(): PlayerProgress {
  if (typeof window === 'undefined') return { ...DEFAULT_PROGRESS };
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      coins: Math.max(0, Number(parsed.coins ?? DEFAULT_PROGRESS.coins)),
      unlockedLevel: Math.max(1, Math.min(ECONOMY.TOTAL_LEVELS, Number(parsed.unlockedLevel ?? 1))),
      levelStars: parsed.levelStars && typeof parsed.levelStars === 'object' ? parsed.levelStars : {},
      dailyChallengesCompleted: Array.isArray(parsed.dailyChallengesCompleted)
        ? parsed.dailyChallengesCompleted
        : [],
      piggyProgress: Math.max(0, Math.min(ECONOMY.BONUS_PIGGY_TARGET, Number(parsed.piggyProgress ?? 0))),
      spinsUsedToday: Math.max(0, Math.min(2, Number(parsed.spinsUsedToday ?? 0))),
      claimedLandmarks: Array.isArray(parsed.claimedLandmarks) ? parsed.claimedLandmarks : [],
      ratedPromptDismissed: Boolean(parsed.ratedPromptDismissed),
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: PlayerProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAudioSettings(): AudioSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_AUDIO };
  try {
    const raw = window.localStorage.getItem(AUDIO_KEY);
    if (!raw) return { ...DEFAULT_AUDIO };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      ...DEFAULT_AUDIO,
      ...parsed,
      boardMode: parsed.boardMode === 'ROWS' ? 'ROWS' : 'CROSSWORD',
    };
  } catch {
    return { ...DEFAULT_AUDIO };
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIO_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function loadActivePuzzle(): ActivePuzzleState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_PUZZLE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActivePuzzleState;
    if (!parsed || typeof parsed.levelId !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveActivePuzzle(puzzle: ActivePuzzleState | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!puzzle) {
      window.localStorage.removeItem(ACTIVE_PUZZLE_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_PUZZLE_KEY, JSON.stringify(puzzle));
    }
  } catch {
    // Ignore
  }
}
