import { describe, expect, it } from 'vitest';
import {
  MAX_HISTORY_STEPS,
  createHistoryState,
  pushHistory,
  redoHistory,
  undoHistory,
} from '../state/history.js';

describe('Undo/Redo history', () => {
  it('supports undo, redo, branching, and 50-step cap', () => {
    let state = createHistoryState(0);
    state = pushHistory(state, 1);
    state = pushHistory(state, 2);

    state = undoHistory(state);
    expect(state.present).toBe(1);
    state = redoHistory(state);
    expect(state.present).toBe(2);

    state = undoHistory(state);
    state = pushHistory(state, 99);
    expect(state.future).toEqual([]);
    expect(state.present).toBe(99);

    for (let i = 0; i < MAX_HISTORY_STEPS + 20; i += 1) {
      state = pushHistory(state, i + 100);
    }
    expect(state.past.length).toBe(MAX_HISTORY_STEPS);
  });
});
