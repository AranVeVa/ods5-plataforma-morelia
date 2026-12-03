"use client";

import React, { useState, useCallback, useEffect, useRef, ReactNode } from "react";
import { Play, Clock, ArrowLeft, BookOpen, SlidersHorizontal, Sparkles } from "lucide-react";
import { GameId, useProgress } from "@/context/ProgressContext";
import { GAMES_CATALOG, WORLD_THEMES } from "@/content/games-meta";
import { useSound } from "@/hooks/useSound";
import { useAccessibility } from "@/context/AppProviders";
import { clampDisplayScore } from "@/utils/scoring";
import Button3D from "./Button3D";
import Mascot from "./Mascot";
import TutorialOverlay from "./TutorialOverlay";
import ResultScreen from "./ResultScreen";
import GameIllustration from "./GameIllustrations";

export type DifficultyLevel = "facil" | "normal" | "reto";

export interface DifficultyOption {
  id: DifficultyLevel;
  label: string;
  subtitle: string;
  emoji: string;
}

export interface TutorialStep {
  emoji: string;
  title: string;
  description: string;
}

export interface GameShellRenderArgs {
  difficulty: DifficultyLevel;
  finishGame: (
    stars: 0 | 1 | 2 | 3,
    score?: number,
    maxScore?: number,
    customMessage?: string,
    extraContent?: ReactNode
  ) => void;
  restartKey: number;
  backToDifficulty: () => void;
}

interface GameShellProps {
  gameId: GameId;
  tutorialSteps: TutorialStep[];
  difficulties?: DifficultyOption[];
  onHome?: () => void;
  onNextGame?: () => void;
  children: (args: GameShellRenderArgs) => ReactNode;
}

const DEFAULT_DIFFICULTIES: DifficultyOption[] = [
  { id: "facil", label: "Nivel 1 · Exploración", subtitle: "Ritmo tranquilo con más pistas de Axo", emoji: "🌱" },
  { id: "normal", label: "Nivel 2 · Desafío", subtitle: "Experiencia equilibrada recomendada", emoji: "⚡" },
  { id: "reto", label: "Nivel 3 · Experto/a", subtitle: "Mayor velocidad, eventos o retos extra", emoji: "🏆" },
];

type Phase = "title" | "difficulty" | "playing" | "result";

export default function GameShell({
  gameId,
  tutorialSteps,
  difficulties = DEFAULT_DIFFICULTIES,
  onHome,
  onNextGame,
  children,
}: GameShellProps) {
  const meta = GAMES_CATALOG.find((g) => g.id === gameId)!;
  const world = WORLD_THEMES[meta.levelKey];
  const tutorialAccent =
    meta.levelKey === "infantil" ? "emerald" : meta.levelKey === "intermedio" ? "blue" : "violet";

  const { setGameProgress } = useProgress();
  const { playClick, playCelebration } = useSound();
  const { voiceNarration, narrate, stopNarration } = useAccessibility();

  const [phase, setPhase] = useState<Phase>("title");
  const phaseContainerRef = useRef<HTMLDivElement | null>(null);
  const prevPhaseRef = useRef<Phase>("title");

  useEffect(() => {
    if (prevPhaseRef.current === phase) return;
    prevPhaseRef.current = phase;
    const timer = window.setTimeout(() => {
      phaseContainerRef.current?.focus({ preventScroll: true });
    }, 30);
    return () => window.clearTimeout(timer);
  }, [phase]);
  // Para nivel infantil inicia preseleccionado Nivel 1
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(
    meta.levelKey === "infantil" ? "facil" : "normal"
  );
  const [showTutorial, setShowTutorial] = useState(false);

  useEffect(() => {
    if (!voiceNarration || showTutorial) return;
    if (phase === "title") {
      narrate(
        `Misión: ${meta.title}. ${meta.badge}. ${meta.description}. Presiona Tab y Enter en Elegir dificultad para continuar, o en Cómo se juega para abrir el tutorial.`,
        true
      );
    } else if (phase === "difficulty") {
      const list = difficulties.map((d) => `${d.label}: ${d.subtitle}`).join(". ");
      narrate(
        `Elige tu nivel de dificultad para ${meta.title}. Opciones: ${list}. Usa Tab y Enter para seleccionar un nivel y comenzar de inmediato.`,
        true
      );
    }
  }, [voiceNarration, showTutorial, phase, meta, difficulties, narrate]);
  const [restartKey, setRestartKey] = useState(0);
  const [resultData, setResultData] = useState<{
    stars: 0 | 1 | 2 | 3;
    score?: number;
    maxScore?: number;
    customMessage?: string;
    extraContent?: ReactNode;
  }>({ stars: 3 });

  const finishGame = useCallback(
    (
      stars: 0 | 1 | 2 | 3,
      score?: number,
      maxScore?: number,
      customMessage?: string,
      extraContent?: ReactNode
    ) => {
      stopNarration();
      const safeScore =
        score !== undefined && maxScore !== undefined
          ? clampDisplayScore(score, maxScore)
          : score;
      setGameProgress(gameId, stars);
      if (stars >= 2) playCelebration();
      setResultData({ stars, score: safeScore, maxScore, customMessage, extraContent });
      setPhase("result");
    },
    [gameId, setGameProgress, playCelebration, stopNarration]
  );

  const handleStartPlaying = (level: DifficultyLevel = difficulty) => {
    stopNarration();
    playClick();
    setDifficulty(level);
    setRestartKey((k) => k + 1);
    setPhase("playing");
  };

  const handleReplay = () => {
    stopNarration();
    playClick();
    setRestartKey((k) => k + 1);
    setPhase("playing");
  };

  const accentVariant = meta.levelKey;
  const activeDiffMeta = difficulties.find((d) => d.id === difficulty) ?? difficulties[0];

  return (
    <div ref={phaseContainerRef} tabIndex={-1} className="w-full min-w-0 max-w-5xl mx-auto outline-none">
      {phase === "title" && (
        <section
          aria-label={`Pantalla de inicio de ${meta.title}`}
          className={`rounded-4xl border-2 ${world.borderClass} bg-gradient-to-br ${world.gradientClass} p-4 xs:p-5 sm:p-8 shadow-xl animate-scaleUp space-y-6`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {onHome && (
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    onHome();
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-white/90 hover:bg-white text-slate-800 text-xs font-black border border-slate-300 inline-flex items-center gap-1.5 shadow-xs"
                >
                  <ArrowLeft className="w-4 h-4" /> Volver al Mapa
                </button>
              )}
              <span className={`px-3 py-1.5 rounded-full text-xs font-black border ${world.pillClass}`}>
                {meta.levelLabel}
              </span>
              <span className="px-3 py-1.5 rounded-full text-xs font-bold bg-white/85 text-slate-700 border border-slate-200">
                {meta.odsTarget}
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 bg-white/85 px-3 py-1.5 rounded-full border border-slate-200">
              <Clock className="w-3.5 h-3.5" /> {meta.duration}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-5 items-center">
            <div className="space-y-4">
              <div className="flex items-center gap-3.5 sm:gap-4">
                <div className="p-2.5 sm:p-3 bg-white rounded-3xl shadow-md border border-slate-100 shrink-0">
                  <GameIllustration gameId={gameId} className="w-14 h-14 sm:w-16 sm:h-16" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-600">
                    {meta.badge}
                  </p>
                  <h1 className="text-xl xs:text-2xl sm:text-4xl font-display font-black text-slate-900 leading-tight">
                    {meta.title}
                  </h1>
                </div>
              </div>

              <p className="text-sm sm:text-base text-slate-700 leading-relaxed font-medium max-w-2xl">
                {meta.description}
              </p>
            </div>

            <div className="hidden sm:flex flex-col items-center bg-white/80 backdrop-blur-sm p-4 rounded-3xl border border-white shadow-sm">
              <Mascot expression="encouraging" size={105} />
              <p className="text-xs font-bold text-slate-700 text-center max-w-[180px] mt-1">
                &ldquo;¡Elige tu ritmo y toca Jugar para empezar!&rdquo;
              </p>
            </div>
          </div>

          <div className="bg-white/90 rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                3 niveles para jugar a tu ritmo
              </span>
              <span className="text-xs font-bold text-slate-600">
                Sugerido: <strong className="text-slate-900">{activeDiffMeta?.label}</strong>
              </span>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
              <Button3D
                variant={accentVariant}
                size="lg"
                onClick={() => {
                  playClick();
                  setPhase("difficulty");
                }}
                icon={<Play className="w-5 h-5 fill-current" />}
                className="flex-1 sm:flex-initial"
              >
                Elegir dificultad y jugar
              </Button3D>
              <Button3D
                variant="ghost"
                size="lg"
                onClick={() => {
                  playClick();
                  setShowTutorial(true);
                }}
                icon={<BookOpen className="w-4 h-4" />}
              >
                ¿Cómo se juega?
              </Button3D>
            </div>
          </div>
        </section>
      )}

      {phase === "difficulty" && (
        <section
          aria-label={`Elegir dificultad de ${meta.title}`}
          className={`rounded-4xl border ${world.borderClass} bg-gradient-to-br ${world.gradientClass} p-4 xs:p-5 sm:p-8 shadow-lg animate-scaleUp space-y-5`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => {
                playClick();
                setPhase("title");
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-white/90 hover:bg-white text-slate-800 text-xs font-black border border-slate-200 inline-flex items-center gap-1.5 shadow-2xs"
            >
              <ArrowLeft className="w-4 h-4" /> Regresar
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                setShowTutorial(true);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-black border border-amber-200 inline-flex items-center gap-1.5"
            >
              <BookOpen className="w-4 h-4 text-amber-700" /> ¿Cómo se juega?
            </button>
          </div>

          <div className="bg-white/95 rounded-3xl border-2 border-white p-5 sm:p-6 shadow-sm space-y-5">
            <div className="space-y-1">
              <p className="text-xs font-black uppercase tracking-wider text-indigo-700">
                {meta.title}
              </p>
              <h1 className="text-xl sm:text-3xl font-display font-black text-slate-900">
                Elige tu nivel de desafío
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 font-medium">
                Toca una tarjeta (o selecciónala con Tab y Enter) para iniciar la misión al instante.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {difficulties.map((d) => {
                const isCurrent = difficulty === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleStartPlaying(d.id)}
                    className={`min-h-[120px] text-left p-4 sm:p-5 rounded-3xl border-2 transition-all flex flex-col justify-between gap-2.5 cursor-pointer hover:-translate-y-0.5 hover:shadow-md ${
                      isCurrent
                        ? "border-indigo-600 bg-indigo-50 ring-2 ring-indigo-300 shadow-sm"
                        : "border-slate-200 bg-slate-50/90 hover:border-indigo-400 hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-3xl" aria-hidden="true">
                        {d.emoji}
                      </span>
                      <span className="text-[11px] font-black uppercase px-2.5 py-1 rounded-full bg-indigo-600 text-white">
                        Jugar →
                      </span>
                    </div>
                    <div>
                      <h2 className="font-black text-base text-slate-900">{d.label}</h2>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{d.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {phase === "playing" && (
        <div key={restartKey} className="space-y-3 animate-fadeIn">
          {/* Navegación ligera dentro de la partida */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex flex-wrap items-center gap-2">
              {onHome && (
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    onHome();
                  }}
                  className="min-h-[38px] px-3 py-1 rounded-full bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold border border-slate-200 shadow-2xs inline-flex items-center gap-1.5 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Mapa
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setPhase("difficulty");
                }}
                className="min-h-[38px] px-3 py-1 rounded-full bg-indigo-50/90 hover:bg-indigo-100 text-indigo-900 text-xs font-bold inline-flex items-center gap-1.5 border border-indigo-200/80 transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" /> {activeDiffMeta?.label}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                playClick();
                setShowTutorial(true);
              }}
              className="min-h-[38px] px-3 py-1 rounded-full bg-amber-50/90 hover:bg-amber-100 text-amber-950 text-xs font-bold inline-flex items-center gap-1.5 border border-amber-200/80 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-700" /> ¿Cómo jugar?
            </button>
          </div>

          {children({
            difficulty,
            finishGame,
            restartKey,
            backToDifficulty: () => setPhase("difficulty"),
          })}
        </div>
      )}

      {showTutorial && (
        <TutorialOverlay
          steps={tutorialSteps}
          gameTitle={meta.title}
          accentColor={tutorialAccent}
          onComplete={() => setShowTutorial(false)}
        />
      )}

      {phase === "result" && (
        <ResultScreen
          stars={resultData.stars}
          score={resultData.score}
          maxScore={resultData.maxScore}
          message={resultData.customMessage ?? meta.learningSummary}
          extraContent={resultData.extraContent}
          didYouKnow={
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-800">{meta.learningSummary}</p>
              <p className="text-xs text-slate-600 border-t border-slate-200 pt-2">
                <strong>Dato reflexivo:</strong> {meta.funFact}
              </p>
            </div>
          }
          badge={meta.badgeReward}
          levelColor={meta.levelKey}
          onReplay={handleReplay}
          onNext={onNextGame}
          onHome={onHome}
        />
      )}
    </div>
  );
}
