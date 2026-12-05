# Implementation Plan: Flappy Kiro

## Overview

Implement the complete Flappy Kiro browser game as a single `app/index.html` file using vanilla JavaScript and HTML5 Canvas. Tasks are ordered so that each step produces runnable, integrated code — no orphaned logic. The sequence proceeds from scaffolding → core physics → pipes → collision/scoring → HUD/audio → wiring → property tests.

## Tasks

- [x] 1. Scaffold `app/index.html` with canvas, constants, and asset loading
  - Create `app/index.html` with an HTML5 `<canvas>` element sized to `CANVAS_W × CANVAS_H` (480 × 640).
  - Define all top-level constants: `CANVAS_W`, `CANVAS_H`, `GRAVITY`, `FLAP_VELOCITY`, `PIPE_SPEED`, `PIPE_WIDTH`, `PIPE_GAP`, `PIPE_INTERVAL`, `PIPE_GAP_MIN_Y`, `PIPE_GAP_MAX_Y`, `GHOST_SIZE`, `GHOST_X`.
  - Implement a promise-based asset loader that resolves after `ghostImg` (`app/assets/ghosty.png`) fires `load` and `jumpSound` / `gameOverSound` (`app/assets/jump.wav`, `app/assets/game_over.wav`) fire `canplaythrough` or time out after 3 s. Fall back to a colored rectangle if the image fails; proceed silently if audio fails.
  - Declare mutable state variables: `gameState`, `score`, `highScore`, `pipes`, `lastTime`, `ghost`, `clouds`.
  - _Requirements: 1.1, 1.7, 6.1, 6.2_

- [ ] 2. Implement background, clouds, and ghost rendering
  - [ ] 2.1 Implement `drawBackground()`
    - Fill the canvas with the light-blue background color.
    - Overlay a subtle sketchy crosshatch pattern using thin semi-transparent strokes.
    - _Requirements: 1.2_

  - [ ] 2.2 Implement `drawClouds()`
    - Initialise the static `clouds` array (5–7 entries) with random `{x, y, r}` values on first call.
    - Draw each cloud as overlapping white circles with a slight blur (`ctx.filter`).
    - _Requirements: 1.3_

  - [ ] 2.3 Implement `drawGhost()`
    - Draw `ghostImg` centered on `ghost.x, ghost.y` at `GHOST_SIZE × GHOST_SIZE`.
    - Apply a small canvas rotation derived from `ghost.vy` (tilts down when falling, levels when flapping).
    - Fall back to a filled rectangle when `ghostImg` has not loaded.
    - _Requirements: 1.5, 1.7_

  - [ ]* 2.4 Write unit tests for ghost rotation direction
    - Assert that a positive `vy` (falling) produces a positive rotation angle and a negative `vy` produces zero or negative rotation.
    - _Requirements: 1.7_

- [ ] 3. Implement ghost physics and input handling
  - [ ] 3.1 Implement `updateGhost(dt)`
    - Apply `GRAVITY * dt` to `ghost.vy` each frame (Active State only).
    - Update `ghost.y += ghost.vy * dt`.
    - Clamp `ghost.y` to a minimum of `GHOST_SIZE / 2` (ceiling).
    - _Requirements: 2.3, 2.4, 4.3_

  - [ ]* 3.2 Write property test for ghost physics update (Property 2)
    - **Property 2: Ghost physics update is consistent**
    - **Validates: Requirements 2.3, 2.4**
    - Use `fast-check` to generate random positive `dt` and `vy` values; call `updateGhost(dt)`; assert velocity increased by `GRAVITY * dt` and position shifted by previous `vy * dt` (before ceiling clamp).

  - [ ]* 3.3 Write property test for ceiling clamp (Property 6)
    - **Property 6: Ghost is clamped to canvas ceiling**
    - **Validates: Requirements 4.3**
    - Use `fast-check` to apply arbitrary sequences of flap impulses; assert `ghost.y >= GHOST_SIZE / 2` always holds after each `updateGhost(dt)` call.

  - [ ] 3.4 Implement `handleInput()` and state transitions
    - Attach `handleInput` to `canvas` `click` and `window` `keydown` (Space key only).
    - `"idle"` → transition to `"active"`, set `ghost.vy = FLAP_VELOCITY`, play `jumpSound`.
    - `"active"` → set `ghost.vy = FLAP_VELOCITY`, play `jumpSound`.
    - `"gameover"` → call `resetGame()`.
    - Do nothing (no flap, no sound) in `"idle"` or `"gameover"` for ghost velocity.
    - _Requirements: 2.1, 2.2, 2.5, 6.1, 6.3, 7.1_

  - [ ]* 3.5 Write property test for flap rejection outside Active State (Property 5)
    - **Property 5: Flap impulse and jump sound are rejected outside Active State**
    - **Validates: Requirements 2.5, 6.3**
    - Use `fast-check` to generate arbitrary input events in `"idle"` and `"gameover"` states; assert `ghost.vy !== FLAP_VELOCITY` and `jumpSound.play` was not called.

- [ ] 4. Implement pipe system
  - [ ] 4.1 Implement `spawnPipes()`
    - Append a new pipe pair to `pipes` when the rightmost pipe's `x` is ≤ `CANVAS_W - PIPE_INTERVAL` (or `pipes` is empty).
    - Generate `gapY` via `Math.random()` and clamp to `[PIPE_GAP_MIN_Y, PIPE_GAP_MAX_Y]`.
    - Initialise `scored: false`.
    - _Requirements: 3.1, 3.4_

  - [ ]* 4.2 Write property test for gap reachability (Property 1)
    - **Property 1: Gap is always reachable**
    - **Validates: Requirements 3.4**
    - Use `fast-check` to stub `Math.random` with arbitrary values; call `spawnPipes()`; assert every generated `gapY` satisfies `PIPE_GAP_MIN_Y ≤ gapY ≤ PIPE_GAP_MAX_Y`.

  - [ ] 4.3 Implement `updatePipes(dt)` and `cullPipes()`
    - `updatePipes(dt)`: subtract `PIPE_SPEED * dt` from every pipe's `x`.
    - `cullPipes()`: remove pipes where `x + PIPE_WIDTH < 0`.
    - _Requirements: 3.2, 3.5_

  - [ ]* 4.4 Write property test for pipe scroll speed (Property 8)
    - **Property 8: Pipes scroll at constant speed**
    - **Validates: Requirements 3.2**
    - Use `fast-check` to generate random positive `dt` and pipe arrays; call `updatePipes(dt)`; assert every pipe's `x` decreased by exactly `PIPE_SPEED * dt`.

  - [ ]* 4.5 Write property test for off-screen pipe culling (Property 7)
    - **Property 7: Off-screen pipes are culled**
    - **Validates: Requirements 3.5**
    - Use `fast-check` to generate pipes with arbitrary `x ≤ -PIPE_WIDTH`; call `cullPipes()`; assert none remain in `pipes`.

  - [ ] 4.6 Implement `drawPipes()`
    - Render each pipe pair: top pipe from `y=0` to `gapY - PIPE_GAP/2`; bottom pipe from `gapY + PIPE_GAP/2` to `CANVAS_H`.
    - Use `roundRect` with a green fill and a sketchy outline stroke.
    - _Requirements: 3.3, 3.6_

- [ ] 5. Implement collision detection and scoring
  - [ ] 5.1 Implement `checkCollisions()`
    - Compute ghost AABB (inset by a small forgiveness margin).
    - Return `true` if ghost AABB overlaps any pipe's top rect or bottom rect.
    - Return `true` if ghost bottom edge (`ghost.y + GHOST_SIZE/2`) ≥ `CANVAS_H`.
    - Return `false` otherwise.
    - _Requirements: 4.1, 4.2_

  - [ ]* 5.2 Write unit tests for collision detection
    - Assert `true` for ghost overlapping top pipe, bottom pipe, and floor (concrete examples).
    - Assert `false` for ghost centered in gap, at exact gap boundaries, and comfortably inside.
    - _Requirements: 4.1, 4.2_

  - [ ] 5.3 Implement `checkScoring()`
    - Iterate `pipes`; when `ghost.x > pipe.x + PIPE_WIDTH / 2` and `pipe.scored === false`, set `pipe.scored = true` and increment `score`.
    - _Requirements: 5.1_

  - [ ]* 5.4 Write property test for single-point scoring (Property 3)
    - **Property 3: Each pipe pair contributes exactly one point**
    - **Validates: Requirements 5.1**
    - Use `fast-check` to generate a passed pipe and call `checkScoring()` across many frames; assert `pipe.scored` flips exactly once and score increases by exactly 1.

- [ ] 6. Checkpoint — Core game loop integration
  - Wire `update(dt)` and `render()` into a `requestAnimationFrame` loop. `update` calls `updateGhost`, `spawnPipes`, `updatePipes`, `cullPipes`, `checkCollisions`, and `checkScoring` when `gameState === "active"`. `render` calls `drawBackground`, `drawClouds`, `drawPipes`, `drawGhost`, and `drawHUD` every frame. Cap `dt` at 50 ms. Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 2.3, 2.4, 3.1, 3.2, 4.1, 4.2_

- [ ] 7. Implement HUD, localStorage, and game-over/reset flow
  - [ ] 7.1 Implement `loadHighScore()` and `saveHighScore(n)`
    - `loadHighScore()`: reads `localStorage` key, returns integer or `0`; wraps in `try/catch`.
    - `saveHighScore(n)`: writes to `localStorage`; wraps in `try/catch`.
    - _Requirements: 5.4_

  - [ ]* 7.2 Write property test for high score round-trip (Property 4)
    - **Property 4: High score persistence round-trip**
    - **Validates: Requirements 5.4**
    - Use `fast-check` to generate arbitrary non-negative integers; call `saveHighScore(n)` then `loadHighScore()`; assert equality.

  - [ ] 7.3 Implement `drawHUD()`
    - Render the dark status bar at the bottom of the canvas.
    - Display `Score: X | High: X` using a monospace font via the Canvas 2D API.
    - _Requirements: 1.4, 5.2, 5.5_

  - [ ]* 7.4 Write property test for HUD content (Property 9)
    - **Property 9: HUD always displays current score and high score**
    - **Validates: Requirements 1.4, 5.2, 5.5**
    - Use `fast-check` to generate random non-negative integer pairs `(score, highScore)`; call `drawHUD()` with a mock `ctx`; assert rendered text contains both values.

  - [ ] 7.5 Implement game-over transition logic
    - In `update(dt)`, when `checkCollisions()` returns `true`: set `gameState = "gameover"`, play `gameOverSound`, and update high score via `saveHighScore` if `score > highScore`.
    - Display the Game Over overlay and restart prompt in `render()` when `gameState === "gameover"`.
    - _Requirements: 4.4, 4.5, 4.6, 5.3_

  - [ ]* 7.6 Write property test for high score update on game over (Property 10)
    - **Property 10: High score is updated when current score exceeds it**
    - **Validates: Requirements 5.3**
    - Use `fast-check` to generate pairs `(score, highScore)` where `score > highScore`; simulate the game-over transition; assert stored high score equals `score`.

  - [ ] 7.7 Implement `resetGame()`
    - Zero `score`, clear `pipes`, reposition `ghost` to starting coords, set `gameState = "idle"`.
    - Preserve `highScore`.
    - _Requirements: 7.1, 7.2, 7.3_

  - [ ]* 7.8 Write unit tests for `resetGame()`
    - Assert score is 0, pipes array is empty, ghost is at starting position, `gameState` is `"idle"`, and `highScore` is unchanged.
    - _Requirements: 7.1, 7.2_

  - [ ]* 7.9 Write property test for high score preserved on reset (Property 11)
    - **Property 11: High score is preserved across game resets**
    - **Validates: Requirements 7.2**
    - Use `fast-check` to generate arbitrary high score values; call `resetGame()`; assert `highScore` is unchanged after reset.

- [ ] 8. Implement Idle State overlay and start prompt
  - Render the start prompt ("Click or press Space to start") in `render()` when `gameState === "idle"`.
  - Ghost should be drawn at its starting position in Idle State.
  - _Requirements: 1.5, 1.6, 7.3_

- [ ] 9. Final checkpoint — Full integration and smoke test readiness
  - Verify that all three state transitions work end-to-end: Idle → Active → Game Over → Idle.
  - Confirm audio plays on flap and on game over.
  - Confirm score increments and high score persists across resets.
  - Ensure all automated tests pass, ask the user if questions arise.
  - _Requirements: 1.1–1.7, 2.1–2.5, 3.1–3.6, 4.1–4.6, 5.1–5.5, 6.1–6.3, 7.1–7.3_

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP build.
- All property tests use [fast-check](https://github.com/dubzzz/fast-check) and run in Node without a browser. Pure game-logic functions must be extractable (or duplicated) into a testable module outside the HTML file for Node execution.
- Each task references specific requirements for traceability.
- Checkpoints (tasks 6 and 9) ensure incremental validation at meaningful milestones.
- Property tests validate universal correctness properties; unit tests cover concrete examples and edge cases.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3"] },
    { "id": 2, "tasks": ["2.4", "3.1"] },
    { "id": 3, "tasks": ["3.2", "3.3", "3.4"] },
    { "id": 4, "tasks": ["3.5", "4.1"] },
    { "id": 5, "tasks": ["4.2", "4.3"] },
    { "id": 6, "tasks": ["4.4", "4.5", "4.6", "5.1"] },
    { "id": 7, "tasks": ["5.2", "5.3"] },
    { "id": 8, "tasks": ["5.4", "6"] },
    { "id": 9, "tasks": ["7.1"] },
    { "id": 10, "tasks": ["7.2", "7.3"] },
    { "id": 11, "tasks": ["7.4", "7.5"] },
    { "id": 12, "tasks": ["7.6", "7.7"] },
    { "id": 13, "tasks": ["7.8", "7.9"] },
    { "id": 14, "tasks": ["8"] },
    { "id": 15, "tasks": ["9"] }
  ]
}
```
