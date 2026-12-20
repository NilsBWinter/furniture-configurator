import { describe, expect, it } from 'vitest';
import { formatLength, formatSize, fromUnit, roundLength, toUnit } from './units';

describe('units', () => {
	it('converts between millimeters and the unit shown', () => {
		expect(toUnit(25.4, 'Inch')).toBeCloseTo(1);
		expect(fromUnit(1, 'Inch')).toBeCloseTo(25.4);
		expect(fromUnit(toUnit(123.4, 'Foot'), 'Foot')).toBeCloseTo(123.4);
		expect(toUnit(1500, 'Meter')).toBeCloseTo(1.5);
	});

	it('rounds lengths for display', () => {
		expect(formatLength(300, 'Millimeter')).toBe('300 mm');
		expect(formatLength(0.2, 'Millimeter')).toBe('0.2 mm');
		expect(formatLength(300, 'Inch')).toBe('11.811 in');
		expect(formatLength(undefined, 'Inch')).toBe('');
		expect(formatSize(300, 600, 'Centimeter')).toBe('30 × 60 cm');
		expect(roundLength(0.1 + 0.2, 'Millimeter')).toBe(0.3);
	});
});
