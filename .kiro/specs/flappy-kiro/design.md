# Design Document

## Overview

Flappy Kiro is a self-contained, browser-based endless scroller game implemented as a single HTML file with no external dependencies, build tools, or frameworks. The player controls a ghost character (Kiro) through a series of vertical pipe obstacles using click or Space-bar input.

The entire implementation lives in `app/index.html`. All game logic, rendering, physics, and state management are written in vanilla JavaScript and rendered onto an HTML5 `<canvas>` element. Existing assets (`ghosty.png`, `jump.wav`, `game_over.wav`) are loaded at startup.

The game cycles through three states — **Idle**, **Active**, and **Game Over** — driven by a single `requestAnimationFrame` game loop. The high score is persisted to `localStorage`.

---

## Architecture

The game follows a simple, flat module pattern inside a single `<script>` tag. There are no classes, modules, or bundlers — just grouped constants, state objects, and functions called from the game loop.

```mermaid
flowchart TD
    Load["Page Load\n(asset loading)"] --> Idle
    Idle -->|"Click / Space"| Active
    Active -->|"Collision / floor"| GameOver
    GameOver -->|"Click / Space"| Idle

    subgraph GameLoop["requestAnimationFrame loop"]
        Update["update(dt)\n• physics\n• pipe scroll\n• collision\n• scoring"] --> Render["render()\n• background\n• clouds\n• pipes\n• ghost\n• HUD"]
    end

    Active --> GameLoop
```

**Key design decisions:**

- **Single HTML file**: The simplest possible delivery — no server, no build step. The player opens `app/index.html` in any modern browser.
- **`requestAnimationFrame` with delta-time capping**: Ensures consistent physics across different refresh rates. Delta time is capped at 50 ms to prevent large jumps after tab switching.
- **State machine via a string variable**: Three states (`"idle"`, `"active"`, `"gameover"`) gate all update and input logic cleanly without inheritance or complex dispatch.
- **Procedural pipe generation**: Pipes are stored in a plain array; new ones are appended when the rightmost pipe crosses a spawn threshold, and off-screen ones are shifted out.

---

## Components and Interfaces

### 1. Canvas and Rendering Context

```
canvas  — HTMLCanvasElement, fixed width × height (e.g. 480 × 640)
ctx     — CanvasRenderingContext2D, used for all drawing
```

The canvas dimensions are defined as top-level constants (`CANVAS_W`, `CANVAS_H`) and applied once on load.

### 2. Asset Loader

Loads all assets before the first frame is drawn.

| Asset | Variable | Type |
|-------|----------|------|
| `app/assets/ghosty.png` | `ghostImg` | `HTMLImageElement` |
| `app/assets/jump.wav` | `jumpSound` | `HTMLAudioElement` |
| `app/assets/game_over.wav` | `gameOverSound` | `HTMLAudioElement` |

A simple promise-based loader waits for both the image `load` event and audio `canplaythrough` events (or a timeout fallback) before entering the game loop.

### 3. Game State

A single string variable `gameState` holds `"idle"`, `"active"`, or `"gameover"`. All update and input branches gate on this value.

### 4. Ghost

The ghost is a plain object with the properties described in the Data Models section. The `updateGhost(dt)` function applies gravity and clamps the ghost to the top boundary. The `drawGhost()` function draws `ghostImg` centered on `ghost.x, ghost.y` with a small rotation derived from `ghost.vy` (tilts down when falling, levels when flapping).

### 5. Pipe System

`pipes` is an array of pipe-pair objects. Each frame during Active State:
1. `spawnPipes()` checks whether a new pair is needed (based on horizontal distance from the last pipe).
2. `updatePipes(dt)` moves every pipe left by `PIPE_SPEED * dt`.
3. `cullPipes()` removes any pipe whose `x + PIPE_WIDTH < 0`.
4. `drawPipes()` renders each pair using rounded rectangles in a green fill with a sketchy outline stroke.

### 6. Collision Detection

`checkCollisions()` runs once per frame during Active State and returns a boolean. It checks:
- Ghost AABB vs. each pipe's top-rect and bottom-rect (with a small inset margin for forgiveness).
- Ghost bottom edge vs. canvas floor.
- Ghost top edge vs. canvas ceiling (clamped, not fatal).

### 7. Scoring

`checkScoring()` iterates the pipe array each frame. When `ghost.x > pipe.x + PIPE_WIDTH / 2` and `pipe.scored === false`, it sets `pipe.scored = true` and increments `score`.

### 8. HUD

`drawHUD()` renders the dark status bar at the bottom of the canvas. Text is drawn with the canvas 2D API using a monospace font.

### 9. Background and Clouds

`drawBackground()` fills the canvas with a light blue color and overlays a subtle sketchy crosshatch pattern drawn with thin semi-transparent strokes.

`clouds` is a small static array of `{x, y, r}` objects that are drawn as overlapping white circles with a slight blur. Clouds do not move.

### 10. Input Handler

A single function `handleInput()` is attached to both `canvas` `click` and `window` `keydown` (filtering for Space). It branches on `gameState`:
- `"idle"` → transition to `"active"`, apply first flap.
- `"active"` → apply flap to ghost.
- `"gameover"` → call `resetGame()`.

### 11. Local Storage

`saveHighScore(score)` and `loadHighScore()` wrap `localStorage.setItem` / `getItem` with a try/catch to handle private-browsing environments gracefully.

---

## Data Models

### Constants

```javascript
const CANVAS_W        = 480;
const CANVAS_H        = 640;
const GRAVITY         = 1800;   // px/s²
const FLAP_VELOCITY   = -520;   // px/s (upward)
const PIPE_SPEED      = 220;    // px/s
const PIPE_WIDTH      = 70;     // px
const PIPE_GAP        = 160;    // px (vertical gap between top and bottom pipe)
const PIPE_INTERVAL   = 230;    // px (horizontal distance between pipe pairs)
const PIPE_GAP_MIN_Y  = 80;     // px from top — minimum gap center position
const PIPE_GAP_MAX_Y  = CANVAS_H - 100 - 80; // px — maximum gap center position
const GHOST_SIZE      = 48;     // px (sprite render size, square)
const GHOST_X         = 100;    // px — fixed horizontal position
```

### Ghost Object

```javascript
ghost = {
  x:  Number,   // fixed horizontal position (GHOST_X)
  y:  Number,   // vertical center, pixels from top
  vy: Number,   // vertical velocity, px/s (positive = downward)
}
```

### Pipe Object

```javascript
{
  x:       Number,   // left edge of the pipe pair
  gapY:    Number,   // vertical center of the gap
  scored:  Boolean,  // true once the ghost has passed this pipe
}
```

Derived values used at render/collision time:
- Top pipe rect: `{ x, y: 0, w: PIPE_WIDTH, h: gapY - PIPE_GAP/2 }`
- Bottom pipe rect: `{ x, y: gapY + PIPE_GAP/2, w: PIPE_WIDTH, h: CANVAS_H - (gapY + PIPE_GAP/2) }`

### Cloud Object

```javascript
{
  x: Number,   // center x
  y: Number,   // center y
  r: Number,   // base radius for the blob cluster
}
```

### Mutable Game State

```javascript
let gameState  = "idle";   // "idle" | "active" | "gameover"
let score      = 0;
let highScore  = 0;        // loaded from localStorage on init
let pipes      = [];       // Array<PipeObject>
let lastTime   = null;     // DOMHighResTimeStamp for delta-time calculation
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Gap is always reachable

*For any* randomly generated pipe pair, the gap center (`gapY`) shall satisfy `PIPE_GAP_MIN_Y ≤ gapY ≤ PIPE_GAP_MAX_Y`, guaranteeing the gap is fully visible and reachable within the canvas.

**Validates: Requirements 3.4**

### Property 2: Ghost physics update is consistent

*For any* positive delta-time value `dt`, after `updateGhost(dt)` runs in Active State, the ghost's vertical velocity shall increase by `GRAVITY * dt` and the ghost's vertical position shall change by the previous velocity multiplied by `dt` (before ceiling clamping).

**Validates: Requirements 2.3, 2.4**

### Property 3: Each pipe pair contributes exactly one point

*For any* pipe pair, `checkScoring()` shall set `pipe.scored = true` exactly once, incrementing the score by exactly 1 per pipe pair regardless of how many frames the ghost spends past it. As a consequence, the score never decreases across any sequence of frames.

**Validates: Requirements 5.1**

### Property 4: High score persistence round-trip

*For any* non-negative integer `n`, calling `saveHighScore(n)` followed by `loadHighScore()` shall return the same value `n`.

**Validates: Requirements 5.4**

### Property 5: Flap impulse and jump sound are rejected outside Active State

*For any* input event (click or Space) when `gameState` is `"idle"` or `"gameover"`, the ghost's `vy` shall not be set to `FLAP_VELOCITY` and `jumpSound.play()` shall not be called.

**Validates: Requirements 2.5, 6.3**

### Property 6: Ghost is clamped to canvas ceiling

*For any* sequence of flap impulses applied via `updateGhost(dt)`, the ghost's `y` coordinate shall never fall below `GHOST_SIZE / 2` (the top boundary).

**Validates: Requirements 4.3**

### Property 7: Off-screen pipes are culled

*For any* pipe pair whose `x + PIPE_WIDTH < 0`, after `cullPipes()` runs, that pipe shall no longer be present in the `pipes` array.

**Validates: Requirements 3.5**

### Property 8: Pipes scroll at constant speed

*For any* positive `dt` and array of pipe objects at arbitrary `x` positions, after `updatePipes(dt)` runs, every pipe's `x` shall have decreased by exactly `PIPE_SPEED * dt`.

**Validates: Requirements 3.2**

### Property 9: HUD always displays current score and high score

*For any* non-negative integer values of `score` and `highScore`, calling `drawHUD()` shall produce rendered text that contains both values.

**Validates: Requirements 1.4, 5.2, 5.5**

### Property 10: High score is updated when current score exceeds it

*For any* pair `(score, highScore)` where `score > highScore`, after the game transitions to Game Over State, the stored high score shall equal `score`.

**Validates: Requirements 5.3**

### Property 11: High score is preserved across game resets

*For any* high score value `n` stored before `resetGame()` is called, the high score shall still equal `n` after the reset completes.

**Validates: Requirements 7.2**

---

## Error Handling

### Asset Loading Failures

If `ghostImg` fails to load, the game substitutes a colored rectangle so gameplay still functions. Audio load failures are silent — the game proceeds without sound rather than blocking startup. All asset loading errors are caught and logged to the console.

### localStorage Unavailability

`saveHighScore` and `loadHighScore` wrap every access in a `try/catch`. If `localStorage` is unavailable (private browsing, storage quota exceeded), the high score defaults to `0` for the session and is not persisted. No error is shown to the player.

### Animation Frame / Tab Visibility

Delta time is capped at 50 ms. If the tab is hidden and then shown, the first frame after re-activation uses the capped value instead of the actual elapsed time, preventing the ghost from teleporting through pipes.

### Invalid Pipe Gap Position

`spawnPipes()` clamps the random `gapY` value between `PIPE_GAP_MIN_Y` and `PIPE_GAP_MAX_Y` before constructing the pipe object. This ensures no pipe is ever spawned with an unreachable gap regardless of the random number generated.

---

## Testing Strategy

Flappy Kiro is a browser game whose core logic consists of pure numeric functions (physics update, gap clamping, scoring, pipe culling, localStorage round-trip) alongside rendering and input-event code. The pure functions are well-suited to property-based testing; the rendering and DOM-interaction code is tested with example-based unit tests.

### Property-Based Testing

**Library:** [fast-check](https://github.com/dubzzz/fast-check) (JavaScript, runs in Node without a browser)

**Configuration:** Each property test runs a minimum of 100 iterations.

**Tag format:** `// Feature: flappy-kiro, Property N: <property_text>`

| Property | Test description |
|----------|-----------------|
| P1 — Gap reachable | Generate arbitrary random seeds via `Math.random()` stub; assert `gapY` within `[PIPE_GAP_MIN_Y, PIPE_GAP_MAX_Y]` for every generated pipe pair. |
| P2 — Physics update | Generate random positive `dt` and `vy` values; call `updateGhost(dt)`; assert velocity increases by `GRAVITY * dt` and position shifts by `vy * dt`. |
| P3 — Pipe scored once | Generate a passed pipe; call `checkScoring()` across many frames; assert `pipe.scored` flips exactly once and score increases by exactly 1. |
| P4 — High score round-trip | Generate arbitrary non-negative integers; call `saveHighScore(n)` then `loadHighScore()`; assert equality. |
| P5 — Flap/sound rejected outside Active | Generate arbitrary input events in `"idle"` / `"gameover"` states; assert `ghost.vy !== FLAP_VELOCITY` and `jumpSound.play` not called. |
| P6 — Ceiling clamp | Apply arbitrary sequences of flap impulses via `updateGhost(dt)`; assert `ghost.y >= GHOST_SIZE / 2` always. |
| P7 — Pipe culling | Generate pipes with arbitrary `x` values ≤ `−PIPE_WIDTH`; call `cullPipes()`; assert none remain in `pipes`. |
| P8 — Pipe scroll speed | Generate random `dt` and pipe arrays; call `updatePipes(dt)`; assert every pipe's `x` decreased by exactly `PIPE_SPEED * dt`. |
| P9 — HUD content | Generate random score/highScore integers; call `drawHUD()` with a mock context; assert output text contains both values. |
| P10 — High score update on game over | Generate pairs `(score, highScore)` where `score > highScore`; simulate game over; assert stored high score equals `score`. |
| P11 — High score preserved on reset | Generate arbitrary high score values; call `resetGame()`; assert high score is unchanged. |

### Unit / Example-Based Tests

- Collision detection returns `true` when ghost AABB overlaps a pipe rect (concrete examples for top pipe, bottom pipe, floor).
- Collision detection returns `false` when ghost is centered in the gap (at exact gap boundaries and comfortably inside).
- `resetGame()` zeroes the score, clears the pipe array, repositions the ghost, and sets `gameState` to `"idle"`.
- `drawHUD()` renders text that includes the current score and high score values (verified by inspecting canvas draw calls via a mock context).
- Input during Game Over State triggers `resetGame()` and not a flap.

### Integration / Manual Smoke Tests

Because the game is a single HTML file rendered in a browser, end-to-end behavior (audio playback, pixel-perfect rendering, full game-loop timing) is verified by opening `app/index.html` in a browser and exercising each game state manually:

1. Page loads — ghost appears in Idle State, start prompt visible.
2. Click/Space — transitions to Active State, pipes appear and scroll.
3. Fly through a pipe gap — score increments.
4. Hit a pipe — game-over sound plays, Game Over message shown.
5. Reload — high score preserved from localStorage.
6. Click/Space on Game Over — resets cleanly to Idle State.
