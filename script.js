/**
 * 1. MODELOS DE RESPOSTA (BIJEÇÃO ENTRE INTEIROS 1..9 E SÍMBOLOS)
 * O motor matemático opera sempre sobre inteiros de 1 a 9 (0 = vazio).
 * Para criar o tema final do projeto, basta adicionar ou editar um objeto aqui.
 */
const SYMBOL_MODELS = {
  numbers:  { 1: "1",  2: "2",   3: "3",   4: "4",  5: "5",  6: "6",  7: "7",  8: "8",  9: "9" },
  roman:    { 1: "I",  2: "II",  3: "III", 4: "IV", 5: "V",  6: "VI", 7: "VII",8: "VIII",9: "IX" },
  greek:    { 1: "α",  2: "β",   3: "γ",   4: "δ",  5: "ε",  6: "ζ",  7: "η",  8: "θ",  9: "ι" },
  elements: { 1: "🔥", 2: "💧",  3: "🌿",  4: "⚡", 5: "❄️", 6: "🌍", 7: "🌪️", 8: "☀️", 9: "🌙" }
};

// Estado global da aplicação
let board = [];          // Matriz 9x9 atual do jogador
let solution = [];       // Matriz 9x9 completa válida (gabarito)
let fixedMask = [];      // Matriz 9x9 booleana (true = pista inicial bloqueada)
let selectedCell = null; // { row, col }
let currentModel = "numbers";

// Referências do DOM
const boardEl = document.getElementById("sudoku-board");
const keypadEl = document.getElementById("keypad");
const statusBarEl = document.getElementById("status-bar");
const modelSelectEl = document.getElementById("symbol-model");
const difficultySelectEl = document.getElementById("difficulty");

/**
 * 2. REGRAS DO SUDOKU (RESTRIÇÕES DE LINHA, COLUNA E DIVISÃO 3x3)
 * Verifica se colocar `num` em (row, col) respeita as três restrições.
 */
function isValidPlacement(grid, row, col, num) {
  // Regra 1: Sem repetição na mesma linha
  for (let c = 0; c < 9; c++) {
    if (c !== col && grid[row][c] === num) return false;
  }

  // Regra 2: Sem repetição na mesma coluna
  for (let r = 0; r < 9; r++) {
    if (r !== row && grid[r][col] === num) return false;
  }

  // Regra 3: Sem repetição na mesma divisão (bloco 3x3)
  const boxStartRow = Math.floor(row / 3) * 3;
  const boxStartCol = Math.floor(col / 3) * 3;

  for (let r = boxStartRow; r < boxStartRow + 3; r++) {
    for (let c = boxStartCol; c < boxStartCol + 3; c++) {
      if ((r !== row || c !== col) && grid[r][c] === num) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Retorna a lista exata de coordenadas conflitantes e os tipos de violação
 * para dar feedback visual e textual ao jogador.
 */
function findConflicts(grid, row, col, num) {
  const conflicts = [];
  const reasons = new Set();

  if (num === 0) return { conflicts, reasons: [] };

  // Checa linha
  for (let c = 0; c < 9; c++) {
    if (c !== col && grid[row][c] === num) {
      conflicts.push({ row, col: c });
      reasons.add("mesma linha");
    }
  }

  // Checa coluna
  for (let r = 0; r < 9; r++) {
    if (r !== row && grid[r][col] === num) {
      conflicts.push({ row: r, col });
      reasons.add("mesma coluna");
    }
  }

  // Checa divisão 3x3
  const boxStartRow = Math.floor(row / 3) * 3;
  const boxStartCol = Math.floor(col / 3) * 3;
  for (let r = boxStartRow; r < boxStartRow + 3; r++) {
    for (let c = boxStartCol; c < boxStartCol + 3; c++) {
      if ((r !== row || c !== col) && grid[r][c] === num) {
        conflicts.push({ row: r, col: c });
        reasons.add("mesma divisão 3×3");
      }
    }
  }

  return { conflicts, reasons: Array.from(reasons) };
}

/**
 * 3. GERADOR E SOLUCIONADOR VIA BACKTRACKING
 */
function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function solveBacktracking(grid) {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (grid[row][col] === 0) {
        const candidates = shuffleArray([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const num of candidates) {
          if (isValidPlacement(grid, row, col, num)) {
            grid[row][col] = num;
            if (solveBacktracking(grid)) return true;
            grid[row][col] = 0; // Backtrack (desfaz escolha)
          }
        }
        return false; // Sem saída válida neste ramo
      }
    }
  }
  return true; // Tabuleiro completo
}

function generateNewGame(emptyCellsCount) {
  // Inicializa matriz 9x9 zerada
  const fullGrid = Array.from({ length: 9 }, () => Array(9).fill(0));

  // Preenche uma solução válida completa
  solveBacktracking(fullGrid);
  solution = fullGrid.map(row => [...row]);

  // Copia e remove `emptyCellsCount` células aleatoriamente
  board = fullGrid.map(row => [...row]);
  fixedMask = Array.from({ length: 9 }, () => Array(9).fill(true));

  let removed = 0;
  while (removed < emptyCellsCount) {
    const r = Math.floor(Math.random() * 9);
    const c = Math.floor(Math.random() * 9);
    if (board[r][c] !== 0) {
      board[r][c] = 0;
      fixedMask[r][c] = false;
      removed++;
    }
  }

  selectedCell = null;
  setStatus("Novo tabuleiro gerado. Selecione uma célula para preencher.", "neutral");
  renderBoard();
}

/**
 * 4. RENDERIZAÇÃO E INTERAÇÃO
 */
function setStatus(message, type = "neutral") {
  statusBarEl.textContent = message;
  statusBarEl.className = "status-bar";
  if (type === "error") statusBarEl.classList.add("error");
  if (type === "success") statusBarEl.classList.add("success");
}

function isSameDivision(r1, c1, r2, c2) {
  return Math.floor(r1 / 3) === Math.floor(r2 / 3) &&
         Math.floor(c1 / 3) === Math.floor(c2 / 3);
}

function renderBoard() {
  boardEl.innerHTML = "";
  const map = SYMBOL_MODELS[currentModel];

  // Mapeia todos os conflitos ativos no tabuleiro
  const conflictSet = new Set();
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = board[r][c];
      if (val !== 0 && !isValidPlacement(board, r, c, val)) {
        conflictSet.add(`${r},${c}`);
      }
    }
  }

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const cell = document.createElement("div");
      cell.classList.add("cell");
      cell.dataset.row = r;
      cell.dataset.col = c;

      const val = board[r][c];
      cell.textContent = val !== 0 ? map[val] : "";

      if (fixedMask[r][c]) {
        cell.classList.add("fixed");
      } else if (val !== 0) {
        cell.classList.add("user-value");
      }

      // Destaque da célula selecionada e seus 20 vizinhos (linha, coluna, bloco 3x3)
      if (selectedCell) {
        const { row: sr, col: sc } = selectedCell;
        if (sr === r && sc === c) {
          cell.classList.add("selected");
        } else if (sr === r || sc === c || isSameDivision(sr, sc, r, c)) {
          cell.classList.add("related");
        }
      }

      if (conflictSet.has(`${r},${c}`)) {
        cell.classList.add("conflict");
      }

      cell.addEventListener("click", () => {
        selectedCell = { row: r, col: c };
        renderBoard();
      });

      boardEl.appendChild(cell);
    }
  }
}

function renderKeypad() {
  keypadEl.innerHTML = "";
  const map = SYMBOL_MODELS[currentModel];

  for (let num = 1; num <= 9; num++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "key-btn";
    btn.textContent = map[num];
    btn.addEventListener("click", () => handleInput(num));
    keypadEl.appendChild(btn);
  }

  const eraseBtn = document.createElement("button");
  eraseBtn.type = "button";
  eraseBtn.className = "key-btn erase";
  eraseBtn.textContent = "Apagar";
  eraseBtn.addEventListener("click", () => handleInput(0));
  keypadEl.appendChild(eraseBtn);
}

function handleInput(num) {
  if (!selectedCell) {
    setStatus("Clique primeiro em uma célula do tabuleiro.", "neutral");
    return;
  }

  const { row, col } = selectedCell;
  if (fixedMask[row][col]) {
    setStatus("Esta célula faz parte do desafio inicial e não pode ser alterada.", "neutral");
    return;
  }

  board[row][col] = num;
  renderBoard();

  if (num === 0) {
    setStatus("Célula limpa.", "neutral");
    return;
  }

  const { reasons } = findConflicts(board, row, col, num);
  const symbolLabel = SYMBOL_MODELS[currentModel][num];

  if (reasons.length > 0) {
    setStatus(`Regra violada: "${symbolLabel}" já existe na ${reasons.join(" e ")}.`, "error");
  } else {
    checkVictory();
  }
}

function checkVictory() {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = board[r][c];
      if (val === 0 || !isValidPlacement(board, r, c, val)) {
        setStatus("Jogada válida! Continue preenchendo.", "neutral");
        return false;
      }
    }
  }
  setStatus("Parabéns! Tabuleiro concluído respeitando todas as regras.", "success");
  return true;
}

// Eventos dos controles superiores e inferiores
modelSelectEl.addEventListener("change", (e) => {
  currentModel = e.target.value;
  renderKeypad();
  renderBoard();
});

difficultySelectEl.addEventListener("change", (e) => {
  generateNewGame(Number(e.target.value));
});

document.getElementById("btn-new").addEventListener("click", () => {
  generateNewGame(Number(difficultySelectEl.value));
});

document.getElementById("btn-check").addEventListener("click", () => {
  let emptyCount = 0;
  let errorCount = 0;

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] === 0) emptyCount++;
      else if (!isValidPlacement(board, r, c, board[r][c])) errorCount++;
    }
  }

  if (errorCount > 0) {
    setStatus(`Há ${errorCount} célula(s) em conflito destacadas em vermelho.`, "error");
  } else if (emptyCount > 0) {
    setStatus(`Nenhum conflito encontrado até agora! Faltam ${emptyCount} células.`, "neutral");
  } else {
    checkVictory();
  }
});

document.getElementById("btn-solve").addEventListener("click", () => {
  board = solution.map(row => [...row]);
  renderBoard();
  setStatus("Tabuleiro preenchido automaticamente com a solução válida.", "success");
});

// Suporte a teclado físico (teclas 1-9 e Backspace/Delete)
document.addEventListener("keydown", (e) => {
  if (e.key >= "1" && e.key <= "9") {
    handleInput(Number(e.key));
  } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
    handleInput(0);
  }
});

/**
 * 5. CONTROLE DE TEMA (CLARO / ESCURO)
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

// Carrega preferência salva ou segue a configuração do sistema
const savedTheme = localStorage.getItem("sudoku-theme");
const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
applyTheme(savedTheme || (prefersDark ? "dark" : "light"));

// Inicialização
renderKeypad();
generateNewGame(Number(difficultySelectEl.value));
