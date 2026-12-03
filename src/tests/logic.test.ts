import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  TASKS_HIJOS,
  TASKS_PADRES,
  SURPRISE_EVENTS,
  evaluateBalance,
  filterTasksByDifficulty,
} from "@/content/game2-balanza";
import {
  DEFAULT_CARE_FAMILY,
  calculateCareEconomy,
  distributeCareEquitably,
  INEGI_CARE_GDP_PCT,
} from "@/content/game6-valor";
import { INITIAL_SALARY_SECTORS, calculateSalaryAudit } from "@/content/game7-salario";
import { createInitialStoryState, transitionStoryState } from "@/content/game8-circulo";
import {
  PROGRESS_STORAGE_KEY,
  clearProgressFromStorage,
  createDefaultProgress,
  loadProgressFromStorage,
  mergeGameProgress,
  sanitizeStoredPayload,
  saveProgressToStorage,
} from "@/utils/storage";
import {
  clampDisplayScore,
  evaluateBalanzaOutcome,
  evaluateCirculoOutcome,
  evaluateEscudoOutcome,
  evaluateMemoramaOutcome,
  evaluateMuroOutcome,
  evaluateSalarioOutcome,
  evaluateSemaforoOutcome,
  evaluateValorOutcome,
} from "@/utils/scoring";

describe("Lógica Juego 2 — La Balanza del Tiempo", () => {
  it("detecta desequilibrio inicial en las tareas de Hijos (hogar y descanso desparejos)", () => {
    const res = evaluateBalance(TASKS_HIJOS);
    expect(res.leftChoreHours).toBeGreaterThan(res.rightChoreHours);
    expect(res.isBalanced).toBe(false);
  });

  it("verifica que el modo Padres cuenta con tareas de empleo, cuidados y descanso para ambos", () => {
    expect(TASKS_PADRES.length).toBeGreaterThanOrEqual(12);
    const workTasks = TASKS_PADRES.filter((t) => t.category === "trabajo");
    expect(workTasks.length).toBe(2);
  });

  it("detecta que aunque las tareas de hogar estén parejas, si el descanso no lo está, no hay equilibrio", () => {
    const tasks = [
      { id: "t1", name: "Lavar platos", category: "hogar" as const, hours: 2, effortWeight: 2, assignedTo: "left" as const, icon: "🍽️", description: "" },
      { id: "t2", name: "Barrer", category: "hogar" as const, hours: 2, effortWeight: 2, assignedTo: "right" as const, icon: "🧹", description: "" },
      { id: "t3", name: "Descanso A", category: "descanso" as const, hours: 1, effortWeight: 0, assignedTo: "left" as const, icon: "🛋️", description: "" },
      { id: "t4", name: "Videojuegos B", category: "descanso" as const, hours: 6, effortWeight: 0, assignedTo: "right" as const, icon: "🎮", description: "" },
    ];
    const res = evaluateBalance(tasks);
    expect(res.isChoreBalanced).toBe(true);
    expect(res.isRestBalanced).toBe(false);
    expect(res.isBalanced).toBe(false);
  });

  it("valida equilibrio cuando TANTO labores domésticas COMO descanso están nivelados", () => {
    const tasks = [
      { id: "t1", name: "Lavar platos", category: "hogar" as const, hours: 2, effortWeight: 2, assignedTo: "left" as const, icon: "🍽️", description: "" },
      { id: "t2", name: "Barrer", category: "hogar" as const, hours: 2, effortWeight: 2, assignedTo: "right" as const, icon: "🧹", description: "" },
      { id: "t3", name: "Jugar y descansar A", category: "descanso" as const, hours: 3, effortWeight: 0, assignedTo: "left" as const, icon: "🎮", description: "" },
      { id: "t4", name: "Jugar y descansar B", category: "descanso" as const, hours: 3, effortWeight: 0, assignedTo: "right" as const, icon: "🎮", description: "" },
    ];
    const res = evaluateBalance(tasks);
    expect(res.isChoreBalanced).toBe(true);
    expect(res.isRestBalanced).toBe(true);
    expect(res.isBalanced).toBe(true);
  });

  it("oculta actividades de estudio/trabajo en nivel fácil y las incluye en niveles avanzados", () => {
    const easyHijos = filterTasksByDifficulty(TASKS_HIJOS, "facil");
    const normalHijos = filterTasksByDifficulty(TASKS_HIJOS, "normal");
    const easyPadres = filterTasksByDifficulty(TASKS_PADRES, "facil");
    const retoPadres = filterTasksByDifficulty(TASKS_PADRES, "reto");

    expect(easyHijos.some((t) => t.category === "estudio" || t.category === "trabajo")).toBe(false);
    expect(normalHijos.some((t) => t.category === "estudio")).toBe(true);
    expect(easyPadres.some((t) => t.category === "trabajo")).toBe(false);
    expect(retoPadres.some((t) => t.category === "trabajo")).toBe(true);
  });

  it("exige equilibrar estudio/empleo y carga total en dificultades avanzadas", () => {
    const initialAdv = evaluateBalance(TASKS_HIJOS, { includeResponsibilities: true });
    expect(initialAdv.isResponsibilityBalanced).toBe(false);
    expect(initialAdv.isBalanced).toBe(false);

    const unbalancedWork = [
      { id: "c1", name: "Cocina", category: "hogar" as const, hours: 2, effortWeight: 2, assignedTo: "left" as const, icon: "🍲", description: "" },
      { id: "c2", name: "Aseo", category: "hogar" as const, hours: 2, effortWeight: 2, assignedTo: "right" as const, icon: "🧹", description: "" },
      { id: "w1", name: "Empleo A", category: "trabajo" as const, hours: 4, effortWeight: 2, assignedTo: "left" as const, icon: "💼", description: "" },
      { id: "w2", name: "Empleo B", category: "trabajo" as const, hours: 4, effortWeight: 2, assignedTo: "left" as const, icon: "💼", description: "" },
      { id: "r1", name: "Descanso A", category: "descanso" as const, hours: 3, effortWeight: 0, assignedTo: "left" as const, icon: "☕", description: "" },
      { id: "r2", name: "Descanso B", category: "descanso" as const, hours: 3, effortWeight: 0, assignedTo: "right" as const, icon: "☕", description: "" },
    ];
    const workSkewed = evaluateBalance(unbalancedWork, { includeResponsibilities: true });
    expect(workSkewed.isChoreBalanced).toBe(true);
    expect(workSkewed.isRestBalanced).toBe(true);
    expect(workSkewed.isResponsibilityBalanced).toBe(false);
    expect(workSkewed.isTotalLoadBalanced).toBe(false);
    expect(workSkewed.isBalanced).toBe(false);

    const balancedAll = unbalancedWork.map((t) =>
      t.id === "w2" ? { ...t, assignedTo: "right" as const } : t
    );
    const fullEquilibrium = evaluateBalance(balancedAll, { includeResponsibilities: true });
    expect(fullEquilibrium.isResponsibilityBalanced).toBe(true);
    expect(fullEquilibrium.isTotalLoadBalanced).toBe(true);
    expect(fullEquilibrium.isBalanced).toBe(true);
  });
});

describe("Lógica Juego 6 — El Valor Invisible (Economía del Cuidado, Empleo y Estudio)", () => {
  it("calcula la doble jornada femenina inicial considerando empleo y labores domésticas", () => {
    const summary = calculateCareEconomy(DEFAULT_CARE_FAMILY, 90);
    expect(summary.totalCareHours).toBeGreaterThan(0);
    expect(summary.femaleCareSharePct).toBeGreaterThan(65);
    expect(summary.nationalGdpReferencePct).toBe(INEGI_CARE_GDP_PCT);
    expect(summary.isEquitable).toBe(false);
    expect(summary.monthlyTotalMxn).toBe(summary.monthlyFemaleMxn + summary.monthlyMaleMxn);
    expect(summary.femaleOccupiedHours).toBeGreaterThan(summary.maleOccupiedHours);
  });

  it("marca equidad cuando mujeres y hombres aportan horas equivalentes en el hogar", () => {
    const equalFamily = DEFAULT_CARE_FAMILY.slice(0, 2).map((m) => ({
      ...m,
      cocinaHours: 5,
      limpiezaHours: 5,
      cuidadosHours: 5,
    }));
    const summary = calculateCareEconomy(equalFamily, 100);
    expect(summary.femaleCareSharePct).toBe(50);
    expect(summary.maleCareSharePct).toBe(50);
    expect(summary.isEquitable).toBe(true);
  });

  it("reparte equitativamente los cuidados en familias de 3 y 5 integrantes alcanzando equilibrio real", () => {
    const family3 = distributeCareEquitably(DEFAULT_CARE_FAMILY.slice(0, 3));
    const summary3 = calculateCareEconomy(family3, 90);
    expect(summary3.isEquitable).toBe(true);

    const family5 = distributeCareEquitably(DEFAULT_CARE_FAMILY);
    const summary5 = calculateCareEconomy(family5, 90);
    expect(summary5.isEquitable).toBe(true);
  });
});

describe("Lógica Juego 7 — Brecha Salarial y Techo de Cristal", () => {
  it("detecta brecha salarial y pérdida acumulada en 10 años inicialmente", () => {
    const tech = INITIAL_SALARY_SECTORS[0];
    const audit = calculateSalaryAudit(tech);
    expect(audit.salaryDiff).toBe(tech.maleSalary - tech.femaleSalary);
    expect(audit.gapPct).toBeGreaterThan(20);
    expect(audit.cumulativeLoss10Years).toBe(audit.salaryDiff * 12 * 10);
    expect(audit.isFullyEquitable).toBe(false);
  });

  it("aprueba auditoría cuando salario y promociones directivas son equitativos", () => {
    const tech = {
      ...INITIAL_SALARY_SECTORS[0],
      femaleSalary: INITIAL_SALARY_SECTORS[0].maleSalary,
      femalePromotionRate: INITIAL_SALARY_SECTORS[0].malePromotionRate,
      productivityIndex: 92,
    };
    const audit = calculateSalaryAudit(tech);
    expect(audit.isSalaryEqual).toBe(true);
    expect(audit.isPromoEqual).toBe(true);
    expect(audit.isFullyEquitable).toBe(true);
  });
});

describe("Lógica Juego 8 — Máquina de Estados (Círculo de Confianza)", () => {
  it("avanza hacia final ejemplar aumentando el medidor de apoyo con decisiones protectoras", () => {
    let state = createInitialStoryState("digital");
    expect(state.currentNodeId).toBe("dig_start");
    expect(state.supportMeter).toBe(50);

    state = transitionStoryState(state, 0);
    expect(state.currentNodeId).toBe("dig_support");
    expect(state.supportMeter).toBe(75);

    state = transitionStoryState(state, 0);
    expect(state.currentNodeId).toBe("dig_safe");
    expect(state.supportMeter).toBe(100);
  });

  it("permite rectificar después de una decisión pasiva inicial", () => {
    let state = createInitialStoryState("noviazgo");
    state = transitionStoryState(state, 1);
    expect(state.currentNodeId).toBe("nov_normalize");
    expect(state.supportMeter).toBe(30);

    state = transitionStoryState(state, 0);
    expect(state.currentNodeId).toBe("nov_reflexive");
    expect(state.supportMeter).toBe(55);
  });
});

describe("Persistencia local segura (Privacy by Design)", () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, val: string) => {
        store.set(key, val);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    };
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, "window", {
      value: originalWindow,
      configurable: true,
    });
  });

  it("conserva la mejor calificación histórica de estrellas al rejugar un nivel", () => {
    let progress = createDefaultProgress();
    progress = mergeGameProgress(progress, "semaforo", 3, 1000);
    expect(progress.semaforo.stars).toBe(3);

    // Rejugar con menos estrellas no debe borrar las 3 ya conseguidas
    progress = mergeGameProgress(progress, "semaforo", 1, 2000);
    expect(progress.semaforo.stars).toBe(3);
  });

  it("sanitiza datos corruptos o de versiones previas sin fallar", () => {
    const sanitized = sanitizeStoredPayload({
      progress: { semaforo: { stars: 99 }, balanza: { stars: -2 } },
      selectedAgeGroup: "valor-invalido",
      badges: [{ id: "guardian", earnedAt: 12345 }, { id: 42 }],
    });
    expect(sanitized.progress.semaforo.stars).toBe(3);
    expect(sanitized.progress.balanza.stars).toBe(0);
    expect(sanitized.selectedAgeGroup).toBeNull();
    expect(sanitized.hasSeenIntro).toBe(true);
    expect(sanitized.badges).toEqual([{ id: "guardian", earnedAt: 12345 }]);
  });

  it("guarda, recupera y elimina progreso local en localStorage", () => {
    const payload = sanitizeStoredPayload({
      progress: mergeGameProgress(createDefaultProgress(), "memorama", 2, 5000),
      selectedAgeGroup: "infantil",
      hasSeenIntro: true,
      savedAt: 5000,
    });

    expect(saveProgressToStorage(payload)).toBe(true);
    const loaded = loadProgressFromStorage();
    expect(loaded.storageAvailable).toBe(true);
    expect(loaded.payload?.progress.memorama.stars).toBe(2);
    expect(loaded.payload?.selectedAgeGroup).toBe("infantil");

    expect(clearProgressFromStorage()).toBe(true);
    expect(globalThis.window.localStorage.getItem(PROGRESS_STORAGE_KEY)).toBeNull();
    expect(loadProgressFromStorage().payload).toBeNull();
  });
});

describe("Puntuación segura (score <= maxScore) y estrellas justas en los 8 juegos y 3 dificultades", () => {
  it("clampa cualquier puntaje excedente al máximo oficial en cada juego", () => {
    expect(clampDisplayScore(999, 300)).toBe(300);
    expect(clampDisplayScore(-20, 300)).toBe(0);

    // Juego 1: Semáforo en 3 niveles (margen infantil favorable y sin rebasar maxScore)
    for (const total of [6, 10, 12]) {
      const full = evaluateSemaforoOutcome(total, total, true);
      expect(full.score).toBeLessThanOrEqual(full.maxScore);
      expect(full.stars).toBe(3);

      const oneWrong = evaluateSemaforoOutcome(total - 2, total, true);
      expect(oneWrong.score).toBeLessThanOrEqual(oneWrong.maxScore);
      expect(oneWrong.stars).toBeGreaterThanOrEqual(2);
    }

    // Juego 2: Balanza con 2 eventos sorpresa en facil/normal/reto no rebasa maxScore
    for (const diff of ["facil", "normal", "reto"] as const) {
      const twoEvents = evaluateBalanzaOutcome(diff, true, 0, 2);
      expect(twoEvents.score).toBeLessThanOrEqual(twoEvents.maxScore);
      expect(twoEvents.stars).toBe(3);
    }

    // Juego 3: Memorama con combo alto en 3x2, 4x3 y 4x4 nunca rebasa maxScore
    for (const [diff, pairs] of [["facil", 3], ["normal", 6], ["reto", 8]] as const) {
      const highCombo = evaluateMemoramaOutcome(diff, 5000, pairs, pairs, pairs + 3, false);
      expect(highCombo.score).toBe(highCombo.maxScore);
      expect(highCombo.stars).toBe(3);
    }

    // Juego 4: Muro de los Mitos con racha máxima en 6, 9 y 12 bloques
    for (const bricks of [6, 9, 12]) {
      const won = evaluateMuroOutcome(true, bricks * 200, bricks, bricks, 3);
      expect(won.score).toBeLessThanOrEqual(won.maxScore);
      expect(won.stars).toBe(3);

      const lost = evaluateMuroOutcome(false, bricks * 190, bricks, bricks - 1, 0);
      expect(lost.score).toBeLessThanOrEqual(lost.maxScore);
    }

    // Juego 5: Escudo Emocional cuando la última emoción supera targetScore
    for (const target of [400, 650, 900]) {
      const overflow = evaluateEscudoOutcome(true, target + 75, target, 85);
      expect(overflow.score).toBe(target);
      expect(overflow.stars).toBe(3);
    }

    // Juego 6: Valor Invisible acota 100..300
    expect(evaluateValorOutcome(true, 50)).toEqual({ stars: 3, score: 300, maxScore: 300 });
    expect(evaluateValorOutcome(false, 60).score).toBeLessThanOrEqual(300);

    // Juego 7: Igual Salario auditando 4 sectores incluso en dificultad 1 o 2
    for (const req of [1, 2, 4]) {
      const maxed = evaluateSalarioOutcome(4, req, 2);
      expect(maxed.score).toBeLessThanOrEqual(maxed.maxScore);
      expect(maxed.stars).toBe(3);
    }

    // Juego 8: Círculo de Confianza acota 0..300 y otorga 3 estrellas desde >=75%
    const safe = evaluateCirculoOutcome(100);
    expect(safe.score).toBe(300);
    expect(safe.stars).toBe(3);
    expect(evaluateCirculoOutcome(120).score).toBe(300);
    expect(evaluateCirculoOutcome(75).stars).toBe(3);
  });

  it("permite resolver Balanza en modo reto con eventos sorpresa activos sin exceder maxScore", () => {
    const withBaby = [
      ...filterTasksByDifficulty(TASKS_PADRES, "reto"),
      ...SURPRISE_EVENTS[0].addedTasks.map((t) => ({ ...t })),
    ];
    // Redistribuye tareas de hogar/cuidado (9 + 3 vs 3.5 -> pasar p1+p3 = 4.5h => 7.5h vs 8.0h) y descanso (p13 -> left => 4h vs 3h)
    const rebalanced = withBaby.map((t) => {
      if (["p1", "p3"].includes(t.id)) {
        return { ...t, assignedTo: "right" as const };
      }
      if (t.id === "p13") {
        return { ...t, assignedTo: "left" as const };
      }
      return t;
    });
    const res = evaluateBalance(rebalanced, { includeResponsibilities: true });
    expect(res.isBalanced).toBe(true);
    const out = evaluateBalanzaOutcome("reto", res.isBalanced, 0, 1);
    expect(out.stars).toBe(3);
    expect(out.score).toBeLessThanOrEqual(out.maxScore);

    // Tambien verifica solucion completa de Hijos en modo reto con ambos eventos sorpresa
    const hijosWithEvents = [
      ...filterTasksByDifficulty(TASKS_HIJOS, "reto"),
      ...SURPRISE_EVENTS[0].addedTasks.map((t) => ({ ...t })),
      ...SURPRISE_EVENTS[1].addedTasks.map((t) => ({ ...t })),
    ];
    // Hijos base hogar: 4.5 vs 1.5 + baby(3) + flu(2.5) = 10h vs 1.5h -> pasar h1,h2,h5,ev-baby-1 = 5h -> 5h vs 6.5h (diff 1.5h)
    // Estudio: 4.5 vs 1.5 -> pasar h15(1.5h) -> 3h vs 3h; Descanso: pasar h13(2h) -> 5h vs 3.5h
    const hijosBalanced = hijosWithEvents.map((t) => {
      if (["h1", "h2", "h5", "ev-baby-1", "h15"].includes(t.id)) {
        return { ...t, assignedTo: "right" as const };
      }
      if (t.id === "h13") {
        return { ...t, assignedTo: "left" as const };
      }
      return t;
    });
    const resHijos = evaluateBalance(hijosBalanced, { includeResponsibilities: true });
    expect(resHijos.isBalanced).toBe(true);
    const outHijos = evaluateBalanzaOutcome("reto", resHijos.isBalanced, 0, 2);
    expect(outHijos.stars).toBe(3);
    expect(outHijos.score).toBeLessThanOrEqual(outHijos.maxScore);
  });

  it("permite completar todos los casos de Circulo de Confianza con 3 estrellas y puntaje valido", () => {
    for (const key of ["digital", "noviazgo", "escolar"] as const) {
      let state = createInitialStoryState(key);
      state = transitionStoryState(state, 0);
      state = transitionStoryState(state, 0);
      const out = evaluateCirculoOutcome(state.supportMeter);
      expect(out.stars).toBe(3);
      expect(out.score).toBeLessThanOrEqual(out.maxScore);
    }
  });
});
