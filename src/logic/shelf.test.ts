import { describe, expect, it } from 'vitest';
import { createTestBox } from './box';
import { type BoxDimensions, type Material, type Shelf } from './calculator';
import {
	PartKind,
	compartmentParts,
	connectorNotches,
	cutList,
	cutListText,
	findConnections,
	keySlots,
	numberCompartments,
	sameSides,
	stackKeys,
} from './shelf';

const shelf: Shelf = { height: 2000, width: 3000, depth: 400 };
const material: Material = { thickness: 20 };
const dimensions: BoxDimensions = { heights: [200, 400, 600], widths: [300, 600, 900], depth: 400 };

/** Compartment at grid position x/y (rows count from the top) with a size in grid cells */
function at(x: number, y: number, h = 1, w = 1, options: { left?: boolean; right?: boolean; back?: boolean } = {}) {
	const box = createTestBox(shelf, dimensions, x, y, dimensions.heights[h - 1], dimensions.widths[w - 1]);
	box.connectorLeft = options.left ?? false;
	box.connectorRight = options.right ?? false;
	box.backSide = options.back ?? false;
	return box;
}

describe('numberCompartments', () => {
	it('numbers the bottom row first, left to right', () => {
		const top = at(0, 0);
		const bottomRight = at(1, 1);
		const bottomLeft = at(0, 1);
		const numbers = numberCompartments([top, bottomRight, bottomLeft]);
		expect(numbers.get(bottomLeft.id)).toBe(1);
		expect(numbers.get(bottomRight.id)).toBe(2);
		expect(numbers.get(top.id)).toBe(3);
	});

	it('orders by the bottom edge, so a tall compartment comes with its row', () => {
		const tall = at(0, 0, 2); // rows 0-1
		const small = at(1, 1); // row 1
		const above = at(1, 0); // row 0
		const numbers = numberCompartments([above, small, tall]);
		expect([numbers.get(tall.id), numbers.get(small.id), numbers.get(above.id)]).toEqual([1, 2, 3]);
	});
});

describe('findConnections', () => {
	it('connects neighbours that both have a connector on the touching side', () => {
		const a = at(0, 0, 1, 1, { right: true });
		const b = at(1, 0, 1, 1, { left: true });
		expect(findConnections([a, b])).toEqual([{ left: a, right: b, bottom: true, top: true }]);
	});

	it('ignores one-sided connectors and compartments that do not touch', () => {
		const a = at(0, 0, 1, 1, { right: true });
		const b = at(1, 0, 1, 1);
		const c = at(3, 0, 1, 1, { left: true });
		expect(findConnections([a, b, c])).toEqual([]);
	});

	it('joins a tall compartment with stacked ones at the shared top and bottom', () => {
		const tall = at(0, 0, 2, 1, { right: true });
		const lower = at(1, 1, 1, 1, { left: true });
		const upper = at(1, 0, 1, 1, { left: true });
		expect(findConnections([tall, lower, upper])).toEqual([
			{ left: tall, right: lower, bottom: true, top: false },
			{ left: tall, right: upper, bottom: false, top: true },
		]);
	});
});

describe('compartmentParts', () => {
	it('needs one side panel twice, a bottom and a top panel', () => {
		const parts = compartmentParts(at(0, 0, 1, 2), material, 'Millimeter');
		expect(parts).toEqual([
			{ kind: PartKind.side, quantity: 2, width: 400, height: 200 },
			{ kind: PartKind.bottom, quantity: 1, width: 600, height: 400 },
			{ kind: PartKind.top, quantity: 1, width: 600, height: 400 },
		]);
	});

	it('uses different left and right side panels with a connector on one side only', () => {
		const kinds = compartmentParts(at(0, 0, 1, 1, { left: true, back: true }), material, 'Millimeter').map((p) => [p.kind, p.quantity]);
		expect(kinds).toEqual([
			[PartKind.leftSide, 1],
			[PartKind.rightSide, 1],
			[PartKind.bottom, 1],
			[PartKind.top, 1],
			[PartKind.back, 1],
		]);
	});
});

describe('connectorNotches', () => {
	// a tall compartment beside a stack of two: connected at the bottom to the lower one, at the top to the upper one
	const tall = at(0, 0, 2, 1, { right: true });
	const lower = at(1, 1, 1, 1, { left: true, right: true });
	const upper = at(1, 0, 1, 1, { left: true });
	const side = at(2, 1, 1, 1, { left: true });
	const boxes = [tall, lower, upper, side];

	it('notches only the levels where a connector goes', () => {
		expect(connectorNotches(tall, boxes)).toEqual({ left: { bottom: false, top: false }, right: { bottom: true, top: true } });
		expect(connectorNotches(lower, boxes)).toEqual({ left: { bottom: true, top: false }, right: { bottom: true, top: true } });
		expect(connectorNotches(upper, boxes)).toEqual({ left: { bottom: false, top: true }, right: { bottom: false, top: false } });
	});

	it('notches every level of a ticked side with spare notches, or without the other compartments', () => {
		const all = { bottom: true, top: true };
		const none = { bottom: false, top: false };
		expect(connectorNotches(upper, boxes, true)).toEqual({ left: all, right: none });
		expect(connectorNotches(upper)).toEqual({ left: all, right: none });
	});

	it('uses the same side panel twice only when both sides are notched alike', () => {
		expect(sameSides(connectorNotches(side, boxes))).toBe(false);
		// connected on both sides, but at different levels: a left and a right side panel
		expect(sameSides(connectorNotches(lower, boxes))).toBe(false);
		expect(sameSides(connectorNotches(lower, boxes, true))).toBe(true);
		const kinds = cutList(boxes, material, 'Millimeter').compartments.map((c) => c.parts[0].kind);
		expect(kinds).toContain(PartKind.leftSide);
		expect(cutList(boxes, material, 'Millimeter', true).compartments.find((c) => c.box === lower)!.parts[0].kind).toBe(PartKind.side);
	});
});

describe('stackKeys', () => {
	it('puts a key in the middle of where a compartment stands on another', () => {
		const left = at(0, 1);
		const right = at(1, 1);
		const wide = at(0, 0, 1, 2);
		const keys = stackKeys([left, right, wide], material);
		expect(keys).toEqual([
			{ upper: wide, lower: left, column: 0.5 },
			{ upper: wide, lower: right, column: 1.5 },
		]);
		expect(keySlots(wide, keys)).toEqual({ top: [], bottom: [150, 450] });
		expect(keySlots(left, keys)).toEqual({ top: [150], bottom: [] });
	});

	it('counts the keys with the upper compartment', () => {
		const list = cutList([at(0, 1), at(1, 1), at(0, 0, 1, 2)], material, 'Millimeter');
		expect(list.compartments.map((c) => c.keys)).toEqual([0, 0, 2]);
		expect(list.keys).toMatchObject({ quantity: 2, width: 60, height: 40 });
		expect(cutListText(list, 'Millimeter', 20)).toContain('2x   Key                 60 x 40 mm');
	});

	it('leaves out a key where it would hit a connector', () => {
		const narrow = createTestBox(shelf, { heights: [200], widths: [100], depth: 400 }, 0, 1, 200, 100);
		const above = createTestBox(shelf, { heights: [200], widths: [100], depth: 400 }, 0, 0, 200, 100);
		expect(stackKeys([narrow, above], material)).toEqual([]);
		expect(stackKeys([narrow, above], { thickness: 3 })).toHaveLength(1);
	});
});

describe('cutList', () => {
	it('counts the connectors once per connection and panel height', () => {
		const a = at(0, 0, 1, 1, { right: true });
		const b = at(1, 0, 1, 1, { left: true, right: true });
		const c = at(2, 0, 1, 1, { left: true });
		const list = cutList([c, b, a], material, 'Millimeter');
		expect(list.compartments.map((x) => [x.number, x.connectors])).toEqual([
			[1, 2],
			[2, 2],
			[3, 0],
		]);
		expect(list.connectors).toMatchObject({ quantity: 4, width: 80, height: 160 });
		// sides: 1+1, 2, 1+1; plates 2 each; connectors 4
		expect(list.totalParts).toBe(6 + 6 + 4);
	});

	it('renders as text for the download', () => {
		const text = cutListText(cutList([at(0, 0)], material, 'Millimeter'), 'Millimeter', 20);
		expect(text).toContain('Compartment C1 (200 x 300 mm)');
		expect(text).toContain('1x   Bottom panel        300 x 400 mm');
		expect(text).toContain('1x   Top panel           300 x 400 mm');
	});
});
