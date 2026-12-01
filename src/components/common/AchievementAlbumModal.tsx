"use client";

import React, { useEffect, useState } from "react";
import { X, Trophy, Star, HardDrive, Trash2, Lock, CheckCircle2, AlertTriangle } from "lucide-react";
import { useProgress } from "@/context/ProgressContext";
import { useAccessibility } from "@/context/AppProviders";
import { useSound } from "@/hooks/useSound";
import { GAMES_CATALOG } from "@/content/games-meta";
import { useAccessibleDialog } from "@/hooks/useAccessibleDialog";
import Button3D from "./Button3D";
import Mascot from "./Mascot";

interface AchievementAlbumModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AchievementAlbumModal({ isOpen, onClose }: AchievementAlbumModalProps) {
  const {
    progress,
    badges,
    getTotalStars,
    getCompletedGames,
    saveToDevice,
    clearProgress,
    hasSavedData,
    storageAvailable,
    lastSavedAt,
  } = useProgress();
  const { playClick, playCelebration } = useSound();
  const { voiceNarration, narrate } = useAccessibility();
  const [savedToast, setSavedToast] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearedToast, setClearedToast] = useState(false);

  const handleClose = React.useCallback(() => {
    setConfirmClear(false);
    setClearedToast(false);
    setSavedToast(false);
    onClose();
  }, [onClose]);

  const dialogRef = useAccessibleDialog(isOpen, handleClose);

  const totalStars = getTotalStars();
  const maxStars = GAMES_CATALOG.length * 3;
  const completedCount = getCompletedGames();
  const percent = Math.round((totalStars / maxStars) * 100);

  useEffect(() => {
    if (!isOpen || !voiceNarration) return;
    narrate(
      `Álbum de logros y avance local. Tienes ${totalStars} de ${maxStars} estrellas y ${completedCount} de ${GAMES_CATALOG.length} misiones completadas, equivalente al ${percent} por ciento. Tu avance se guarda en este dispositivo. Usa Tab para recorrer Guardar ahora, Eliminar progreso o Cerrar, y Escape para salir.`,
      true
    );
  }, [isOpen, voiceNarration, totalStars, maxStars, completedCount, percent, narrate]);

  if (!isOpen) return null;

  const handleSaveNow = () => {
    playCelebration();
    const ok = saveToDevice();
    if (ok) {
      setClearedToast(false);
      setSavedToast(true);
      if (voiceNarration) {
        narrate("Avance guardado correctamente en este dispositivo.", true);
      }
      setTimeout(() => setSavedToast(false), 3000);
    }
  };

  const handleConfirmClear = () => {
    playClick();
    clearProgress();
    setConfirmClear(false);
    setSavedToast(false);
    setClearedToast(true);
    if (voiceNarration) {
      narrate("Progreso eliminado de este dispositivo.", true);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="album-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-fadeIn"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white rounded-3xl shadow-2xl border-2 border-amber-200 max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-scaleUp outline-none"
      >
        {/* Encabezado */}
        <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white p-4 sm:p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6 sm:w-7 sm:h-7 text-yellow-200" />
            </div>
            <div className="min-w-0">
              <h2 id="album-modal-title" className="text-lg sm:text-2xl font-black truncate">
                Álbum de Logros y Estrellas
              </h2>
              <p className="text-xs text-amber-50 font-medium">
                Guardado automático 100% local en este dispositivo (Privacy by Design).
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              playClick();
              handleClose();
            }}
            className="min-w-[44px] min-h-[44px] p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors inline-flex items-center justify-center shrink-0"
            aria-label="Cerrar álbum de logros"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenido */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 sm:space-y-6">
          {/* Progreso Global */}
          <div className="bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4">
            <Mascot expression={totalStars > 0 ? "celebrating" : "encouraging"} size={84} />
            <div className="flex-1 w-full space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-black text-slate-900">
                <span>Progreso de la Aventura ODS 5</span>
                <span className="text-amber-700">
                  {totalStars} / {maxStars} ⭐ ({percent}%)
                </span>
              </div>
              <div
                className="w-full h-4 bg-white rounded-full border border-amber-200 overflow-hidden"
                role="progressbar"
                aria-label="Progreso total de la aventura"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-orange-500 transition-all duration-500"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <p className="text-xs text-slate-600 font-semibold">
                Juegos completados: {completedCount} de {GAMES_CATALOG.length} · Insignias desbloqueadas:{" "}
                {badges.filter((b) => Boolean(b.earnedAt)).length} de {badges.length}
              </p>
            </div>
          </div>

          {/* Insignias */}
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 mb-3">
              Insignias de Equidad
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              {badges.map((badge) => {
                const earned = Boolean(badge.earnedAt);
                return (
                  <div
                    key={badge.id}
                    className={`p-3 rounded-2xl border-2 text-center transition-all ${
                      earned
                        ? "bg-amber-50 border-amber-300 shadow-sm"
                        : "bg-slate-50 border-slate-200 opacity-60 grayscale"
                    }`}
                  >
                    <div className="text-2xl sm:text-3xl mb-1">{badge.emoji}</div>
                    <p className="text-xs font-black text-slate-900 leading-tight">{badge.label}</p>
                    <p className="text-[10px] font-bold mt-1 text-slate-500">
                      {earned ? "✓ Desbloqueada" : "Por desbloquear"}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Estrellas por juego */}
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 mb-3">
              Estrellas por Misión
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {GAMES_CATALOG.map((g) => {
                const stars = progress[g.id]?.stars ?? 0;
                return (
                  <div
                    key={g.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 truncate">{g.title}</p>
                      <p className="text-[11px] text-slate-500">{g.levelLabel}</p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0" aria-label={`${stars} de 3 estrellas`}>
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={`w-4 h-4 ${
                            n <= stars ? "text-amber-500 fill-amber-500" : "text-slate-300"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Almacenamiento local automático y eliminación voluntaria */}
          <div className="p-4 rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 space-y-3">
            <div className="flex items-start gap-2.5">
              <Lock className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-700 leading-relaxed">
                <strong className="text-emerald-950 block mb-0.5">
                  Guardado automático y 100% local en este dispositivo
                </strong>
                {storageAvailable ? (
                  <>
                    Tus estrellas, insignias y nivel se guardan{" "}
                    <strong>automáticamente en tu celular, tableta o computadora</strong> (sin cuentas,
                    sin cookies y sin enviarse a ningún servidor). Conservarás tu avance al recargar o
                    regresar, a menos que elijas eliminarlo abajo.
                  </>
                ) : (
                  <>
                    Tu navegador está en modo privado o con almacenamiento bloqueado; tu avance funciona
                    durante esta sesión en memoria sin fallos.
                  </>
                )}
                {hasSavedData && lastSavedAt && (
                  <span className="block text-[11px] font-bold text-emerald-800 mt-1">
                    Estado: Progreso sincronizado localmente en este dispositivo.
                  </span>
                )}
              </div>
            </div>

            {savedToast && (
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 bg-white px-3 py-2 rounded-xl border border-emerald-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Progreso verificado y guardado localmente en este navegador.
              </div>
            )}

            {clearedToast && (
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 bg-white px-3 py-2 rounded-xl border border-slate-300">
                <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                Tu progreso local fue eliminado por completo de este dispositivo.
              </div>
            )}

            {!confirmClear ? (
              <div className="flex flex-wrap gap-2.5">
                <Button3D
                  variant="success"
                  size="sm"
                  onClick={handleSaveNow}
                  icon={<HardDrive className="w-4 h-4" />}
                >
                  Guardar ahora
                </Button3D>
                <Button3D
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    playClick();
                    setConfirmClear(true);
                  }}
                  icon={<Trash2 className="w-4 h-4" />}
                >
                  Eliminar progreso
                </Button3D>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-rose-50 border-2 border-rose-300 space-y-2.5 animate-scaleUp">
                <p className="text-xs font-black text-rose-950 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  ¿Seguro que quieres eliminar todas tus estrellas e insignias guardadas?
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button3D
                    variant="danger"
                    size="sm"
                    onClick={handleConfirmClear}
                    icon={<Trash2 className="w-4 h-4" />}
                  >
                    Sí, eliminar progreso
                  </Button3D>
                  <Button3D
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      playClick();
                      setConfirmClear(false);
                    }}
                  >
                    Cancelar
                  </Button3D>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
