/**
 * Motor global de narración por voz (Web Speech API) para accesibilidad.
 * Opera 100% en el navegador sin enviar datos externos.
 */

class VoiceNarrator {
  private enabled = false;
  private lastPrioritySpeechAt = 0;

  public setEnabled(next: boolean) {
    this.enabled = next;
    if (!next) {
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
   * Narra un mensaje completo (pantallas, preguntas, respuestas o retroalimentación).
   * Marca prioridad temporal para evitar que eventos de foco lo interrumpan de inmediato.
   */
  public speak(text: string, priority: boolean = true) {
    if (!this.enabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return;

    if (priority) {
      this.lastPrioritySpeechAt = Date.now();
    } else if (Date.now() - this.lastPrioritySpeechAt < 900) {
      // No interrumpir una narración prioritaria reciente por un cambio de foco automático
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = "es-MX";
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignorar errores de reproducción en navegadores restringidos
    }
  }
}

export const narrator = new VoiceNarrator();
