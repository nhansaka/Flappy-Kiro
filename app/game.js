// ─── Constants ───────────────────────────────────────────────────────────────
const CANVAS_W       = 480;
const CANVAS_H       = 640;
const GRAVITY        = 1800;    // px/s²
const FLAP_VELOCITY  = -520;    // px/s (upward)
const PIPE_SPEED     = 220;     // px/s
const PIPE_WIDTH     = 70;      // px
const PIPE_GAP       = 160;     // px (vertical gap between top and bottom pipe)
const PIPE_INTERVAL  = 230;     // px (horizontal distance between pipe pairs)
const PIPE_GAP_MIN_Y = 80;      // px from top — minimum gap center position
const PIPE_GAP_MAX_Y = CANVAS_H - 100 - 80; // px — maximum gap center position
const GHOST_SIZE     = 48;      // px (sprite render size, square)
const GHOST_X        = 100;     // px — fixed horizontal position

// ─── Canvas setup ─────────────────────────────────────────────────────────────
const canvas = document.getElementById("gameCanvas");
canvas.width  = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext("2d");

// ─── Mutable game state ───────────────────────────────────────────────────────
let gameState = "idle";   // "idle" | "active" | "gameover"
let score     = 0;
let highScore = 0;        // loaded from localStorage on init
let pipes     = [];       // Array<PipeObject>
let lastTime  = null;     // DOMHighResTimeStamp for delta-time calculation

let ghost = {
  x:  GHOST_X,
  y:  CANVAS_H / 2,
  vy: 0,
};

let clouds    = [];   // Array<{ x, y, r }>
let rafHandle = null; // rAF handle — stored so we can cancel on page hide

// ─── Asset variables ──────────────────────────────────────────────────────────
let ghostImg      = null; // HTMLImageElement — null means "not yet loaded"
let jumpSound     = null; // HTMLAudioElement
let gameOverSound = null; // HTMLAudioElement

// ─── Asset loader ─────────────────────────────────────────────────────────────
function loadAssets() {
  const AUDIO_TIMEOUT_MS = 3000;

  const imgPromise = new Promise((resolve) => {
    const img = new Image();
    img.onload  = () => { ghostImg = img; resolve(); };
    img.onerror = () => {
      console.warn("Flappy Kiro: failed to load ghosty.png — using fallback rectangle.");
      resolve();
    };
    img.src = "assets/ghosty.png";
  });

  function loadAudio(src) {
    return new Promise((resolve) => {
      const audio = new Audio();
      const done = (result) => {
        clearTimeout(timer);
        audio.removeEventListener("canplaythrough", onReady);
        audio.removeEventListener("error", onError);
        resolve(result);
      };
      const onReady = () => done(audio);
      const onError = () => {
        console.warn(`Flappy Kiro: failed to load audio "${src}" — proceeding without it.`);
        done(null);
      };
      const timer = setTimeout(() => {
        console.warn(`Flappy Kiro: audio "${src}" timed out after 3 s — proceeding without it.`);
        done(null);
      }, AUDIO_TIMEOUT_MS);
      audio.addEventListener("canplaythrough", onReady, { once: true });
      audio.addEventListener("error", onError, { once: true });
      audio.src = src;
      audio.load();
    });
  }

  return Promise.all([
    imgPromise,
    loadAudio("assets/jump.wav"),
    loadAudio("assets/game_over.wav"),
  ]).then(([, j, g]) => {
    jumpSound     = j;
    gameOverSound = g;
  });
}

// ─── Bootstrap ───────────────────────────────────────────────────────────────
function init() {
  try {
    const stored = localStorage.getItem("flappyKiroHighScore");
    highScore = stored !== null ? parseInt(stored, 10) || 0 : 0;
  } catch (_) {
    highScore = 0;
  }

  canvas.addEventListener("click", handleInput);
  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      handleInput();
    }
  });

  rafHandle = requestAnimationFrame(gameLoop);
}

// ─── Input ────────────────────────────────────────────────────────────────────
function handleInput() {
  if (gameState === "idle") {
    gameState = "active";
    ghost.vy  = FLAP_VELOCITY;
    if (jumpSound) { jumpSound.currentTime = 0; jumpSound.play().catch(() => {}); }
  } else if (gameState === "active") {
    ghost.vy = FLAP_VELOCITY;
    if (jumpSound) { jumpSound.currentTime = 0; jumpSound.play().catch(() => {}); }
  } else if (gameState === "gameover") {
    resetGame();
  }
}

// ─── Rendering ───────────────────────────────────────────────────────────────
function drawBackground() {
  ctx.fillStyle = "#70c5ce";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.save();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.06)";
  ctx.lineWidth   = 0.8;
  const STEP = 18;

  ctx.beginPath();
  for (let o = -CANVAS_H; o < CANVAS_W + CANVAS_H; o += STEP) {
    ctx.moveTo(o, 0);
    ctx.lineTo(o + CANVAS_H, CANVAS_H);
  }
  ctx.stroke();

  ctx.beginPath();
  for (let o = 0; o < CANVAS_W + CANVAS_H; o += STEP) {
    ctx.moveTo(o, 0);
    ctx.lineTo(o - CANVAS_H, CANVAS_H);
  }
  ctx.stroke();
  ctx.restore();
}

function drawClouds() {
  if (clouds.length === 0) {
    const count = 5 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      clouds.push({
        x: Math.random() * CANVAS_W,
        y: 40 + Math.random() * (CANVAS_H * 0.45),
        r: 22 + Math.random() * 28,
      });
    }
  }

  ctx.save();
  ctx.filter    = "blur(6px)";
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";

  for (const cloud of clouds) {
    const offsets = [
      { dx: 0,                dy: 0,              scale: 1.0  },
      { dx: -cloud.r * 0.65,  dy: cloud.r * 0.2,  scale: 0.72 },
      { dx:  cloud.r * 0.65,  dy: cloud.r * 0.2,  scale: 0.72 },
    ];
    ctx.beginPath();
    for (const o of offsets) {
      ctx.moveTo(cloud.x + o.dx + cloud.r * o.scale, cloud.y + o.dy);
      ctx.arc(cloud.x + o.dx, cloud.y + o.dy, cloud.r * o.scale, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  ctx.filter = "none";
  ctx.restore();
}

function drawGhost() {
  const MAX_ANGLE  = Math.PI / 7;
  const ANGLE_SCALE = 600;
  const angle = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, ghost.vy / ANGLE_SCALE));

  ctx.save();
  ctx.translate(ghost.x, ghost.y);
  ctx.rotate(angle);

  if (ghostImg) {
    ctx.drawImage(ghostImg, -GHOST_SIZE / 2, -GHOST_SIZE / 2, GHOST_SIZE, GHOST_SIZE);
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-GHOST_SIZE / 2, -GHOST_SIZE / 2, GHOST_SIZE, GHOST_SIZE);
  }

  ctx.restore();
}

function drawPipes() {
  for (const pipe of pipes) {
    const topH   = pipe.gapY - PIPE_GAP / 2;
    const botY   = pipe.gapY + PIPE_GAP / 2;
    const botH   = CANVAS_H - botY;
    const RADIUS = 6;

    ctx.fillStyle = "#5cb85c";
    ctx.beginPath(); ctx.roundRect(pipe.x, 0,    PIPE_WIDTH, topH, [0, 0, RADIUS, RADIUS]); ctx.fill();
    ctx.beginPath(); ctx.roundRect(pipe.x, botY,  PIPE_WIDTH, botH, [RADIUS, RADIUS, 0, 0]); ctx.fill();

    ctx.strokeStyle = "#2d6a2d";
    ctx.lineWidth   = 3;
    ctx.lineJoin    = "round";
    ctx.beginPath(); ctx.roundRect(pipe.x, 0,    PIPE_WIDTH, topH, [0, 0, RADIUS, RADIUS]); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(pipe.x, botY,  PIPE_WIDTH, botH, [RADIUS, RADIUS, 0, 0]); ctx.stroke();

    const STRIPE_W = 10;
    const STRIPE_X = pipe.x + 8;
    ctx.fillStyle  = "rgba(255, 255, 255, 0.18)";
    if (topH > STRIPE_W) { ctx.beginPath(); ctx.roundRect(STRIPE_X, 2,        STRIPE_W, topH - 4, [0, 0, 3, 3]); ctx.fill(); }
    if (botH > STRIPE_W) { ctx.beginPath(); ctx.roundRect(STRIPE_X, botY + 2, STRIPE_W, botH - 4, [3, 3, 0, 0]); ctx.fill(); }
  }
}

function drawHUD() {
  const BAR_H = 40;
  ctx.fillStyle    = "rgba(0,0,0,0.6)";
  ctx.fillRect(0, CANVAS_H - BAR_H, CANVAS_W, BAR_H);
  ctx.fillStyle    = "#ffffff";
  ctx.font         = "16px monospace";
  ctx.textAlign    = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`Score: ${score} | High: ${highScore}`, CANVAS_W / 2, CANVAS_H - BAR_H / 2);
}

// ─── Physics & pipes ─────────────────────────────────────────────────────────
function updateGhost(dt) {
  ghost.vy += GRAVITY * dt;
  ghost.y  += ghost.vy * dt;
  if (ghost.y < GHOST_SIZE / 2) {
    ghost.y  = GHOST_SIZE / 2;
    ghost.vy = 0;
  }
}

function spawnPipes() {
  const rightmostX = pipes.length > 0 ? pipes[pipes.length - 1].x : -Infinity;
  if (pipes.length === 0 || rightmostX <= CANVAS_W - PIPE_INTERVAL) {
    const rawGapY = PIPE_GAP_MIN_Y + Math.random() * (PIPE_GAP_MAX_Y - PIPE_GAP_MIN_Y);
    const gapY    = Math.max(PIPE_GAP_MIN_Y, Math.min(PIPE_GAP_MAX_Y, rawGapY));
    pipes.push({ x: pipes.length === 0 ? CANVAS_W + 150 : CANVAS_W, gapY, scored: false });
  }
}

function updatePipes(dt) {
  for (const pipe of pipes) pipe.x -= PIPE_SPEED * dt;
}

function cullPipes() {
  pipes = pipes.filter(pipe => pipe.x + PIPE_WIDTH >= 0);
}

// ─── Collision & scoring ──────────────────────────────────────────────────────
function checkCollisions() {
  const MARGIN   = 4;
  const halfSize = GHOST_SIZE / 2 - MARGIN;
  const gLeft    = ghost.x - halfSize;
  const gRight   = ghost.x + halfSize;
  const gTop     = ghost.y - halfSize;
  const gBottom  = ghost.y + halfSize;

  if (ghost.y + GHOST_SIZE / 2 >= CANVAS_H) return true;

  for (const pipe of pipes) {
    const topPipeBottom = pipe.gapY - PIPE_GAP / 2;
    if (gRight > pipe.x && gLeft < pipe.x + PIPE_WIDTH && gTop < topPipeBottom && gBottom > 0)
      return true;

    const bottomPipeTop = pipe.gapY + PIPE_GAP / 2;
    if (gRight > pipe.x && gLeft < pipe.x + PIPE_WIDTH && gBottom > bottomPipeTop && gTop < CANVAS_H)
      return true;
  }

  return false;
}

function checkScoring() {
  for (const pipe of pipes) {
    if (!pipe.scored && ghost.x > pipe.x + PIPE_WIDTH) {
      pipe.scored = true;
      score++;
    }
  }
}

// ─── Reset ────────────────────────────────────────────────────────────────────
function resetGame() {
  score     = 0;
  pipes     = [];
  ghost     = { x: GHOST_X, y: CANVAS_H / 2, vy: 0 };
  gameState = "idle";
  clouds    = [];
  lastTime  = null;
  // highScore is intentionally preserved
}

// ─── Game loop ────────────────────────────────────────────────────────────────
function update(ts) {
  if (lastTime === null) { lastTime = ts; return; }
  let dt = (ts - lastTime) / 1000;
  lastTime = ts;
  dt = Math.min(dt, 0.05);

  if (gameState === "active") {
    updateGhost(dt);
    spawnPipes();
    updatePipes(dt);
    cullPipes();
    checkScoring();
    if (checkCollisions()) {
      gameState = "gameover";
      if (score > highScore) {
        highScore = score;
        try { localStorage.setItem("flappyKiroHighScore", highScore); } catch (_) {}
      }
      if (gameOverSound) { gameOverSound.currentTime = 0; gameOverSound.play().catch(() => {}); }
    }
  }
}

function render() {
  drawBackground();
  drawClouds();
  drawPipes();
  drawGhost();
  drawHUD();

  if (gameState === "idle") {
    ctx.fillStyle    = "rgba(0,0,0,0.35)";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle    = "#ffffff";
    ctx.font         = "bold 20px monospace";
    ctx.textAlign    = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Click or press Space to start", CANVAS_W / 2, CANVAS_H / 2);
  }

  if (gameState === "gameover") {
    ctx.fillStyle    = "rgba(0,0,0,0.5)";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle    = "#ff4444";
    ctx.font         = "bold 36px monospace";
    ctx.textAlign    = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Game Over", CANVAS_W / 2, CANVAS_H / 2 - 20);
    ctx.fillStyle = "#ffffff";
    ctx.font      = "18px monospace";
    ctx.fillText("Click or press Space to restart", CANVAS_W / 2, CANVAS_H / 2 + 20);
  }
}

function gameLoop(ts) {
  update(ts);
  render();
  rafHandle = requestAnimationFrame(gameLoop);
}

// Pause loop when tab is hidden to save CPU
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (rafHandle !== null) { cancelAnimationFrame(rafHandle); rafHandle = null; lastTime = null; }
  } else {
    if (rafHandle === null) { rafHandle = requestAnimationFrame(gameLoop); }
  }
});

// ─── Entry point ──────────────────────────────────────────────────────────────
loadAssets().then(init);
