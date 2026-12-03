/**
 * Motor global de narración por voz (Web Speech API) para accesibilidad.
 * Selecciona explícitamente voces en español y limpia símbolos para pronunciación clara.
 */

const EMOJI_RANGE_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}]/gu;

function cleanTextForSpanishSpeech(text: string): string {
  return text
    .replace(EMOJI_RANGE_REGEX, " ")
    .replace(/(\d+(?:\.\d+)?)\s*h\b/gi, "$1 horas")
    .replace(/\bMXN\b/g, "pesos")
    .replace(/\bpts\b/gi, "puntos")
    .replace(/%/g, " por ciento")
    .replace(/\s+/g, " ")
    .trim();
}

function scoreSpanishVoice(voice: SpeechSynthesisVoice): number {
  const lang = (voice.lang || "").toLowerCase();
  const name = (voice.name || "").toLowerCase();

  // Descartar explícitamente voces en otros idiomas
  if (lang && !lang.startsWith("es")) {
    const looksSpanish =
      name.includes("español") ||
      name.includes("espanol") ||
      name.includes("spanish") ||
      name.includes("mexico") ||
      name.includes("méxico") ||
      name.includes("sabina") ||
      name.includes("dalia") ||
      name.includes("jorge") ||
      name.includes("paulina") ||
      name.includes("mónica") ||
      name.includes("monica");
    if (!looksSpanish) return -1;
  }

  let score = 0;
  if (lang === "es-mx" || lang === "es_mx") score += 100;
  else if (lang === "es-419" || lang === "es-us") score += 80;
  else if (lang.startsWith("es")) score += 60;

  if (name.includes("natural")) score += 30;
  if (name.includes("google") && (name.includes("español") || name.includes("spanish"))) score += 25;
  if (name.includes("sabina") || name.includes("dalia") || name.includes("jorge") || name.includes("paulina")) {
    score += 20;
  }
  if (voice.localService) score += 10;
  return score;
}

class VoiceNarrator {
  private enabled = false;
  private lastPrioritySpeechAt = 0;
  private cachedSpanishVoice: SpeechSynthesisVoice | null = null;
  private listenersAttached = false;

  private ensureVoiceListener() {
    if (this.listenersAttached || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    this.listenersAttached = true;
    try {
      window.speechSynthesis.addEventListener("voiceschanged", () => {
        this.resolveSpanishVoice(true);
      });
    } catch {
      // Ignorar si addEventListener no está soportado en speechSynthesis
    }
  }

  private resolveSpanishVoice(forceRefresh: boolean = false): SpeechSynthesisVoice | null {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
    this.ensureVoiceListener();
    if (!forceRefresh && this.cachedSpanishVoice) return this.cachedSpanishVoice;

    try {
      const voices = window.speechSynthesis.getVoices();
      if (!voices || voices.length === 0) return null;

      let bestVoice: SpeechSynthesisVoice | null = null;
      let bestScore = -1;
      for (const v of voices) {
        const s = scoreSpanishVoice(v);
        if (s > bestScore) {
          bestScore = s;
          bestVoice = v;
        }
      }
      this.cachedSpanishVoice = bestScore >= 0 ? bestVoice : null;
      return this.cachedSpanishVoice;
    } catch {
      return null;
    }
  }

  public setEnabled(next: boolean) {
    this.enabled = next;
    if (next) {
      this.resolveSpanishVoice(true);
    } else {
      this.stop();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public stop() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignorar en entornos donde speechSynthesis esté bloqueado
    }
  }

  /**
   * Narra un mensaje completo en español (pantallas, opciones, respuestas o retroalimentación).
   */
  public speak(text: string, priority: boolean = true) {
    if (!this.enabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const clean = cleanTextForSpanishSpeech(text);
    if (!clean) return;

    if (priority) {
      this.lastPrioritySpeechAt = Date.now();
    } else if (Date.now() - this.lastPrioritySpeechAt < 900) {
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      const spanishVoice = this.resolveSpanishVoice();
      if (spanishVoice) {
        utterance.voice = spanishVoice;
        utterance.lang = spanishVoice.lang || "es-MX";
      } else {
        utterance.lang = "es-MX";
      }
      utterance.rate = 0.96;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignorar errores de reproducción en navegadores restringidos
    }
  }
}

export const narrator = new VoiceNarrator();
