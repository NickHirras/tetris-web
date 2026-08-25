/* ============================================================
 * TETRIS '89 — Piece 1: Core model + piece definitions
 * ============================================================ */

'use strict';

/* ---------- Board constants ---------- */
const COLS = 10;
const ROWS = 20;
const BLOCK = 24; // px per cell (board canvas = 240 x 480)

/* ---------- NES color palette (base per piece) ---------- */
const COLORS = {
  I: '#00e8d8', // cyan
  O: '#f8d878', // yellow
  T: '#b800f8', // purple
  S: '#00e800', // green
  Z: '#f85830', // red
  J: '#00a8f8', // blue
  L: '#f8a800', // orange
};

// Shade a hex color: f > 1 -> lighter, f < 1 -> darker
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

/* ---------- Tetromino shapes (0=empty, 1=block) ---------- */
const SHAPES = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};
const SHAPES_LIST = Object.keys(SHAPES);

/* ---------- Rotation helpers ---------- */

// Rotate a square matrix clockwise (times = how many 90° turns)
function rotateShape(matrix, times = 1) {
  let m = matrix;
  const n = m.length;
  for (let t = 0; t < (times % 4); t++) {
    const out = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        out[x][n - 1 - y] = m[y][x];
    m = out;
  }
  return m;
}

/* ---------- Board grid ----------
 * grid[y][x] = 0 (empty) or piece letter (I/O/T/S/Z/J/L)
 */
function makeGrid() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

/* ---------- Piece factory ----------
 * A "piece" = { type, matrix, x, y }
 */
function makePiece(type) {
  return {
    type,
    matrix: SHAPES[type],
    x: Math.floor((COLS - SHAPES[type][0].length) / 2),
    y: type === 'I' ? -1 : 0,
  };
}

/* ---------- Collision & occupancy ---------- */

// Does matrix at (px,py) overlap walls, floor, or locked cells?
// Cells above the top of the board (y < 0) are allowed.
function collides(matrix, px, py, grid) {
  for (let y = 0; y < matrix.length; y++) {
    for (let x = 0; x < matrix[y].length; x++) {
      if (!matrix[y][x]) continue;
      const gx = px + x;
      const gy = py + y;
      if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
      if (gy >= 0 && grid[gy][gx]) return true;
    }
  }
  return false;
}

/* ---------- Bag (7-bag randomizer, like modern Tetris) ---------- */
function shuffledBag() {
  const bag = SHAPES_LIST.slice();
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

/* ============================================================
 * Piece 2: Game loop & gravity
 * ============================================================ */

/* ---------- Fall speed (ms per row), NES-style ramp per level ---------- */
function speedMs(level) {
  return Math.max(80, 780 - (level - 1) * 65);
}

/* ---------- Game state ---------- */
const game = {
  grid: null,      // locked cells
  piece: null,     // active falling piece
  bag: null,       // 7-bag queue
  next: null,      // type of next piece
  level: 1,
  score: 0,
  lines: 0,
  state: 'ready',  // ready | playing | paused | gameover
  dropTimer: 0,
};

/* ---------- Spawning ---------- */
function popNextType() {
  if (game.bag.length === 0) game.bag = shuffledBag();
  return game.bag.pop();
}

function spawnPiece() {
  game.piece = makePiece(game.next);
  game.next = popNextType();
  game.dropTimer = 0;
  // Top-out: new piece collides on spawn
  if (collides(game.piece.matrix, game.piece.x, game.piece.y, game.grid)) {
    endGame();
  }
}

function startGame() {
  game.grid = makeGrid();
  game.bag = shuffledBag();
  game.level = 1;
  game.score = 0;
  game.lines = 0;
  game.next = popNextType();
  spawnPiece();
  game.state = 'playing';
  updateHud();
  if (typeof onNewGame === 'function') onNewGame(); // piece 6 hook
}

function endGame() {
  game.state = 'gameover';
  if (typeof onGameOver === 'function') onGameOver(); // piece 6 hook
}

/* ---------- Movement / gravity ---------- */
function moveDown() {
  const p = game.piece;
  if (!collides(p.matrix, p.x, p.y + 1, game.grid)) {
    p.y++;
    return true;
  }
  return false;
}

/* ---------- Line clearing (visual mechanics; scoring in piece 3) ---------- */
function clearFullLines() {
  const kept = [];
  for (let y = 0; y < ROWS; y++) {
    if (!game.grid[y].every(c => c)) kept.push(game.grid[y]); // keep non-full rows
  }
  const cleared = ROWS - kept.length;
  while (kept.length < ROWS) kept.unshift(new Array(COLS).fill(0));
  game.grid = kept;
  return cleared;
}

/* ---------- Locking ---------- */
function lockPiece() {
  const p = game.piece;
  let toppedOut = false;
  for (let y = 0; y < p.matrix.length; y++) {
    for (let x = 0; x < p.matrix[y].length; x++) {
      if (!p.matrix[y][x]) continue;
      const gy = p.y + y, gx = p.x + x;
      if (gy < 0) { toppedOut = true; continue; }
      game.grid[gy][gx] = p.type;
    }
  }
  if (toppedOut) { endGame(); return; }

  const cleared = clearFullLines();
  handleLinesCleared(cleared); // piece 3: scoring, level, HUD

  spawnPiece();
}

/* ---------- Main loop ---------- */
let lastFrame = 0;
function frame(ts) {
  const dt = Math.min(50, ts - lastFrame);
  lastFrame = ts;
  if (game.state === 'playing') {
    game.dropTimer += dt;
    const ms = speedMs(game.level);
    while (game.dropTimer >= ms && game.state === 'playing') {
      game.dropTimer -= ms;
      if (!moveDown()) lockPiece();
    }
  }
  draw();
  requestAnimationFrame(frame);
}

// draw() is implemented in Piece 4 below (function hoisting keeps this working)

if (typeof requestAnimationFrame === 'function') {
  requestAnimationFrame(ts => { lastFrame = ts; requestAnimationFrame(frame); });
}

/* ============================================================
 * Piece 3: Line clearing + scoring (NES rules)
 *
 * Line points: 100 / 300 / 500 / 800 × current level
 * Level up every 10 lines (falls faster via speedMs).
 * BONUS panel shows level × 5000, like the NES original.
 * High score persists in localStorage.
 * ============================================================ */

const SCORE_TABLE     = { 1: 100, 2: 300, 3: 500, 4: 800 };
const LINES_PER_LEVEL = 10;
const BONUS_PER_LEVEL = 5000;
const HI_KEY          = 'tetris89-hiscore';

function loadHiScore() {
  try { return parseInt(localStorage.getItem(HI_KEY), 10) || 0; }
  catch (e) { return 0; }
}
function saveHiScore(v) {
  try { localStorage.setItem(HI_KEY, String(v)); } catch (e) { /* private mode */ }
}

game.hi = loadHiScore();

/* ---------- HUD wiring (DOM may not exist under tests) ---------- */
const $ = (id) => document.getElementById(id);
const hud = (typeof document !== 'undefined') ? {
  level:      $('level-value'),
  levelLabel: $('level-label'),
  lines:      $('lines-value'),
  score:      $('score-value'),
  hi:         $('hi-value'),
  hiLabel:    $('hi-label'),
  bonus:      $('bonus-value'),
} : null;
const hudComplete = !!(hud &&
  hud.level && hud.levelLabel && hud.lines &&
  hud.score && hud.hi && hud.hiLabel && hud.bonus);

const pad = (n, w) => String(Math.max(0, n | 0)).padStart(w, '0');

function levelFromLines(lines) {
  return Math.floor(lines / LINES_PER_LEVEL) + 1;
}

// Level bonus displayed in the BONUS panel (NES style)
function bonusValue() {
  return game.level * BONUS_PER_LEVEL;
}

/* ---------- Scoring core ---------- */
function noteHighScore() {
  if (game.score >= game.hi) {
    game.hi = game.score;
    saveHiScore(game.hi);
  }
}

function handleLinesCleared(cleared) {
  if (cleared <= 0) return;
  game.lines += cleared;
  game.score += (SCORE_TABLE[cleared] || 0) * game.level;
  const newLevel = levelFromLines(game.lines);
  if (newLevel > game.level) game.level = newLevel; // also speeds up gravity (piece 2)
  noteHighScore();
  updateHud();
  if (typeof onLineClear === 'function') onLineClear(cleared); // sound/flash hook (piece 7)
}

// General-purpose points (soft/hard drops in piece 5)
function addScore(points) {
  if (points <= 0) return;
  game.score += points;
  noteHighScore();
  updateHud();
}

function updateHud() {
  if (!hudComplete) return;
  hud.level.textContent   = String(game.level);
  hud.levelLabel.textContent = 'LEVEL ' + game.level;
  hud.lines.textContent   = pad(game.lines, 3);
  hud.score.textContent   = pad(game.score, 6);
  hud.hi.textContent      = pad(game.hi, 6);
  hud.bonus.textContent   = pad(bonusValue(), 6);
  hud.hiLabel.textContent = (game.score > 0 && game.score >= game.hi) ? 'HI' : 'TOP SCORE';
}

// Show the persisted high score on load, before the first game starts
updateHud();

/* ============================================================
 * Piece 4: Rendering
 *
 * - Board: NES-style beveled blocks (light top/left, dark bottom/right)
 * - Ghost piece: outlined landing preview
 * - NEXT: piece preview centered in 120x120 canvas
 * - Faint grid lines like the original playfield
 * ============================================================ */

/* ---------- Canvas handles (guarded for non-DOM contexts) ---------- */
const hasDom   = typeof document !== 'undefined' && !!document.getElementById('board');
const boardCv  = hasDom ? document.getElementById('board') : null;
const nextCv   = hasDom ? document.getElementById('next') : null;
const boardCtx = boardCv ? boardCv.getContext('2d') : null;
const nextCtx  = nextCv  ? nextCv.getContext('2d') : null;

/* ---------- Beveled block (NES look) ---------- */
function drawBlock(ctx, px, py, color, size) {
  const light = shade(color, 1.55);
  const dark  = shade(color, 0.55);
  // base
  ctx.fillStyle = color;
  ctx.fillRect(px, py, size, size);
  // highlight: top + left
  ctx.fillStyle = light;
  ctx.fillRect(px, py, size, 3);
  ctx.fillRect(px, py, 3, size);
  // inner face
  ctx.fillStyle = color;
  ctx.fillRect(px + 3, py + 3, size - 6, size - 6);
  // shadow: bottom + right
  ctx.fillStyle = dark;
  ctx.fillRect(px, py + size - 3, size, 3);
  ctx.fillRect(px + size - 3, py, 3, size);
}

/* ---------- Ghost cell (hollow outline) ---------- */
function drawGhostCell(ctx, px, py, color) {
  const g = Math.max(2, Math.round(BLOCK * 0.12));
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(px + g, py + g, BLOCK - g * 2, BLOCK - g * 2);
}

/* ---------- Ghost position: lowest valid y for current piece ---------- */
function ghostY(p) {
  let y = p.y;
  while (!collides(p.matrix, p.x, y + 1, game.grid)) y++;
  return y;
}

/* ---------- Board ---------- */
function drawBoard() {
  const ctx = boardCtx;
  if (!ctx) return;
  const W = COLS * BLOCK, H = ROWS * BLOCK;

  // playfield background (matches --board-bg in style.css)
  ctx.fillStyle = '#00005a';
  ctx.fillRect(0, 0, W, H);

  // faint grid lines
  ctx.strokeStyle = 'rgba(0,0,136,0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 1; x < COLS; x++) {
    ctx.moveTo(x * BLOCK + 0.5, 0);
    ctx.lineTo(x * BLOCK + 0.5, H);
  }
  for (let y = 1; y < ROWS; y++) {
    ctx.moveTo(0, y * BLOCK + 0.5);
    ctx.lineTo(W, y * BLOCK + 0.5);
  }
  ctx.stroke();

  // locked cells
  if (game.grid) {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const t = game.grid[y][x];
        if (t) drawBlock(ctx, x * BLOCK, y * BLOCK, COLORS[t], BLOCK);
      }
    }
  }

  if (game.state !== 'playing' || !game.piece) return;
  const p = game.piece;

  // ghost piece first, active piece on top
  const gy = ghostY(p);
  if (gy > p.y) {
    for (let y = 0; y < p.matrix.length; y++) {
      for (let x = 0; x < p.matrix[y].length; x++) {
        if (!p.matrix[y][x]) continue;
        if (gy + y >= 0) drawGhostCell(ctx, (p.x + x) * BLOCK, (gy + y) * BLOCK, COLORS[p.type]);
      }
    }
  }

  // active piece
  for (let y = 0; y < p.matrix.length; y++) {
    for (let x = 0; x < p.matrix[y].length; x++) {
      if (!p.matrix[y][x]) continue;
      if (p.y + y >= 0) drawBlock(ctx, (p.x + x) * BLOCK, (p.y + y) * BLOCK, COLORS[p.type], BLOCK);
    }
  }
}

/* ---------- NEXT preview ---------- */
function drawNext() {
  const ctx = nextCtx;
  if (!ctx) return;
  ctx.clearRect(0, 0, nextCv.width, nextCv.height);
  const t = game.next;
  if (!t) return;

  const m = SHAPES[t];
  // tight bounding box so the piece centers nicely
  let minX = 99, maxX = -1, minY = 99, maxY = -1;
  for (let y = 0; y < m.length; y++) {
    for (let x = 0; x < m[y].length; x++) {
      if (!m[y][x]) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const w = maxX - minX + 1, h = maxY - minY + 1;
  const size = Math.min(24, Math.floor(96 / Math.max(w, h, 1)));
  const ox = Math.round((nextCv.width  - w * size) / 2);
  const oy = Math.round((nextCv.height - h * size) / 2);

  for (let y = 0; y < m.length; y++) {
    for (let x = 0; x < m[y].length; x++) {
      if (m[y][x]) drawBlock(ctx, ox + (x - minX) * size, oy + (y - minY) * size, COLORS[t], size);
    }
  }
}

/* ---------- Top-level draw (called every frame) ---------- */
function draw() {
  if (typeof document === 'undefined') return;
  drawBoard();
  drawNext();
}

// Redraw immediately so the board looks right before the first rAF tick
if (hasDom) draw();

/* ============================================================
 * Piece 5: Input handling
 *
 * Keyboard: arrows + D/F/X/S (NES original mapping)
 *   ◀ / D          move left        ▶ / F          move right
 *   ▲ / X          rotate CW        ▼ / S          soft drop (+1 pt/row)
 *   SPACE          hard drop (+2 pt/row)
 *   P              pause / resume   ENTER          start / restart
 * Touch buttons: [data-action] = left / rotate / right / down / drop
 * ============================================================ */

/* ---------- Rotate (clockwise) with simple wall kicks ---------- */
function rotatePiece() {
  const p = game.piece;
  if (!p) return;
  const rotated = rotateShape(p.matrix, 1);
  // Try in place, then kick left/right; no vertical kicks (classic feel)
  for (const kick of [0, -1, 1, -2, 2]) {
    if (!collides(rotated, p.x + kick, p.y, game.grid)) {
      p.matrix = rotated;
      p.x += kick;
      if (typeof onRotate === 'function') onRotate(); // sound hook (piece 7)
      return;
    }
  }
}

/* ---------- Horizontal move ---------- */
function moveH(dir) {
  const p = game.piece;
  if (!p) return;
  if (!collides(p.matrix, p.x + dir, p.y, game.grid)) {
    p.x += dir;
    if (typeof onMove === 'function') onMove(); // sound hook (piece 7)
  }
}

/* ---------- Soft drop: one row down, +1 point (NES scoring) ---------- */
function softDrop() {
  if (moveDown()) {
    addScore(1);
    game.dropTimer = 0; // reset gravity so tap rhythm feels right
  } else {
    lockPiece();
  }
}

/* ---------- Hard drop: slam to ghost row, +2 points per cell ---------- */
function hardDrop() {
  const p = game.piece;
  if (!p) return;
  const distance = ghostY(p) - p.y;
  if (distance > 0) addScore(distance * 2);
  p.y += distance;
  game.dropTimer = 0;
  lockPiece();
  if (typeof onDrop === 'function') onDrop(); // sound hook (piece 7)
}

/* ---------- Pause / resume ---------- */
function togglePause() {
  if (game.state === 'playing') {
    game.state = 'paused';
  } else if (game.state === 'paused') {
    game.state = 'playing';
  }
  if (typeof onStateChange === 'function') onStateChange(game.state); // piece 6 hook
}

/* ---------- Start / restart ---------- */
function tryStart() {
  if (game.state === 'ready' || game.state === 'gameover') startGame();
  else if (game.state === 'paused') togglePause();
}

/* ---------- Action dispatcher (shared by keyboard + touch) ---------- */
function doAction(action) {
  switch (action) {
    case 'left':   if (game.state === 'playing') moveH(-1); break;
    case 'right':  if (game.state === 'playing') moveH(1); break;
    case 'rotate': if (game.state === 'playing') rotatePiece(); break;
    case 'down':   if (game.state === 'playing') softDrop(); break;
    case 'drop':   if (game.state === 'playing') hardDrop(); break;
  }
}

/* ---------- Keyboard ---------- */
const KEYMAP = {
  // Arrows
  'ArrowLeft':  'left',   'ArrowRight': 'right',
  'ArrowUp':    'rotate', 'ArrowDown':  'down',   ' ': 'drop',
  // WASD
  'a': 'left', 'w': 'rotate', 's': 'down', 'd': 'right',
  // NES original layout (per control legend)
  'D': 'left', 'F': 'right', 'X': 'rotate', 'S': 'down',
  // Meta
  'p': 'pause', 'P': 'pause',
  'm': 'mute', 'M': 'mute',
  'Enter': 'start',
};

if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.key];
    if (!action) return;
    e.preventDefault();
    switch (action) {
      case 'pause': togglePause(); break;
      case 'start': tryStart();   break;
      case 'mute':  toggleMute(); break; // piece 7
      default:      doAction(action); break;
    }
  });

  /* ---------- Touch buttons ---------- */
  document.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest ? e.target.closest('[data-action]') : null;
    if (btn) {
      e.preventDefault();
      doAction(btn.dataset.action);
      return;
    }
    // Tapping the playfield starts the game (ready / gameover)
    if (e.target.closest && e.target.closest('.board-wrap') &&
        (game.state === 'ready' || game.state === 'gameover')) {
      e.preventDefault();
      tryStart();
    }
  });
}

/* ============================================================
 * Piece 6: States & overlays
 *
 * ready   -> big title + "PRESS ENTER (or TAP) TO START"
 * playing -> overlay hidden
 * paused  -> "PAUSE" (board dimmed behind the overlay)
 * gameover-> title + GAME OVER + final score
 *
 * Enter / tap / any start path flows through tryStart():
 *   ready | gameover -> startGame()  (new game, overlay hides)
 *   paused           -> resume
 * ============================================================ */

const overlayEl      = (typeof document !== 'undefined') ? document.getElementById('overlay') : null;
const overlayMsgEl   = overlayEl ? document.getElementById('overlay-msg') : null;
const overlayTitleEl = overlayEl && overlayEl.querySelector ? overlayEl.querySelector('.title-art') : null;

// lines: array of strings, one per line of the message block.
// Pass a string in `cls` to style the whole block (e.g. 'blink').
function showOverlay(lines, showTitle, cls) {
  if (!overlayEl || !overlayMsgEl) return;
  if (overlayTitleEl) overlayTitleEl.style.display = showTitle ? '' : 'none';
  overlayMsgEl.innerHTML = lines
    .map(l => l.replace(/\n/g, '<br>'))
    .join('<br>');
  if (cls) overlayMsgEl.className = cls; else overlayMsgEl.className = '';
  overlayEl.classList.remove('hidden');
}

function hideOverlay() {
  if (overlayEl) overlayEl.classList.add('hidden');
}

/* ---------- Hooks referenced from pieces 2/5 (hoisting resolves these) ---------- */

function onNewGame() {
  hideOverlay();
  if (typeof sfx === 'object') sfx.start(); // sound hook (piece 7)
}

function onGameOver() {
  if (typeof sfx === 'object') sfx.gameOver(); // sound hook (piece 7)
  showOverlay([
    'GAME OVER',
    'SCORE  ' + pad(game.score, 6),
    'LINES  ' + pad(game.lines, 3),
    '',
    'PRESS ENTER (or TAP) TO PLAY AGAIN',
  ], true, 'blink');
}

function onStateChange(state) {
  switch (state) {
    case 'ready':
      showOverlay([
        'PRESS ENTER (or TAP) TO START',
        '',
        'SOFT DROP +1  ·  HARD DROP +2',
      ], true, 'blink');
      break;
    case 'playing':
      hideOverlay();
      break;
    case 'paused':
      showOverlay([
        'PAUSE',
        '',
        'PRESS P TO RESUME',
      ], false, 'blink');
      break;
    case 'gameover':
      onGameOver();
      break;
  }
}

// Initial screen: the ready overlay is the HTML default (visible),
// but sync it through the same path so state and display can't drift.
onStateChange(game.state);

/* ============================================================
 * Piece 7: Sound — WebAudio square-wave beeps (NES-style) + mute
 *
 * - AudioContext is created lazily on the first beep. Every beep
 *   originates from a user gesture (key/tap), so autoplay policies
 *   are satisfied. Muting avoids creating the context at all.
 * - 'M' key or the SOUND button toggles; preference persists in
 *   localStorage (piece 3's HI_KEY pattern).
 * - Sounds: move 392Hz blip, rotate 523Hz blip, hard drop 196Hz,
 *   line clear = short ascending arp (one note per line), start =
 *   rising jingle, game over = descending jingle.
 * ============================================================ */

const MUTE_KEY = 'tetris89-muted';

const sfx = {
  muted: false,
  ctx: null,

  ensureCtx() {
    const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    if (!this.ctx) this.ctx = new AC();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },

  // One square-wave blip. dur/delay in seconds.
  beep(freq, dur, vol, delay) {
    if (this.muted) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    vol   = (vol   == null) ? 0.12 : vol;
    delay = (delay == null) ? 0    : delay;
    const t = ctx.currentTime + delay;
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  },

  move:   function () { this.beep(392, 0.03, 0.06); },
  rotate: function () { this.beep(523, 0.05, 0.09); },
  drop:   function () { this.beep(196, 0.08, 0.12); },

  // Ascending arp, one note per cleared line (max 4)
  lines: function (n) {
    const notes = [392, 494, 587, 784];
    for (let i = 0; i < Math.min(n, 4); i++) this.beep(notes[i], 0.06, 0.11, i * 0.06);
  },

  // Rising two-octave jingle
  start: function () {
    [262, 330, 392, 523].forEach((f, i) =>
      this.beep(f, i === 3 ? 0.12 : 0.07, 0.11, i * 0.07));
  },

  // Descending jingle
  gameOver: function () {
    [523, 392, 330, 262, 196].forEach((f, i) => this.beep(f, 0.12, 0.12, i * 0.12));
  },
};

try { sfx.muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { /* private mode */ }

const muteBtn = (typeof document !== 'undefined') ? document.getElementById('mute-btn') : null;

function updateMuteBtn() {
  if (muteBtn) muteBtn.textContent = sfx.muted ? 'MUTED' : 'ON';
}

function toggleMute() {
  sfx.muted = !sfx.muted;
  try { localStorage.setItem(MUTE_KEY, sfx.muted ? '1' : '0'); } catch (e) {}
  updateMuteBtn();
  if (!sfx.muted) sfx.rotate(); // confirm un-mute with a blip
}

if (muteBtn) {
  muteBtn.addEventListener('click', toggleMute);
  updateMuteBtn();
}

/* ---------- Sound hooks referenced from pieces 2/5 ---------- */

function onMove()            { sfx.move(); }
function onRotate()          { sfx.rotate(); }
function onDrop()            { sfx.drop(); }
function onLineClear(n)      { sfx.lines(n); }
