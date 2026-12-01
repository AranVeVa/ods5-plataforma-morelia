import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  TASKS_HIJOS,
  TASKS_PADRES,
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
