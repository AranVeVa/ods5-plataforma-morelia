"use client";

import React, { useRef, useEffect, useState, useCallback } from "react";
import { Play, Pause, RotateCcw, ChevronLeft, ChevronRight, Heart, Flame, Zap } from "lucide-react";
import GameShell, { DifficultyLevel } from "@/components/common/GameShell";
import Button3D from "@/components/common/Button3D";
import { MYTH_BRICKS_POOL, MURO_TUTORIAL } from "@/content/game4-muro";
import { useSound } from "@/hooks/useSound";
import { drawRoundedRect } from "@/utils/canvas";
import { useAccessibility } from "@/context/AppProviders";
import { evaluateMuroOutcome } from "@/utils/scoring";

interface GameProps {
  onHome?: () => void;
  onNextGame?: () => void;
}

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  myth: string;
  truth: string;
  color: string;
  alive: boolean;
  hitsLeft: number;
  maxHits: number;
}

interface PowerUp {
  x: number;
  y: number;
  vy: number;
  type: "multi" | "wide" | "slow";
  label: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  size: number;
}

function MuroGameplay({
  difficulty,
  onComplete,
}: {
  difficulty: DifficultyLevel;
  onComplete: (
    stars: 0 | 1 | 2 | 3,
    score: number,
    maxScore: number,
    msg: string,
    extraContent?: React.ReactNode
  ) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { playBrickHit, playBounce, playPowerup, playAlert, playCorrect, playClick } = useSound();
  const { voiceNarration, narrate } = useAccessibility();
  const voiceRef = useRef({ voiceNarration, narrate });

  useEffect(() => {
    voiceRef.current = { voiceNarration, narrate };
  }, [voiceNarration, narrate]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [activeEffect, setActiveEffect] = useState<string | null>(null);
  const [unlockedTruths, setUnlockedTruths] = useState<{ myth: string; truth: string }[]>([]);

  const baseSpeed = difficulty === "facil" ? 210 : difficulty === "normal" ? 245 : 285;
  const brickCount = difficulty === "facil" ? 6 : difficulty === "normal" ? 9 : 12;

  useEffect(() => {
    if (!voiceNarration) return;
    narrate(
      `El Muro de los Mitos. Tienes ${brickCount} mitos por derribar y 3 vidas. Controles de teclado: usa Flecha izquierda y Flecha derecha, o las teclas A y D, para mover la barra. Presiona P para pausar, o Tab y Enter en Iniciar Arcade para comenzar.`,
      true
    );
  }, [voiceNarration, brickCount, narrate]);

  const inputRef = useRef({
    left: false,
    right: false,
  });

  const gameRef = useRef({
    paddleX: 185,
    paddleW: 110,
    paddleH: 14,
    balls: [] as Ball[],
    bricks: [] as Brick[],
    powerUps: [] as PowerUp[],
    particles: [] as Particle[],
    lastTime: 0,
    wideUntil: 0,
    slowUntil: 0,
    combo: 0,
    score: 0,
    lives: 3,
    finished: false,
    hasActiveTimedHud: false,
  });

  const getCurrentPaddleWidth = (now: number) => {
    const g = gameRef.current;
    return now < g.wideUntil ? Math.min(180, g.paddleW * 1.45) : g.paddleW;
  };

  const populateGameRefs = useCallback(() => {
    const g = gameRef.current;
    const cols = 3;
    const brickW = 142;
    const brickH = 30;
    const gap = 12;
    const startX = 16;
    const startY = 34;

    const pool = MYTH_BRICKS_POOL.slice(0, brickCount);
    g.bricks = pool.map((item, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const offsetX = difficulty === "reto" && r % 2 === 1 ? 8 : 0;
      const hits = difficulty === "facil" ? 1 : item.resistant ? 2 : 1;
      return {
        x: startX + c * (brickW + gap) + offsetX,
        y: startY + r * (brickH + gap),
        w: brickW - (difficulty === "reto" ? 8 : 0),
        h: brickH,
        myth: item.myth,
        truth: item.truth,
        color: item.color,
        alive: true,
        hitsLeft: hits,
        maxHits: hits,
      };
    });

    g.paddleW = difficulty === "facil" ? 128 : 110;
    g.paddleX = (480 - g.paddleW) / 2;
    g.balls = [{ x: 240, y: 270, vx: baseSpeed * 0.55, vy: -baseSpeed * 0.85, r: 8 }];
    g.powerUps = [];
    g.particles = [];
    g.combo = 0;
    g.score = 0;
    g.lives = 3;
    g.wideUntil = 0;
    g.slowUntil = 0;
    g.finished = false;
    g.hasActiveTimedHud = false;
  }, [brickCount, difficulty, baseSpeed]);

  const buildLevel = useCallback(() => {
    populateGameRefs();
    setLives(3);
    setScore(0);
    setCombo(0);
    setUnlockedTruths([]);
    setActiveEffect(null);
  }, [populateGameRefs]);

  useEffect(() => {
    populateGameRefs();
  }, [populateGameRefs]);

  const spawnParticles = (x: number, y: number, color: string) => {
    const reduceMotion =
      typeof window !== "undefined" &&
      (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        document.documentElement.classList.contains("reduce-motion"));
    if (reduceMotion) return;
    for (let i = 0; i < 12; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 110;
      gameRef.current.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        alpha: 1,
        size: 3 + Math.random() * 3,
      });
    }
  };

  // Teclado continuo y pausa
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "p" || e.key === "P") {
        if (isPlaying) setIsPaused((p) => !p);
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        if (isPlaying && !isPaused) e.preventDefault();
        inputRef.current.left = true;
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        if (isPlaying && !isPaused) e.preventDefault();
        inputRef.current.right = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        inputRef.current.left = false;
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        inputRef.current.right = false;
      }
    };
    const clearInputs = () => {
      inputRef.current.left = false;
      inputRef.current.right = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearInputs);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearInputs);
    };
  }, [isPlaying, isPaused]);

  // Loop principal delta-time
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    gameRef.current.lastTime = performance.now();

    const drawFrame = (now: number) => {
      const g = gameRef.current;
      const W = canvas.width;
      const H = canvas.height;

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#1e293b");
      bg.addColorStop(1, "#312e81");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Ladrillos
      g.bricks.forEach((b) => {
        if (!b.alive) return;
        ctx.fillStyle = b.color;
        drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 7);
        ctx.fill();

        if (b.hitsLeft > 1) {
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 10px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const label = b.myth.length > 20 ? `${b.myth.slice(0, 18)}…` : b.myth;
        ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2, b.w - 10);
      });

      // Power-Ups
      g.powerUps.forEach((p) => {
        ctx.fillStyle = p.type === "multi" ? "#f59e0b" : p.type === "wide" ? "#10b981" : "#38bdf8";
        drawRoundedRect(ctx, p.x - 18, p.y - 11, 36, 22, 11);
        ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.font = "bold 10px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(p.label, p.x, p.y + 0.5);
      });

      // Partículas
      g.particles.forEach((pt) => {
        ctx.globalAlpha = pt.alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // Barra
      const pw = getCurrentPaddleWidth(now);
      ctx.fillStyle = now < g.wideUntil ? "#34d399" : "#38bdf8";
      drawRoundedRect(ctx, g.paddleX, H - 24, pw, g.paddleH, 7);
      ctx.fill();

      // Bolas
      g.balls.forEach((ball) => {
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
        ctx.fill();
      });

      if (!isPlaying && !g.finished) {
        ctx.fillStyle = "rgba(15, 23, 42, 0.52)";
        ctx.fillRect(0, H - 96, W, 56);
        ctx.fillStyle = "#f8fafc";
        ctx.font = "bold 13px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("Toca aquí o presiona Iniciar Arcade para jugar", W / 2, H - 68, W - 24);
      }
    };

    const tick = (now: number) => {
      const g = gameRef.current;
      const dt = Math.min((now - g.lastTime) / 1000, 0.05);
      g.lastTime = now;

      if (isPlaying && !isPaused && !g.finished) {
        const W = canvas.width;
        const H = canvas.height;
        const reduceMotion =
          typeof window !== "undefined" &&
          (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
            document.documentElement.classList.contains("reduce-motion"));
        const slowFactor = (now < g.slowUntil ? 0.65 : 1) * (reduceMotion ? 0.8 : 1);
        const pw = getCurrentPaddleWidth(now);

        if (g.hasActiveTimedHud && now >= g.wideUntil && now >= g.slowUntil) {
          g.hasActiveTimedHud = false;
          setActiveEffect(null);
        }

        // Movimiento continuo fluido por teclado o botones táctiles mantenidos
        const paddleSpeed = 360;
        if (inputRef.current.left) {
          g.paddleX = Math.max(4, g.paddleX - paddleSpeed * dt);
        }
        if (inputRef.current.right) {
          g.paddleX = Math.min(W - pw - 4, g.paddleX + paddleSpeed * dt);
        }
        g.paddleX = Math.max(4, Math.min(W - pw - 4, g.paddleX));

        // Actualizar partículas
        g.particles = g.particles.filter((p) => {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.alpha -= dt * 2.2;
          return p.alpha > 0;
        });

        // Actualizar power-ups
        g.powerUps = g.powerUps.filter((p) => {
          p.y += p.vy * dt;
          if (p.y + 11 >= H - 24 && p.y - 11 <= H - 10 && p.x >= g.paddleX && p.x <= g.paddleX + pw) {
            playPowerup();
            if (p.type === "multi") {
              const src = g.balls[0] || { x: W / 2, y: H - 50, vx: 120, vy: -200, r: 8 };
              g.balls.push({ x: src.x, y: src.y, vx: -src.vx, vy: -Math.abs(src.vy), r: 8 });
              g.hasActiveTimedHud = false;
              setActiveEffect("⚡ ¡Bola Múltiple activa!");
            } else if (p.type === "wide") {
              g.wideUntil = now + 9000;
              g.hasActiveTimedHud = true;
              setActiveEffect("↔ ¡Barra Ancha por 9s!");
            } else {
              g.slowUntil = now + 8000;
              g.hasActiveTimedHud = true;
              setActiveEffect("🐢 ¡Bola Lenta por 8s!");
            }
            return false;
          }
          return p.y < H + 20;
        });

        // Actualizar bolas
        const remainingBalls: Ball[] = [];
        for (const ball of g.balls) {
          ball.x += ball.vx * slowFactor * dt;
          ball.y += ball.vy * slowFactor * dt;

          // Paredes
          if (ball.x - ball.r < 0) {
            ball.x = ball.r;
            ball.vx = Math.abs(ball.vx);
            playBounce(1.1);
          } else if (ball.x + ball.r > W) {
            ball.x = W - ball.r;
            ball.vx = -Math.abs(ball.vx);
            playBounce(1.1);
          }
          if (ball.y - ball.r < 0) {
            ball.y = ball.r;
            ball.vy = Math.abs(ball.vy);
            playBounce(1.2);
          }

          // Barra
          if (
            ball.vy > 0 &&
            ball.y + ball.r >= H - 24 &&
            ball.y - ball.r <= H - 10 &&
            ball.x >= g.paddleX - 4 &&
            ball.x <= g.paddleX + pw + 4
          ) {
            const hitOffset = (ball.x - (g.paddleX + pw / 2)) / (pw / 2);
            const speed = Math.hypot(ball.vx, ball.vy);
            ball.vx = hitOffset * speed * 0.85;
            ball.vy = -Math.max(140, Math.sqrt(Math.max(4000, speed * speed - ball.vx * ball.vx)));
            ball.y = H - 24 - ball.r;
            playBounce(1.0);
          }

          // Ladrillos
          for (const b of g.bricks) {
            if (!b.alive) continue;
            if (
              ball.x + ball.r > b.x &&
              ball.x - ball.r < b.x + b.w &&
              ball.y + ball.r > b.y &&
              ball.y - ball.r < b.y + b.h
            ) {
              const overlapLeft = ball.x + ball.r - b.x;
              const overlapRight = b.x + b.w - (ball.x - ball.r);
              const overlapTop = ball.y + ball.r - b.y;
              const overlapBottom = b.y + b.h - (ball.y - ball.r);
              const minOverlapX = Math.min(overlapLeft, overlapRight);
              const minOverlapY = Math.min(overlapTop, overlapBottom);

              if (minOverlapX < minOverlapY) {
                ball.vx = -ball.vx;
              } else {
                ball.vy = -ball.vy;
              }
              if (Math.abs(ball.vy) < 130) {
                ball.vy = (ball.vy >= 0 ? 1 : -1) * 130;
              }

              b.hitsLeft -= 1;
              spawnParticles(b.x + b.w / 2, b.y + b.h / 2, b.color);

              if (b.hitsLeft <= 0) {
                b.alive = false;
                playBrickHit();
                g.combo += 1;
                g.score += 100 + Math.min(g.combo * 20, 100);
                setCombo(g.combo);
                setScore(g.score);
                setUnlockedTruths((prev) => [{ myth: b.myth, truth: b.truth }, ...prev]);
                if (voiceRef.current.voiceNarration) {
                  voiceRef.current.narrate(
                    `Mito derribado: ${b.myth}. Realidad: ${b.truth}`,
                    true
                  );
                }

                if (Math.random() < 0.45) {
                  const roll = Math.random();
                  const pType: PowerUp["type"] = roll < 0.35 ? "multi" : roll < 0.7 ? "wide" : "slow";
                  const pLabel = pType === "multi" ? "2x" : pType === "wide" ? "↔" : "🐢";
                  g.powerUps.push({ x: b.x + b.w / 2, y: b.y + b.h, vy: 115, type: pType, label: pLabel });
                }
              } else {
                playBounce(1.3);
              }
              break;
            }
          }

          if (ball.y - ball.r <= H) {
            remainingBalls.push(ball);
          }
        }

        g.balls = remainingBalls;

        // Perdió todas las bolas
        if (g.balls.length === 0) {
          playAlert();
          g.lives -= 1;
          g.combo = 0;
          setLives(g.lives);
          setCombo(0);
          if (g.lives > 0 && voiceRef.current.voiceNarration) {
            voiceRef.current.narrate(`Perdiste una bola. Te quedan ${g.lives} vidas.`, true);
          }

          if (g.lives <= 0) {
            g.finished = true;
            setIsPlaying(false);
            const brokenCount = g.bricks.filter((b) => !b.alive).length;
            const outcome = evaluateMuroOutcome(false, g.score, brickCount, brokenCount, 0);
            const brokenList = g.bricks
              .filter((b) => !b.alive)
              .map((b) => ({ myth: b.myth, truth: b.truth }));
            const listToReview =
              brokenList.length > 0
                ? brokenList
                : g.bricks.slice(0, 4).map((b) => ({ myth: b.myth, truth: b.truth }));

            const reviewElement = (
              <div className="space-y-3">
                <div className="flex items-center gap-2 border-b border-teal-200 pb-2">
                  <span className="text-xl">💡</span>
                  <div>
                    <h4 className="font-black text-sm text-teal-950">
                      Mitos y Verdades para Leer con Calma
                    </h4>
                    <p className="text-xs text-slate-600">
                      Aquí puedes reflexionar sobre lo aprendido sin prisa:
                    </p>
                  </div>
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {listToReview.map((item, idx) => (
                    <div
                      key={idx}
                      className="bg-teal-50/70 border border-teal-200 rounded-2xl p-3"
                    >
                      <p className="text-xs font-black text-rose-600 line-through">
                        Mito: &ldquo;{item.myth}&rdquo;
                      </p>
                      <p className="text-xs font-semibold text-teal-950 mt-1 leading-relaxed">
                        ✓ Realidad: {item.truth}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            );

            onComplete(
              outcome.stars,
              outcome.score,
              outcome.maxScore,
              `Derribaste ${brokenCount} de ${brickCount} mitos machistas antes de quedarte sin vidas.`,
              reviewElement
            );
          } else {
            g.balls = [{ x: g.paddleX + pw / 2, y: H - 40, vx: baseSpeed * 0.5, vy: -baseSpeed * 0.85, r: 8 }];
          }
        }

        // Victoria al romper todos
        if (g.bricks.every((b) => !b.alive) && !g.finished) {
          g.finished = true;
          setIsPlaying(false);
          playCorrect();
          const outcome = evaluateMuroOutcome(true, g.score, brickCount, brickCount, g.lives);
          const reviewElement = (
            <div className="space-y-3">
              <div className="flex items-center gap-2 border-b border-teal-200 pb-2">
                <span className="text-xl">🎉</span>
                <div>
                  <h4 className="font-black text-sm text-teal-950">
                    ¡Todos los Mitos Desmentidos en esta Misión!
                  </h4>
                  <p className="text-xs text-slate-600">
                    Léelos con calma a tu propio ritmo:
                  </p>
                </div>
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {g.bricks.map((b, idx) => (
                  <div
                    key={idx}
                    className="bg-teal-50/70 border border-teal-200 rounded-2xl p-3"
                  >
                    <p className="text-xs font-black text-rose-600 line-through">
                      Mito: &ldquo;{b.myth}&rdquo;
                    </p>
                    <p className="text-xs font-semibold text-teal-950 mt-1 leading-relaxed">
                      ✓ Realidad: {b.truth}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );

          onComplete(
            outcome.stars,
            outcome.score,
            outcome.maxScore,
            `¡Demoliste los ${brickCount} mitos y estereotipos conservando ${g.lives} vidas!`,
            reviewElement
          );
        }
      }

      drawFrame(now);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, isPaused, brickCount, baseSpeed, onComplete, playAlert, playBounce, playBrickHit, playCorrect, playPowerup]);

  const movePaddleToClientX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pw = getCurrentPaddleWidth(performance.now());
    const scaleX = canvas.width / rect.width;
    const x = (clientX - rect.left) * scaleX - pw / 2;
    gameRef.current.paddleX = Math.max(4, Math.min(canvas.width - pw - 4, x));
  };

  const handleStartGame = () => {
    playClick();
    if (gameRef.current.finished) buildLevel();
    setIsPlaying(true);
    setIsPaused(false);
  };

  return (
    <div className="bg-white rounded-4xl border-2 border-blue-200 shadow-xl p-4 xs:p-5 sm:p-7 space-y-5">
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {unlockedTruths[0]
          ? `Mito derribado: ${unlockedTruths[0].myth}. Realidad: ${unlockedTruths[0].truth}`
          : ""}
      </div>
      {/* HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-black inline-flex items-center gap-1">
            <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" /> Vidas: {lives}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-black">
            Puntos: {score}
          </span>
          {combo > 1 && (
            <span className="px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-black inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" /> Racha x{combo}
            </span>
          )}
          {activeEffect && (
            <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-900 text-xs font-black inline-flex items-center gap-1">
              <Zap className="w-3.5 h-3.5" /> {activeEffect}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isPlaying ? (
            <Button3D
              variant="intermedio"
              size="sm"
              onClick={handleStartGame}
              icon={<Play className="w-4 h-4 fill-current" />}
            >
              Iniciar Arcade
            </Button3D>
          ) : (
            <Button3D
              variant="secondary"
              size="sm"
              onClick={() => {
                playClick();
                setIsPaused((p) => !p);
              }}
              icon={<Pause className="w-4 h-4" />}
            >
              {isPaused ? "Reanudar" : "Pausa (P)"}
            </Button3D>
          )}
          <button
            type="button"
            onClick={() => {
              playClick();
              setIsPlaying(false);
              buildLevel();
            }}
            className="min-h-[44px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1"
          >
            <RotateCcw className="w-4 h-4" /> Reiniciar
          </button>
        </div>
      </div>

      {/* Canvas + Tarjeta lateral de verdades */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_0.9fr] gap-5 items-start">
        <div className="space-y-3">
          <canvas
            ref={canvasRef}
            width={480}
            height={340}
            onPointerDown={(e) => {
              if (!isPlaying && !gameRef.current.finished) {
                handleStartGame();
              }
              if (!isPaused) movePaddleToClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (isPlaying && !isPaused) {
                if (e.pointerType === "mouse" || e.buttons > 0) {
                  movePaddleToClientX(e.clientX);
                }
              }
            }}
            className="w-full rounded-3xl border-2 border-indigo-200 shadow-md bg-slate-800 cursor-ew-resize"
            aria-label="Tablero arcade El Muro de los Mitos"
          />

          {/* Controles táctiles continuos accesibles para móvil y tableta */}
          <div className="grid grid-cols-2 gap-3 select-none">
            <button
              type="button"
              onPointerDown={() => {
                inputRef.current.left = true;
              }}
              onPointerUp={() => {
                inputRef.current.left = false;
              }}
              onPointerLeave={() => {
                inputRef.current.left = false;
              }}
              onPointerCancel={() => {
                inputRef.current.left = false;
              }}
              onClick={() => {
                const pw = getCurrentPaddleWidth(performance.now());
                gameRef.current.paddleX = Math.max(4, gameRef.current.paddleX - 36);
                gameRef.current.paddleX = Math.min(480 - pw - 4, gameRef.current.paddleX);
              }}
              className="min-h-[50px] rounded-2xl bg-slate-100 active:bg-blue-100 hover:bg-slate-200 text-slate-900 font-black text-xs inline-flex items-center justify-center gap-1 border-2 border-slate-300 select-none touch-manipulation"
              aria-label="Mover barra a la izquierda"
            >
              <ChevronLeft className="w-5 h-5" /> Izquierda (←)
            </button>
            <button
              type="button"
              onPointerDown={() => {
                inputRef.current.right = true;
              }}
              onPointerUp={() => {
                inputRef.current.right = false;
              }}
              onPointerLeave={() => {
                inputRef.current.right = false;
              }}
              onPointerCancel={() => {
                inputRef.current.right = false;
              }}
              onClick={() => {
                const pw = getCurrentPaddleWidth(performance.now());
                gameRef.current.paddleX = Math.min(480 - pw - 4, gameRef.current.paddleX + 36);
              }}
              className="min-h-[50px] rounded-2xl bg-slate-100 active:bg-blue-100 hover:bg-slate-200 text-slate-900 font-black text-xs inline-flex items-center justify-center gap-1 border-2 border-slate-300 select-none touch-manipulation"
              aria-label="Mover barra a la derecha"
            >
              Derecha (→) <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tarjeta lateral que revela verdades al romper mitos */}
        <aside
          aria-label="Mensajes positivos desbloqueados"
          className="rounded-3xl border-2 border-teal-200 bg-teal-50/50 p-4 space-y-3 max-h-[395px] overflow-y-auto"
        >
          <h3 className="font-black text-sm text-teal-950 flex items-center gap-1.5">
            💡 Verdades Desbloqueadas ({unlockedTruths.length}/{brickCount})
          </h3>
          {unlockedTruths.length === 0 ? (
            <p className="text-xs text-slate-600 leading-relaxed bg-white p-3.5 rounded-2xl border border-teal-100">
              Presiona <strong>Iniciar Arcade</strong> o toca el tablero y rompe el primer ladrillo para revelar por qué ese mito es falso.
            </p>
          ) : (
            <div className="space-y-2.5">
              {unlockedTruths.map((item, i) => (
                <div
                  key={i}
                  className="bg-white p-3 rounded-2xl border border-teal-200 shadow-2xs animate-scaleUp"
                >
                  <p className="text-[11px] font-black text-rose-600 line-through">
                    Mito: &ldquo;{item.myth}&rdquo;
                  </p>
                  <p className="text-xs font-semibold text-slate-800 mt-1 leading-relaxed">
                    ✓ {item.truth}
                  </p>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function MuroDeLosMitos({ onHome, onNextGame }: GameProps) {
  return (
    <GameShell
      gameId="muro"
      tutorialSteps={MURO_TUTORIAL}
      difficulties={[
        { id: "facil", label: "Nivel 1 · 6 Mitos", subtitle: "Velocidad tranquila y 1 golpe por bloque", emoji: "🌱" },
        { id: "normal", label: "Nivel 2 · 9 Mitos", subtitle: "Bloques resistentes y power-ups", emoji: "⚡" },
        { id: "reto", label: "Nivel 3 · Fortaleza 12 Mitos", subtitle: "Patrón escalonado y velocidad arcade", emoji: "🧱" },
      ]}
      onHome={onHome}
      onNextGame={onNextGame}
    >
      {({ difficulty, finishGame }) => (
        <MuroGameplay difficulty={difficulty} onComplete={finishGame} />
      )}
    </GameShell>
  );
}
