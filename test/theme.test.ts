import { describe, expect, it } from 'vitest';

import { contrastRatio, palettes, TEXT_PAIRS } from '@/lib/palette';

describe('warm palette contrast (WCAG AA)', () => {
  for (const scheme of ['light', 'dark'] as const) {
    it(`${scheme}: every text colour is at least 4.5:1 on its background`, () => {
      const c = palettes[scheme];
      for (const [fg, bg] of TEXT_PAIRS) {
        const ratio = contrastRatio(c[fg] as string, c[bg] as string);
        expect(ratio, `${scheme} ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    });

    it(`${scheme}: field borders are at least 3:1 against the field`, () => {
      const c = palettes[scheme];
      expect(contrastRatio(c.fieldBorder, c.surface)).toBeGreaterThanOrEqual(3);
    });
  }
});
