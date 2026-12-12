<template>
  <Teleport to="body">
    <div v-if="visible" class="editor-layer" @click.self="$emit('close')">
      <section class="editor-panel" role="dialog" aria-modal="true" aria-label="自定义训练题面">
        <header class="editor-head">
          <div>
            <span class="editor-kicker">Custom Board</span>
            <h2>自定义题面</h2>
            <p>点击格子摆墙/屋檐，选起始方块。训练模式会检测 T-Spin 和任意 All-Spin。</p>
          </div>
          <button class="editor-close" type="button" aria-label="关闭" @click="$emit('close')">×</button>
        </header>

        <div class="editor-body">
          <div class="editor-grid" role="grid" aria-label="棋盘编辑">
            <button
              v-for="cell in cells"
              :key="cell.key"
              type="button"
              class="editor-cell"
              :class="{ 'is-filled': cell.filled }"
              :aria-label="`第 ${cell.y + 1} 行第 ${cell.x + 1} 列`"
              @click="toggle(cell.x, cell.y)"
            />
          </div>

          <aside class="editor-controls">
            <span class="editor-label">起始方块</span>
            <div class="piece-row">
              <button
                v-for="piece in pieces"
                :key="piece.type"
                type="button"
                class="piece-btn"
                :class="{ 'is-active': selectedPiece === piece.type }"
                :style="{ '--piece-color': piece.color }"
                @click="selectedPiece = piece.type"
              >{{ piece.label }}</button>
            </div>

            <div class="editor-actions">
              <button type="button" @click="fillBase">填底两行</button>
              <button type="button" @click="clearBoard">清空</button>
            </div>

            <button class="editor-start" type="button" @click="start">开始练习</button>
            <p class="editor-hint">无固定目标：每次锁定后，顶部状态条会显示 Spin 类型和消行数。</p>
          </aside>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, ref } from 'vue'
import { BLOCK_TYPES, COLORS, COLS, ROWS } from '../game/config/constants'

defineProps({ visible: Boolean })
const emit = defineEmits(['close', 'start'])

const empty = () => Array.from({ length: ROWS }, () => Array(COLS).fill(0))
const board = ref(empty())
const selectedPiece = ref(BLOCK_TYPES.T)

const pieces = [
    { type: BLOCK_TYPES.T, label: 'T', color: COLORS[BLOCK_TYPES.T] },
    { type: BLOCK_TYPES.S, label: 'S', color: COLORS[BLOCK_TYPES.S] },
    { type: BLOCK_TYPES.Z, label: 'Z', color: COLORS[BLOCK_TYPES.Z] },
    { type: BLOCK_TYPES.J, label: 'J', color: COLORS[BLOCK_TYPES.J] },
    { type: BLOCK_TYPES.L, label: 'L', color: COLORS[BLOCK_TYPES.L] },
    { type: BLOCK_TYPES.I, label: 'I', color: COLORS[BLOCK_TYPES.I] }
]

const cells = computed(() =>
    board.value.flatMap((row, y) =>
        row.map((value, x) => ({ key: `${x}-${y}`, x, y, filled: value !== 0 }))
    )
)

function toggle(x, y) {
    board.value[y][x] = board.value[y][x] ? 0 : BLOCK_TYPES.I
}

function clearBoard() {
    board.value = empty()
}

function fillBase() {
    const next = empty()
    for (let y = ROWS - 2; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) next[y][x] = BLOCK_TYPES.I
    }
    board.value = next
}

function start() {
    emit('start', {
        board: board.value.map(row => [...row]),
        piece: selectedPiece.value
    })
}
</script>

<style scoped>
.editor-layer {
    position: fixed;
    inset: 0;
    z-index: 970;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 18px;
    background: rgba(2, 3, 7, 0.74);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
}

.editor-panel {
    width: min(760px, 100%);
    max-height: 90dvh;
    overflow-y: auto;
    padding: 20px;
    border: 1px solid var(--line-2);
    border-radius: var(--radius-lg);
    background: linear-gradient(180deg, rgba(20, 23, 37, 0.98), rgba(8, 10, 17, 0.99));
    box-shadow: var(--shadow-2), inset 0 1px 0 rgba(255, 255, 255, 0.06);
}

.editor-head {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 16px;
}

.editor-kicker {
    font-family: var(--font-num);
    font-size: 9px;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: var(--brand);
}

.editor-head h2 {
    margin: 5px 0 4px;
    font-size: 23px;
    color: var(--text-1);
}

.editor-head p {
    margin: 0;
    color: var(--text-3);
    font-size: 12px;
    line-height: 1.6;
}

.editor-close {
    width: 32px;
    height: 32px;
    flex: 0 0 32px;
    border-radius: 8px;
    border: 1px solid var(--line-1);
    background: var(--surface-1);
    color: var(--text-2);
    font-size: 19px;
    cursor: pointer;
}

.editor-body {
    display: flex;
    gap: 20px;
    align-items: flex-start;
}

.editor-grid {
    display: grid;
    grid-template-columns: repeat(10, 1fr);
    gap: 2px;
    width: min(300px, 50vw);
    flex: 0 0 auto;
    padding: 5px;
    border: 1px solid var(--line-1);
    border-radius: 8px;
    background: #04050a;
}

.editor-cell {
    width: 100%;
    aspect-ratio: 1;
    padding: 0;
    border: 1px solid rgba(255, 255, 255, 0.045);
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.025);
    cursor: pointer;
}

.editor-cell:hover {
    border-color: rgba(53, 226, 255, 0.35);
}

.editor-cell.is-filled {
    border-color: rgba(255, 255, 255, 0.2);
    background: var(--fx-cyan);
    box-shadow: inset 0 0 6px rgba(0, 0, 0, 0.35);
}

.editor-controls {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.editor-label {
    font-family: var(--font-num);
    font-size: 9px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--text-3);
}

.piece-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.piece-btn {
    width: 34px;
    height: 34px;
    border-radius: 7px;
    border: 1px solid var(--line-1);
    background: rgba(255, 255, 255, 0.04);
    color: var(--piece-color);
    font-family: var(--font-num);
    font-weight: 700;
    cursor: pointer;
}

.piece-btn.is-active {
    border-color: var(--piece-color);
    background: rgba(255, 255, 255, 0.08);
    box-shadow: 0 0 12px color-mix(in srgb, var(--piece-color) 35%, transparent);
}

.editor-actions {
    display: flex;
    gap: 6px;
}

.editor-actions button,
.editor-start {
    height: 34px;
    padding: 0 12px;
    border-radius: 7px;
    border: 1px solid var(--line-1);
    background: var(--surface-1);
    color: var(--text-2);
    font-size: 11px;
    cursor: pointer;
}

.editor-start {
    margin-top: 4px;
    border: none;
    background: linear-gradient(120deg, #5df0ff, #5aa6ff 55%, #8a6bff);
    color: #041018;
    font-weight: 700;
}

.editor-hint {
    margin: 4px 0 0;
    color: var(--text-3);
    font-size: 10px;
    line-height: 1.6;
}

@media (max-width: 899px), (pointer: coarse) {
    .editor-layer {
        padding: 10px;
        background: rgba(0, 5, 4, 0.76);
    }

    .editor-panel {
        padding: 15px;
        max-height: 94dvh;
        border-color: rgba(78, 204, 163, 0.26);
        background: linear-gradient(180deg, rgba(10, 21, 19, 0.98), rgba(3, 8, 7, 0.99));
    }

    .editor-kicker,
    .editor-label {
        color: #4ecca3;
    }

    .editor-head h2 {
        font-size: 20px;
    }

    .editor-head p {
        font-size: 11px;
    }

    .editor-body {
        flex-direction: column;
        gap: 14px;
    }

    .editor-grid {
        width: min(260px, 70vw);
        margin: 0 auto;
    }

    .editor-controls {
        width: 100%;
    }

    .editor-start {
        background: linear-gradient(120deg, #4ecca3, #35e2ff);
        color: #03110d;
    }
}
</style>
