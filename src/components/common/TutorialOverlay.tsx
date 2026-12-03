"use client";
import React, { useState, useEffect, ReactNode, useCallback } from "react";
import { ArrowLeft, ArrowRight, Play, X } from "lucide-react";
import Button3D from "./Button3D";
import { useAccessibleDialog } from "@/hooks/useAccessibleDialog";
import { useAccessibility } from "@/context/AppProviders";

interface TutorialStep {
  emoji: string;
  title: string;
  description: string;
}

interface TutorialOverlayProps {
  steps: TutorialStep[];
  onComplete: () => void;
  accentColor?: "indigo" | "emerald" | "blue" | "violet";
  gameTitle?: string;
  children?: ReactNode;
}

const ACCENT_CLASSES: Record<
  NonNullable<TutorialOverlayProps["accentColor"]>,
  { header: string; bar: string }
> = {
  indigo: { header: "from-indigo-500 to-indigo-600", bar: "bg-indigo-600" },
  emerald: { header: "from-emerald-500 to-teal-600", bar: "bg-emerald-600" },
  blue: { header: "from-sky-500 to-blue-600", bar: "bg-sky-600" },
  violet: { header: "from-violet-500 to-indigo-600", bar: "bg-violet-600" },
};

/**
 * TutorialOverlay — Tutorial guiado sin temporizadores estresantes (WCAG 2.1 SC 2.2.1),
 * con navegación manual cómoda y narración automática integrada para niñas y niños.
 */
export default function TutorialOverlay({
  steps,
  onComplete,
  accentColor = "indigo",
  gameTitle,
}: TutorialOverlayProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const { voiceNarration, narrate, stopNarration } = useAccessibility();

  const styles = ACCENT_CLASSES[accentColor] ?? ACCENT_CLASSES.indigo;

  const handleDone = useCallback(() => {
    stopNarration();
    onComplete();
  }, [stopNarration, onComplete]);

  const handleNext = useCallback(() => {
    stopNarration();
    if (currentStep < steps.length - 1) {
      setCurrentStep((s) => s + 1);
    } else {
      handleDone();
    }
  }, [currentStep, steps.length, stopNarration, handleDone]);

  const handlePrev = useCallback(() => {
    stopNarration();
    setCurrentStep((s) => Math.max(0, s - 1));
  }, [stopNarration]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") handleNext();
      else if (e.key === "ArrowLeft" && currentStep > 0) handlePrev();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [currentStep, handleNext, handlePrev]);

  const dialogRef = useAccessibleDialog(true, handleDone);

  const step = steps[currentStep] ?? steps[0];

  useEffect(() => {
    if (!voiceNarration || !step) return;
    const prefix = gameTitle ? `${gameTitle}. ` : "";
    narrate(
      `${prefix}Tutorial, paso ${currentStep + 1} de ${steps.length}. ${step.title}. ${step.description}. Controles de teclado: presiona Flecha derecha para avanzar, Flecha izquierda para regresar, Tab para elegir botón, Enter para activar o Escape para ir directo al juego.`,
      true
    );
  }, [voiceNarration, currentStep, steps.length, step, gameTitle, narrate]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm animate-fadeIn p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-title"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white rounded-4xl shadow-float max-w-md w-full overflow-hidden animate-scaleUp border-2 border-slate-200 outline-none"
      >
        <div className={`bg-gradient-to-r ${styles.header} p-4 sm:p-5 text-white relative`}>
          <button
            type="button"
            onClick={handleDone}
            className="absolute top-3 right-3 min-w-[40px] min-h-[40px] p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center"
            aria-label="Cerrar tutorial"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="text-center px-8">
            <p className="text-[11px] font-black uppercase tracking-widest text-white/90 mb-0.5">
              ¿Cómo se juega? · Paso {currentStep + 1} de {steps.length}
            </p>
            {gameTitle && (
              <h2 id="tutorial-title" className="text-base sm:text-lg font-black leading-tight">
                {gameTitle}
              </h2>
            )}
          </div>

          <div className="flex justify-center gap-1.5 mt-3" aria-hidden="true">
            {steps.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === currentStep ? "w-7 bg-white" : i < currentStep ? "w-3.5 bg-white/80" : "w-3 bg-white/35"
                }`}
              />
            ))}
          </div>
        </div>

        <div key={currentStep} className="p-5 sm:p-6 text-center animate-scaleUp space-y-3">
          <div className="text-5xl sm:text-6xl animate-bounceGentle inline-block" aria-hidden="true">
            {step?.emoji}
          </div>
          <h3 className="text-lg sm:text-xl font-black text-slate-900">{step?.title}</h3>
          <p className="text-sm text-slate-700 leading-relaxed font-medium">{step?.description}</p>
        </div>

        <div className="p-4 pt-2 flex flex-wrap sm:flex-nowrap gap-2 border-t border-slate-100 bg-slate-50/70">
          {currentStep > 0 ? (
            <Button3D variant="ghost" size="sm" onClick={handlePrev} icon={<ArrowLeft className="w-4 h-4" />}>
              Atrás
            </Button3D>
          ) : (
            <Button3D variant="ghost" size="sm" onClick={handleDone}>
              Saltar
            </Button3D>
          )}
          <Button3D
            variant="primary"
            size="md"
            fullWidth
            onClick={handleNext}
            icon={
              currentStep < steps.length - 1 ? (
                <ArrowRight className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 fill-current" />
              )
            }
            iconPosition="right"
          >
            {currentStep < steps.length - 1 ? "Siguiente" : "¡Entendido, a jugar!"}
          </Button3D>
        </div>
      </div>
    </div>
  );
}
