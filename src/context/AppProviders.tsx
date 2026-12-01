"use client";
import React, { useState, useCallback, useEffect, useRef, ReactNode } from "react";
import { SoundProvider } from "@/context/SoundContext";
import { ProgressProvider } from "@/context/ProgressContext";

interface AccessibilityState {
  largeText: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  toggleLargeText: () => void;
  toggleHighContrast: () => void;
  toggleReducedMotion: () => void;
}

const AccessibilityContext = React.createContext<AccessibilityState | null>(null);
const A11Y_STORAGE_KEY = "ods5-a11y";

function saveA11yPrefs(prefs: { largeText: boolean; highContrast: boolean; reducedMotion: boolean }) {
  try {
    localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignorar en entornos sin almacenamiento disponible
  }
}

function AccessibilityProvider({ children }: { children: ReactNode }) {
  const [largeText, setLargeText] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const isHydratedRef = useRef(false);
  const hasManualPrefsRef = useRef(false);

  // Sincroniza preferencias del dispositivo/SO y sobrescrituras locales del usuario
  useEffect(() => {
    if (typeof window === "undefined") return;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const contrastQuery = window.matchMedia("(prefers-contrast: more)");
    const forcedColorsQuery = window.matchMedia("(forced-colors: active)");

    const syncPreferences = () => {
      let nextLarge = false;
      let nextContrast = contrastQuery.matches || forcedColorsQuery.matches;
      let nextMotion = motionQuery.matches;

      try {
        const raw = localStorage.getItem(A11Y_STORAGE_KEY);
        if (raw) {
          hasManualPrefsRef.current = true;
          const parsed = JSON.parse(raw) as Partial<{
            largeText: boolean;
            highContrast: boolean;
            reducedMotion: boolean;
          }>;
          if (typeof parsed.largeText === "boolean") nextLarge = parsed.largeText;
          if (typeof parsed.highContrast === "boolean") {
            nextContrast = parsed.highContrast || contrastQuery.matches || forcedColorsQuery.matches;
          }
          if (typeof parsed.reducedMotion === "boolean") {
            nextMotion = parsed.reducedMotion || motionQuery.matches;
          }
        }
      } catch {
        // Ignorar datos inválidos
      }

      isHydratedRef.current = true;
      setLargeText(nextLarge);
      setHighContrast(nextContrast);
      setReducedMotion(nextMotion);
      document.documentElement.classList.toggle("large-text", nextLarge);
      document.documentElement.classList.toggle("high-contrast", nextContrast);
      document.documentElement.classList.toggle("reduce-motion", nextMotion);
    };

    const timer = window.setTimeout(syncPreferences, 0);

    const onSystemChange = () => {
      if (!hasManualPrefsRef.current) {
        setHighContrast(contrastQuery.matches || forcedColorsQuery.matches);
        setReducedMotion(motionQuery.matches);
      } else {
        if (contrastQuery.matches || forcedColorsQuery.matches) setHighContrast(true);
        if (motionQuery.matches) setReducedMotion(true);
      }
    };

    motionQuery.addEventListener("change", onSystemChange);
    contrastQuery.addEventListener("change", onSystemChange);
    forcedColorsQuery.addEventListener("change", onSystemChange);

    return () => {
      window.clearTimeout(timer);
      motionQuery.removeEventListener("change", onSystemChange);
      contrastQuery.removeEventListener("change", onSystemChange);
      forcedColorsQuery.removeEventListener("change", onSystemChange);
    };
  }, []);

  useEffect(() => {
    if (!isHydratedRef.current || typeof window === "undefined") return;
    document.documentElement.classList.toggle("large-text", largeText);
    document.documentElement.classList.toggle("high-contrast", highContrast);
    document.documentElement.classList.toggle("reduce-motion", reducedMotion);
    if (hasManualPrefsRef.current) {
      saveA11yPrefs({ largeText, highContrast, reducedMotion });
    }
  }, [largeText, highContrast, reducedMotion]);

  const toggleLargeText = useCallback(() => {
    hasManualPrefsRef.current = true;
    const next = !largeText;
    setLargeText(next);
    setLiveAnnouncement(next ? "Texto grande activado" : "Texto grande desactivado");
  }, [largeText]);

  const toggleHighContrast = useCallback(() => {
    hasManualPrefsRef.current = true;
    const next = !highContrast;
    setHighContrast(next);
    setLiveAnnouncement(next ? "Modo alto contraste activado" : "Modo alto contraste desactivado");
  }, [highContrast]);

  const toggleReducedMotion = useCallback(() => {
    hasManualPrefsRef.current = true;
    const next = !reducedMotion;
    setReducedMotion(next);
    setLiveAnnouncement(next ? "Movimiento reducido activado" : "Movimiento reducido desactivado");
  }, [reducedMotion]);

  return (
    <AccessibilityContext.Provider
      value={{
        largeText,
        highContrast,
        reducedMotion,
        toggleLargeText,
        toggleHighContrast,
        toggleReducedMotion,
      }}
    >
      {children}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const ctx = React.useContext(AccessibilityContext);
  if (!ctx) throw new Error("useAccessibility fuera de AppProviders");
  return ctx;
}

/** Wrapper que provee todos los contextos globales de la app */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <SoundProvider>
      <ProgressProvider>
        <AccessibilityProvider>{children}</AccessibilityProvider>
      </ProgressProvider>
    </SoundProvider>
  );
}
