import { describe, expect, it } from 'vitest';
import { isImeSafeEnterSubmit } from '../utils/platformEnhancements.js';

describe('isImeSafeEnterSubmit', () => {
  it('blocks Enter while IME composition is active (isComposing or keyCode 229)', () => {
    expect(isImeSafeEnterSubmit({ key: 'Enter', shiftKey: false, isComposing: true })).toBe(false);
    expect(isImeSafeEnterSubmit({ key: 'Enter', shiftKey: false, isComposing: false, keyCode: 229 })).toBe(false);
    expect(isImeSafeEnterSubmit({ key: 'Enter', shiftKey: true, isComposing: false })).toBe(false);
    expect(isImeSafeEnterSubmit({ key: 'Enter', shiftKey: false, isComposing: false, keyCode: 13 })).toBe(true);
  });
});
