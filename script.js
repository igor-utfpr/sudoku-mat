/**
 * 1. MODELOS DE CORES (BIJEÇÃO ENTRE {1..9} E SÍMBOLOS ACADÊMICOS)
 */
const SYMBOL_MODELS = {
  numbers:         { 1: "1",  2: "2",   3: "3",   4: "4",  5: "5",  6: "6",  7: "7",   8: "8",   9: "9" },
  colors_notation: { 1: "C₁", 2: "C₂",  3: "C₃",  4: "C₄", 5: "C₅", 6: "C₆", 7: "C₇",  8: "C₈",  9: "C₉" },
  letters:         { 1: "A",  2: "B",   3: "C",   4: "D",  5: "E",  6: "F",  7: "G",   8: "H",   9: "I" },
  roman:           { 1: "I",  2: "II",  3: "III", 4: "IV", 5: "V",  6: "VI", 7: "VII", 8: "VIII",9: "IX" },
  greek:           { 1: "α",  2: "β",   3: "γ",   4: "δ",  5: "ε",  6: "ζ",  7: "η",   8: "θ",   9: "ι" },
  logic:           { 1: "∀",  2: "∃",   3: "∈",   4: "⊂",  5: "∪",  6: "∩",  7: "∧",   8: "∨",   9: "¬" }
};

const GRAPH_NODE_COLORS = {
  1: "#ef4444", // Cor 1 - Vermelho
  2: "#3b82f6", // Cor 2 - Azul
  3: "#22c55e", // Cor 3 - Verde
  4: "#a855f7", // Cor 4 - Roxo
  5: "#f59e0b", // Cor 5 - Âmbar
  6: "#06b6d4", // Cor 6 - Ciano
  7: "#f97316", // Cor 7 - Laranja
  8: "#ec4899", // Cor 8 - Rosa
  9: "#6366f1"  // Cor 9 - Índigo
};

/**
 * 2. GRAFO G = (V, E) COM |V| = 81 VÉRTICES E GRAU d(v) = 20
 */
const TOTAL_VERTICES = 81;
const ADJACENCY_LIST = Array.from({ length: TOTAL_VERTICES }, (_, v) => {
  const neighbors = new Set();
  const row = Math.floor(v / 9);
  const col = v % 9;
  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;

  for (let i = 0; i < 9; i++) {
    const rNb = row * 9 + i;
    if (rNb !== v) neighbors.add(rNb);

    const cNb = i * 9 + col;
    if (cNb !== v) neighbors.add(cNb);
  }

  for (let r = boxRow; r < boxRow + 3; r++) {
    for (let c = boxCol; c < boxCol + 3; c++) {
      const bNb = r * 9 + c;
      if (bNb !== v) neighbors.add(bNb);
    }
  }

  return Array.from(neighbors);
});

// Estado global
let vertexColors = Array(TOTAL_VERTICES).fill(0);
let fixedMask = Array(TOTAL_VERTICES).fill(false);
let solvedMask = Array(TOTAL_VERTICES).fill(false);
let selectedVertex = 0;
let currentModel = "numbers";
let graphDisplayMode = "local"; // "local" | "full"

let animationController = { running: false, cancelled: false };
let activeAnimVertex = null;
let activeAnimState = null;

// Referências DOM
const boardEl = document.getElementById("sudoku-board");
const keypadEl = document.getElementById("keypad");
const statusBarEl = document.getElementById("status-bar");
const graphSvgEl = document.getElementById("graph-svg");
const graphInspectorEl = document.getElementById("graph-inspector");
const colorsLegendListEl = document.getElementById("colors-legend-list");
const validityBoxEl = document.getElementById("graph-validity-box");
const validityTitleEl = document.getElementById("validity-title");
const validitySubEl = document.getElementById("validity-sub");

const clueInputEl = document.getElementById("clue-count");
const clueSliderEl = document.getElementById("clue-slider");
const algoSelectEl = document.getElementById("solver-algo");
const modelSelectEl = document.getElementById("symbol-model");
const animSpeedEl = document.getElementById("anim-speed");

const newBtnEl = document.getElementById("btn-new");
const solveBtnEl = document.getElementById("btn-solve");
const checkBtnEl = document.getElementById("btn-check");
const eraseBtnEl = document.getElementById("btn-erase");
const clearBtnEl = document.getElementById("btn-clear");
const animateBtnEl = document.getElementById("btn-animate");
const benchBtnEl = document.getElementById("btn-run-benchmark");
const compareTbodyEl = document.getElementById("compare-tbody");

const metricVerticesEl = document.getElementById("metric-vertices");
const metricUniquenessEl = document.getElementById("metric-uniqueness");
const metricTimeEl = document.getElementById("metric-time");
const metricAttemptsEl = document.getElementById("metric-attempts");

/**
 * 3. VALIDAÇÃO DE ADJACÊNCIA E CORES DISPONÍVEIS (BITMASK)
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
    if (c !== 0) usedMask |= (1 << c);
  }
  const available = [];
  for (let c = 1; c <= 9; c++) {
    if ((usedMask & (1 << c)) === 0) available.push(c);
  }
  return available;
}

function findConflicts(colors, vertex, color) {
  const reasons = new Set();
  if (color === 0) return [];
  const r1 = Math.floor(vertex / 9);
  const c1 = vertex % 9;

  for (const nb of ADJACENCY_LIST[vertex]) {
    if (colors[nb] === color) {
      const r2 = Math.floor(nb / 9);
      const c2 = nb % 9;
      if (r1 === r2) reasons.add("mesma linha");
      if (c1 === c2) reasons.add("mesma coluna");
      if (Math.floor(r1 / 3) === Math.floor(r2 / 3) && Math.floor(c1 / 3) === Math.floor(c2 / 3)) {
        reasons.add("mesma região 3×3");
      }
    }
  }
  return Array.from(reasons);
}

/**
 * 4. HEURÍSTICAS DE COLORAÇÃO (MRV, DSATUR E SEQUENCIAL)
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

      if (remaining === 0) return { deadEnd: true, vertex: v, candidates: [] };
      if (remaining < minRemaining) {
        minRemaining = remaining;
        bestVertex = v;
        if (remaining === 1) break;
      }
    }
  }

  if (bestVertex === -1) return { deadEnd: false, vertex: -1, candidates: null };
  return { deadEnd: false, vertex: bestVertex, candidates: getAvailableColors(colors, bestVertex) };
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

      if (satDegree === 9) return { deadEnd: true, vertex: v, candidates: [] };
      if (satDegree > maxSatDegree || (satDegree === maxSatDegree && uncoloredNeighbors > maxUncoloredDegree)) {
        maxSatDegree = satDegree;
        maxUncoloredDegree = uncoloredNeighbors;
        bestVertex = v;
      }
    }
  }

  if (bestVertex === -1) return { deadEnd: false, vertex: -1, candidates: null };
  return { deadEnd: false, vertex: bestVertex, candidates: getAvailableColors(colors, bestVertex) };
}

function selectSequentialVertex(colors) {
  for (let v = 0; v < TOTAL_VERTICES; v++) {
    if (colors[v] === 0) {
      const candidates = getAvailableColors(colors, v);
      if (candidates.length === 0) return { deadEnd: true, vertex: v, candidates: [] };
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
    if (colorGraph(colors, algo, randomize, stats, maxAttempts)) return true;
    colors[vertex] = 0;
    if (stats.aborted) return false;
  }
  return false;
}

/**
 * 5. UNICIDADE E BENCHMARK DE HEURÍSTICAS
 */
function checkSolutionUniqueness(baseColors) {
  for (let v = 0; v < TOTAL_VERTICES; v++) {
    if (baseColors[v] !== 0 && !isColorValid(baseColors, v, baseColors[v])) return "Inválida";
  }

  const working = [...baseColors];
  let solutionsFound = 0;
  let attempts = 0;
  const MAX_ATTEMPTS = 120000;

  function countSolutions(grid) {
    if (solutionsFound >= 2 || attempts >= MAX_ATTEMPTS) return;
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
      if (solutionsFound >= 2 || attempts >= MAX_ATTEMPTS) return;
    }
  }

  countSolutions(working);
  if (solutionsFound === 0) return "Nenhuma";
  if (solutionsFound >= 2) return "Múltipla";
  return attempts >= MAX_ATTEMPTS ? "Única*" : "Única";
}

function runAlgorithmBenchmark() {
  const basePistas = vertexColors.map((c, v) => (fixedMask[v] ? c : 0));
  const algorithms = [
    { id: "mrv", name: "MRV (Minimum Remaining Values)", desc: "Escolhe o vértice vazio com menor número de cores válidas disponíveis." },
    { id: "dsatur", name: "DSATUR (Degree of Saturation)", desc: "Prioriza o vértice com maior quantidade de cores distintas na vizinhança." },
    { id: "sequential", name: "Sequencial (Força Bruta)", desc: "Percorre os vértices em ordem fixa v0..v80 sem heurística de ordenação." }
  ];

  // Aquecimento JIT
  for (const algo of algorithms) {
    colorGraph([...basePistas], algo.id, false, { attempts: 0, aborted: false }, 50000);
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
      const stats = { attempts: 0, aborted: false };
      solved = colorGraph([...basePistas], algo.id, false, stats, 200000);
      lastStats = stats;
      runsExecuted++;
      if (stats.aborted || (performance.now() - t0 >= MIN_WINDOW_MS && runsExecuted >= 30)) break;
    }
    const avgMs = ((performance.now() - t0) / runsExecuted).toFixed(3);

    const tr = document.createElement("tr");
    const statusText = solved ? "Resolvido" : lastStats.aborted ? "Limite (>200k)" : "Falhou";
    tr.innerHTML = `
      <td><strong>${algo.name}</strong></td>
      <td>${algo.desc}</td>
      <td><strong>${avgMs} ms</strong></td>
      <td>${lastStats.attempts.toLocaleString("pt-BR")}</td>
      <td>${statusText}</td>
    `;
    compareTbodyEl.appendChild(tr);
  }
}

/**
 * 6. ANIMAÇÃO PASSO A PASSO
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function setControlsLocked(locked) {
  newBtnEl.disabled = locked;
  solveBtnEl.disabled = locked;
  checkBtnEl.disabled = locked;
  eraseBtnEl.disabled = locked;
  clearBtnEl.disabled = locked;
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
  animateBtnEl.textContent = "Animar Passo a Passo";
  setControlsLocked(false);
  renderAll();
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
    renderAll();

    await sleep(Number(animSpeedEl.value));
    if (animationController.cancelled) return false;

    if (await colorGraphAnimated(colors, algo, stats, startTime)) return true;
    if (animationController.cancelled) return false;

    activeAnimVertex = vertex;
    activeAnimState = "backtrack";
    renderAll();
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
  animateBtnEl.classList.add("running");
  animateBtnEl.textContent = "Parar Animação";
  setControlsLocked(true);
  setStatus(`Executando rastreamento (${selectedAlgo.toUpperCase()}) passo a passo...`, "neutral");

  const startTime = performance.now();
  const solved = await colorGraphAnimated(workingColors, selectedAlgo, stats, startTime);
  const totalMs = (performance.now() - startTime).toFixed(1);

  if (animationController.cancelled) return;

  animationController.running = false;
  activeAnimVertex = null;
  activeAnimState = null;
  animateBtnEl.classList.remove("running");
  animateBtnEl.textContent = "Animar Passo a Passo";
  setControlsLocked(false);
  renderAll();

  if (solved) {
    metricTimeEl.textContent = `${totalMs} ms`;
    metricAttemptsEl.textContent = stats.attempts.toLocaleString("pt-BR");
    setStatus(`Concluído (${selectedAlgo.toUpperCase()}) em ${totalMs} ms (${stats.attempts} tentativas).`, "success");
  } else {
    setStatus("Não foi possível colorir o grafo atual.", "error");
  }
}

/**
 * 7. GERAÇÃO E RESOLUÇÃO DO GRAFO
 */
function clampClueCount(val) {
  const num = Number(val);
  if (Number.isNaN(num)) return 35;
  return Math.min(81, Math.max(17, Math.floor(num)));
}

function generateNewGraph(requestedClues) {
  stopAnimation();
  resetCheckButton();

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

  selectedVertex = vertexColors.findIndex(c => c === 0);
  if (selectedVertex === -1) selectedVertex = 0;

  metricVerticesEl.textContent = `${clues} / ${emptyCount}`;
  metricUniquenessEl.textContent = checkSolutionUniqueness(vertexColors);
  metricTimeEl.textContent = "0.00 ms";
  metricAttemptsEl.textContent = "—";

  setStatus(`Grafo gerado: ${clues} pistas iniciais e ${emptyCount} vértices vazios (0).`, "neutral");
  renderAll();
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
  const elapsedMs = (performance.now() - startTime).toFixed(2);

  if (solved) {
    for (let v = 0; v < TOTAL_VERTICES; v++) {
      if (!fixedMask[v]) {
        if (vertexColors[v] === 0 || hasManualConflict) solvedMask[v] = true;
        vertexColors[v] = workingColors[v];
      }
    }

    metricTimeEl.textContent = `${elapsedMs} ms`;
    metricAttemptsEl.textContent = stats.attempts.toLocaleString("pt-BR");
    renderAll();

    setStatus(`Grafo colorido (${selectedAlgo.toUpperCase()}) em ${elapsedMs} ms (${stats.attempts} tentativas).`, "success");
  } else if (stats.aborted) {
    setStatus(`${selectedAlgo.toUpperCase()} atingiu o limite de 250k tentativas. Utilize MRV ou DSATUR.`, "error");
  } else {
    setStatus("Não foi possível colorir a configuração atual.", "error");
  }
}

/**
 * 8. RENDERIZAÇÃO DO TABULEIRO, GRAFO E LEGENDA DE CORES
 */
function setStatus(message, type = "neutral") {
  statusBarEl.textContent = message;
  statusBarEl.className = "status-bar";
  if (type === "error") statusBarEl.classList.add("error");
  if (type === "success") statusBarEl.classList.add("success");
}

function resetCheckButton() {
  checkBtnEl.classList.remove("check-error", "check-complete");
  checkBtnEl.textContent = "Verificar";
}

function renderAll() {
  renderBoard();
  renderGraphCard();
}

function renderBoard() {
  boardEl.innerHTML = "";
  const map = SYMBOL_MODELS[currentModel];

  const conflictSet = new Set();
  for (let v = 0; v < TOTAL_VERTICES; v++) {
    const val = vertexColors[v];
    if (val !== 0 && !isColorValid(vertexColors, v, val)) conflictSet.add(v);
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

    if (conflictSet.has(v)) cell.classList.add("conflict");

    cell.addEventListener("click", () => {
      if (animationController.running) return;
      selectedVertex = v;
      renderAll();
    });

    boardEl.appendChild(cell);
  }
}

function renderGraphCard() {
  const map = SYMBOL_MODELS[currentModel];

  // 1. Atualiza legenda "Classes de Cor"
  const usedColors = new Set(vertexColors.filter(c => c !== 0));
  colorsLegendListEl.innerHTML = "";

  for (let c = 1; c <= 9; c++) {
    const li = document.createElement("li");
    if (usedColors.has(c)) li.classList.add("used");
    const label = currentModel === "numbers" ? `Cor ${c}` : `Cor ${c} (${map[c]})`;
    li.innerHTML = `<span class="swatch" style="background:${GRAPH_NODE_COLORS[c]}"></span>${label}`;
    colorsLegendListEl.appendChild(li);
  }

  // 2. Atualiza caixa de validade do grafo
  let conflictCount = 0;
  for (let v = 0; v < TOTAL_VERTICES; v++) {
    if (vertexColors[v] !== 0 && !isColorValid(vertexColors, v, vertexColors[v])) conflictCount++;
  }

  if (conflictCount > 0) {
    validityBoxEl.className = "validity-badge invalid";
    validityBoxEl.querySelector(".validity-icon").textContent = "!";
    validityTitleEl.textContent = "Conflito de adjacência";
    validitySubEl.textContent = `${conflictCount} vértice(s) adjacente(s) iguais`;
  } else {
    validityBoxEl.className = "validity-badge valid";
    validityBoxEl.querySelector(".validity-icon").textContent = "OK";
    validityTitleEl.textContent = "Coloração válida";
    validitySubEl.textContent = `Classes usadas: ${usedColors.size} de 9`;
  }

  // 3. Renderiza o SVG
  if (graphDisplayMode === "local") {
    renderLocalSubgraphSVG();
  } else {
    renderFullGraphSVG();
  }
}

function renderLocalSubgraphSVG() {
  const SVG_NS = "http://www.w3.org/2000/svg";
  graphSvgEl.setAttribute("viewBox", "0 0 260 240");
  graphSvgEl.innerHTML = "";

  const map = SYMBOL_MODELS[currentModel];
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  const focusV = (animationController.running && activeAnimVertex !== null) ? activeAnimVertex : (selectedVertex ?? 0);

  const r1 = Math.floor(focusV / 9);
  const c1 = focusV % 9;
  const rowNbs = [];
  const colNbs = [];
  const boxNbs = [];

  for (const nb of ADJACENCY_LIST[focusV]) {
    const r2 = Math.floor(nb / 9);
    const c2 = nb % 9;
    if (r1 === r2 && rowNbs.length < 2) rowNbs.push(nb);
    else if (c1 === c2 && colNbs.length < 2) colNbs.push(nb);
    else if (r1 !== r2 && c1 !== c2 && boxNbs.length < 2) boxNbs.push(nb);
  }

  const ringVertices = [...rowNbs, ...colNbs, ...boxNbs].slice(0, 6);
  const cx = 130;
  const cy = 120;
  const radius = 82;

  const coords = ringVertices.map((v, idx) => {
    const angle = (-Math.PI / 2) + (idx * (2 * Math.PI / ringVertices.length));
    return {
      v,
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle)
    };
  });

  const edgeStroke = isDark ? "#64748b" : "#1e293b";
  for (let i = 0; i < coords.length; i++) {
    for (let j = i + 1; j < coords.length; j++) {
      if (ADJACENCY_LIST[coords[i].v].includes(coords[j].v)) {
        const l = document.createElementNS(SVG_NS, "line");
        l.setAttribute("x1", coords[i].x);
        l.setAttribute("y1", coords[i].y);
        l.setAttribute("x2", coords[j].x);
        l.setAttribute("y2", coords[j].y);
        l.setAttribute("stroke", edgeStroke);
        l.setAttribute("stroke-width", "1.6");
        l.setAttribute("stroke-opacity", "0.5");
        graphSvgEl.appendChild(l);
      }
    }
  }

  for (const pt of coords) {
    const isConflict = vertexColors[focusV] !== 0 && vertexColors[focusV] === vertexColors[pt.v];
    const l = document.createElementNS(SVG_NS, "line");
    l.setAttribute("x1", cx);
    l.setAttribute("y1", cy);
    l.setAttribute("x2", pt.x);
    l.setAttribute("y2", pt.y);
    l.setAttribute("stroke", isConflict ? "#ef4444" : edgeStroke);
    l.setAttribute("stroke-width", isConflict ? "2.8" : "1.8");
    graphSvgEl.appendChild(l);
  }

  for (const pt of coords) {
    drawGraphNode(SVG_NS, pt.v, pt.x, pt.y, 17, false, map, isDark);
  }

  drawGraphNode(SVG_NS, focusV, cx, cy, 20, true, map, isDark);

  const val = vertexColors[focusV];
  const colorLabel = val !== 0 ? map[val] : "0";
  graphInspectorEl.textContent = `v${focusV} (L${r1 + 1}, C${c1 + 1}) • Cor: ${colorLabel} • d(v) = 20`;
}

function drawGraphNode(SVG_NS, v, x, y, r, isCenter, map, isDark) {
  const val = vertexColors[v];
  const g = document.createElementNS(SVG_NS, "g");
  g.style.cursor = "pointer";

  const circle = document.createElementNS(SVG_NS, "circle");
  circle.setAttribute("cx", x);
  circle.setAttribute("cy", y);
  circle.setAttribute("r", r);
  circle.setAttribute("fill", val !== 0 ? GRAPH_NODE_COLORS[val] : (isDark ? "#334155" : "#e2e8f0"));
  circle.setAttribute("stroke", isCenter ? "#facc15" : (isDark ? "#f8fafc" : "#1e293b"));
  circle.setAttribute("stroke-width", isCenter ? "3" : "2");

  const text = document.createElementNS(SVG_NS, "text");
  text.setAttribute("x", x);
  text.setAttribute("y", y + 4.5);
  text.setAttribute("text-anchor", "middle");
  text.setAttribute("font-size", isCenter ? "13" : "12");
  text.setAttribute("font-weight", "800");
  text.setAttribute("fill", val !== 0 ? "#ffffff" : (isDark ? "#cbd5e1" : "#334155"));
  text.textContent = val !== 0 ? map[val] : "0";

  g.appendChild(circle);
  g.appendChild(text);

  g.addEventListener("click", () => {
    if (animationController.running) return;
    selectedVertex = v;
    renderAll();
  });

  graphSvgEl.appendChild(g);
}

function renderFullGraphSVG() {
  const SVG_NS = "http://www.w3.org/2000/svg";
  graphSvgEl.setAttribute("viewBox", "0 0 388 388");
  graphSvgEl.innerHTML = "";

  const map = SYMBOL_MODELS[currentModel];
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  const focusV = (animationController.running && activeAnimVertex !== null) ? activeAnimVertex : (selectedVertex ?? 0);

  const step = 43;
  const offset = 22;

  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const rect = document.createElementNS(SVG_NS, "rect");
      rect.setAttribute("x", 4 + bc * (step * 3));
      rect.setAttribute("y", 4 + br * (step * 3));
      rect.setAttribute("width", step * 3 - 4);
      rect.setAttribute("height", step * 3 - 4);
      rect.setAttribute("rx", "6");
      rect.setAttribute("fill", (br + bc) % 2 === 0
        ? (isDark ? "rgba(255,255,255,0.02)" : "rgba(15,23,42,0.02)")
        : "transparent");
      rect.setAttribute("stroke", isDark ? "rgba(148,163,184,0.18)" : "rgba(100,116,139,0.22)");
      rect.setAttribute("stroke-width", "1");
      graphSvgEl.appendChild(rect);
    }
  }

  const r1 = Math.floor(focusV / 9);
  const c1 = focusV % 9;
  const x1 = offset + c1 * step;
  const y1 = offset + r1 * step;

  for (const nb of ADJACENCY_LIST[focusV]) {
    const r2 = Math.floor(nb / 9);
    const c2 = nb % 9;
    const x2 = offset + c2 * step;
    const y2 = offset + r2 * step;
    const isConflict = vertexColors[focusV] !== 0 && vertexColors[focusV] === vertexColors[nb];

    const line = document.createElementNS(SVG_NS, "line");
    line.setAttribute("x1", x1);
    line.setAttribute("y1", y1);
    line.setAttribute("x2", x2);
    line.setAttribute("y2", y2);
    line.setAttribute("stroke", isConflict ? "#ef4444" : "#3b82f6");
    line.setAttribute("stroke-width", isConflict ? "2.6" : "1.5");
    line.setAttribute("stroke-opacity", "0.78");
    graphSvgEl.appendChild(line);
  }

  for (let v = 0; v < TOTAL_VERTICES; v++) {
    const r = Math.floor(v / 9);
    const c = v % 9;
    drawGraphNode(SVG_NS, v, offset + c * step, offset + r * step, v === focusV ? 15 : 12.5, v === focusV, map, isDark);
  }

  graphInspectorEl.textContent = `Grafo Completo: 81 vértices • 810 arestas • v${focusV} em foco`;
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
}

function handleInput(color) {
  if (animationController.running) return;
  resetCheckButton();

  if (selectedVertex === null) {
    setStatus("Selecione primeiro um vértice no tabuleiro.", "neutral");
    return;
  }

  if (fixedMask[selectedVertex]) {
    setStatus("Este vértice é uma pista inicial pré-colorida e não pode ser alterado.", "neutral");
    return;
  }

  vertexColors[selectedVertex] = color;
  solvedMask[selectedVertex] = false;
  renderAll();

  if (color === 0) {
    setStatus("Vértice limpo (estado 0).", "neutral");
    return;
  }

  const reasons = findConflicts(vertexColors, selectedVertex, color);
  const symbolLabel = SYMBOL_MODELS[currentModel][color];

  if (reasons.length > 0) {
    setStatus(`Adjacência violada: "${symbolLabel}" já ocorre na ${reasons.join(" e ")}.`, "error");
  } else {
    checkVictory();
  }
}

function checkVictory() {
  for (let v = 0; v < TOTAL_VERTICES; v++) {
    const val = vertexColors[v];
    if (val === 0 || !isColorValid(vertexColors, v, val)) {
      setStatus("Coloração parcial válida. Continue ou acione Colorir.", "neutral");
      return false;
    }
  }
  setStatus("9-Coloração própria válida concluída nos 81 vértices.", "success");
  return true;
}

/**
 * 9. NAVEGAÇÃO ENTRE PÁGINAS E EVENTOS
 */
const navItems = document.querySelectorAll(".nav-item");
const pageViews = {
  play: document.getElementById("page-play"),
  about: document.getElementById("page-about"),
  how: document.getElementById("page-how"),
  stats: document.getElementById("page-stats"),
  settings: document.getElementById("page-settings")
};

navItems.forEach(btn => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.page;
    navItems.forEach(item => item.classList.remove("active"));
    btn.classList.add("active");

    Object.entries(pageViews).forEach(([key, section]) => {
      section.classList.toggle("hidden", key !== target);
    });

    if (target === "stats") runAlgorithmBenchmark();
  });
});

document.getElementById("gmode-local").addEventListener("click", (e) => {
  graphDisplayMode = "local";
  e.target.classList.add("active");
  document.getElementById("gmode-full").classList.remove("active");
  renderGraphCard();
});

document.getElementById("gmode-full").addEventListener("click", (e) => {
  graphDisplayMode = "full";
  e.target.classList.add("active");
  document.getElementById("gmode-local").classList.remove("active");
  renderGraphCard();
});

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
  renderAll();
});

newBtnEl.addEventListener("click", () => generateNewGraph(clueInputEl.value));
solveBtnEl.addEventListener("click", () => runGraphColoringSolver());
animateBtnEl.addEventListener("click", () => startAnimatedColoring());
benchBtnEl.addEventListener("click", () => runAlgorithmBenchmark());

eraseBtnEl.addEventListener("click", () => handleInput(0));

clearBtnEl.addEventListener("click", () => {
  if (animationController.running) return;
  resetCheckButton();
  for (let v = 0; v < TOTAL_VERTICES; v++) {
    if (!fixedMask[v]) {
      vertexColors[v] = 0;
      solvedMask[v] = false;
    }
  }
  renderAll();
  setStatus("Todos os vértices preenchidos manualmente foram limpos.", "neutral");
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
    setStatus(`Há ${errorCount} vértice(s) em conflito destacados em vermelho.`, "error");
  } else if (emptyCount > 0) {
    checkBtnEl.textContent = "Sem Erros";
    setStatus(`Coloração parcial válida. Restam ${emptyCount} vértices vazios.`, "neutral");
  } else {
    checkBtnEl.classList.add("check-complete");
    checkBtnEl.textContent = "Válido";
    checkVictory();
  }
});

document.addEventListener("keydown", (e) => {
  if (animationController.running || document.activeElement === clueInputEl) return;
  if (e.key >= "1" && e.key <= "9") handleInput(Number(e.key));
  else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") handleInput(0);
});

/**
 * 10. TEMA CLARO / ESCURO
 */
const themeBtnEl = document.getElementById("btn-theme");
const themeSettingsBtnEl = document.getElementById("btn-theme-settings");

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeBtnEl.textContent = theme === "dark" ? "Tema Claro" : "Tema Escuro";
  localStorage.setItem("sudoku-theme-v3", theme);
  renderGraphCard();
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  applyTheme(current === "dark" ? "light" : "dark");
}

themeBtnEl.addEventListener("click", toggleTheme);
themeSettingsBtnEl.addEventListener("click", toggleTheme);

const savedTheme = localStorage.getItem("sudoku-theme-v3");
applyTheme(savedTheme || "light");

// Inicialização
renderKeypad();
generateNewGraph(35);
