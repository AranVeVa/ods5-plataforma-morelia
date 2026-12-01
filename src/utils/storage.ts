/**
 * Utilidades puras y seguras para persistencia local del progreso bajo Privacy by Design.
 * Almacena los datos exclusivamente en el navegador del dispositivo (sin cookies ni servidores).
 */

export type GameId =
  | "semaforo"
  | "balanza"
  | "memorama"
  | "muro"
  | "escudo"
  | "valor"
  | "salario"
  | "circulo";

export type LevelKey = "infantil" | "intermedio" | "juvenil";
export type AgeSelection = LevelKey | "todos" | null;

export interface GameProgress {
  stars: 0 | 1 | 2 | 3;
  completedAt?: number;
  lastPlayedAt?: number;
}

export interface StoredBadgeRef {
  id: string;
  earnedAt?: number;
}

export interface StoredProgressPayload {
  version: number;
  progress: Record<GameId, GameProgress>;
  badges: StoredBadgeRef[];
  selectedAgeGroup: AgeSelection;
  hasSeenIntro: boolean;
  savedAt: number;
}

export const PROGRESS_STORAGE_KEY = "ods5-progress";

export const ALL_GAME_IDS: readonly GameId[] = [
  "semaforo",
  "balanza",
  "memorama",
  "muro",
  "escudo",
  "valor",
  "salario",
  "circulo",
];

const VALID_AGE_SELECTIONS = new Set<string>(["infantil", "intermedio", "juvenil", "todos"]);

export function createDefaultProgress(): Record<GameId, GameProgress> {
  return {
    semaforo: { stars: 0 },
    balanza: { stars: 0 },
    memorama: { stars: 0 },
    muro: { stars: 0 },
    escudo: { stars: 0 },
    valor: { stars: 0 },
    salario: { stars: 0 },
    circulo: { stars: 0 },
  };
}

function clampStars(value: unknown): 0 | 1 | 2 | 3 {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  const rounded = Math.round(value);
  if (rounded <= 0) return 0;
  if (rounded === 1) return 1;
  if (rounded === 2) return 2;
  return 3;
}

function sanitizeAgeSelection(value: unknown): AgeSelection {
  if (typeof value === "string" && VALID_AGE_SELECTIONS.has(value)) {
    return value as LevelKey | "todos";
  }
  return null;
}

/**
 * Normaliza datos recuperados del almacenamiento local para evitar corrupción de estado.
 */
export function sanitizeStoredPayload(raw: unknown): StoredProgressPayload {
  const defaultProgress = createDefaultProgress();
  if (!raw || typeof raw !== "object") {
    return {
      version: 2,
      progress: defaultProgress,
      badges: [],
      selectedAgeGroup: null,
      hasSeenIntro: false,
      savedAt: 0,
    };
  }

  const obj = raw as Record<string, unknown>;
  const rawProgress =
    obj.progress && typeof obj.progress === "object"
      ? (obj.progress as Record<string, unknown>)
      : {};

  const progress = createDefaultProgress();
  for (const id of ALL_GAME_IDS) {
    const entry = rawProgress[id];
    if (entry && typeof entry === "object") {
      const e = entry as Record<string, unknown>;
      const stars = clampStars(e.stars);
      progress[id] = {
        stars,
        ...(typeof e.completedAt === "number" ? { completedAt: e.completedAt } : {}),
        ...(typeof e.lastPlayedAt === "number" ? { lastPlayedAt: e.lastPlayedAt } : {}),
      };
    }
  }

  const rawBadges = Array.isArray(obj.badges) ? obj.badges : [];
  const badges: StoredBadgeRef[] = [];
  for (const item of rawBadges) {
    if (item && typeof item === "object") {
      const b = item as Record<string, unknown>;
      if (typeof b.id === "string" && typeof b.earnedAt === "number") {
        badges.push({ id: b.id, earnedAt: b.earnedAt });
      }
    }
  }

  const selectedAgeGroup = sanitizeAgeSelection(obj.selectedAgeGroup);
  // Si el usuario ya tenia progreso o edad guardada de una version anterior, evitar re-mostrar intro
  const hasAnyStars = ALL_GAME_IDS.some((id) => progress[id].stars > 0);
  const hasSeenIntro =
    typeof obj.hasSeenIntro === "boolean"
      ? obj.hasSeenIntro
      : selectedAgeGroup !== null || hasAnyStars;

  const savedAt = typeof obj.savedAt === "number" ? obj.savedAt : Date.now();

  return {
    version: 2,
    progress,
    badges,
    selectedAgeGroup,
    hasSeenIntro,
    savedAt,
  };
}

/**
 * Actualiza las estrellas de un juego conservando siempre la mejor puntuación histórica.
 */
export function mergeGameProgress(
  prev: Record<GameId, GameProgress>,
  gameId: GameId,
  newStars: 0 | 1 | 2 | 3,
  now: number = Date.now()
): Record<GameId, GameProgress> {
  const current = prev[gameId] ?? { stars: 0 };
  const bestStars = Math.max(current.stars, newStars) as 0 | 1 | 2 | 3;

  return {
    ...prev,
    [gameId]: {
      stars: bestStars,
      completedAt: current.completedAt ?? (bestStars > 0 ? now : undefined),
      lastPlayedAt: now,
    },
  };
}

export function isLocalStorageAvailable(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const probeKey = "__ods5_storage_probe__";
    window.localStorage.setItem(probeKey, "1");
    window.localStorage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

export function loadProgressFromStorage(): {
  payload: StoredProgressPayload | null;
  storageAvailable: boolean;
} {
  const storageAvailable = isLocalStorageAvailable();
  if (!storageAvailable) {
    return { payload: null, storageAvailable: false };
  }

  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return { payload: null, storageAvailable: true };
    const parsed: unknown = JSON.parse(raw);
    return { payload: sanitizeStoredPayload(parsed), storageAvailable: true };
  } catch {
    return { payload: null, storageAvailable: true };
  }
}

export function saveProgressToStorage(payload: StoredProgressPayload): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function clearProgressFromStorage(): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.removeItem(PROGRESS_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
