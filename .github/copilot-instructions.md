# GitHub Copilot Instructions for Vue Tetris H5

This workspace contains a high-performance Tetris game built with Vue 3 and a custom Game Engine.

## 1. Project Architecture

### Core Stack
- **Framework**: Vue 3 (Composition API) + Vite.
- **Entry**: `src/main.js` -> `src/App.vue`.
- **State Management**: Custom Composables (`src/composables/`) using `ref`/`reactive`.
- **Styling**: CSS Variables, scoped CSS, and separate files in `src/styles/`.
- **Build**: `npm run dev` (Vite).

### Game Engine (`src/game/`)
- **Decoupled Architecture**: The game logic is a standalone JS engine, independent of Vue.
- **Main Loop**: `TetrisEngine` (`src/game/core/TetrisEngine.js`) runs a `requestAnimationFrame` loop.
- **Rendering**: `TetrisRenderer` (`src/game/systems/TetrisRenderer.js`) handles Canvas 2D drawing.
- **Data Models**:
  - `Arena`: Grid data, collision detection, line clearing.
  - `Piece`: Tetromino state (x, y, rotation, shape).

## 2. Key Patterns & Conventions

### Vue <-> Engine Bridge
- **`useGameLogic.js`**: The critical bridge. It initializes `TetrisEngine` and exposes reactive state to Vue components.
- **Reactivity**:
  - **Vue Side**: Score, Level, Game Over state are reactive refs.
  - **Engine Side**: Imperative logic. Updates are sent to Vue via callbacks (e.g., `onScore`).
- **Canvas Refs**: `ref`s for `<canvas>` elements are passed from Vue templates to the Engine during initialization.

### Rendering System
- **Strategy Pattern for Themes**:
  - Themes are defined in `src/game/themes/`.
  - Each theme exports `draw` and `lock` functions.
  - `TetrisRenderer` dynamically loads and switches strategies based on score (`THEME_THRESHOLDS` in `src/game/config/gameConfig.js`).
- **Optimization**:
  - **Off-screen Canvas**: Static blocks (locked pile) are drawn to an off-screen canvas.
  - **Dirty Flag**: The static layer is only redrawn when `isDirty` is true (e.g., after a piece locks or lines clear).

### Game Logic
- **Rules**: SRS / SRS+ rotation (I 90° uses SRS+, S/Z/I 180° use TETR.IO 2-test kicks), 7-Bag Randomizer, T-Spin 3-corner + All-Mini+ Mini fallback, full All-Spin for non-T pieces.
- **AI System**: `TetrisAI.js` implements a heuristic-based bot for auto-play/demo mode.
- **Systems**:
  - `ParticleSystem`: Visual effects (confetti, explosions).
  - `SoundManager`: Audio feedback.
  - `BombSystem`: Special mechanic for bomb blocks (core optional mechanic, disabled by default via `BOMB_BAG_PROBABILITY = 0`).

## 3. Critical Workflows

- **Adding a New Theme**:
  1. Create `src/game/themes/myTheme.js` implementing `draw` and `lock`.
  2. Register in `src/game/themes/registry.js` (`THEME_LOADERS`).
  3. Add to `THEME_THRESHOLDS` in `src/game/config/gameConfig.js`.
- **Modifying Game Rules**:
  - Rotation/Kick tables: `src/game/utils/Rules.js`.
  - Scoring logic: `src/game/systems/ScoringSystem.js`.
- **UI Updates**:
  - Modify components in `src/components/`.
  - Update state logic in `src/composables/`.

## 4. File Structure Highlights

- `src/game/core/TetrisEngine.js`: The game loop and state machine.
- `src/composables/useGameLogic.js`: The glue code.
- `src/game/systems/TetrisRenderer.js`: Rendering logic and theme management.
- `src/game/ai/TetrisAI.js`: AI bot logic.
- `src/game/config/`: Constants and configuration.
