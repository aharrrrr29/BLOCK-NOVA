/* ==========================================
   BLOCK NOVA
   PREMIUM BLOCK PUZZLE GAME
   GAME ENGINE VERSION 1.0.1
========================================== */

"use strict";

// ==========================================
// 1. GAME CONFIGURATION
// ==========================================

const BOARD_SIZE = 10;

const COLORS = [
  "#55b8ff",
  "#9b72ff",
  "#35d6bd",
  "#ffc857",
  "#ff718d",
  "#8bd45b"
];

const SHAPES = [
  [[1]],
  [[1, 1]],
  [[1], [1]],
  [[1, 1, 1]],
  [[1], [1], [1]],
  [[1, 1, 1, 1]],
  [[1], [1], [1], [1]],
  [[1, 1, 1, 1, 1]],
  [[1], [1], [1], [1], [1]],
  [[1, 1], [1, 1]],
  [[1, 1, 1], [1, 1, 1]],
  [[1, 0], [1, 1]],
  [[0, 1], [1, 1]],
  [[1, 1], [1, 0]],
  [[1, 1], [0, 1]],
  [[1, 0, 0], [1, 1, 1]],
  [[0, 0, 1], [1, 1, 1]],
  [[1, 1, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 1, 1]],
  [[1, 1, 0], [0, 1, 1]],
  [[0, 1, 1], [1, 1, 0]]
];

// ==========================================
// 2. GAME STATE
// ==========================================

let board = [];
let pieces = [];
let selectedPiece = null;

let score = 0;
let bestScore = 0;
let coins = 0;

let soundEnabled = true;
let gameOver = false;

let audioContext = null;
let audioUnlockPromise = null;

// ==========================================
// 3. HTML ELEMENTS
// ==========================================

const boardElement = document.getElementById("game-board");
const trayElement = document.getElementById("block-tray");
const scoreElement = document.getElementById("score");
const bestScoreElement = document.getElementById("best-score");
const coinElement = document.getElementById("coin-count");

const settingsButton = document.getElementById("settings-btn");
const settingsModal = document.getElementById("settings-modal");
const closeSettings = document.getElementById("close-settings");

const restartButton = document.getElementById("restart-btn");
const soundButton = document.getElementById("sound-btn");
const soundSetting = document.getElementById("setting-sound");

const gameOverModal = document.getElementById("game-over-modal");
const finalScoreElement = document.getElementById("final-score");
const playAgainButton = document.getElementById("play-again-btn");

// ==========================================
// 4. LOCAL STORAGE
// ==========================================

function loadSavedData() {
  try {
    const savedBest = Number(localStorage.getItem("nova_best_score"));
    bestScore = Number.isFinite(savedBest) && savedBest > 0 ? savedBest : 0;

    const savedCoins = Number(localStorage.getItem("nova_coins"));
    coins = Number.isFinite(savedCoins) && savedCoins > 0 ? savedCoins : 0;

    const savedSound = localStorage.getItem("nova_sound");
    soundEnabled = savedSound !== "false";
  } catch (error) {
    console.warn("Storage unavailable:", error);
  }

  updateScoreUI();
  updateSoundUI();
}

function saveBestScore() {
  if (score > bestScore) {
    bestScore = score;

    try {
      localStorage.setItem("nova_best_score", String(bestScore));
    } catch (error) {
      console.warn("Cannot save best score:", error);
    }
  }

  try {
    localStorage.setItem("nova_coins", String(coins));
  } catch (error) {
    console.warn("Cannot save coins:", error);
  }

  updateScoreUI();
}

// ==========================================
// 5. SCORE DISPLAY
// ==========================================

function updateScoreUI() {
  if (scoreElement) scoreElement.textContent = String(score);
  if (bestScoreElement) bestScoreElement.textContent = String(bestScore);
  if (coinElement) coinElement.textContent = String(coins);
}

// ==========================================
// 6. CREATE EMPTY BOARD
// ==========================================

function createBoard() {
  board = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null)
  );

  renderBoard();
}

// ==========================================
// 7. RENDER BOARD
// ==========================================

function renderBoard() {
  if (!boardElement) return;

  boardElement.innerHTML = "";

  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const cell = document.createElement("div");
      cell.className = "cell";

      const value = board[row][col];
      if (value) {
        cell.classList.add("filled");
        cell.style.background = `linear-gradient(145deg, ${value.color}, ${value.darkColor})`;
      }

      cell.dataset.row = String(row);
      cell.dataset.col = String(col);

      cell.addEventListener("click", () => {
        placeSelectedPiece(row, col);
      });

      boardElement.appendChild(cell);
    }
  }
}

// ==========================================
// 8. COLOR HELPERS
// ==========================================

function darkenColor(hex) {
  const clean = String(hex || "#55b8ff").replace("#", "");
  const normalized = clean.length === 3
    ? clean.split("").map(ch => ch + ch).join("")
    : clean.padEnd(6, "0").slice(0, 6);

  const r = Math.max(0, parseInt(normalized.slice(0, 2), 16) - 45);
  const g = Math.max(0, parseInt(normalized.slice(2, 4), 16) - 45);
  const b = Math.max(0, parseInt(normalized.slice(4, 6), 16) - 45);

  return "#" + [r, g, b].map(v => v.toString(16).padStart(2, "0")).join("");
}

// ==========================================
// 9. GENERATE RANDOM PIECE
// ==========================================

function generatePiece() {
  const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];

  return {
    shape: shape.map(row => [...row]),
    color,
    darkColor: darkenColor(color),
    used: false
  };
}

// ==========================================
// 10. GENERATE THREE PIECES
// ==========================================

function generatePieces() {
  pieces = [generatePiece(), generatePiece(), generatePiece()];
  selectedPiece = null;
  renderTray();
}

// ==========================================
// 11. RENDER BLOCK TRAY
// ==========================================

function renderTray() {
  if (!trayElement) return;

  trayElement.innerHTML = "";

  pieces.forEach((piece, index) => {
    const item = document.createElement("div");
    item.className = "block-item";

    if (piece.used) item.classList.add("empty");
    if (selectedPiece === index) item.classList.add("selected");

    const shapeElement = document.createElement("div");
    shapeElement.className = "block-shape";

    const width = Math.max(...piece.shape.map(row => row.length), 1);
    shapeElement.style.gridTemplateColumns = `repeat(${width}, 19px)`;

    piece.shape.forEach(row => {
      for (let col = 0; col < width; col++) {
        const block = document.createElement("div");

        if (row[col]) {
          block.className = "block-piece";
          block.style.background = `linear-gradient(145deg, ${piece.color}, ${piece.darkColor})`;
        } else {
          block.style.visibility = "hidden";
        }

        shapeElement.appendChild(block);
      }
    });

    item.appendChild(shapeElement);

    item.addEventListener("click", () => {
      if (gameOver || piece.used) return;

      selectedPiece = selectedPiece === index ? null : index;
      renderTray();
      void playSound("select");
    });

    trayElement.appendChild(item);
  });
}

// ==========================================
// 12. CHECK PLACEMENT
// ==========================================

function canPlace(shape, startRow, startCol) {
  for (let row = 0; row < shape.length; row++) {
    for (let col = 0; col < shape[row].length; col++) {
      if (!shape[row][col]) continue;

      const targetRow = startRow + row;
      const targetCol = startCol + col;

      if (
        targetRow < 0 ||
        targetRow >= BOARD_SIZE ||
        targetCol < 0 ||
        targetCol >= BOARD_SIZE
      ) {
        return false;
      }

      if (board[targetRow][targetCol] !== null) {
        return false;
      }
    }
  }

  return true;
}

// ==========================================
// 13. PLACE BLOCK
// ==========================================

function placeSelectedPiece(row, col) {
  if (gameOver || selectedPiece === null) return;

  const piece = pieces[selectedPiece];
  if (!piece || piece.used) return;

  if (!canPlace(piece.shape, row, col)) {
    void playSound("error");
    return;
  }

  let blockCount = 0;

  for (let r = 0; r < piece.shape.length; r++) {
    for (let c = 0; c < piece.shape[r].length; c++) {
      if (piece.shape[r][c]) {
        board[row + r][col + c] = {
          color: piece.color,
          darkColor: piece.darkColor
        };
        blockCount++;
      }
    }
  }

  piece.used = true;
  selectedPiece = null;
  score += blockCount;

  const clearedLines = clearCompletedLines();

  if (clearedLines > 0) {
    const bonus = clearedLines * 10 + (clearedLines >= 2 ? clearedLines * 5 : 0);
    score += bonus;
    coins += clearedLines;
    void playSound("clear");
  } else {
    void playSound("place");
  }

  saveBestScore();
  renderBoard();
  renderTray();

  if (pieces.every(p => p.used)) {
    generatePieces();
  }

  checkGameOver();
}

// ==========================================
// 14. CLEAR COMPLETED ROWS AND COLUMNS
// ==========================================

function clearCompletedLines() {
  const fullRows = [];
  const fullCols = [];

  for (let row = 0; row < BOARD_SIZE; row++) {
    if (board[row].every(cell => cell !== null)) {
      fullRows.push(row);
    }
  }

  for (let col = 0; col < BOARD_SIZE; col++) {
    let complete = true;
    for (let row = 0; row < BOARD_SIZE; row++) {
      if (board[row][col] === null) {
        complete = false;
        break;
      }
    }
    if (complete) fullCols.push(col);
  }

  const cellsToClear = new Set();

  fullRows.forEach(row => {
    for (let col = 0; col < BOARD_SIZE; col++) {
      cellsToClear.add(`${row},${col}`);
    }
  });

  fullCols.forEach(col => {
    for (let row = 0; row < BOARD_SIZE; row++) {
      cellsToClear.add(`${row},${col}`);
    }
  });

  cellsToClear.forEach(position => {
    const [row, col] = position.split(",").map(Number);
    board[row][col] = null;
  });

  return fullRows.length + fullCols.length;
}

// ==========================================
// 15. CHECK GAME OVER
// ==========================================

function checkGameOver() {
  if (gameOver) return;

  const availablePieces = pieces.filter(piece => !piece.used);
  if (availablePieces.length === 0) return;

  let possibleMove = false;

  for (const piece of availablePieces) {
    for (let row = 0; row < BOARD_SIZE; row++) {
      for (let col = 0; col < BOARD_SIZE; col++) {
        if (canPlace(piece.shape, row, col)) {
          possibleMove = true;
          break;
        }
      }
      if (possibleMove) break;
    }
    if (possibleMove) break;
  }

  if (!possibleMove) {
    endGame();
  }
}

// ==========================================
// 16. GAME OVER
// ==========================================

function endGame() {
  gameOver = true;
  if (finalScoreElement) finalScoreElement.textContent = String(score);
  if (gameOverModal) gameOverModal.classList.remove("hidden");
  saveBestScore();
  void playSound("gameover");
}

// ==========================================
// 17. RESTART GAME
// ==========================================

function restartGame() {
  score = 0;
  coins = 0;
  selectedPiece = null;
  gameOver = false;

  if (gameOverModal) gameOverModal.classList.add("hidden");

  createBoard();
  generatePieces();
  updateScoreUI();
  saveBestScore();

  void playSound("select");
}

// ==========================================
// 18. SOUND ENGINE (SAFE FOR BUILD & WEBVIEW)
// ==========================================

async function ensureAudioContext() {
  if (typeof window === "undefined") return null;

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;

  if (!audioContext) {
    audioContext = new AudioContextClass();
  }

  if (audioContext.state === "suspended") {
    if (!audioUnlockPromise) {
      audioUnlockPromise = audioContext.resume().catch(() => null).finally(() => {
        audioUnlockPromise = null;
      });
    }
    await audioUnlockPromise;
  }

  return audioContext.state === "running" ? audioContext : null;
}

async function playSound(type) {
  if (!soundEnabled) return;

  try {
    const ctx = await ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const presets = {
      select: [{ freq: 520, dur: 0.06, type: "sine", gain: 0.07 }],
      place: [{ freq: 660, dur: 0.08, type: "triangle", gain: 0.08 }],
      clear: [
        { freq: 680, dur: 0.09, delay: 0, type: "sine", gain: 0.08 },
        { freq: 920, dur: 0.14, delay: 0.06, type: "sine", gain: 0.08 }
      ],
      gameover: [
        { freq: 340, dur: 0.14, delay: 0, type: "sawtooth", gain: 0.05 },
        { freq: 220, dur: 0.22, delay: 0.12, type: "sawtooth", gain: 0.05 }
      ],
      error: [{ freq: 180, dur: 0.11, type: "sawtooth", gain: 0.05 }]
    };

    const notes = presets[type] || presets.select;

    notes.forEach(note => {
      const startTime = now + (note.delay || 0);
      const endTime = startTime + note.dur;

      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.type = note.type || "sine";
      oscillator.frequency.setValueAtTime(note.freq, startTime);

      gainNode.gain.setValueAtTime(0.0001, startTime);
      gainNode.gain.exponentialRampToValueAtTime(note.gain || 0.06, startTime + 0.012);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, endTime);

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.onended = () => {
        try {
          oscillator.disconnect();
          gainNode.disconnect();
        } catch (_) {
          // Ignore already disconnected nodes
        }
      };

      oscillator.start(startTime);
      oscillator.stop(endTime + 0.01);
    });
  } catch (error) {
    console.warn("Audio playback skipped:", error);
  }
}

function bindAudioUnlockOnGesture() {
  const unlock = () => {
    if (!soundEnabled) return;
    void ensureAudioContext();
  };

  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
}

// ==========================================
// 19. SOUND SETTINGS
// ==========================================

function updateSoundUI() {
  if (soundButton) {
    soundButton.textContent = soundEnabled ? "♪ SOUND ON" : "♪ SOUND OFF";
  }
  if (soundSetting) {
    soundSetting.textContent = soundEnabled ? "ON" : "OFF";
  }
}

function toggleSound() {
  soundEnabled = !soundEnabled;

  try {
    localStorage.setItem("nova_sound", String(soundEnabled));
  } catch (error) {
    console.warn("Cannot save sound setting:", error);
  }

  updateSoundUI();

  if (soundEnabled) {
    void playSound("select");
  }
}

// ==========================================
// 20 & 21. UI EVENTS (NULL-SAFE)
// ==========================================

function bindEvents() {
  if (settingsButton && settingsModal) {
    settingsButton.addEventListener("click", () => {
      settingsModal.classList.remove("hidden");
    });
  }

  if (closeSettings && settingsModal) {
    closeSettings.addEventListener("click", () => {
      settingsModal.classList.add("hidden");
    });
  }

  if (settingsModal) {
    settingsModal.addEventListener("click", event => {
      if (event.target === settingsModal) {
        settingsModal.classList.add("hidden");
      }
    });
  }

  if (restartButton) {
    restartButton.addEventListener("click", restartGame);
  }

  if (playAgainButton) {
    playAgainButton.addEventListener("click", restartGame);
  }

  if (soundButton) {
    soundButton.addEventListener("click", toggleSound);
  }

  bindAudioUnlockOnGesture();
}

// ==========================================
// 22. INITIALIZE GAME
// ==========================================

function initGame() {
  if (
    !boardElement ||
    !trayElement ||
    !scoreElement ||
    !bestScoreElement ||
    !coinElement
  ) {
    console.error("BLOCK NOVA: Required HTML elements are missing.");
    return;
  }

  bindEvents();
  loadSavedData();
  createBoard();
  generatePieces();
  updateScoreUI();

  console.log("BLOCK NOVA Game Engine v1.0.1 initialized!");
}

initGame();
