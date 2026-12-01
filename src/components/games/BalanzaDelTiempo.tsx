"use client";

import React, { useState, useMemo, useEffect } from "react";
import { ArrowLeftRight, AlertCircle, CheckCircle2, RotateCcw, Users2 } from "lucide-react";
import GameShell, { DifficultyLevel } from "@/components/common/GameShell";
import Button3D from "@/components/common/Button3D";
import {
  TASKS_HIJOS,
  TASKS_PADRES,
  FAMILY_PROFILES,
  SURPRISE_EVENTS,
  BALANZA_TUTORIAL,
  BalanceTask,
  BalanceMode,
  evaluateBalance,
  filterTasksByDifficulty,
} from "@/content/game2-balanza";
import { useSound } from "@/hooks/useSound";
import { useAccessibility } from "@/context/AppProviders";

interface GameProps {
  onHome?: () => void;
  onNextGame?: () => void;
}

function getInitialTasks(mode: BalanceMode, difficulty: DifficultyLevel): BalanceTask[] {
  const base = mode === "hijos" ? TASKS_HIJOS : TASKS_PADRES;
  return filterTasksByDifficulty(base, difficulty);
}

function BalanzaGameplay({
  difficulty,
  onComplete,
}: {
  difficulty: DifficultyLevel;
  onComplete: (stars: 0 | 1 | 2 | 3, score: number, maxScore: number, msg: string) => void;
}) {
  const { playClick, playCorrect, playPowerup } = useSound();
  const { voiceNarration, narrate } = useAccessibility();
  const includeResponsibilities = difficulty !== "facil";

  const [mode, setMode] = useState<BalanceMode>("hijos");
  const [tasks, setTasks] = useState<BalanceTask[]>(() => getInitialTasks("hijos", difficulty));
  const [triggeredEvents, setTriggeredEvents] = useState<string[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [moves, setMoves] = useState(0);

  const profile = FAMILY_PROFILES.find((p) => p.mode === mode) || FAMILY_PROFILES[0];
  const evalResult = useMemo(
    () => evaluateBalance(tasks, { includeResponsibilities }),
    [tasks, includeResponsibilities]
  );

  const leftTasks = tasks.filter((t) => t.assignedTo === "left");
  const rightTasks = tasks.filter((t) => t.assignedTo === "right");

  useEffect(() => {
    if (!voiceNarration) return;
    const extraRule = includeResponsibilities
      ? " En este nivel avanzado también cuentan las tareas de estudio o empleo y la carga total."
      : "";
    narrate(
      `La Balanza del Tiempo, modo ${profile.title}.${extraRule} Estado actual: ${evalResult.feedbackMessage} Para jugar con teclado, usa Tab hasta los botones Pasar de cada actividad y presiona Enter para moverla al otro lado.`,
      true
    );
  }, [voiceNarration, profile.title, includeResponsibilities, difficulty]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSwitchMode = (newMode: BalanceMode) => {
    playClick();
    setMode(newMode);
    const nextTasks = getInitialTasks(newMode, difficulty);
    setTasks(nextTasks);
    setTriggeredEvents([]);
    setMoves(0);
    if (voiceNarration) {
      const nextEval = evaluateBalance(nextTasks, { includeResponsibilities });
      narrate(`Cambiaste a ${newMode === "hijos" ? "Hijos, Sofía y Mateo" : "Padres, Mamá y Papá"}. ${nextEval.feedbackMessage}`, true);
    }
  };

  const moveTask = (taskId: string, side: "left" | "right") => {
    playClick();
    setMoves((m) => m + 1);
    setTasks((prev) => {
      const updated = prev.map((t) => (t.id === taskId ? { ...t, assignedTo: side } : t));
      if (voiceNarration) {
        const moved = updated.find((t) => t.id === taskId);
        const nextEval = evaluateBalance(updated, { includeResponsibilities });
        const destName = side === "left" ? profile.leftName : profile.rightName;
        narrate(
          `${moved?.name ?? "Actividad"} asignada a ${destName}. ${nextEval.feedbackMessage}`,
          true
        );
      }
      return updated;
    });
  };

  const triggerEvent = (eventId: string) => {
    if (triggeredEvents.includes(eventId)) return;
    const ev = SURPRISE_EVENTS.find((e) => e.id === eventId);
    if (!ev) return;
    playPowerup();
    setTriggeredEvents((prev) => [...prev, eventId]);
    setTasks((prev) => [...prev, ...ev.addedTasks.map((t) => ({ ...t }))]);
    if (voiceNarration) {
      narrate(`Evento sorpresa activado: ${ev.title}. ${ev.description}`, true);
    }
  };

  const handleReset = () => {
    playClick();
    setTasks(getInitialTasks(mode, difficulty));
    setTriggeredEvents([]);
    setMoves(0);
    if (voiceNarration) {
      narrate("Actividades reiniciadas a su reparto inicial.", true);
    }
  };

  const handleCompleteMission = () => {
    playCorrect();
    const diffPenalty =
      evalResult.choreDiff +
      evalResult.restDiff +
      (includeResponsibilities ? evalResult.responsibilityDiff + evalResult.totalLoadDiff : 0);
    const penalty = Math.round(diffPenalty * 20);
    const eventBonus = triggeredEvents.length * 100;
    const score = Math.max(100, 300 + eventBonus - penalty);
    const maxScore = 300 + (difficulty === "reto" ? 200 : 100);
    const stars: 0 | 1 | 2 | 3 =
      evalResult.isBalanced && (difficulty !== "reto" || triggeredEvents.length >= 1)
        ? 3
        : evalResult.isBalanced
        ? 2
        : 1;

    const responsibilityMsg = includeResponsibilities
      ? ` y responsabilidades de estudio/empleo (${evalResult.leftResponsibilityHours}h vs ${evalResult.rightResponsibilityHours}h)`
      : "";
    onComplete(
      stars,
      score,
      maxScore,
      `Lograste equilibrar el hogar (${evalResult.leftChoreHours}h vs ${evalResult.rightChoreHours}h)${responsibilityMsg} y el descanso (${evalResult.leftFreeHours}h vs ${evalResult.rightFreeHours}h) en ${profile.title}.`
    );
  };

  return (
    <div className="bg-white rounded-4xl border border-sky-200/90 shadow-lg p-3 xs:p-4 sm:p-8 space-y-5 sm:space-y-6 min-w-0 max-w-full overflow-x-clip">
      {/* Selector de Rol: Hijos vs Padres */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-black uppercase text-slate-500 flex items-center gap-1">
            <Users2 className="w-4 h-4 text-blue-600" /> Elige a quiénes equilibrar:
          </span>
          <div className="flex flex-wrap rounded-2xl bg-slate-100 p-1 border border-slate-200 text-xs font-bold gap-1">
            <button
              type="button"
              aria-pressed={mode === "hijos"}
              onClick={() => handleSwitchMode("hijos")}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl transition-all ${
                mode === "hijos"
                  ? "bg-white text-blue-700 shadow-sm font-black"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span aria-hidden="true">👧🏽👦🏽 </span>Hijos (Sofía y Mateo)
            </button>
            <button
              type="button"
              aria-pressed={mode === "padres"}
              onClick={() => handleSwitchMode("padres")}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl transition-all ${
                mode === "padres"
                  ? "bg-white text-blue-700 shadow-sm font-black"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span aria-hidden="true">👩🏽👨🏽 </span>Padres (Mamá y Papá)
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="min-h-[44px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-4 h-4" /> Reiniciar ({moves} movs)
        </button>
      </div>

      {difficulty === "reto" && triggeredEvents.length === 0 && (
        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-950">
          Reto de Nivel 3: Activa al menos 1 <strong>evento sorpresa</strong> abajo para resolver imprevistos y conseguir las 3 estrellas.
        </div>
      )}

      {/* Indicadores de equilibrio (Hogar, Descanso y en niveles avanzados Estudio/Empleo) */}
      <div className={`grid grid-cols-1 gap-3 min-w-0 ${includeResponsibilities ? "lg:grid-cols-3 sm:grid-cols-2" : "sm:grid-cols-2"}`}>
        <div
          className={`p-3.5 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-2 min-w-0 ${
            evalResult.isChoreBalanced
              ? "bg-emerald-50 border-emerald-300 text-emerald-950"
              : "bg-amber-50 border-amber-300 text-amber-950"
          }`}
        >
          <div className="min-w-0">
            <span className="text-[11px] font-black uppercase tracking-wider block">
              1. Tareas de Hogar y Cuidados
            </span>
            <span className="text-sm font-bold">
              {profile.leftName}: {evalResult.leftChoreHours}h &nbsp;vs&nbsp; {profile.rightName}: {evalResult.rightChoreHours}h
            </span>
          </div>
          <span className="text-xs font-black px-2.5 py-1 rounded-full bg-white shadow-xs shrink-0">
            {evalResult.isChoreBalanced ? "✓ Niveladas" : `Desfase: ${evalResult.choreDiff}h`}
          </span>
        </div>

        <div
          className={`p-3.5 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-2 min-w-0 ${
            evalResult.isRestBalanced
              ? "bg-emerald-50 border-emerald-300 text-emerald-950"
              : "bg-rose-50 border-rose-300 text-rose-950"
          }`}
        >
          <div className="min-w-0">
            <span className="text-[11px] font-black uppercase tracking-wider block">
              2. Horas de Descanso y Juego
            </span>
            <span className="text-sm font-bold">
              {profile.leftName}: {evalResult.leftFreeHours}h &nbsp;vs&nbsp; {profile.rightName}: {evalResult.rightFreeHours}h
            </span>
          </div>
          <span className="text-xs font-black px-2.5 py-1 rounded-full bg-white shadow-xs shrink-0">
            {evalResult.isRestBalanced ? "✓ Niveladas" : `Desfase: ${evalResult.restDiff}h`}
          </span>
        </div>

        {includeResponsibilities && (
          <div
            className={`p-3.5 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-2 min-w-0 sm:col-span-2 lg:col-span-1 ${
              evalResult.isResponsibilityBalanced && evalResult.isTotalLoadBalanced
                ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                : "bg-indigo-50 border-indigo-300 text-indigo-950"
            }`}
          >
            <div className="min-w-0">
              <span className="text-[11px] font-black uppercase tracking-wider block">
                3. Estudio / Empleo y Carga Total
              </span>
              <span className="text-sm font-bold">
                {profile.leftName}: {evalResult.leftResponsibilityHours}h (Total {evalResult.leftTotalLoadHours}h) &nbsp;vs&nbsp; {profile.rightName}: {evalResult.rightResponsibilityHours}h (Total {evalResult.rightTotalLoadHours}h)
              </span>
            </div>
            <span className="text-xs font-black px-2.5 py-1 rounded-full bg-white shadow-xs shrink-0">
              {evalResult.isResponsibilityBalanced && evalResult.isTotalLoadBalanced
                ? "✓ Niveladas"
                : `Desfase: ${Math.max(evalResult.responsibilityDiff, evalResult.totalLoadDiff)}h`}
            </span>
          </div>
        )}
      </div>

      {/* BALANZA ANIMADA SVG */}
      <div className="bg-gradient-to-b from-sky-50/70 via-white to-slate-50/80 rounded-3xl p-3 xs:p-4 sm:p-5 border border-sky-200/80 flex flex-col items-center gap-3.5 min-w-0">
        <div className="w-full max-w-lg min-w-0">
          <svg
            viewBox="0 0 420 198"
            className="w-full h-auto max-h-44 sm:max-h-48"
            role="img"
            aria-label={`Balanza: ${profile.leftName} tiene ${evalResult.leftChoreHours} horas de hogar${includeResponsibilities ? `, ${evalResult.leftResponsibilityHours} horas de estudio o empleo` : ""} y ${evalResult.leftFreeHours} horas de descanso; ${profile.rightName} tiene ${evalResult.rightChoreHours} horas de hogar${includeResponsibilities ? `, ${evalResult.rightResponsibilityHours} horas de estudio o empleo` : ""} y ${evalResult.rightFreeHours} horas de descanso.`}
          >
            <defs>
              <linearGradient id="balanza-pedestal" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#0284c7" />
              </linearGradient>
              <linearGradient id="balanza-beam" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="50%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
            </defs>

            {/* Base suave y pedestal */}
            <rect x="166" y="180" width="88" height="10" rx="5" fill="#0369a1" opacity="0.9" />
            <rect x="203" y="44" width="14" height="138" rx="7" fill="url(#balanza-pedestal)" />

            {/* Barra inclinable con etiquetas separadas debajo de los platillos (sin cruces con cuerdas) */}
            <g
              style={{
                transformOrigin: "210px 44px",
                transform: `rotate(${evalResult.rotationDeg}deg)`,
                transition: "transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1)",
              }}
            >
              <line x1="68" y1="44" x2="352" y2="44" stroke="url(#balanza-beam)" strokeWidth="8.5" strokeLinecap="round" />

              {/* Platillo izquierdo */}
              <line x1="78" y1="44" x2="46" y2="88" stroke="#94a3b8" strokeWidth="2.2" />
              <line x1="78" y1="44" x2="110" y2="88" stroke="#94a3b8" strokeWidth="2.2" />
              <path
                d="M 32 88 Q 78 106 124 88 Z"
                fill={evalResult.isBalanced ? "#34d399" : "#fb7185"}
              />
              <rect
                x="30"
                y="108"
                width="96"
                height="34"
                rx="9"
                fill="#ffffff"
                stroke={evalResult.isBalanced ? "#a7f3d0" : "#fecdd3"}
                strokeWidth="1.5"
              />
              <text x="78" y="122" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#1e293b">
                {evalResult.leftChoreHours}h hogar
              </text>
              <text x="78" y="135" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#047857">
                {evalResult.leftFreeHours}h juego
              </text>

              {/* Platillo derecho */}
              <line x1="342" y1="44" x2="310" y2="88" stroke="#94a3b8" strokeWidth="2.2" />
              <line x1="342" y1="44" x2="374" y2="88" stroke="#94a3b8" strokeWidth="2.2" />
              <path
                d="M 296 88 Q 342 106 388 88 Z"
                fill={evalResult.isBalanced ? "#34d399" : "#60a5fa"}
              />
              <rect
                x="294"
                y="108"
                width="96"
                height="34"
                rx="9"
                fill="#ffffff"
                stroke={evalResult.isBalanced ? "#a7f3d0" : "#bfdbfe"}
                strokeWidth="1.5"
              />
              <text x="342" y="122" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#1e293b">
                {evalResult.rightChoreHours}h hogar
              </text>
              <text x="342" y="135" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#047857">
                {evalResult.rightFreeHours}h juego
              </text>
            </g>

            {/* Pivote central */}
            <circle cx="210" cy="44" r="9.5" fill="#fbbf24" stroke="#b45309" strokeWidth="2.2" />
            <circle cx="210" cy="44" r="3.5" fill="#fef3c7" />
          </svg>
        </div>

        {/* Mensaje de retroalimentación formativa */}
        <div
          role="status"
          aria-live="polite"
          className={`w-full rounded-2xl p-3.5 border flex flex-col sm:flex-row items-start sm:items-center gap-3 ${
            evalResult.isBalanced
              ? "bg-emerald-50/90 border-emerald-300 text-emerald-950"
              : "bg-white border-amber-200 text-slate-800 shadow-2xs"
          }`}
        >
          <div className="flex items-start sm:items-center gap-2.5 flex-1">
            {evalResult.isBalanced ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-6 h-6 text-amber-600 shrink-0" />
            )}
            <p className="text-xs sm:text-sm font-bold flex-1">{evalResult.feedbackMessage}</p>
          </div>
          {evalResult.isBalanced && (
            <Button3D variant="success" size="sm" onClick={handleCompleteMission} className="w-full sm:w-auto">
              ¡Validar equilibrio! ⭐
            </Button3D>
          )}
        </div>

        {/* Retos y Eventos Sorpresa */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2 p-3 bg-amber-50/60 border border-amber-200/80 rounded-2xl text-xs">
          <span className="font-bold text-amber-950 flex items-center gap-1.5">
            <span>⚡</span> Eventos sorpresa (pon a prueba tu justicia familiar):
          </span>
          <div className="flex flex-wrap gap-2">
            {SURPRISE_EVENTS.map((ev) => {
              const active = triggeredEvents.includes(ev.id);
              const shortLabel = ev.title.replace(/^¡?Evento Sorpresa:\s*/i, "¡");
              return (
                <button
                  key={ev.id}
                  onClick={() => triggerEvent(ev.id)}
                  disabled={active}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-black border transition-all ${
                    active
                      ? "bg-amber-200/80 text-amber-950 border-amber-300"
                      : "bg-white hover:bg-amber-50 text-amber-900 border-amber-200 shadow-2xs"
                  }`}
                >
                  {ev.emoji} {active ? "Ocurrido ✓" : shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* COLUMNAS INTERACTIVAS DRAG & DROP / BOTONES MOVER */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 min-w-0">
        {/* Columna Izquierda */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const id = draggedId || e.dataTransfer.getData("text/plain");
            if (id) moveTask(id, "left");
            setDraggedId(null);
          }}
          className="rounded-3xl border-2 border-rose-200 bg-rose-50/40 p-3 xs:p-4 space-y-3 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-200 pb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-2xl shrink-0">{profile.leftEmoji}</span>
              <div className="min-w-0">
                <h3 className="font-black text-sm text-slate-900">{profile.leftName}</h3>
                <p className="text-[11px] text-slate-500">{profile.leftRole}</p>
              </div>
            </div>
            <div className="text-right text-[11px] font-bold text-slate-700">
              <span className="block text-slate-900">Hogar: {evalResult.leftChoreHours}h</span>
              {includeResponsibilities && (
                <span className="block text-indigo-700">
                  Estudio/Empleo: {evalResult.leftResponsibilityHours}h
                </span>
              )}
              <span className="text-emerald-700">Descanso/Juego: {evalResult.leftFreeHours}h</span>
            </div>
          </div>

          <div className="space-y-2 md:max-h-[380px] md:overflow-y-auto md:pr-1">
            {leftTasks.map((task) => (
              <div
                key={task.id}
                draggable
                onDragStart={(e) => {
                  setDraggedId(task.id);
                  e.dataTransfer.setData("text/plain", task.id);
                }}
                className={`p-3 rounded-2xl bg-white border shadow-xs flex items-center justify-between gap-2 md:cursor-grab md:active:cursor-grabbing hover:border-blue-400 ${
                  task.category === "descanso"
                    ? "border-emerald-200 bg-emerald-50/30"
                    : "border-slate-200"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xl shrink-0">{task.icon}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-slate-900 leading-snug">{task.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {task.hours}h ·{" "}
                      <span className={`uppercase font-bold ${task.category === "descanso" ? "text-emerald-700" : "text-slate-600"}`}>
                        {task.category}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => moveTask(task.id, "right")}
                  className="min-h-[42px] px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 text-[11px] font-black shrink-0 inline-flex items-center gap-1 border border-blue-200"
                  aria-label={`Mover ${task.name} a ${profile.rightName}`}
                >
                  <span>Pasar</span>
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Columna Derecha */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const id = draggedId || e.dataTransfer.getData("text/plain");
            if (id) moveTask(id, "right");
            setDraggedId(null);
          }}
          className="rounded-3xl border-2 border-blue-200 bg-blue-50/40 p-3 xs:p-4 space-y-3 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200 pb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-2xl shrink-0">{profile.rightEmoji}</span>
              <div className="min-w-0">
                <h3 className="font-black text-sm text-slate-900">{profile.rightName}</h3>
                <p className="text-[11px] text-slate-500">{profile.rightRole}</p>
              </div>
            </div>
            <div className="text-right text-[11px] font-bold text-slate-700">
              <span className="block text-slate-900">Hogar: {evalResult.rightChoreHours}h</span>
              {includeResponsibilities && (
                <span className="block text-indigo-700">
                  Estudio/Empleo: {evalResult.rightResponsibilityHours}h
                </span>
              )}
              <span className="text-emerald-700">Descanso/Juego: {evalResult.rightFreeHours}h</span>
            </div>
          </div>

          <div className="space-y-2 md:max-h-[380px] md:overflow-y-auto md:pr-1">
            {rightTasks.map((task) => (
              <div
                key={task.id}
                draggable
                onDragStart={(e) => {
                  setDraggedId(task.id);
                  e.dataTransfer.setData("text/plain", task.id);
                }}
                className={`p-3 rounded-2xl bg-white border shadow-xs flex items-center justify-between gap-2 md:cursor-grab md:active:cursor-grabbing hover:border-rose-400 ${
                  task.category === "descanso"
                    ? "border-emerald-200 bg-emerald-50/30"
                    : "border-slate-200"
                }`}
              >
                <button
                  type="button"
                  onClick={() => moveTask(task.id, "left")}
                  className="min-h-[42px] px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 text-[11px] font-black shrink-0 inline-flex items-center gap-1 border border-rose-200"
                  aria-label={`Mover ${task.name} a ${profile.leftName}`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>Pasar</span>
                </button>
                <div className="flex items-center gap-2.5 min-w-0 text-right">
                  <div className="min-w-0">
                    <p className="text-xs font-black text-slate-900 leading-snug">{task.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {task.hours}h ·{" "}
                      <span className={`uppercase font-bold ${task.category === "descanso" ? "text-emerald-700" : "text-slate-600"}`}>
                        {task.category}
                      </span>
                    </p>
                  </div>
                  <span className="text-xl shrink-0">{task.icon}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BalanzaDelTiempo({ onHome, onNextGame }: GameProps) {
  return (
    <GameShell
      gameId="balanza"
      tutorialSteps={BALANZA_TUTORIAL}
      difficulties={[
        { id: "facil", label: "Nivel 1 · Rutina Equitativa", subtitle: "Solo tareas del hogar y descanso, sin actividades extra", emoji: "⚖️" },
        { id: "normal", label: "Nivel 2 · Fin de Semana", subtitle: "Equilibra hogar, descanso y además estudio o empleo", emoji: "📅" },
        { id: "reto", label: "Nivel 3 · Con Eventos Sorpresa", subtitle: "Carga total (hogar + estudio/empleo) e imprevistos", emoji: "👶" },
      ]}
      onHome={onHome}
      onNextGame={onNextGame}
    >
      {({ difficulty, finishGame }) => (
        <BalanzaGameplay difficulty={difficulty} onComplete={finishGame} />
      )}
    </GameShell>
  );
}
