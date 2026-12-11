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

// Estado da animação passo a passo
let animationController = { running: false, cancelled: false };
let activeAnimVertex = null;
let activeAnimState = null; // "trying" | "backtrack"

// Referências do DOM
const boardEl = document.getElementById("sudoku-board");
const keypadEl = document.getElementById("keypad");
const statusBarEl = document.getElementById("status-bar");
const modelSelectEl = document.getElementById("symbol-model");
const clueInputEl = document.getElementById("clue-count");
const clueSliderEl = document.getElementById("clue-slider");
const checkBtnEl = document.getElementById("btn-check");
const newBtnEl = document.getElementById("btn-new");
const solveBtnEl = document.getElementById("btn-solve");
const animateBtnEl = document.getElementById("btn-animate");
const animSpeedEl = document.getElementById("anim-speed");
const metricVerticesEl = document.getElementById("metric-vertices");
const metricTimeEl = document.getElementById("metric-time");
const metricAttemptsEl = document.getElementById("metric-attempts");

/**
 * 3. VALIDAÇÃO DE ADJACÊNCIA E CORES DISPONÍVEIS
 */
function isColorValid(colors, vertex, color) {
  for (const neighbor of ADJACENCY_LIST[vertex]) {
    if (colors[neighbor] === color) return false;
  }
  return true;
}

function getAvailableColors(colors, vertex) {
  const used = new Set();
  for (const neighbor of ADJACENCY_LIST[vertex]) {
    if (colors[neighbor] !== 0) {
      used.add(colors[neighbor]);
    }
  }
  const available = [];
  for (let c = 1; c <= 9; c++) {
    if (!used.has(c)) available.push(c);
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
 * 4. ALGORITMO DE COLORAÇÃO DE GRAFOS (BACKTRACKING COM HEURÍSTICA MRV)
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
  let bestCandidates = null;

  for (let v = 0; v < TOTAL_VERTICES; v++) {
    if (colors[v] === 0) {
      const candidates = getAvailableColors(colors, v);
      if (candidates.length === 0) {
        return { deadEnd: true, vertex: v, candidates: [] };
      }
      if (!bestCandidates || candidates.length < bestCandidates.length) {
        bestVertex = v;
        bestCandidates = candidates;
        if (candidates.length === 1) break;
      }
    }
  }

  return { deadEnd: false, vertex: bestVertex, candidates: bestCandidates };
}

function colorGraphMRV(colors, randomize = false, stats = { attempts: 0 }) {
  const { deadEnd, vertex, candidates } = selectMRVVertex(colors);
  if (deadEnd) return false;
  if (vertex === -1) return true;

  const orderedColors = randomize ? shuffleArray(candidates) : candidates;

  for (const color of orderedColors) {
    stats.attempts++;
    colors[vertex] = color;

    if (colorGraphMRV(colors, randomize, stats)) {
      return true;
    }

    colors[vertex] = 0;
  }

  return false;
}

/**
 * 5. VISUALIZAÇÃO PASSO A PASSO DA COLORAÇÃO DO GRAFO
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function setControlsLocked(locked) {
  newBtnEl.disabled = locked;
  solveBtnEl.disabled = locked;
  checkBtnEl.disabled = locked;
  clueInputEl.disabled = locked;
  clueSliderEl.disabled = locked;
}

function stopAnimation(message = null) {
  if (!animationController.running) return;
  animationController.cancelled = true;
  animationController.running = false;
  activeAnimVertex = null;
  activeAnimState = null;
  animateBtnEl.classList.remove("running");
  animateBtnEl.textContent = "▶ Animar Passo a Passo";
  setControlsLocked(false);
  renderBoard();
  if (message) setStatus(message, "neutral");
}

async function colorGraphMRVAnimated(colors, stats, startTime) {
  if (animationController.cancelled) return false;

  const { deadEnd, vertex, candidates } = selectMRVVertex(colors);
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
    renderBoard();

    await sleep(Number(animSpeedEl.value));
    if (animationController.cancelled) return false;

    if (await colorGraphMRVAnimated(colors, stats, startTime)) {
      return true;
    }

    if (animationController.cancelled) return false;

    // Visualiza o retrocesso (Backtrack)
    activeAnimVertex = vertex;
    activeAnimState = "backtrack";
    renderBoard();
    await sleep(Math.max(10, Math.floor(Number(animSpeedEl.value) * 0.7)));

    colors[vertex] = 0;
    vertexColors[vertex] = 0;
    solvedMask[vertex] = false;
  }

  return false;
}

async function startAnimatedColoring() {
  if (animationController.running) {
    stopAnimation("Animação interrompida pelo usuário.");
    return;
  }

  // Verifica se já está completo e válido
  const isAlreadyComplete = vertexColors.every((val, v) => val !== 0 && isColorValid(vertexColors, v, val));
  if (isAlreadyComplete) {
    setStatus("O grafo já está completamente colorido.", "success");
    return;
  }

  resetCheckButton();

  // Reseta entradas manuais se houver conflito prévio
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

  animationController = { running: true, cancelled: false };
  selectedVertex = null;
  animateBtnEl.classList.add("running");
  animateBtnEl.textContent = "⏹ Parar Animação";
  setControlsLocked(true);
  setStatus("Executando coloração MRV passo a passo...", "neutral");

  const startTime = performance.now();
  const solved = await colorGraphMRVAnimated(workingColors, stats, startTime);
  const totalMs = (performance.now() - startTime).toFixed(1);

  if (animationController.cancelled) return;

  animationController.running = false;
  activeAnimVertex = null;
  activeAnimState = null;
  animateBtnEl.classList.remove("running");
  animateBtnEl.textContent = "▶ Animar Passo a Passo";
  setControlsLocked(false);
  renderBoard();

  if (solved) {
    metricTimeEl.textContent = `${totalMs} ms`;
    metricAttemptsEl.textContent = stats.attempts.toLocaleString("pt-BR");
    setStatus(`Animação concluída em ${totalMs} ms com ${stats.attempts} tentativas!`, "success");
  } else {
    setStatus("Não foi possível colorir o grafo a partir do estado atual.", "error");
  }
}

/**
 * 6. GERAÇÃO DO TABULEIRO COM K PISTAS (17 <= K <= 81)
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
  colorGraphMRV(fullColoring, true);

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
  metricVerticesEl.textContent = `${clues} pistas / ${emptyCount} vazios`;
  metricTimeEl.textContent = "—";
  metricAttemptsEl.textContent = "—";

  setStatus(`Grafo gerado com ${clues} pistas iniciais e ${emptyCount} vértices vazios (0).`, "neutral");
  renderBoard();
}

/**
 * 7. EXECUÇÃO INSTANTÂNEA DO ALGORITMO E MEDIÇÃO DE DESEMPENHO
 */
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

  const stats = { attempts: 0 };
  const startTime = performance.now();
  const solved = colorGraphMRV(workingColors, false, stats);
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
    renderBoard();

    const extraNote = hasManualConflict ? " (conflitos manuais anteriores foram ignorados)" : "";
    setStatus(`Grafo colorido com sucesso em ${elapsedMs} ms (${stats.attempts} tentativas)${extraNote}.`, "success");
  } else {
    setStatus("Não foi possível encontrar uma coloração válida para a configuração manual atual.", "error");
  }
}

/**
 * 8. RENDERIZAÇÃO E INTERAÇÃO
 */
function setStatus(message, type = "neutral") {
  statusBarEl.textContent = message;
  statusBarEl.className = "status-bar";
  if (type === "error") statusBarEl.classList.add("error");
  if (type === "success") statusBarEl.classList.add("success");
}

function resetCheckButton() {
  checkBtnEl.classList.remove("check-ok", "check-error", "check-complete");
  checkBtnEl.textContent = "Verificar Regras";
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
      renderBoard();
    });

    boardEl.appendChild(cell);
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
  eraseBtn.textContent = "Apagar";
  eraseBtn.addEventListener("click", () => handleInput(0));
  keypadEl.appendChild(eraseBtn);
}

function handleInput(color) {
  if (animationController.running) return;
  resetCheckButton();

  if (selectedVertex === null) {
    setStatus("Clique primeiro em um vértice (célula) do tabuleiro.", "neutral");
    return;
  }

  if (fixedMask[selectedVertex]) {
    setStatus("Este vértice é uma pista inicial pré-colorida e não pode ser alterado.", "neutral");
    return;
  }

  vertexColors[selectedVertex] = color;
  solvedMask[selectedVertex] = false;
  renderBoard();

  if (color === 0) {
    setStatus("Vértice limpo (valor 0).", "neutral");
    return;
  }

  const reasons = findConflicts(vertexColors, selectedVertex, color);
  const symbolLabel = SYMBOL_MODELS[currentModel][color];

  if (reasons.length > 0) {
    setStatus(`Adjacência violada: "${symbolLabel}" já existe na ${reasons.join(" e ")}.`, "error");
  } else {
    checkVictory();
  }
}

function checkVictory() {
  for (let v = 0; v < TOTAL_VERTICES; v++) {
    const val = vertexColors[v];
    if (val === 0 || !isColorValid(vertexColors, v, val)) {
      setStatus("Coloração parcial válida! Continue preenchendo ou clique em Colorir Grafo.", "neutral");
      return false;
    }
  }
  setStatus("Coloração própria completa! Todos os 81 vértices respeitam as adjacências.", "success");
  return true;
}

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
  renderBoard();
});

newBtnEl.addEventListener("click", () => generateNewGraph(clueInputEl.value));
solveBtnEl.addEventListener("click", () => runGraphColoringSolver());
animateBtnEl.addEventListener("click", () => startAnimatedColoring());

checkBtnEl.addEventListener("click", () => {
  let emptyCount = 0;
  let errorCount = 0;

  for (let v = 0; v < TOTAL_VERTICES; v++) {
    if (vertexColors[v] === 0) emptyCount++;
    else if (!isColorValid(vertexColors, v, vertexColors[v])) errorCount++;
  }

  resetCheckButton();

  if (errorCount > 0) {
    checkBtnEl.classList.add("check-error");
    checkBtnEl.textContent = `Com Erros (${errorCount})`;
    setStatus(`Há ${errorCount} vértice(s) em conflito de adjacência destacados em vermelho.`, "error");
  } else if (emptyCount > 0) {
    checkBtnEl.classList.add("check-ok");
    checkBtnEl.textContent = "Sem Erros";
    setStatus(`Coloração parcial válida! Faltam ${emptyCount} vértices.`, "neutral");
  } else {
    checkBtnEl.classList.add("check-complete");
    checkBtnEl.textContent = "Grafo Válido!";
    checkVictory();
  }
});

// Suporte a teclado físico
document.addEventListener("keydown", (e) => {
  if (animationController.running || document.activeElement === clueInputEl) return;
  if (e.key >= "1" && e.key <= "9") {
    handleInput(Number(e.key));
  } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
    handleInput(0);
  }
});

/**
 * 9. CONTROLE DE TEMA (CLARO / ESCURO)
 */
const themeBtnEl = document.getElementById("btn-theme");

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeBtnEl.textContent = theme === "dark" ? "☀️ Claro" : "🌙 Escuro";
  localStorage.setItem("sudoku-theme", theme);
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
