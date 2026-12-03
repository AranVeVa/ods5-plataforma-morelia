/**
 * Utilidades puras de puntuación y cálculo de estrellas para los 8 minijuegos.
 * Garantiza que la puntuación mostrada nunca exceda el máximo oficial (`maxScore`),
 * conservando margen interno generoso adaptado a cada rango de edad.
 */

export type DifficultyLevel = "facil" | "normal" | "reto";

export interface ScoredOutcome {
  stars: 0 | 1 | 2 | 3;
  score: number;
  maxScore: number;
}

export function clampDisplayScore(rawScore: number, maxScore: number): number {
  if (maxScore <= 0) return 0;
  return Math.max(0, Math.min(maxScore, Math.round(rawScore)));
}

export function evaluateSemaforoOutcome(
  correctCount: number,
  missionsTotal: number,
  trustedAdultPicked: boolean
): ScoredOutcome {
  const maxScore = missionsTotal * 100 + 100;
  const rawScore = correctCount * 100 + (trustedAdultPicked ? 100 : 0);
  // Margen amigable para niñas y niños de 6 a 9 años
  const backendRatio = (rawScore + 50) / maxScore;
  const stars: 0 | 1 | 2 | 3 = backendRatio >= 0.72 ? 3 : backendRatio >= 0.45 ? 2 : 1;
  return { stars, score: clampDisplayScore(rawScore, maxScore), maxScore };
}

export function evaluateBalanzaOutcome(
  difficulty: DifficultyLevel,
  isBalanced: boolean,
  diffPenaltyHours: number,
  triggeredEventsCount: number
): ScoredOutcome {
  const maxScore = difficulty === "reto" ? 500 : 400;
  const penalty = Math.round(diffPenaltyHours * 15);
  const rawScore = Math.max(100, 300 + triggeredEventsCount * 100 - penalty);
  const stars: 0 | 1 | 2 | 3 =
    isBalanced && (difficulty !== "reto" || triggeredEventsCount >= 1)
      ? 3
      : isBalanced
      ? 2
      : 1;
  return { stars, score: clampDisplayScore(rawScore, maxScore), maxScore };
}

export function evaluateMemoramaOutcome(
  difficulty: DifficultyLevel,
  rawScore: number,
  matchedCount: number,
  targetPairs: number,
  moves: number,
  timedOut: boolean
): ScoredOutcome {
  const maxScore = targetPairs * 150;
  if (timedOut) {
    const stars: 0 | 1 | 2 | 3 = matchedCount >= Math.ceil(targetPairs / 2) ? 1 : 0;
    return { stars, score: clampDisplayScore(rawScore, maxScore), maxScore };
  }
  const threeStarMoveLimit = difficulty === "facil" ? targetPairs * 2 + 1 : targetPairs * 2 + 2;
  const twoStarMoveLimit = targetPairs * 3;
  const stars: 0 | 1 | 2 | 3 =
    moves <= threeStarMoveLimit ? 3 : moves <= twoStarMoveLimit ? 2 : 1;
  return { stars, score: clampDisplayScore(rawScore, maxScore), maxScore };
}

export function evaluateMuroOutcome(
  won: boolean,
  rawBrickScore: number,
  brickCount: number,
  brokenCount: number,
  lives: number
): ScoredOutcome {
  if (!won) {
    const maxScore = brickCount * 140;
    const stars: 0 | 1 | 2 | 3 = brokenCount >= Math.ceil(brickCount / 2) ? 1 : 0;
    return { stars, score: clampDisplayScore(rawBrickScore, maxScore), maxScore };
  }
  const maxScore = brickCount * 140 + 150;
  const rawTotal = rawBrickScore + lives * 50;
  const stars: 0 | 1 | 2 | 3 = lives >= 2 || rawTotal >= maxScore * 0.8 ? 3 : 2;
  return { stars, score: clampDisplayScore(rawTotal, maxScore), maxScore };
}

export function evaluateEscudoOutcome(
  won: boolean,
  rawScore: number,
  targetScore: number,
  wellness: number
): ScoredOutcome {
  const maxScore = targetScore;
  if (!won) {
    const stars: 0 | 1 | 2 | 3 = rawScore >= targetScore * 0.4 ? 1 : 0;
    return { stars, score: clampDisplayScore(rawScore, maxScore), maxScore };
  }
  const stars: 0 | 1 | 2 | 3 = wellness >= 60 ? 3 : wellness >= 35 ? 2 : 1;
  return { stars, score: clampDisplayScore(rawScore, maxScore), maxScore };
}

export function evaluateValorOutcome(
  isEquitable: boolean,
  femaleCareSharePct: number
): ScoredOutcome {
  const maxScore = 300;
  if (isEquitable) {
    return { stars: 3, score: 300, maxScore };
  }
  const deviation = Math.abs(femaleCareSharePct - 50);
  const rawScore = Math.max(100, Math.min(290, Math.round(300 - deviation * 4)));
  const stars: 0 | 1 | 2 | 3 = deviation <= 15 ? 2 : 1;
  return { stars, score: clampDisplayScore(rawScore, maxScore), maxScore };
}

export function evaluateSalarioOutcome(
  equitableSectors: number,
  requiredEquitableCount: number,
  appliedEventsCount: number
): ScoredOutcome {
  const maxScore = requiredEquitableCount * 100 + 100;
  const rawScore = equitableSectors * 100 + appliedEventsCount * 50;
  const stars: 0 | 1 | 2 | 3 =
    equitableSectors >= requiredEquitableCount
      ? 3
      : equitableSectors >= Math.max(1, Math.floor(requiredEquitableCount / 2)) ||
        (equitableSectors >= 1 && appliedEventsCount >= 1)
      ? 2
      : 1;
  return { stars, score: clampDisplayScore(rawScore, maxScore), maxScore };
}

export function evaluateCirculoOutcome(supportMeter: number): ScoredOutcome {
  const maxScore = 300;
  const clampedMeter = Math.max(0, Math.min(100, supportMeter));
  const rawScore = clampedMeter * 3;
  const stars: 0 | 1 | 2 | 3 = clampedMeter >= 75 ? 3 : clampedMeter >= 50 ? 2 : 1;
  return { stars, score: clampDisplayScore(rawScore, maxScore), maxScore };
}
