import { describe, expect, it } from 'vitest';
import {
	type Machine,
	type Shelf,
	isValidLongDepth,
	isValidLongHeight,
	isValidLongWidth,
	isValidShelf,
	isValidShortHeight,
	isValidShortWidth,
	dividesEvenly,
	roundSize,
} from './calculator';
import { calculatePossibleBasicBoxDimensions } from './box';

// Same values as the "Fill with Example Data" buttons in the app
const machine: Machine = {
	name: 'Lasercutter',
	processingArea: { longSide: 3000, shortSide: 2000 },
	kerf: 0.2,
};
const cnc: Machine = { name: 'CNC-Mill', processingArea: { longSide: 3000, shortSide: 2000 }, dogboneRadius: 1, kerf: 0.2 };
const shelf: Shelf = { height: 2000, width: 3000, depth: 400 };

describe('isValidShelf', () => {
	it('accepts a complete shelf whose depth fits the long side', () => {
		expect(isValidShelf(shelf, machine)).toBe(true);
	});

	it('rejects a shelf with missing dimensions', () => {
		expect(isValidShelf({ height: 2000, width: 3000 }, machine)).toBe(false);
	});

	it('rejects any shelf while the machine has no processing area', () => {
		expect(isValidShelf(shelf, { name: 'empty', processingArea: {} })).toBe(false);
	});

	it('needs room for the depth plus the kerf on the long side', () => {
		expect(isValidShelf({ ...shelf, depth: 2999.8 }, machine)).toBe(true);
		expect(isValidShelf({ ...shelf, depth: 2999.9 }, machine)).toBe(false);
		expect(isValidShelf({ ...shelf, depth: 3000 }, machine)).toBe(false);
	});

	it('ignores the kerf for the CNC mill, which uses dogbones', () => {
		expect(isValidShelf({ ...shelf, depth: 3000 }, cnc)).toBe(true);
		expect(isValidShelf({ ...shelf, depth: 3000.1 }, cnc)).toBe(false);
	});
});

describe('height and width checks', () => {
	it('require the size to divide the shelf evenly', () => {
		expect(isValidShortHeight(shelf, machine, 500)).toBe(true);
		expect(isValidShortHeight(shelf, machine, 300)).toBe(false);
		expect(isValidShortWidth(shelf, machine, 750)).toBe(true);
		expect(isValidShortWidth(shelf, machine, 700)).toBe(false);
	});

	it('limit the size plus kerf to the processing area', () => {
		// 1500 divides the 3000 shelf width, but only fits the long side
		expect(isValidLongWidth(shelf, machine, 1500)).toBe(true);
		expect(isValidShortWidth(shelf, machine, 1500)).toBe(true);
		expect(isValidShortWidth(shelf, machine, 3000)).toBe(false);
		// 3000 would only fit the 3000 long side without kerf
		expect(isValidLongWidth(shelf, machine, 3000)).toBe(false);
		expect(isValidLongWidth(shelf, cnc, 3000)).toBe(true);
		// 2000 fits the long side, but not the 2000 short side plus kerf
		expect(isValidLongHeight(shelf, machine, 2000)).toBe(true);
		expect(isValidShortHeight(shelf, machine, 2000)).toBe(false);
		expect(isValidShortHeight(shelf, cnc, 2000)).toBe(true);
	});
});

describe('dividesEvenly', () => {
	it('accepts sizes on the 0.1 grid that divide the total', () => {
		expect(dividesEvenly(1000, 62.5)).toBe(true);
		expect(dividesEvenly(1, 0.1)).toBe(true);
		expect(dividesEvenly(0.3, 0.1)).toBe(true);
		expect(dividesEvenly(2000, 2000)).toBe(true);
	});

	it('rejects endless decimals and sizes that do not divide the total', () => {
		expect(dividesEvenly(2000, 2000 / 3)).toBe(false);
		expect(dividesEvenly(2000, roundSize(2000 / 3))).toBe(false);
		expect(dividesEvenly(2000, 300)).toBe(false);
		expect(dividesEvenly(2000, 0)).toBe(false);
		expect(dividesEvenly(2000, 3000)).toBe(false);
	});
});

describe('calculatePossibleBasicBoxDimensions', () => {
	const steps = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

	it('keeps decimal sizes on the grid without float noise', () => {
		const dims = calculatePossibleBasicBoxDimensions({ height: 1, width: 0.6, depth: 0.3 }, machine, steps);
		expect(dims.heights).toEqual([0.1, 0.2, 0.5, 1]);
		expect(dims.widths).toEqual([0.1, 0.2, 0.3, 0.6]);
	});
});

describe('isValidLongDepth', () => {
	it('only accepts the shelf depth itself', () => {
		expect(isValidLongDepth(shelf, machine, 400)).toBe(true);
		expect(isValidLongDepth(shelf, machine, 300)).toBe(false);
	});
});
