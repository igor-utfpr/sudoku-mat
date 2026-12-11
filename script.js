/**
 * 1. MODELOS DE CORES (BIJEÇÃO ENTRE CONJUNTO DE CORES {1..9} E SÍMBOLOS)
 */
const SYMBOL_MODELS = {
  numbers:  { 1: "1",  2: "2",   3: "3",   4: "4",  5: "5",  6: "6",  7: "7",  8: "8",  9: "9" },
  elements: { 1: "🔥", 2: "💧",  3: "🌿",  4: "⚡", 5: "❄️", 6: "🌍", 7: "🌪️", 8: "☀️", 9: "🌙" },
  cosmos:   { 1: "☀️", 2: "🌙",  3: "🌍",  4: "⭐", 5: "🚀", 6: "🌌", 7: "☄️", 8: "🛰️", 9: "🔭" },
  shapes:   { 1: "●",  2: "▲",   3: "■",   4: "◆",  5: "★",  6: "✚",  7: "⬟",  8: "⬡",  9: "✦" },
  roman:    { 1: "I",  2: "II",  3: "III", 4: "IV", 5: "V",  6: "VI", 7: "VII",8: "VIII",9: "IX" },
  greek:    { 1: "α",  2: "β",   3: "γ",   4: "δ",  5: "ε",  6: "ζ",  7: "η",  8: "θ",  9: "ι" }
};

// Paleta visual de 9 cores distintas para os nós no grafo SVG
const GRAPH_NODE_COLORS = {
  1: "#ef4444",
  2: "#3b82f6",
  3: "#10b981",
  4: "#f59e0b",
  5: "#06b6d4",
  6: "#8b5cf6",
  7: "#f97316",
  8: "#ec4899",
  9: "#6366f1"
};

/**
 * 2. MODELAGEM EXPLÍCITA DO GRAFO G = (V, E)
 * |V| = 81 vértices (índices 0 a 80), grau d(v) = 20 para todo v em V.
 */
const TOTAL_VERTICES = 81;
const ADJACENCY_LIST = Array.from({ length: TOTAL_VERTICES }, (_, v) => {
  const neighbors = new Set();
  const row = Math.floor(v / 9);
  const col = v % 9;
  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;

  for (let i = 0; i < 9; i++) {
    const rowNeighbor = row * 9 + i;
    if (rowNeighbor !== v) neighbors.add(rowNeighbor);

    const colNeighbor = i * 9 + col;
    if (colNeighbor !== v) neighbors.add(colNeighbor);
  }

  for (let r = boxRow; r < boxRow + 3; r++) {
    for (let c = boxCol; c < boxCol + 3; c++) {
      const boxNeighbor = r * 9 + c;
      if (boxNeighbor !== v) neighbors.add(boxNeighbor);
    }
  }

  return Array.from(neighbors);
});

// Estado do grafo
let vertexColors = Array(TOTAL_VERTICES).fill(0);
let fixedMask = Array(TOTAL_VERTICES).fill(false);
let solvedMask = Array(TOTAL_VERTICES).fill(false);
let selectedVertex = null;
let currentModel = "numbers";
let currentView = "grid";

// Estado da animação passo a passo
let animationController = { running: false, cancelled: false };
let activeAnimVertex = null;
let activeAnimState = null;

// Referências do DOM
const boardEl = document.getElementById("sudoku-board");
const graphViewEl = document.getElementById("graph-view");
const graphSvgEl = document.getElementById("graph-svg");
const graphInspectorEl = document.getElementById("graph-inspector");
const legendBarEl = document.getElementById("legend-bar");
const tabGridEl = document.getElementById("tab-grid");
const tabGraphEl = document.getElementById("tab-graph");
const keypadEl = document.getElementById("keypad");
const statusBarEl = document.getElementById("status-bar");
const modelSelectEl = document.getElementById("symbol-model");
const algoSelectEl = document.getElementById("solver-algo");
const clueInputEl = document.getElementById("clue-count");
const clueSliderEl = document.getElementById("clue-slider");
const checkBtnEl = document.getElementById("btn-check");
const newBtnEl = document.getElementById("btn-new");
const solveBtnEl = document.getElementById("btn-solve");
const animateBtnEl = document.getElementById("btn-animate");
const compareBtnEl = document.getElementById("btn-compare");
const comparePanelEl = document.getElementById("compare-panel");
const compareTbodyEl = document.getElementById("compare-tbody");
const animSpeedEl = document.getElementById("anim-speed");
const metricVerticesEl = document.getElementById("metric-vertices");
const metricUniquenessEl = document.getElementById("metric-uniqueness");
const metricTimeEl = document.getElementById("metric-time");
const metricAttemptsEl = document.getElementById("metric-attempts");

/**
 * 3. VALIDAÇÃO DE ADJACÊNCIA E CORES DISPONÍVEIS (OTIMIZADA COM BITMASK)
 */
function isColorValid(colors, vertex, color) {
  const neighbors = ADJACENCY_LIST[vertex];
  for (let i = 0; i < neighbors.length; i++) {
    if (colors[neighbors[i]] === color) return false;
  }
  return true;
}

function getAvailableColors(colors, vertex) {
  let usedMask = 0;
  const neighbors = ADJACENCY_LIST[vertex];
  for (let i = 0; i < neighbors.length; i++) {
    const c = colors[neighbors[i]];
    if (c !== 0) {
      usedMask |= (1 << c);
    }
  }
  const available = [];
  for (let c = 1; c <= 9; c++) {
    if ((usedMask & (1 << c)) === 0) {
      available.push(c);
    }
  }
  return available;
}

function findConflicts(colors, vertex, color) {
  const reasons = new Set();
  if (color === 0) return [];

  const r1 = Math.floor(vertex / 9);
  const c1 = vertex % 9;

  for (const neighbor of ADJACENCY_LIST[vertex]) {
    if (colors[neighbor] === color) {
      const r2 = Math.floor(neighbor / 9);
      const c2 = neighbor % 9;
      if (r1 === r2) reasons.add("mesma linha");
      if (c1 === c2) reasons.add("mesma coluna");
      if (Math.floor(r1 / 3) === Math.floor(r2 / 3) &&
          Math.floor(c1 / 3) === Math.floor(c2 / 3)) {
        reasons.add("mesma região 3×3");
      }
    }
  }
  return Array.from(reasons);
}

/**
 * 4. ESTRATÉGIAS DE SELEÇÃO DE VÉRTICES (MRV, DSATUR E SEQUENCIAL)
 */
function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function selectMRVVertex(colors) {
  let bestVertex = -1;
  let minRemaining = 10;

  for (let v = 0; v < TOTAL_VERTICES; v++) {
    if (colors[v] === 0) {
      let usedMask = 0;
      const neighbors = ADJACENCY_LIST[v];
      for (let i = 0; i < neighbors.length; i++) {
        const c = colors[neighbors[i]];
        if (c !== 0) usedMask |= (1 << c);
      }

      let remaining = 0;
      for (let c = 1; c <= 9; c++) {
        if ((usedMask & (1 << c)) === 0) remaining++;
      }

      if (remaining === 0) {
        return { deadEnd: true, vertex: v, candidates: [] };
      }

      if (remaining < minRemaining) {
        minRemaining = remaining;
        bestVertex = v;
        if (remaining === 1) break;
      }
    }
  }

  if (bestVertex === -1) {
    return { deadEnd: false, vertex: -1, candidates: null };
  }

  return {
    deadEnd: false,
    vertex: bestVertex,
    candidates: getAvailableColors(colors, bestVertex)
  };
}

function selectDSATURVertex(colors) {
  let bestVertex = -1;
  let maxSatDegree = -1;
  let maxUncoloredDegree = -1;

  for (let v = 0; v < TOTAL_VERTICES; v++) {
    if (colors[v] === 0) {
      let usedMask = 0;
      let satDegree = 0;
      let uncoloredNeighbors = 0;
      const neighbors = ADJACENCY_LIST[v];

      for (let i = 0; i < neighbors.length; i++) {
        const c = colors[neighbors[i]];
        if (c !== 0) {
          const bit = 1 << c;
          if ((usedMask & bit) === 0) {
            usedMask |= bit;
            satDegree++;
          }
        } else {
          uncoloredNeighbors++;
        }
      }

      if (satDegree === 9) {
        return { deadEnd: true, vertex: v, candidates: [] };
      }

      if (
        satDegree > maxSatDegree ||
        (satDegree === maxSatDegree && uncoloredNeighbors > maxUncoloredDegree)
      ) {
        maxSatDegree = satDegree;
        maxUncoloredDegree = uncoloredNeighbors;
        bestVertex = v;
      }
    }
  }

  if (bestVertex === -1) {
    return { deadEnd: false, vertex: -1, candidates: null };
  }

  const bestCandidates = getAvailableColors(colors, bestVertex);
  return { deadEnd: false, vertex: bestVertex, candidates: bestCandidates };
}

function selectSequentialVertex(colors) {
  for (let v = 0; v < TOTAL_VERTICES; v++) {
    if (colors[v] === 0) {
      const candidates = getAvailableColors(colors, v);
      if (candidates.length === 0) {
        return { deadEnd: true, vertex: v, candidates: [] };
      }
      return { deadEnd: false, vertex: v, candidates };
    }
  }
  return { deadEnd: false, vertex: -1, candidates: null };
}

function getSelectorFunction(algo) {
  if (algo === "dsatur") return selectDSATURVertex;
  if (algo === "sequential") return selectSequentialVertex;
  return selectMRVVertex;
}

function colorGraph(colors, algo = "mrv", randomize = false, stats = { attempts: 0, aborted: false }, maxAttempts = 250000) {
  if (stats.attempts >= maxAttempts) {
    stats.aborted = true;
    return false;
  }

  const selector = getSelectorFunction(algo);
  const { deadEnd, vertex, candidates } = selector(colors);
  if (deadEnd) return false;
  if (vertex === -1) return true;

  const orderedColors = randomize ? shuffleArray(candidates) : candidates;

  for (const color of orderedColors) {
    stats.attempts++;
    colors[vertex] = color;

    if (colorGraph(colors, algo, randomize, stats, maxAttempts)) {
      return true;
    }

    colors[vertex] = 0;
    if (stats.aborted) return false;
  }

  return false;
}

/**
 * 5. VERIFICAÇÃO DE UNICIDADE DA SOLUÇÃO
 */
function checkSolutionUniqueness(baseColors) {
  for (let v = 0; v < TOTAL_VERTICES; v++) {
    if (baseColors[v] !== 0 && !isColorValid(baseColors, v, baseColors[v])) {
      return "Inválida";
    }
  }

  const working = [...baseColors];
  let solutionsFound = 0;
  let attempts = 0;
  const MAX_UNIQUENESS_ATTEMPTS = 120000;

  function countSolutions(grid) {
    if (solutionsFound >= 2 || attempts >= MAX_UNIQUENESS_ATTEMPTS) return;

    const { deadEnd, vertex, candidates } = selectMRVVertex(grid);
    if (deadEnd) return;
    if (vertex === -1) {
      solutionsFound++;
      return;
    }

    for (const color of candidates) {
      attempts++;
      grid[vertex] = color;
      countSolutions(grid);
      grid[vertex] = 0;
      if (solutionsFound >= 2 || attempts >= MAX_UNIQUENESS_ATTEMPTS) return;
    }
  }

  countSolutions(working);

  if (solutionsFound === 0) return "Nenhuma";
  if (solutionsFound >= 2) return "Múltipla";
  return attempts >= MAX_UNIQUENESS_ATTEMPTS ? "Única*" : "Única";
}

/**
 * 6. COMPARAÇÃO ENTRE OS TRÊS ALGORITMOS (MÉDIA DE 30 EXECUÇÕES)
 */
function runAlgorithmBenchmark() {
  stopAnimation();
  const basePistas = vertexColors.map((c, v) => (fixedMask[v] ? c : 0));

  const algorithms = [
    { id: "mrv", name: "MRV" },
    { id: "dsatur", name: "DSATUR" },
    { id: "sequential", name: "Sequencial" }
  ];

  // Aquecimento JIT
  for (const algo of algorithms) {
    const warmGrid = [...basePistas];
    colorGraph(warmGrid, algo.id, false, { attempts: 0, aborted: false }, 50000);
  }

  compareTbodyEl.innerHTML = "";
  const MIN_WINDOW_MS = 30;
  const MAX_RUNS = 300;

  for (const algo of algorithms) {
    let solved = false;
    let lastStats = { attempts: 0, aborted: false };
    let runsExecuted = 0;

    const t0 = performance.now();
    while (runsExecuted < MAX_RUNS) {
      const testGrid = [...basePistas];
      const stats = { attempts: 0, aborted: false };
      solved = colorGraph(testGrid, algo.id, false, stats, 200000);
      lastStats = stats;
      runsExecuted++;
      if (stats.aborted || (performance.now() - t0 >= MIN_WINDOW_MS && runsExecuted >= 30)) {
        break;
      }
    }
    const totalElapsed = performance.now() - t0;
    const avgMs = (totalElapsed / runsExecuted).toFixed(3);

    const tr = document.createElement("tr");
    const statusText = solved
      ? "Resolvido"
      : lastStats.aborted
        ? "Limite (>200k)"
        : "Falhou";

    tr.innerHTML = `
      <td><strong>${algo.name}</strong></td>
      <td>${avgMs} ms</td>
      <td>${lastStats.attempts.toLocaleString("pt-BR")}</td>
      <td>${statusText}</td>
    `;
    compareTbodyEl.appendChild(tr);
  }

  comparePanelEl.classList.remove("hidden");
}

/**
 * 7. VISUALIZAÇÃO PASSO A PASSO DA COLORAÇÃO DO GRAFO
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function setControlsLocked(locked) {
  newBtnEl.disabled = locked;
  solveBtnEl.disabled = locked;
  checkBtnEl.disabled = locked;
  compareBtnEl.disabled = locked;
  clueInputEl.disabled = locked;
  clueSliderEl.disabled = locked;
  algoSelectEl.disabled = locked;
}

function stopAnimation(message = null) {
  if (!animationController.running) return;
  animationController.cancelled = true;
  animationController.running = false;
  activeAnimVertex = null;
  activeAnimState = null;
  animateBtnEl.classList.remove("running");
  animateBtnEl.textContent = "▶ Animar";
  setControlsLocked(false);
  renderActiveView();
  if (message) setStatus(message, "neutral");
}

async function colorGraphAnimated(colors, algo, stats, startTime) {
  if (animationController.cancelled) return false;

  const selector = getSelectorFunction(algo);
  const { deadEnd, vertex, candidates } = selector(colors);
  if (deadEnd) return false;
  if (vertex === -1) return true;

  for (const color of candidates) {
    if (animationController.cancelled) return false;

    stats.attempts++;
    colors[vertex] = color;
    vertexColors[vertex] = color;
    solvedMask[vertex] = true;
    activeAnimVertex = vertex;
    activeAnimState = "trying";

    metricAttemptsEl.textContent = stats.attempts.toLocaleString("pt-BR");
    metricTimeEl.textContent = `${(performance.now() - startTime).toFixed(0)} ms`;
    renderActiveView();

    await sleep(Number(animSpeedEl.value));
    if (animationController.cancelled) return false;

    if (await colorGraphAnimated(colors, algo, stats, startTime)) {
      return true;
    }

    if (animationController.cancelled) return false;

    activeAnimVertex = vertex;
    activeAnimState = "backtrack";
    renderActiveView();
    await sleep(Math.max(10, Math.floor(Number(animSpeedEl.value) * 0.7)));

    colors[vertex] = 0;
    vertexColors[vertex] = 0;
    solvedMask[vertex] = false;
  }

  return false;
}

async function startAnimatedColoring() {
  if (animationController.running) {
    stopAnimation("Animação interrompida.");
    return;
  }

  const isAlreadyComplete = vertexColors.every((val, v) => val !== 0 && isColorValid(vertexColors, v, val));
  if (isAlreadyComplete) {
    setStatus("O grafo já está completamente colorido.", "success");
    return;
  }

  resetCheckButton();

  let hasManualConflict = false;
  for (let v = 0; v < TOTAL_VERTICES; v++) {
    if (vertexColors[v] !== 0 && !isColorValid(vertexColors, v, vertexColors[v])) {
      hasManualConflict = true;
      break;
    }
  }

  if (hasManualConflict) {
    for (let v = 0; v < TOTAL_VERTICES; v++) {
      if (!fixedMask[v]) {
        vertexColors[v] = 0;
        solvedMask[v] = false;
      }
    }
  }

  const workingColors = [...vertexColors];
  const stats = { attempts: 0 };
  const selectedAlgo = algoSelectEl.value;

  animationController = { running: true, cancelled: false };
  selectedVertex = null;
  animateBtnEl.classList.add("running");
  animateBtnEl.textContent = "⏹ Parar";
  setControlsLocked(true);
  setStatus(`Animando (${selectedAlgo.toUpperCase()}) passo a passo...`, "neutral");

  const startTime = performance.now();
  const solved = await colorGraphAnimated(workingColors, selectedAlgo, stats, startTime);
  const totalMs = (performance.now() - startTime).toFixed(1);

  if (animationController.cancelled) return;

  animationController.running = false;
  activeAnimVertex = null;
  activeAnimState = null;
  animateBtnEl.classList.remove("running");
  animateBtnEl.textContent = "▶ Animar";
  setControlsLocked(false);
  renderActiveView();

  if (solved) {
    metricTimeEl.textContent = `${totalMs} ms`;
    metricAttemptsEl.textContent = stats.attempts.toLocaleString("pt-BR");
    setStatus(`Concluído (${selectedAlgo.toUpperCase()}) em ${totalMs} ms (${stats.attempts} tent.)!`, "success");
  } else {
    setStatus("Não foi possível colorir o grafo atual.", "error");
  }
}

/**
 * 8. GERAÇÃO E RESOLUÇÃO INSTANTÂNEA DO GRAFO
 */
function clampClueCount(val) {
  const num = Number(val);
  if (Number.isNaN(num)) return 35;
  return Math.min(81, Math.max(17, Math.floor(num)));
}

function generateNewGraph(requestedClues) {
  stopAnimation();
  resetCheckButton();
  comparePanelEl.classList.add("hidden");

  const clues = clampClueCount(requestedClues);
  clueInputEl.value = clues;
  clueSliderEl.value = clues;

  const fullColoring = Array(TOTAL_VERTICES).fill(0);
  colorGraph(fullColoring, "mrv", true);

  vertexColors = [...fullColoring];
  fixedMask = Array(TOTAL_VERTICES).fill(true);
  solvedMask = Array(TOTAL_VERTICES).fill(false);

  const indices = shuffleArray(Array.from({ length: TOTAL_VERTICES }, (_, i) => i));
  const emptyCount = TOTAL_VERTICES - clues;

  for (let i = 0; i < emptyCount; i++) {
    const v = indices[i];
    vertexColors[v] = 0;
    fixedMask[v] = false;
  }

  selectedVertex = null;
  metricVerticesEl.textContent = `${clues} / ${emptyCount}`;
  metricUniquenessEl.textContent = checkSolutionUniqueness(vertexColors);
  metricTimeEl.textContent = "—";
  metricAttemptsEl.textContent = "—";

  setStatus(`Grafo gerado: ${clues} pistas e ${emptyCount} vértices vazios.`, "neutral");
  renderActiveView();
}

function runGraphColoringSolver() {
  stopAnimation();
  resetCheckButton();

  let hasManualConflict = false;
  for (let v = 0; v < TOTAL_VERTICES; v++) {
    if (vertexColors[v] !== 0 && !isColorValid(vertexColors, v, vertexColors[v])) {
      hasManualConflict = true;
      break;
    }
  }

  const workingColors = vertexColors.map((color, v) => {
    if (fixedMask[v]) return color;
    return hasManualConflict ? 0 : color;
  });

  const selectedAlgo = algoSelectEl.value;
  const stats = { attempts: 0, aborted: false };
  const startTime = performance.now();
  const solved = colorGraph(workingColors, selectedAlgo, false, stats, 250000);
  const endTime = performance.now();

  const elapsedMs = (endTime - startTime).toFixed(2);

  if (solved) {
    for (let v = 0; v < TOTAL_VERTICES; v++) {
      if (!fixedMask[v]) {
        if (vertexColors[v] === 0 || hasManualConflict) {
          solvedMask[v] = true;
        }
        vertexColors[v] = workingColors[v];
      }
    }

    metricTimeEl.textContent = `${elapsedMs} ms`;
    metricAttemptsEl.textContent = stats.attempts.toLocaleString("pt-BR");
    renderActiveView();

    const extraNote = hasManualConflict ? " (erros ignorados)" : "";
    setStatus(`Colorido (${selectedAlgo.toUpperCase()}) em ${elapsedMs} ms • ${stats.attempts} tent.${extraNote}`, "success");
  } else if (stats.aborted) {
    setStatus(`${selectedAlgo.toUpperCase()} excedeu 250k tentativas. Use MRV ou DSATUR.`, "error");
  } else {
    setStatus("Sem coloração válida para a configuração atual.", "error");
  }
}

/**
 * 9. RENDERIZAÇÃO DA GRADE 9x9 E DO GRAFO SVG G=(V,E)
 */
function setStatus(message, type = "neutral") {
  statusBarEl.textContent = message;
  statusBarEl.className = "status-bar";
  if (type === "error") statusBarEl.classList.add("error");
  if (type === "success") statusBarEl.classList.add("success");
}

function resetCheckButton() {
  checkBtnEl.classList.remove("check-ok", "check-error", "check-complete");
  checkBtnEl.textContent = "Verificar";
}

function renderActiveView() {
  if (currentView === "grid") {
    renderBoard();
  } else {
    renderGraphSVG();
  }
}

function renderBoard() {
  boardEl.innerHTML = "";
  const map = SYMBOL_MODELS[currentModel];

  const conflictSet = new Set();
  for (let v = 0; v < TOTAL_VERTICES; v++) {
    const val = vertexColors[v];
    if (val !== 0 && !isColorValid(vertexColors, v, val)) {
      conflictSet.add(v);
    }
  }

  const focusVertex = animationController.running ? activeAnimVertex : selectedVertex;
  const neighborSet = focusVertex !== null ? new Set(ADJACENCY_LIST[focusVertex]) : new Set();

  for (let v = 0; v < TOTAL_VERTICES; v++) {
    const r = Math.floor(v / 9);
    const c = v % 9;

    const cell = document.createElement("div");
    cell.classList.add("cell");
    cell.dataset.row = r;
    cell.dataset.col = c;

    const val = vertexColors[v];
    cell.textContent = val !== 0 ? map[val] : "";

    if (fixedMask[v]) {
      cell.classList.add("fixed");
    } else if (val !== 0) {
      cell.classList.add(solvedMask[v] ? "solved-value" : "user-value");
    }

    if (activeAnimVertex === v) {
      cell.classList.add(activeAnimState === "backtrack" ? "anim-backtrack" : "anim-trying");
    } else if (selectedVertex === v) {
      cell.classList.add("selected");
    } else if (neighborSet.has(v)) {
      cell.classList.add("related");
    }

    if (conflictSet.has(v)) {
      cell.classList.add("conflict");
    }

    cell.addEventListener("click", () => {
      if (animationController.running) return;
      selectedVertex = v;
      renderActiveView();
    });

    boardEl.appendChild(cell);
  }
}

function renderGraphSVG() {
  const SVG_NS = "http://www.w3.org/2000/svg";
  graphSvgEl.innerHTML = "";
  const map = SYMBOL_MODELS[currentModel];
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";

  const focusVertex = animationController.running ? activeAnimVertex : selectedVertex;
  const neighborSet = focusVertex !== null ? new Set(ADJACENCY_LIST[focusVertex]) : new Set();

  // Fundo das 9 regiões 3x3
  const regionsGroup = document.createElementNS(SVG_NS, "g");
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const rect = document.createElementNS(SVG_NS, "rect");
      rect.setAttribute("x", bc * 150);
      rect.setAttribute("y", br * 150);
      rect.setAttribute("width", 150);
      rect.setAttribute("height", 150);
      rect.setAttribute("fill", (br + bc) % 2 === 0
        ? (isDark ? "#0f172a" : "#f8fafc")
        : (isDark ? "#1e293b" : "#eef2f6"));
      rect.setAttribute("stroke", isDark ? "#475569" : "#94a3b8");
      rect.setAttribute("stroke-width", "1.5");
      regionsGroup.appendChild(rect);
    }
  }
  graphSvgEl.appendChild(regionsGroup);

  // Arestas incidentes
  const edgesGroup = document.createElementNS(SVG_NS, "g");
  if (focusVertex !== null) {
    const r1 = Math.floor(focusVertex / 9);
    const c1 = focusVertex % 9;
    const x1 = 25 + c1 * 50;
    const y1 = 25 + r1 * 50;

    for (const nb of ADJACENCY_LIST[focusVertex]) {
      const r2 = Math.floor(nb / 9);
      const c2 = nb % 9;
      const x2 = 25 + c2 * 50;
      const y2 = 25 + r2 * 50;

      const isConflict = vertexColors[focusVertex] !== 0 && vertexColors[focusVertex] === vertexColors[nb];
      let strokeColor = "#8b5cf6";
      if (r1 === r2) strokeColor = "#3b82f6";
      else if (c1 === c2) strokeColor = "#14b8a6";
      if (isConflict) strokeColor = "#ef4444";

      const line = document.createElementNS(SVG_NS, "line");
      line.setAttribute("x1", x1);
      line.setAttribute("y1", y1);
      line.setAttribute("x2", x2);
      line.setAttribute("y2", y2);
      line.setAttribute("stroke", strokeColor);
      line.setAttribute("stroke-width", isConflict ? "3" : "1.8");
      line.setAttribute("stroke-opacity", isConflict ? "0.95" : "0.65");
      edgesGroup.appendChild(line);
    }
  }
  graphSvgEl.appendChild(edgesGroup);

  // Os 81 Vértices
  const nodesGroup = document.createElementNS(SVG_NS, "g");
  for (let v = 0; v < TOTAL_VERTICES; v++) {
    const r = Math.floor(v / 9);
    const c = v % 9;
    const cx = 25 + c * 50;
    const cy = 25 + r * 50;
    const val = vertexColors[v];

    const g = document.createElementNS(SVG_NS, "g");
    g.classList.add("svg-node");

    const circle = document.createElementNS(SVG_NS, "circle");
    circle.setAttribute("cx", cx);
    circle.setAttribute("cy", cy);
    circle.setAttribute("r", focusVertex === v ? 18 : 15);

    if (val !== 0) {
      circle.setAttribute("fill", GRAPH_NODE_COLORS[val]);
    } else {
      circle.setAttribute("fill", isDark ? "#334155" : "#ffffff");
      circle.setAttribute("stroke-dasharray", "3 2");
    }

    if (focusVertex === v) {
      circle.setAttribute("stroke", "#facc15");
      circle.setAttribute("stroke-width", "3");
    } else if (neighborSet.has(v)) {
      circle.setAttribute("stroke", isDark ? "#f8fafc" : "#1e293b");
      circle.setAttribute("stroke-width", "2");
    } else {
      circle.setAttribute("stroke", isDark ? "#64748b" : "#94a3b8");
      circle.setAttribute("stroke-width", fixedMask[v] ? "2" : "1");
    }

    const text = document.createElementNS(SVG_NS, "text");
    text.setAttribute("x", cx);
    text.setAttribute("y", cy + 4.5);
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("font-size", "13");
    text.setAttribute("font-weight", "700");
    text.setAttribute("fill", val !== 0 ? "#ffffff" : (isDark ? "#94a3b8" : "#64748b"));
    text.textContent = val !== 0 ? map[val] : "0";

    g.appendChild(circle);
    g.appendChild(text);

    g.addEventListener("click", () => {
      if (animationController.running) return;
      selectedVertex = v;
      renderGraphSVG();
    });

    nodesGroup.appendChild(g);
  }
  graphSvgEl.appendChild(nodesGroup);

  if (focusVertex !== null) {
    const r = Math.floor(focusVertex / 9) + 1;
    const c = (focusVertex % 9) + 1;
    const val = vertexColors[focusVertex];
    const freeColors = getAvailableColors(vertexColors, focusVertex).map(k => map[k]);
    const colorLabel = val !== 0 ? map[val] : "0";
    const freeText = freeColors.length > 0 ? `{${freeColors.join(",")}}` : "∅";
    graphInspectorEl.textContent = `v${focusVertex} (L${r},C${c}) • Cor: ${colorLabel} • Livres: ${freeText}`;
  } else {
    graphInspectorEl.textContent = "Toque em um vértice para ver suas 20 arestas.";
  }
}

function renderKeypad() {
  keypadEl.innerHTML = "";
  const map = SYMBOL_MODELS[currentModel];

  for (let color = 1; color <= 9; color++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "key-btn";
    btn.textContent = map[color];
    btn.addEventListener("click", () => handleInput(color));
    keypadEl.appendChild(btn);
  }

  const eraseBtn = document.createElement("button");
  eraseBtn.type = "button";
  eraseBtn.className = "key-btn erase";
  eraseBtn.textContent = "⌫";
  eraseBtn.title = "Apagar vértice";
  eraseBtn.setAttribute("aria-label", "Apagar vértice");
  eraseBtn.addEventListener("click", () => handleInput(0));
  keypadEl.appendChild(eraseBtn);

function handleInput(color) {
  if (animationController.running) return;
  resetCheckButton();

  if (selectedVertex === null) {
    setStatus("Selecione primeiro uma célula ou vértice.", "neutral");
    return;
  }

  if (fixedMask[selectedVertex]) {
    setStatus("Pista inicial pré-colorida não pode ser alterada.", "neutral");
    return;
  }

  vertexColors[selectedVertex] = color;
  solvedMask[selectedVertex] = false;
  renderActiveView();

  if (color === 0) {
    setStatus("Vértice limpo (0).", "neutral");
    return;
  }

  const reasons = findConflicts(vertexColors, selectedVertex, color);
  const symbolLabel = SYMBOL_MODELS[currentModel][color];

  if (reasons.length > 0) {
    setStatus(`Conflito: "${symbolLabel}" já existe na ${reasons.join(" e ")}.`, "error");
  } else {
    checkVictory();
  }
}

function checkVictory() {
  for (let v = 0; v < TOTAL_VERTICES; v++) {
    const val = vertexColors[v];
    if (val === 0 || !isColorValid(vertexColors, v, val)) {
      setStatus("Válido até aqui! Continue ou clique em Colorir.", "neutral");
      return false;
    }
  }
  setStatus("Coloração própria completa nos 81 vértices!", "success");
  return true;
}

// Alternância de abas (Grade vs Grafo)
tabGridEl.addEventListener("click", () => {
  currentView = "grid";
  tabGridEl.classList.add("active");
  tabGraphEl.classList.remove("active");
  boardEl.classList.remove("hidden");
  legendBarEl.classList.remove("hidden");
  graphViewEl.classList.add("hidden");
  renderBoard();
});

tabGraphEl.addEventListener("click", () => {
  currentView = "graph";
  tabGraphEl.classList.add("active");
  tabGridEl.classList.remove("active");
  boardEl.classList.add("hidden");
  legendBarEl.classList.add("hidden");
  graphViewEl.classList.remove("hidden");
  renderGraphSVG();
});

// Eventos dos controles
clueSliderEl.addEventListener("input", (e) => {
  clueInputEl.value = e.target.value;
});

clueInputEl.addEventListener("change", (e) => {
  clueSliderEl.value = clampClueCount(e.target.value);
  clueInputEl.value = clueSliderEl.value;
});

modelSelectEl.addEventListener("change", (e) => {
  currentModel = e.target.value;
  renderKeypad();
  renderActiveView();
});

newBtnEl.addEventListener("click", () => generateNewGraph(clueInputEl.value));
solveBtnEl.addEventListener("click", () => runGraphColoringSolver());
animateBtnEl.addEventListener("click", () => startAnimatedColoring());
compareBtnEl.addEventListener("click", () => runAlgorithmBenchmark());

document.getElementById("btn-close-compare").addEventListener("click", () => {
  comparePanelEl.classList.add("hidden");
});

comparePanelEl.addEventListener("click", (e) => {
  if (e.target === comparePanelEl) {
    comparePanelEl.classList.add("hidden");
  }
});

checkBtnEl.addEventListener("click", () => {
  let emptyCount = 0;
  let errorCount = 0;

  for (let v = 0; v < TOTAL_VERTICES; v++) {
    if (vertexColors[v] === 0) emptyCount++;
    else if (!isColorValid(vertexColors, v, vertexColors[v])) errorCount++;
  }

  resetCheckButton();
  metricUniquenessEl.textContent = checkSolutionUniqueness(vertexColors);

  if (errorCount > 0) {
    checkBtnEl.classList.add("check-error");
    checkBtnEl.textContent = `Erros (${errorCount})`;
    setStatus(`${errorCount} vértice(s) em conflito destacados em vermelho.`, "error");
  } else if (emptyCount > 0) {
    checkBtnEl.classList.add("check-ok");
    checkBtnEl.textContent = "Sem Erros";
    setStatus(`Válido até aqui! Faltam ${emptyCount} vértices.`, "neutral");
  } else {
    checkBtnEl.classList.add("check-complete");
    checkBtnEl.textContent = "Válido!";
    checkVictory();
  }
});

// Suporte a teclado físico
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !comparePanelEl.classList.contains("hidden")) {
    comparePanelEl.classList.add("hidden");
    return;
  }
  if (animationController.running || document.activeElement === clueInputEl) return;
  if (e.key >= "1" && e.key <= "9") {
    handleInput(Number(e.key));
  } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
    handleInput(0);
  }
});

/**
 * 10. CONTROLE DE TEMA (CLARO / ESCURO)
 */
const themeBtnEl = document.getElementById("btn-theme");

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeBtnEl.textContent = theme === "dark" ? "☀️ Claro" : "🌙 Escuro";
  localStorage.setItem("sudoku-theme", theme);
  if (currentView === "graph") renderGraphSVG();
}

themeBtnEl.addEventListener("click", () => {
  const currentTheme = document.documentElement.getAttribute("data-theme");
  applyTheme(currentTheme === "dark" ? "light" : "dark");
});

const savedTheme = localStorage.getItem("sudoku-theme");
const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
applyTheme(savedTheme || (prefersDark ? "dark" : "light"));

// Inicialização
renderKeypad();
generateNewGraph(35);
