"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { Clock, Flame, RotateCcw, Sparkles, Timer } from "lucide-react";
import GameShell, { DifficultyLevel } from "@/components/common/GameShell";
import BrandLogo from "@/components/common/BrandLogo";
import { FEMALE_LEADERS, FemaleLeader, MEMORAMA_TUTORIAL } from "@/content/game3-memorama";
import { useSound } from "@/hooks/useSound";
import { useAccessibility } from "@/context/AppProviders";
import { evaluateMemoramaOutcome } from "@/utils/scoring";

interface GameProps {
  onHome?: () => void;
  onNextGame?: () => void;
}

interface MemoryCard {
  uid: string;
  leaderId: string;
  leader: FemaleLeader;
  isFlipped: boolean;
  isMatched: boolean;
}

/** Retrato SVG estilizado único por pionera mexicana y michoacana (sin fotos externas) */
function LeaderPortrait({ leaderId }: { leaderId: string }) {
  const styles: Record<string, { bg: string; skin: string; hair: string; outfit: string; prop: string }> = {
    katya: { bg: "#dbeafe", skin: "#e6b89c", hair: "#1e1b4b", outfit: "#f8fafc", prop: "🚀" },
    amalia: { bg: "#fef3c7", skin: "#e7bc91", hair: "#334155", outfit: "#be123c", prop: "🕊️" },
    sor_juana: { bg: "#d1fae5", skin: "#f3d5b5", hair: "#1e293b", outfit: "#0f172a", prop: "📜" },
    julieta: { bg: "#f3e8ff", skin: "#ecc8af", hair: "#78350f", outfit: "#7c3aed", prop: "🔭" },
    elvia: { bg: "#ffe4e6", skin: "#e5b293", hair: "#1e293b", outfit: "#e11d48", prop: "⚖️" },
    matilde: { bg: "#ccfbf1", skin: "#edd1b0", hair: "#292524", outfit: "#ffffff", prop: "🩺" },
    mariana: { bg: "#e0e7ff", skin: "#d9a07e", hair: "#0f172a", outfit: "#2563eb", prop: "🤖" },
    frida: { bg: "#fae8ff", skin: "#e2b08d", hair: "#09090b", outfit: "#db2777", prop: "🎨" },
  };
  const s = styles[leaderId] ?? styles.katya;

  return (
    <svg viewBox="0 0 90 90" className="w-11 h-11 xs:w-12 xs:h-12 sm:w-20 sm:h-20 mx-auto shrink-0" aria-hidden="true">
      <circle cx="45" cy="45" r="42" fill={s.bg} />
      <circle cx="45" cy="36" r="21" fill={s.hair} />
      <path d="M 18 80 Q 45 58 72 80 Z" fill={s.outfit} stroke="#cbd5e1" strokeWidth="1.5" />
      <circle cx="45" cy="39" r="15" fill={s.skin} />
      {leaderId === "frida" && (
        <>
          <circle cx="35" cy="22" r="4.5" fill="#f43f5e" />
          <circle cx="45" cy="20" r="5" fill="#fbbf24" />
          <circle cx="55" cy="22" r="4.5" fill="#ec4899" />
          <path d="M 38 35 Q 45 33 52 35" stroke={s.hair} strokeWidth="2.5" fill="none" />
        </>
      )}
      {leaderId === "katya" && (
        <circle cx="45" cy="39" r="20" fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="5 3" />
      )}
      <circle cx="40" cy="38" r="2" fill="#1e293b" />
      <circle cx="50" cy="38" r="2" fill="#1e293b" />
      <path d="M 40 44 Q 45 48 50 44" stroke="#9a3412" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="70" cy="70" r="13" fill="#ffffff" stroke="#e2e8f0" strokeWidth="2" />
      <text x="70" y="75" textAnchor="middle" fontSize="13">{s.prop}</text>
    </svg>
  );
}

function buildShuffledDeck(targetPairs: number): MemoryCard[] {
  const selected = FEMALE_LEADERS.slice(0, targetPairs);
  const deck: MemoryCard[] = [];
  selected.forEach((leader) => {
    deck.push({ uid: `${leader.id}-a`, leaderId: leader.id, leader, isFlipped: false, isMatched: false });
    deck.push({ uid: `${leader.id}-b`, leaderId: leader.id, leader, isFlipped: false, isMatched: false });
  });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function MemoramaGameplay({
  difficulty,
  onComplete,
}: {
  difficulty: DifficultyLevel;
  onComplete: (stars: 0 | 1 | 2 | 3, score: number, maxScore: number, msg: string) => void;
}) {
  const { playFlip, playCorrect, playAlert, playClick } = useSound();
  const { voiceNarration, narrate, stopNarration } = useAccessibility();

  const targetPairs = difficulty === "facil" ? 3 : difficulty === "normal" ? 6 : 8;
  const timedLimit = difficulty === "facil" ? 90 : difficulty === "normal" ? 120 : 140;

  const [timedMode, setTimedMode] = useState(difficulty === "reto");
  const [cards, setCards] = useState<MemoryCard[]>(() => buildShuffledDeck(targetPairs));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matchedCount, setMatchedCount] = useState(0);
  const [moves, setMoves] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [capsule, setCapsule] = useState<FemaleLeader | null>(null);
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    if (!voiceNarration) return;
    narrate(
      `Memorama de Pioneras Mexicanas. Tablero con ${targetPairs} parejas por descubrir. Controles de teclado: usa Tab para desplazarte entre las cartas ocultas y presiona Enter para voltearlas.`,
      true
    );
  }, [voiceNarration, targetPairs, narrate]);

  const timeoutsRef = useRef<number[]>([]);
  const completedRef = useRef<boolean>(false);

  const clearPendingTimeouts = useCallback(() => {
    timeoutsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutsRef.current = [];
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      timeoutsRef.current = timeoutsRef.current.filter((item) => item !== id);
      fn();
    }, delayMs);
    timeoutsRef.current.push(id);
  }, []);

  useEffect(() => {
    return () => {
      clearPendingTimeouts();
      stopNarration();
    };
  }, [clearPendingTimeouts, stopNarration]);

  const initDeck = useCallback(() => {
    clearPendingTimeouts();
    completedRef.current = false;
    setCards(buildShuffledDeck(targetPairs));
    setFlipped([]);
    setMatchedCount(0);
    setMoves(0);
    setCombo(0);
    setMaxCombo(0);
    setScore(0);
    setSeconds(0);
    setRunning(false);
    setCapsule(null);
  }, [targetPairs, clearPendingTimeouts]);

  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => {
      setSeconds((s) => {
        const next = s + 1;
        if (timedMode && next >= timedLimit) {
          setRunning(false);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [running, timedMode, timedLimit]);

  const timeExpired = timedMode && seconds >= timedLimit && matchedCount < targetPairs;

  useEffect(() => {
    if (timeExpired && !completedRef.current) {
      completedRef.current = true;
      clearPendingTimeouts();
      const outcome = evaluateMemoramaOutcome(
        difficulty,
        score,
        matchedCount,
        targetPairs,
        moves,
        true
      );
      onComplete(
        outcome.stars,
        outcome.score,
        outcome.maxScore,
        `¡Se acabó el tiempo! Descubriste ${matchedCount} de ${targetPairs} pioneras mexicanas. ¡Inténtalo de nuevo!`
      );
    }
  }, [timeExpired, difficulty, matchedCount, targetPairs, moves, score, onComplete, clearPendingTimeouts]);

  const handleToggleTimedMode = () => {
    playClick();
    const nextTimed = !timedMode;
    setTimedMode(nextTimed);
    if (nextTimed && seconds >= timedLimit) {
      setSeconds(0);
    }
  };

  const handleCardClick = (index: number) => {
    if (
      completedRef.current ||
      timeExpired ||
      cards[index].isFlipped ||
      cards[index].isMatched ||
      flipped.length === 2
    ) {
      return;
    }
    if (!running) setRunning(true);

    playFlip();
    const updated = [...cards];
    updated[index] = { ...updated[index], isFlipped: true };
    setCards(updated);

    const nextFlipped = [...flipped, index];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [i1, i2] = nextFlipped;
      const c1 = updated[i1];
      const c2 = updated[i2];

      if (c1.leaderId === c2.leaderId) {
        scheduleTimeout(() => {
          if (completedRef.current) return;
          playCorrect();
          const newCombo = combo + 1;
          const gained = 100 + (newCombo - 1) * 50;
          const nextScore = score + gained;
          const nextMatched = matchedCount + 1;
          const bestCombo = Math.max(maxCombo, newCombo);

          setCards((prev) =>
            prev.map((c, idx) => (idx === i1 || idx === i2 ? { ...c, isMatched: true } : c))
          );
          setFlipped([]);
          setCombo(newCombo);
          setMaxCombo(bestCombo);
          setScore(nextScore);
          setMatchedCount(nextMatched);
          setCapsule(c1.leader);
          const matchText = `Pareja encontrada: ${c1.leader.name}, ${c1.leader.role}. ${c1.leader.achievement}. Dato curioso: ${c1.leader.funFact}`;
          setStatusMsg(matchText);
          if (voiceNarration) {
            narrate(matchText, true);
          }

          if (nextMatched === targetPairs) {
            setRunning(false);
            completedRef.current = true;
            const outcome = evaluateMemoramaOutcome(
              difficulty,
              nextScore,
              nextMatched,
              targetPairs,
              nextMoves,
              false
            );
            scheduleTimeout(() => {
              onComplete(
                outcome.stars,
                outcome.score,
                outcome.maxScore,
                `¡Completaste el tablero de ${targetPairs} pioneras en ${nextMoves} intentos con combo máximo x${bestCombo}!`
              );
            }, 850);
          }
        }, 280);
      } else {
        scheduleTimeout(() => {
          playAlert();
          setCombo(0);
          setStatusMsg("Las cartas no coinciden, intenta otra pareja.");
          if (voiceNarration) {
            narrate("Las cartas no coinciden, intenta otra pareja.", true);
          }
          setCards((prev) =>
            prev.map((c, idx) => (idx === i1 || idx === i2 ? { ...c, isFlipped: false } : c))
          );
          setFlipped([]);
        }, 800);
      }
    }
  };

  const gridColsClass =
    difficulty === "facil"
      ? "grid-cols-2 xs:grid-cols-3"
      : difficulty === "normal"
      ? "grid-cols-3 sm:grid-cols-4"
      : "grid-cols-4";

  const remaining = Math.max(0, timedLimit - seconds);
  const displayTime = timedMode ? remaining : seconds;
  const mins = Math.floor(displayTime / 60);
  const secs = displayTime % 60;

  return (
    <div className="bg-white rounded-4xl border-2 border-indigo-100 shadow-lg p-4 xs:p-5 sm:p-8 space-y-5 sm:space-y-6">
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {statusMsg}
      </div>
      {/* HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-4 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-900 border border-indigo-100 text-xs font-black">
            Parejas: {matchedCount}/{targetPairs}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-slate-50 text-slate-700 border border-slate-200/80 text-xs font-black">
            Intentos: {moves}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200/80 text-xs font-black inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-700" />
            {mins}:{secs < 10 ? "0" : ""}{secs}
          </span>
          {combo > 1 && (
            <span className="px-3 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-black inline-flex items-center gap-1 animate-pop">
              <Flame className="w-3.5 h-3.5" /> Combo x{combo}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={timedMode}
            onClick={handleToggleTimedMode}
            className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 ${
              timedMode
                ? "bg-rose-600 text-white border-rose-700"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            <Timer className="w-4 h-4" />
            {timedMode ? "Contrarreloj activo" : "Contrarreloj"}
          </button>

          <button
            type="button"
            onClick={() => {
              playClick();
              initDeck();
            }}
            className="min-h-[44px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" /> Barajar
          </button>
        </div>
      </div>

      {/* Cápsula biográfica al descubrir pareja */}
      {capsule && (
        <div className="rounded-3xl border border-indigo-200 bg-gradient-to-r from-indigo-50/70 via-white to-violet-50/60 p-4 flex flex-col sm:flex-row items-center gap-4 shadow-xs animate-scaleUp">
          <LeaderPortrait leaderId={capsule.id} />
          <div className="flex-1 space-y-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-indigo-600 text-white">
                {capsule.area}
              </span>
              <span className="text-xs font-bold text-slate-500">{capsule.origin}</span>
            </div>
            <h3 className="text-base sm:text-lg font-display font-black text-slate-900">
              {capsule.name} — {capsule.role}
            </h3>
            <p className="text-xs sm:text-sm text-slate-700">{capsule.achievement}</p>
            <p className="text-xs font-bold text-indigo-900">
              <Sparkles className="w-3.5 h-3.5 inline mr-1 text-indigo-600" />
              Dato curioso: {capsule.funFact}
            </p>
          </div>
        </div>
      )}

      {/* Tablero 3D CSS responsivo */}
      <div className={`grid ${gridColsClass} gap-2 xs:gap-2.5 sm:gap-4`}>
        {cards.map((card, i) => {
          const revealed = card.isFlipped || card.isMatched;
          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => handleCardClick(i)}
              disabled={card.isMatched}
              aria-pressed={revealed}
              aria-label={
                revealed
                  ? `Carta descubierta: ${card.leader.name}`
                  : `Carta oculta número ${i + 1}`
              }
              className="perspective-1000 h-28 xs:h-32 sm:h-44 w-full text-left focus-visible:ring-4 rounded-2xl"
            >
              <div
                className={`relative w-full h-full transition-transform duration-500 transform-style-3d ${
                  revealed ? "rotate-y-180" : "rotate-y-0"
                }`}
              >
                {/* Reverso con emblema de la plataforma */}
                <div className="absolute inset-0 backface-hidden rotate-y-0 rounded-2xl border-2 border-indigo-200/80 bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-500 text-white flex flex-col items-center justify-center shadow-sm hover:shadow-md p-2 gap-1.5">
                  <div className="rounded-2xl bg-white/18 p-1.5 border border-white/30 backdrop-blur-xs shadow-inner">
                    <BrandLogo size={32} showText={false} />
                  </div>
                  <span className="text-[10px] sm:text-[11px] font-black tracking-widest uppercase text-white/95">
                    Pioneras
                  </span>
                </div>

                {/* Frente */}
                <div
                  className={`absolute inset-0 backface-hidden rotate-y-180 rounded-2xl border-2 p-1.5 sm:p-2.5 flex flex-col items-center justify-between text-center shadow-sm ${
                    card.isMatched
                      ? "bg-emerald-50/70 border-emerald-300"
                      : "bg-white border-indigo-200"
                  }`}
                >
                  <LeaderPortrait leaderId={card.leaderId} />
                  <div className="w-full min-w-0">
                    <p className="text-[10px] sm:text-xs font-black text-slate-900 leading-tight line-clamp-2">
                      {card.leader.name}
                    </p>
                    <p className="hidden xs:block text-[9px] sm:text-[10px] font-bold text-indigo-700 mt-0.5 truncate">
                      {card.leader.area}
                    </p>
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function MemoramaLideres({ onHome, onNextGame }: GameProps) {
  return (
    <GameShell
      gameId="memorama"
      tutorialSteps={MEMORAMA_TUTORIAL}
      difficulties={[
        { id: "facil", label: "Tablero 3x2 (6 cartas)", subtitle: "3 pioneras mexicanas · ideal para empezar", emoji: "🌱" },
        { id: "normal", label: "Tablero 4x3 (12 cartas)", subtitle: "6 mujeres STEM, arte e historia", emoji: "🧠" },
        { id: "reto", label: "Tablero 4x4 Contrarreloj (16 cartas)", subtitle: "Todas las pioneras con límite de tiempo", emoji: "⏱️" },
      ]}
      onHome={onHome}
      onNextGame={onNextGame}
    >
      {({ difficulty, finishGame }) => (
        <MemoramaGameplay difficulty={difficulty} onComplete={finishGame} />
      )}
    </GameShell>
  );
}
