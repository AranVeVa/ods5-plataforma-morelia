"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Gamepad2,
  HeartHandshake,
  Lock,
  MapPin,
  Play,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import BrandLogo from "./BrandLogo";
import Button3D from "./Button3D";
import Mascot, { MascotExpression } from "./Mascot";
import { useSound } from "@/hooks/useSound";

interface IntroPresentationProps {
  onComplete: () => void;
}

interface SlideConfig {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  mascotExpr: MascotExpression;
  speechText: string;
  gradientClass: string;
  borderClass: string;
  highlights: Array<{
    title: string;
    detail: string;
    icon: React.ReactNode;
    cardClass: string;
  }>;
}

const SLIDES: SlideConfig[] = [
  {
    id: "bienvenida",
    badge: "Morelia, Michoacán · Igualdad de Género (ODS 5)",
    title: "¡Hola! Soy Axo. Aprende jugando por un mundo más justo",
    subtitle:
      "Esta plataforma educativa te acompaña con 8 aventuras diseñadas para tu edad. Aquí descubrimos que todas las niñas, niños y jóvenes merecemos respeto, trato igualitario y espacios seguros.",
    mascotExpr: "celebrating",
    speechText:
      "Hola, soy Axo. Bienvenida y bienvenido a esta plataforma educativa de Morelia, Michoacán. Aquí aprenderás jugando con ocho aventuras sobre respeto, trabajo en equipo en casa, igualdad y cómo pedir ayuda siempre que la necesites.",
    gradientClass: "from-emerald-50 via-sky-50 to-indigo-50",
    borderClass: "border-emerald-300",
    highlights: [
      {
        title: "8 misiones por edad",
        detail: "Actividades adaptadas para 6 a 9 años, 10 a 13 años y 14+ años.",
        icon: <Gamepad2 className="w-5 h-5 text-emerald-700" />,
        cardClass: "bg-emerald-50/90 border-emerald-200",
      },
      {
        title: "Privacidad total",
        detail: "Sin cuentas, sin contraseñas y sin rastreo. Tu avance vive solo en tu dispositivo.",
        icon: <Lock className="w-5 h-5 text-indigo-700" />,
        cardClass: "bg-indigo-50/90 border-indigo-200",
      },
      {
        title: "Apoyo siempre visible",
        detail: "El botón rojo Necesito ayuda conecta con líneas gratuitas de Morelia y México.",
        icon: <HeartHandshake className="w-5 h-5 text-rose-700" />,
        cardClass: "bg-rose-50/90 border-rose-200",
      },
    ],
  },
  {
    id: "proposito",
    badge: "Metas 5.2 y 5.4 de la ONU · Prevención y Cuidado",
    title: "Tus derechos, tu cuerpo y el trabajo en equipo importan",
    subtitle:
      "Jugar también construye comunidades más seguras en Morelia: cuando aprendemos a poner límites, compartir tareas en casa y derribar mitos, prevenimos la violencia desde la raíz.",
    mascotExpr: "happy",
    speechText:
      "Tus derechos, tu cuerpo y el trabajo en equipo importan. Aprenderás que tu cuerpo es tuyo y puedes decir no, que las tareas del hogar son para todas y todos por igual, y que nadie debe poner barreras a tus sueños.",
    gradientClass: "from-sky-50 via-violet-50 to-fuchsia-50",
    borderClass: "border-blue-300",
    highlights: [
      {
        title: "Límites y autocuidado",
        detail: "Reconoce situaciones seguras, aprende a decir no y confía en adultos protectores.",
        icon: <ShieldCheck className="w-5 h-5 text-blue-700" />,
        cardClass: "bg-blue-50/90 border-blue-200",
      },
      {
        title: "Corresponsabilidad familiar",
        detail: "Descubre por qué repartir la cocina, la limpieza y el descanso beneficia a toda la familia.",
        icon: <Sparkles className="w-5 h-5 text-amber-700" />,
        cardClass: "bg-amber-50/90 border-amber-200",
      },
      {
        title: "Igualdad sin estereotipos",
        detail: "Conoce científicas mexicanas, derechos laborales y cómo cuidar tus vínculos digitales.",
        icon: <CheckCircle2 className="w-5 h-5 text-violet-700" />,
        cardClass: "bg-violet-50/90 border-violet-200",
      },
    ],
  },
  {
    id: "como-jugar",
    badge: "Muy fácil en celular, tableta o computadora",
    title: "En 3 pasos ya estás jugando y guardando tus estrellas",
    subtitle:
      "No necesitas instalar nada ni recordar contraseñas. Tu progreso se guarda automáticamente en este mismo dispositivo, y puedes eliminarlo en el álbum de logros cuando quieras.",
    mascotExpr: "encouraging",
    speechText:
      "Es muy fácil jugar en tres pasos. Primero elige tu edad. Segundo, toca una misión para jugar y ganar estrellas. Tercero, tus estrellas se guardan solitas en tu celular o computadora para que continúes cuando quieras.",
    gradientClass: "from-violet-50 via-amber-50 to-emerald-50",
    borderClass: "border-violet-300",
    highlights: [
      {
        title: "1. Elige tu edad",
        detail: "Selecciona tu mundo (o explora los 8 juegos en Modo Libre).",
        icon: <span className="text-base font-black text-emerald-800">1</span>,
        cardClass: "bg-white border-emerald-300",
      },
      {
        title: "2. Toca y juega",
        detail: "Botones grandes, opciones por teclado y botón Escuchar en actividades clave.",
        icon: <span className="text-base font-black text-blue-800">2</span>,
        cardClass: "bg-white border-blue-300",
      },
      {
        title: "3. Avance guardado aquí",
        detail: "Conserva tus estrellas e insignias localmente; bórralas cuando tú decidas.",
        icon: <span className="text-base font-black text-violet-800">3</span>,
        cardClass: "bg-white border-violet-300",
      },
    ],
  },
];

export default function IntroPresentation({ onComplete }: IntroPresentationProps) {
  const [step, setStep] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const { playClick, playCelebration } = useSound();
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const didMountRef = useRef(false);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      headingRef.current?.focus({ preventScroll: true });
    }, 30);
    return () => window.clearTimeout(timer);
  }, [step]);

  const stopSpeech = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignorar si speechSynthesis no está disponible
      }
    }
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  const handleFinish = useCallback(() => {
    stopSpeech();
    playCelebration();
    onComplete();
  }, [stopSpeech, playCelebration, onComplete]);

  const handlePrev = useCallback(() => {
    stopSpeech();
    playClick();
    setStep((s) => Math.max(0, s - 1));
  }, [stopSpeech, playClick]);

  const handleNext = useCallback(() => {
    stopSpeech();
    if (step < SLIDES.length - 1) {
      playClick();
      setStep((s) => s + 1);
    } else {
      handleFinish();
    }
  }, [step, stopSpeech, playClick, handleFinish]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") handleNext();
      else if (e.key === "ArrowLeft" && step > 0) handlePrev();
      else if (e.key === "Escape") handleFinish();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [step, handleNext, handlePrev, handleFinish]);

  const slide = SLIDES[step] ?? SLIDES[0];

  const handleToggleSpeak = () => {
    playClick();
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(slide.speechText);
      utterance.lang = "es-MX";
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
    }
  };

  return (
    <section
      aria-label="Presentación inicial de la plataforma"
      className="w-full max-w-4xl mx-auto animate-fadeIn"
    >
      <div
        className={`rounded-4xl border-2 ${slide.borderClass} bg-gradient-to-br ${slide.gradientClass} p-4 xs:p-5 sm:p-8 shadow-xl space-y-5 sm:space-y-6`}
      >
        {/* Barra superior de la presentación */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={36} showText={true} compact={true} />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleSpeak}
              className={`min-h-[44px] px-3 py-2 rounded-2xl text-xs font-black border inline-flex items-center gap-1.5 transition-colors ${
                isSpeaking
                  ? "bg-indigo-600 text-white border-indigo-700"
                  : "bg-white hover:bg-indigo-50 text-indigo-900 border-indigo-200"
              }`}
              aria-label={isSpeaking ? "Detener narración" : "Escuchar presentación en voz alta"}
            >
              {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{isSpeaking ? "Detener" : "Escuchar"}</span>
            </button>

            <button
              type="button"
              onClick={handleFinish}
              className="min-h-[44px] px-3 py-2 rounded-2xl bg-white/90 hover:bg-white text-slate-700 hover:text-slate-950 text-xs font-black border border-slate-300 transition-colors"
            >
              Saltar
            </button>
          </div>
        </div>

        {/* Contenido principal de la diapositiva */}
        <div key={slide.id} className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-5 items-center animate-scaleUp">
          <div className="flex flex-col items-center justify-center bg-white/85 rounded-3xl p-4 sm:p-5 border-2 border-white shadow-sm mx-auto md:mx-0">
            <Mascot expression={slide.mascotExpr} size={110} animate={true} />
            <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-black text-emerald-900 bg-emerald-100 px-2.5 py-0.5 rounded-full">
              <MapPin className="w-3 h-3" /> Morelia, Mich.
            </span>
          </div>

          <div className="space-y-2.5 text-center md:text-left">
            <span className="inline-block px-3 py-1 rounded-full bg-white/90 border border-slate-200 text-[11px] font-black text-indigo-900">
              {slide.badge}
            </span>
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="text-2xl sm:text-3xl lg:text-4xl font-display font-black text-slate-900 tracking-tight leading-tight outline-none"
            >
              {slide.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed font-medium">
              {slide.subtitle}
            </p>
          </div>
        </div>

        {/* Tarjetas clave */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {slide.highlights.map((item) => (
            <div
              key={item.title}
              className={`rounded-2xl border-2 p-3.5 sm:p-4 flex items-start gap-3 shadow-2xs ${item.cardClass}`}
            >
              <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 shadow-2xs">
                {item.icon}
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-black text-slate-900 leading-snug">{item.title}</h2>
                <p className="text-xs text-slate-700 leading-relaxed mt-0.5 font-medium">
                  {item.detail}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Controles de paso */}
        <div className="pt-2 border-t border-slate-900/10 flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Indicadores de paso */}
          <div className="flex items-center gap-2" role="tablist" aria-label="Pasos de la presentación">
            {SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={idx === step}
                aria-label={`Ir al paso ${idx + 1} de ${SLIDES.length}`}
                onClick={() => {
                  stopSpeech();
                  playClick();
                  setStep(idx);
                }}
                className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full transition-all ${
                  idx === step ? "bg-indigo-100" : "hover:bg-white/60"
                }`}
              >
                <span
                  className={`h-2.5 rounded-full transition-all ${
                    idx === step ? "w-7 bg-indigo-600" : idx < step ? "w-2.5 bg-indigo-400" : "w-2.5 bg-slate-300"
                  }`}
                />
              </button>
            ))}
            <span className="text-xs font-black text-slate-600 ml-1">
              {step + 1} / {SLIDES.length}
            </span>
          </div>

          {/* Botones de navegación */}
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            {step > 0 && (
              <Button3D
                variant="ghost"
                size="md"
                onClick={handlePrev}
                icon={<ArrowLeft className="w-4 h-4" />}
              >
                Anterior
              </Button3D>
            )}
            <Button3D
              variant={step === SLIDES.length - 1 ? "success" : "primary"}
              size="md"
              fullWidth
              onClick={handleNext}
              icon={
                step === SLIDES.length - 1 ? (
                  <Play className="w-4 h-4 fill-current" />
                ) : (
                  <ArrowRight className="w-4 h-4" />
                )
              }
              iconPosition="right"
              className="sm:w-auto"
            >
              {step === SLIDES.length - 1 ? "¡Empezar a jugar!" : "Siguiente"}
            </Button3D>
          </div>
        </div>
      </div>
    </section>
  );
}
