/**
 * 文面の「元に戻す・やり直す」。
 * 編集中の文面 (db.designs[0]) を丸ごと JSON で控えておき、戻すときはそれで置き換える。
 * ドラッグや連続入力は、変更が続いているあいだを 1 回の操作としてまとめる。
 */
import { db } from './store.svelte'
import type { Design } from './types'

const LIMIT = 200
/** この時間内に続いた変更は 1 回にまとめる */
const MERGE_MS = 700

let undoStack: string[] = []
let redoStack: string[] = []
/** 今の文面の控え */
let current: string | null = null
let lastChange = 0
/** IME で変換中か。変換中の途中経過 (未確定のかな) は 1 回の入力にまとめる */
let composing = false
/** 変換が始まって最初の変更か */
let composeFirst = false

export const history = $state({ canUndo: false, canRedo: false })

const snapshot = () => (db.designs[0] ? JSON.stringify(db.designs[0]) : null)

function sync() {
  history.canUndo = undoStack.length > 0
  history.canRedo = redoStack.length > 0
}

/** 文面を新規・開く・閉じるしたときに履歴を空にする */
export function resetHistory() {
  undoStack = []
  redoStack = []
  current = snapshot()
  lastChange = 0
  sync()
}

/** 次の変更を、直前の変更とまとめずに別の操作として記録する (クリック・ドラッグ開始など) */
export function breakMerge() {
  lastChange = 0
}

function record(json: string | null) {
  if (json === current) return
  if (current === null || json === null) {
    // 文面が無い状態からの変化は履歴にしない (新規・閉じる は resetHistory で扱う)
    current = json
    return
  }
  const now = Date.now()
  const merge = composing ? !composeFirst : now - lastChange <= MERGE_MS
  composeFirst = false
  if (!merge) {
    undoStack.push(current)
    if (undoStack.length > LIMIT) undoStack.shift()
  }
  redoStack = []
  current = json
  lastChange = now
  sync()
}

function apply(json: string) {
  current = json
  lastChange = 0
  db.designs[0] = JSON.parse(json) as Design
  sync()
}

export function undo() {
  const prev = undoStack.pop()
  if (prev === undefined || current === null) return
  redoStack.push(current)
  apply(prev)
}

export function redo() {
  const next = redoStack.pop()
  if (next === undefined || current === null) return
  undoStack.push(current)
  apply(next)
}

if (typeof window !== 'undefined') {
  window.addEventListener('compositionstart', () => {
    composing = true
    // 前の入力から間が空いていれば、この変換は新しい 1 回として記録する
    composeFirst = Date.now() - lastChange > MERGE_MS
  }, true)
  window.addEventListener('compositionend', () => {
    composing = false
    lastChange = Date.now()
  }, true)
}

// 文面のどこが変わっても記録する
$effect.root(() => {
  $effect(() => record(snapshot()))
})
