# Requirements Document

## Introduction

Flappy Kiro is a browser-based endless scroller game inspired by Flappy Bird. The player controls Kiro — a ghost character — navigating through a series of vertical pipe obstacles by tapping or clicking to make the ghost flap upward. The game runs entirely in a web browser with no installation required, features a retro hand-drawn visual style, and uses existing image and audio assets already present in the project.

## Glossary

- **Game**: The Flappy Kiro browser application.
- **Ghost**: The player-controlled character, rendered using the `ghosty.png` sprite.
- **Pipe**: An obstacle consisting of a top pipe and a bottom pipe with a gap between them through which the Ghost must pass.
- **Gap**: The vertical opening between a top pipe and a bottom pipe that the Ghost must fly through.
- **Score**: The count of Pipe pairs the Ghost has successfully passed through in the current session.
- **High Score**: The highest Score achieved across all sessions, persisted in browser local storage.
- **Game Loop**: The continuous rendering and physics update cycle that drives gameplay.
- **Idle State**: The state before the player has started a session — the Ghost hovers and the pipes are not yet moving.
- **Active State**: The state during active gameplay — the Ghost and pipes move, gravity applies, and score increments.
- **Game Over State**: The state after a collision — movement stops, the game-over sound plays, and a restart prompt is shown.
- **Canvas**: The HTML5 `<canvas>` element on which the game is rendered.
- **Gravity**: A constant downward acceleration applied to the Ghost during Active State.
- **Flap**: An upward velocity impulse applied to the Ghost in response to a player input event.

---

## Requirements

### Requirement 1: Game Initialization and Display

**User Story:** As a player, I want the game to load instantly in my browser with the correct visual layout, so that I can start playing without any setup.

#### Acceptance Criteria

1. THE Game SHALL render entirely within a single HTML page containing a Canvas element.
2. THE Game SHALL display a light blue background with a hand-drawn sketchy texture across the full Canvas.
3. THE Game SHALL render floating rounded cloud shapes scattered across the background layer behind all other elements.
4. THE Game SHALL render a dark status bar at the bottom of the Canvas displaying the current Score and High Score in the format `Score: X | High: X`.
5. WHEN the Game first loads, THE Game SHALL display the Ghost in the center-left area of the Canvas in Idle State.
6. WHEN the Game first loads, THE Game SHALL display a prompt instructing the player to click or press Space to start.
7. THE Game SHALL use the asset at `app/assets/ghosty.png` as the Ghost sprite.

---

### Requirement 2: Player Input and Ghost Movement

**User Story:** As a player, I want to control the ghost by clicking or pressing Space, so that I can navigate it through the pipes.

#### Acceptance Criteria

1. WHEN the player clicks the Canvas or presses the Space key during Idle State, THE Game SHALL transition to Active State and apply the first Flap to the Ghost.
2. WHEN the player clicks the Canvas or presses the Space key during Active State, THE Game SHALL apply a Flap to the Ghost by setting its vertical velocity to a fixed upward value.
3. WHILE in Active State, THE Game SHALL apply Gravity to the Ghost on every frame, continuously increasing its downward velocity.
4. WHILE in Active State, THE Game SHALL update the Ghost's vertical position each frame based on its current velocity.
5. THE Ghost SHALL NOT be controllable during Game Over State.

---

### Requirement 3: Pipe Obstacles

**User Story:** As a player, I want pipes to continuously scroll toward me, so that the game presents an ongoing challenge.

#### Acceptance Criteria

1. WHILE in Active State, THE Game SHALL spawn new Pipe pairs at regular horizontal intervals off the right edge of the Canvas.
2. WHILE in Active State, THE Game SHALL scroll all Pipe pairs leftward at a constant speed each frame.
3. THE Game SHALL render each Pipe pair as a top pipe extending downward from the top of the Canvas and a bottom pipe extending upward from the bottom of the Canvas, with a Gap between them.
4. THE Game SHALL randomize the vertical position of the Gap within safe bounds so that the Gap is always fully reachable by the Ghost.
5. WHEN a Pipe pair scrolls fully off the left edge of the Canvas, THE Game SHALL remove it from memory.
6. THE Game SHALL render pipes in a green color consistent with the retro hand-drawn aesthetic shown in the reference layout.

---

### Requirement 4: Collision Detection and Game Over

**User Story:** As a player, I want the game to end when I crash into a pipe or the ground, so that my skill is meaningfully tested.

#### Acceptance Criteria

1. WHEN the Ghost's bounding box overlaps with any Pipe's bounding box during Active State, THE Game SHALL transition to Game Over State.
2. WHEN the Ghost's vertical position moves below the bottom boundary of the Canvas during Active State, THE Game SHALL transition to Game Over State.
3. THE Ghost SHALL NOT be able to fly above the top boundary of the Canvas; WHEN the Ghost reaches the top boundary, THE Game SHALL prevent further upward movement.
4. WHEN the Game transitions to Game Over State, THE Game SHALL stop all pipe movement and Ghost physics.
5. WHEN the Game transitions to Game Over State, THE Game SHALL play the audio asset at `app/assets/game_over.wav` once.
6. WHEN the Game transitions to Game Over State, THE Game SHALL display a Game Over message and a prompt to restart.

---

### Requirement 5: Scoring

**User Story:** As a player, I want to see my current score and best score, so that I have a goal to beat each session.

#### Acceptance Criteria

1. WHEN the Ghost fully passes the horizontal position of a Pipe pair's center during Active State, THE Game SHALL increment the Score by 1.
2. THE Game SHALL display the current Score in the status bar throughout the Active State and Game Over State.
3. WHEN the Game transitions to Game Over State and the current Score exceeds the stored High Score, THE Game SHALL update the High Score to the current Score.
4. THE Game SHALL persist the High Score using browser local storage so that it survives page reloads.
5. THE Game SHALL display the High Score in the status bar in all states.

---

### Requirement 6: Audio Feedback

**User Story:** As a player, I want audio cues for my actions, so that the game feels responsive and engaging.

#### Acceptance Criteria

1. WHEN the player triggers a Flap during Active State, THE Game SHALL play the audio asset at `app/assets/jump.wav`.
2. WHEN the Game transitions to Game Over State, THE Game SHALL play the audio asset at `app/assets/game_over.wav` once.
3. THE Game SHALL NOT play the jump sound during Idle State or Game Over State.

---

### Requirement 7: Game Restart

**User Story:** As a player, I want to restart the game quickly after a game over, so that I can try to beat my high score without reloading the page.

#### Acceptance Criteria

1. WHEN the player clicks the Canvas or presses the Space key during Game Over State, THE Game SHALL reset the Score to 0, remove all active Pipe pairs, reposition the Ghost to its starting position, and transition to Idle State.
2. WHEN the Game resets, THE Game SHALL preserve the High Score value from the previous session.
3. WHEN the Game resets, THE Game SHALL display the start prompt again so the player knows they can begin.
