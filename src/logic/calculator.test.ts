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
} from './calculator';

// Same values as the "Fill with Example Data" buttons in the app
const machine: Machine = {
	name: 'Lasercutter',
	processingArea: { longSide: 3000, shortSide: 2000 },
	tolerance: 3,
};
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

	it('allows the depth to exceed the long side by the tolerance', () => {
		expect(isValidShelf({ ...shelf, depth: 3003 }, machine)).toBe(true);
		expect(isValidShelf({ ...shelf, depth: 3004 }, machine)).toBe(false);
	});
});

describe('height and width checks', () => {
	it('require the size to divide the shelf evenly', () => {
		expect(isValidShortHeight(shelf, machine, 500)).toBe(true);
		expect(isValidShortHeight(shelf, machine, 300)).toBe(false);
		expect(isValidShortWidth(shelf, machine, 750)).toBe(true);
		expect(isValidShortWidth(shelf, machine, 700)).toBe(false);
	});

	it('limit the size to the processing area plus tolerance', () => {
		// 3000 divides the 3000 shelf width, but only fits the long side
		expect(isValidLongWidth(shelf, machine, 3000)).toBe(true);
		expect(isValidShortWidth(shelf, machine, 3000)).toBe(false);
		// 2000 divides the 2000 shelf height and fits both sides
		expect(isValidLongHeight(shelf, machine, 2000)).toBe(true);
		expect(isValidShortHeight(shelf, machine, 2000)).toBe(true);
	});
});

describe('isValidLongDepth', () => {
	it('only accepts the shelf depth itself', () => {
		expect(isValidLongDepth(shelf, machine, 400)).toBe(true);
		expect(isValidLongDepth(shelf, machine, 300)).toBe(false);
	});
});
