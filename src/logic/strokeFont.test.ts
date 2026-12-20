import makerjs from 'makerjs';
import { describe, expect, it } from 'vitest';
import { textModel, textWidth } from './strokeFont';

describe('stroke font', () => {
	it('draws text with the given letter height and width', () => {
		const extents = makerjs.measure.modelExtents(textModel('C3 SIDE', 6))!;
		expect(extents.high[1]).toBeCloseTo(6);
		expect(extents.low[1]).toBeCloseTo(0);
		expect(extents.high[0]).toBeCloseTo(textWidth('C3 SIDE', 6));
	});

	it('has a glyph for every character the labels use', () => {
		for (const char of 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789-+./') {
			expect(Object.keys(textModel(char, 6).paths ?? {}).length, char).toBeGreaterThan(0);
		}
	});
});
