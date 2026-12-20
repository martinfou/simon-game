import type { SavedData } from './types';

const STORAGE_KEY = 'simon_sketchbook_v2';

const DEFAULT_DATA: SavedData = {
  customTitle: "SIMON'S SKETCHBOOK",
  selectedHero: 'reaper',
  p2Hero: 'flame',
  difficulty: 'normal',
  language: 'fr',
  muted: false,
  musicTrack: 'auto',
  bestTimeMs: null,
  bestChristmasTimeMs: null,
  levelBestTimes: {},
  levelMedals: {},
  wins: 0,
  christmasWins: 0,
  dadWins: 0,
  simonWins: 0,
  unlockedGraphiteSkin: true,
  useGraphiteSkin: false,
};

export function loadSavedData(): SavedData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DATA };
    const parsed = JSON.parse(raw) as Partial<SavedData>;
    return { ...DEFAULT_DATA, ...parsed };
  } catch {
    return { ...DEFAULT_DATA };
  }
}

export function saveData(data: SavedData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore private browsing quota errors
  }
}

export function formatTime(ms: number): string {
  const mins = Math.floor(ms / 60000);
  const secs = Math.floor((ms % 60000) / 1000);
  const millis = Math.floor(ms % 1000);
  const mm = mins > 0 ? `${mins}:` : '';
  const ss = mins > 0 ? String(secs).padStart(2, '0') : String(secs);
  const mmm = String(millis).padStart(3, '0');
  return `${mm}${ss}.${mmm}s`;
}
