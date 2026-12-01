"use client";
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  ReactNode,
} from "react";
import {
  AgeSelection,
  GameId,
  GameProgress,
  LevelKey,
  PROGRESS_STORAGE_KEY,
  StoredProgressPayload,
  clearProgressFromStorage,
  createDefaultProgress,
  loadProgressFromStorage,
  mergeGameProgress,
  sanitizeStoredPayload,
  saveProgressToStorage,
} from "@/utils/storage";

export type { GameId, LevelKey, GameProgress, AgeSelection };

export const GAMES_BY_LEVEL: Record<LevelKey, GameId[]> = {
  infantil: ["semaforo", "balanza", "memorama"],
  intermedio: ["muro", "escudo", "valor"],
  juvenil: ["salario", "circulo"],
};

export interface Badge {
  id: string;
  label: string;
  emoji: string;
  gameId: GameId;
  earnedAt?: number;
}

const BADGES: Badge[] = [
  { id: "guardian", label: "Guardián/a del Respeto", emoji: "🛡️", gameId: "semaforo" },
  { id: "equilibrista", label: "Equilibrista", emoji: "⚖️", gameId: "balanza" },
  { id: "historiadora", label: "Historiadora", emoji: "🧠", gameId: "memorama" },
  { id: "demoledora", label: "Demoledora de Mitos", emoji: "🧱", gameId: "muro" },
  { id: "empatica", label: "Empática", emoji: "💚", gameId: "escudo" },
  { id: "economista", label: "Economista del Cuidado", emoji: "📊", gameId: "valor" },
  { id: "auditora", label: "Auditora Salarial", emoji: "💼", gameId: "salario" },
  { id: "aliada", label: "Aliada de Confianza", emoji: "🤝", gameId: "circulo" },
];

export interface GroupProgressSummary {
  totalStars: number;
  maxStars: number;
  completedGames: number;
  totalGames: number;
  percent: number;
  isAllCompleted: boolean;
}

interface ProgressContextValue {
  progress: Record<GameId, GameProgress>;
  badges: Badge[];
  selectedAgeGroup: AgeSelection;
  hasSeenIntro: boolean;
  isHydrated: boolean;
  storageAvailable: boolean;
  lastSavedAt: number | null;
  setSelectedAgeGroup: (age: AgeSelection) => void;
  setGameProgress: (gameId: GameId, stars: 0 | 1 | 2 | 3) => void;
  markIntroSeen: () => void;
  reopenIntro: () => void;
  getTotalStars: () => number;
  getCompletedGames: () => number;
  getGroupProgress: (group?: AgeSelection) => GroupProgressSummary;
  saveToDevice: () => boolean;
  clearProgress: () => void;
  hasSavedData: boolean;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

function mergeBadgesWithStored(stored: Array<{ id: string; earnedAt?: number }>): Badge[] {
  return BADGES.map((b) => {
    const match = stored.find((pb) => pb.id === b.id);
    return match?.earnedAt ? { ...b, earnedAt: match.earnedAt } : { ...b };
  });
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Record<GameId, GameProgress>>(() =>
    createDefaultProgress()
  );
  const [badges, setBadges] = useState<Badge[]>(() => BADGES.map((b) => ({ ...b })));
  const [selectedAgeGroup, setSelectedAgeGroupState] = useState<AgeSelection>(null);
  const [hasSeenIntro, setHasSeenIntro] = useState<boolean>(false);
  const [hasSavedData, setHasSavedData] = useState<boolean>(false);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [storageAvailable, setStorageAvailable] = useState<boolean>(true);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);

  // Evita sobrescribir localStorage antes de hidratar o inmediatamente tras eliminar progreso
  const skipNextAutoSaveRef = useRef<boolean>(false);
  const latestPayloadRef = useRef<StoredProgressPayload | null>(null);

  // Cargar progreso local al montar (compatible con SSR y static export)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const id = window.setTimeout(() => {
      const { payload, storageAvailable: available } = loadProgressFromStorage();
      setStorageAvailable(available);

      if (payload) {
        setProgress(payload.progress);
        setBadges(mergeBadgesWithStored(payload.badges));
        setSelectedAgeGroupState(payload.selectedAgeGroup);
        setHasSeenIntro(payload.hasSeenIntro);
        setHasSavedData(true);
        setLastSavedAt(payload.savedAt);
      }

      setIsHydrated(true);
    }, 0);

    return () => window.clearTimeout(id);
  }, []);

  // Sincronización entre pestañas en navegador móvil o escritorio
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key !== PROGRESS_STORAGE_KEY) return;
      if (!e.newValue) {
        skipNextAutoSaveRef.current = true;
        setProgress(createDefaultProgress());
        setBadges(BADGES.map((b) => ({ ...b })));
        setSelectedAgeGroupState(null);
        setHasSavedData(false);
        setLastSavedAt(null);
        return;
      }

      try {
        const parsed = sanitizeStoredPayload(JSON.parse(e.newValue));
        setProgress(parsed.progress);
        setBadges(mergeBadgesWithStored(parsed.badges));
        setSelectedAgeGroupState(parsed.selectedAgeGroup);
        setHasSeenIntro(parsed.hasSeenIntro);
        setHasSavedData(true);
        setLastSavedAt(parsed.savedAt);
      } catch {
        // Ignorar datos externos inválidos
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  // Guardado automático y continuo en el dispositivo cada vez que cambia el estado tras hidratar
  useEffect(() => {
    if (!isHydrated) return;

    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      latestPayloadRef.current = null;
      return;
    }

    const hasAnyStars = Object.values(progress).some((p) => p.stars > 0);
    const shouldPersist = hasAnyStars || selectedAgeGroup !== null || hasSeenIntro;
    if (!shouldPersist) return;

    const now = Date.now();
    const payload: StoredProgressPayload = {
      version: 2,
      progress,
      badges: badges
        .filter((b) => typeof b.earnedAt === "number")
        .map((b) => ({ id: b.id, earnedAt: b.earnedAt })),
      selectedAgeGroup,
      hasSeenIntro,
      savedAt: now,
    };

    latestPayloadRef.current = payload;
    const saved = saveProgressToStorage(payload);
    if (saved) {
      const timer = window.setTimeout(() => {
        setHasSavedData(true);
        setLastSavedAt(now);
      }, 0);
      return () => window.clearTimeout(timer);
    } else {
      const timer = window.setTimeout(() => {
        setStorageAvailable(false);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [isHydrated, progress, badges, selectedAgeGroup, hasSeenIntro]);

  // Respaldo defensivo al ocultar o suspender la pestaña en navegadores móviles (iOS/Android)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const flushOnBackground = () => {
      if (latestPayloadRef.current && !skipNextAutoSaveRef.current) {
        saveProgressToStorage(latestPayloadRef.current);
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") flushOnBackground();
    };
    window.addEventListener("pagehide", flushOnBackground);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("pagehide", flushOnBackground);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const setSelectedAgeGroup = useCallback((group: AgeSelection) => {
    skipNextAutoSaveRef.current = false;
    setSelectedAgeGroupState(group);
  }, []);

  const markIntroSeen = useCallback(() => {
    skipNextAutoSaveRef.current = false;
    setHasSeenIntro(true);
  }, []);

  const reopenIntro = useCallback(() => {
    skipNextAutoSaveRef.current = true;
    setHasSeenIntro(false);
  }, []);

  const setGameProgress = useCallback((gameId: GameId, stars: 0 | 1 | 2 | 3) => {
    skipNextAutoSaveRef.current = false;
    const now = Date.now();

    setProgress((prev) => mergeGameProgress(prev, gameId, stars, now));

    if (stars >= 1) {
      setBadges((prev) =>
        prev.map((b) =>
          b.gameId === gameId && !b.earnedAt ? { ...b, earnedAt: now } : b
        )
      );
    }
  }, []);

  const getTotalStars = useCallback(() => {
    return Object.values(progress).reduce((acc, p) => acc + p.stars, 0);
  }, [progress]);

  const getCompletedGames = useCallback(() => {
    return Object.values(progress).filter((p) => p.stars > 0).length;
  }, [progress]);

  const getGroupProgress = useCallback(
    (group?: AgeSelection): GroupProgressSummary => {
      const activeGroup = group ?? selectedAgeGroup;
      let targetIds: GameId[] = [];

      if (!activeGroup || activeGroup === "todos") {
        targetIds = Object.keys(createDefaultProgress()) as GameId[];
      } else {
        targetIds = GAMES_BY_LEVEL[activeGroup] || [];
      }

      const totalGames = targetIds.length;
      const maxStars = totalGames * 3;
      let totalStars = 0;
      let completedGames = 0;

      for (const id of targetIds) {
        const item = progress[id];
        if (item) {
          totalStars += item.stars;
          if (item.stars > 0) completedGames++;
        }
      }

      const percent = maxStars > 0 ? Math.round((totalStars / maxStars) * 100) : 0;
      const isAllCompleted = completedGames === totalGames && totalGames > 0;

      return {
        totalStars,
        maxStars,
        completedGames,
        totalGames,
        percent,
        isAllCompleted,
      };
    },
    [progress, selectedAgeGroup]
  );

  const saveToDevice = useCallback((): boolean => {
    const now = Date.now();
    const payload: StoredProgressPayload = {
      version: 2,
      progress,
      badges: badges
        .filter((b) => typeof b.earnedAt === "number")
        .map((b) => ({ id: b.id, earnedAt: b.earnedAt })),
      selectedAgeGroup,
      hasSeenIntro,
      savedAt: now,
    };
    const ok = saveProgressToStorage(payload);
    if (ok) {
      setHasSavedData(true);
      setLastSavedAt(now);
      setStorageAvailable(true);
    } else {
      setStorageAvailable(false);
    }
    return ok;
  }, [progress, badges, selectedAgeGroup, hasSeenIntro]);

  const clearProgress = useCallback(() => {
    skipNextAutoSaveRef.current = true;
    latestPayloadRef.current = null;
    clearProgressFromStorage();
    setProgress(createDefaultProgress());
    setBadges(BADGES.map((b) => ({ ...b })));
    setSelectedAgeGroupState(null);
    setHasSavedData(false);
    setLastSavedAt(null);
  }, []);

  const value = useMemo<ProgressContextValue>(
    () => ({
      progress,
      badges,
      selectedAgeGroup,
      hasSeenIntro,
      isHydrated,
      storageAvailable,
      lastSavedAt,
      setSelectedAgeGroup,
      setGameProgress,
      markIntroSeen,
      reopenIntro,
      getTotalStars,
      getCompletedGames,
      getGroupProgress,
      saveToDevice,
      clearProgress,
      hasSavedData,
    }),
    [
      progress,
      badges,
      selectedAgeGroup,
      hasSeenIntro,
      isHydrated,
      storageAvailable,
      lastSavedAt,
      setSelectedAgeGroup,
      setGameProgress,
      markIntroSeen,
      reopenIntro,
      getTotalStars,
      getCompletedGames,
      getGroupProgress,
      saveToDevice,
      clearProgress,
      hasSavedData,
    ]
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error("useProgress debe usarse dentro de ProgressProvider");
  return ctx;
}
