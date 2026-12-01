"use client";
import React, { useState, useCallback, useEffect, useRef, ReactNode } from "react";
import { SoundProvider } from "@/context/SoundContext";
import { ProgressProvider } from "@/context/ProgressContext";
import { narrator } from "@/utils/speech";

interface AccessibilityState {
  largeText: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  voiceNarration: boolean;
  toggleLargeText: () => void;
  toggleHighContrast: () => void;
  toggleReducedMotion: () => void;
  toggleVoiceNarration: () => void;
  narrate: (text: string, priority?: boolean) => void;
  stopNarration: () => void;
}

const AccessibilityContext = React.createContext<AccessibilityState | null>(null);
const A11Y_STORAGE_KEY = "ods5-a11y";

function saveA11yPrefs(prefs: {
  largeText: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  voiceNarration: boolean;
}) {
  try {
    localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignorar en entornos sin almacenamiento disponible
  }
}

function getElementReadableLabel(el: HTMLElement): string {
  const ariaLabel = el.getAttribute("aria-label");
  if (ariaLabel) return ariaLabel;

  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy && typeof document !== "undefined") {
    const labelEl = document.getElementById(labelledBy);
    if (labelEl?.textContent) return labelEl.textContent.trim();
  }

  if (el instanceof HTMLInputElement && el.type === "range") {
    const label = el.closest("label")?.textContent?.trim() || "Control deslizante";
    const val = el.getAttribute("aria-valuetext") || el.value;
    return `${label}. Valor actual: ${val}. Usa las flechas izquierda y derecha para ajustar.`;
  }

  const text = el.innerText || el.textContent || "";
  return text.replace(/\s+/g, " ").trim();
}

function AccessibilityProvider({ children }: { children: ReactNode }) {
  const [largeText, setLargeText] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [voiceNarration, setVoiceNarration] = useState(false);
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
      let nextVoice = false;

      try {
        const raw = localStorage.getItem(A11Y_STORAGE_KEY);
        if (raw) {
          hasManualPrefsRef.current = true;
          const parsed = JSON.parse(raw) as Partial<{
            largeText: boolean;
            highContrast: boolean;
            reducedMotion: boolean;
            voiceNarration: boolean;
          }>;
          if (typeof parsed.largeText === "boolean") nextLarge = parsed.largeText;
          if (typeof parsed.highContrast === "boolean") {
            nextContrast = parsed.highContrast || contrastQuery.matches || forcedColorsQuery.matches;
          }
          if (typeof parsed.reducedMotion === "boolean") {
            nextMotion = parsed.reducedMotion || motionQuery.matches;
          }
          if (typeof parsed.voiceNarration === "boolean") {
            nextVoice = parsed.voiceNarration;
          }
        }
      } catch {
        // Ignorar datos inválidos
      }

      isHydratedRef.current = true;
      narrator.setEnabled(nextVoice);
      setLargeText(nextLarge);
      setHighContrast(nextContrast);
      setReducedMotion(nextMotion);
      setVoiceNarration(nextVoice);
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
      narrator.stop();
    };
  }, []);

  useEffect(() => {
    if (!isHydratedRef.current || typeof window === "undefined") return;
    document.documentElement.classList.toggle("large-text", largeText);
    document.documentElement.classList.toggle("high-contrast", highContrast);
    document.documentElement.classList.toggle("reduce-motion", reducedMotion);
    narrator.setEnabled(voiceNarration);
    if (hasManualPrefsRef.current) {
      saveA11yPrefs({ largeText, highContrast, reducedMotion, voiceNarration });
    }
  }, [largeText, highContrast, reducedMotion, voiceNarration]);

  // Lectura automática del elemento enfocado con teclado cuando Narración por voz está activa
  useEffect(() => {
    if (!voiceNarration || typeof document === "undefined") return;

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.id === "main-content" || target.getAttribute("tabindex") === "-1") return;
      const isInteractive = target.matches(
        "button, a, input, select, textarea, [role='button'], [role='tab'], [role='menuitemcheckbox']"
      );
      if (!isInteractive) return;

      const label = getElementReadableLabel(target);
      if (!label) return;
      const roleHint =
        target.getAttribute("aria-pressed") === "true"
          ? ", seleccionado"
          : target.getAttribute("aria-checked") === "true"
          ? ", activado"
          : "";
      narrator.speak(`${label}${roleHint}`, false);
    };

    document.addEventListener("focusin", handleFocusIn);
    return () => document.removeEventListener("focusin", handleFocusIn);
  }, [voiceNarration]);

  const toggleLargeText = useCallback(() => {
    hasManualPrefsRef.current = true;
    const next = !largeText;
    setLargeText(next);
    const msg = next ? "Texto grande activado" : "Texto grande desactivado";
    setLiveAnnouncement(msg);
    if (voiceNarration) narrator.speak(msg, true);
  }, [largeText, voiceNarration]);

  const toggleHighContrast = useCallback(() => {
    hasManualPrefsRef.current = true;
    const next = !highContrast;
    setHighContrast(next);
    const msg = next ? "Modo alto contraste activado" : "Modo alto contraste desactivado";
    setLiveAnnouncement(msg);
    if (voiceNarration) narrator.speak(msg, true);
  }, [highContrast, voiceNarration]);

  const toggleReducedMotion = useCallback(() => {
    hasManualPrefsRef.current = true;
    const next = !reducedMotion;
    setReducedMotion(next);
    const msg = next ? "Movimiento reducido activado" : "Movimiento reducido desactivado";
    setLiveAnnouncement(msg);
    if (voiceNarration) narrator.speak(msg, true);
  }, [reducedMotion, voiceNarration]);

  const toggleVoiceNarration = useCallback(() => {
    hasManualPrefsRef.current = true;
    const next = !voiceNarration;
    narrator.setEnabled(next);
    setVoiceNarration(next);
    const msg = next
      ? "Narración por voz activada. Usa Tab para desplazarte, Enter para elegir y Escape para volver o cerrar ventanas."
      : "Narración por voz desactivada";
    setLiveAnnouncement(msg);
    if (next) {
      narrator.speak(msg, true);
    }
  }, [voiceNarration]);

  const narrate = useCallback(
    (text: string, priority: boolean = true) => {
      if (!voiceNarration) return;
      narrator.speak(text, priority);
    },
    [voiceNarration]
  );

  const stopNarration = useCallback(() => {
    narrator.stop();
  }, []);

  return (
    <AccessibilityContext.Provider
      value={{
        largeText,
        highContrast,
        reducedMotion,
        voiceNarration,
        toggleLargeText,
        toggleHighContrast,
        toggleReducedMotion,
        toggleVoiceNarration,
        narrate,
        stopNarration,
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
