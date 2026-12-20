import { describe, expect, it } from 'vitest';
import { createTestBox } from './box';
import { type BoxDimensions, type Machine, type Shelf, machineTypes, machines } from './calculator';
import { type LayoutContext, addConnectors, checkLayout, fitsOnBed, freeSpot } from './layoutChecks';

const shelf: Shelf = { height: 1200, width: 1500, depth: 300 };
const dimensions: BoxDimensions = { heights: [300, 600, 900], widths: [375, 750, 1125], depth: 300 };
const machine: Machine = { ...machines[machineTypes.LASERCUTTER], processingArea: { longSide: 1000, shortSide: 600 }, kerf: 0.2 };
const context: LayoutContext = { floorRow: 4, machine, material: { thickness: 6 }, unit: 'Millimeter' };

function at(x: number, y: number, h = 1, w = 1, options: { left?: boolean; right?: boolean; back?: boolean } = {}) {
	const box = createTestBox(shelf, dimensions, x, y, dimensions.heights[h - 1], dimensions.widths[w - 1]);
	box.connectorLeft = options.left ?? false;
	box.connectorRight = options.right ?? false;
	box.backSide = options.back ?? false;
	return box;
}

const kinds = (boxes: ReturnType<typeof at>[], ctx = context) => checkLayout(boxes, ctx).map((i) => i.kind);

describe('checkLayout', () => {
	it('finds nothing wrong in a good layout', () => {
		const a = at(0, 2, 2, 1, { right: true });
		const b = at(1, 2, 2, 1, { left: true });
		const c = at(0, 1);
		expect(checkLayout([a, b, c], context)).toEqual([]);
	});

	it('finds compartments with nothing below', () => {
		const floating = at(0, 1);
		const issues = checkLayout([floating], context);
		expect(issues).toMatchObject([{ kind: 'floating', severity: 'error', boxIds: [floating.id] }]);
		expect(issues[0].message).toMatch(/C1 has nothing below/);
	});

	it('warns when a compartment sticks out past the compartments below it', () => {
		const narrow = at(1, 3);
		const wide = at(0, 2, 1, 2);
		const issues = checkLayout([narrow, wide], context);
		expect(issues).toMatchObject([{ kind: 'unsupportedSide', severity: 'warning' }]);
		expect(issues[0].message).toMatch(/The left side of C2 sticks out/);
		expect(kinds([at(0, 3), at(0, 2, 1, 2)])).toEqual(['unsupportedSide']);
		// a compartment three cells wide does not fit on this machine: check with a large one
		const large = { ...context, machine: { ...machine, processingArea: { longSide: 2000, shortSide: 1000 } } };
		expect(checkLayout([at(1, 3), at(0, 2, 1, 3)], large)[0].message).toMatch(/Both sides of C2/);
	});

	it('lets compartments stand anywhere on the ones below: panel on panel, no side panel needed', () => {
		// on a short span: no warning
		const thick = { ...context, material: { thickness: 18 } };
		expect(kinds([at(0, 3, 1, 2), at(1, 2)], thick)).toEqual([]);
		expect(kinds([at(0, 3, 1, 2), at(0, 2, 1, 2)])).toEqual([]);
		// a wide one across two narrow ones, its middle over the side panels between them
		expect(kinds([at(0, 3), at(1, 3), at(0, 2, 1, 2)]).filter((k) => k !== 'notConnected')).toEqual([]);
	});

	it('warns when a compartment stands on the middle of a long top panel', () => {
		// 750 mm wide in 6 mm material: the top panel spans 738 mm, more than 50 × 6 mm
		const wide = at(0, 3, 1, 2);
		const narrow = at(1, 2);
		const issues = checkLayout([wide, narrow], context);
		expect(issues).toMatchObject([{ kind: 'sagging', severity: 'warning', boxIds: [narrow.id, wide.id] }]);
		expect(issues[0].message).toBe(
			'A side panel of C2 stands on the middle of the top panel of C1. That panel spans 738 mm in 6 mm material and can sag. Move C2 so its side panels stand above side panels of C1, make C1 narrower, or use thicker material.',
		);
		// side panels above side panels: no load on the middle
		expect(kinds([at(0, 3, 1, 2), at(0, 2, 1, 2)])).toEqual([]);
		// a wide one on two narrow ones rests on their side panels
		expect(kinds([at(0, 3), at(1, 3), at(0, 2, 1, 2)]).filter((k) => k !== 'notConnected')).toEqual([]);
		// thicker material spans further
		expect(kinds([wide, narrow], { ...context, material: { thickness: 15 } })).toEqual([]);
	});

	it('warns about connections without a partner or a shared panel height', () => {
		expect(kinds([at(0, 3, 1, 1, { right: true })])).toEqual(['connectorWithoutPartner']);
		expect(kinds([at(0, 3, 1, 1, { left: true })])).toEqual(['connectorWithoutPartner']);
		// a tall compartment beside a stacked one in the middle: no shared panel height
		const tall = at(0, 1, 3, 1, { right: true });
		const middle = at(1, 2, 1, 1, { left: true });
		const bottom = at(1, 3);
		expect(kinds([tall, middle, bottom])).toContain('connectorNoSharedPanel');
	});

	it('suggests connecting neighbours, and connects them', () => {
		const a = at(0, 3);
		const b = at(1, 3);
		expect(checkLayout([a, b], context)).toMatchObject([{ kind: 'notConnected', severity: 'tip' }]);
		expect(addConnectors([a, b])).toBe(1);
		expect([a.connectorRight, b.connectorLeft, a.connectorLeft, b.connectorRight]).toEqual([true, true, false, false]);
		expect(kinds([a, b])).toEqual([]);
		expect(addConnectors([a, b])).toBe(0);
	});

	it('finds parts that do not fit on the machine', () => {
		const small = { ...machine, processingArea: { longSide: 600, shortSide: 400 } };
		const issues = checkLayout([at(0, 3, 1, 2)], { ...context, machine: small });
		expect(issues).toMatchObject([{ kind: 'partTooBig', severity: 'error' }]);
		expect(issues[0].message).toMatch(/bottom panel/);
	});

	it('finds compartments too small for the material', () => {
		expect(kinds([at(0, 3)], { ...context, material: { thickness: 100 } })).toContain('tooLow');
		expect(kinds([at(0, 3)], { ...context, material: { thickness: 60 } })).not.toContain('tooLow');
	});

	it('checks the bed size both ways, with the kerf', () => {
		expect(fitsOnBed(600, 1000, { ...machine, kerf: 0 })).toBe(true);
		expect(fitsOnBed(600, 1000, machine)).toBe(false);
		expect(fitsOnBed(500, 900, machine)).toBe(true);
	});
});

describe('freeSpot', () => {
	it('fills the bottom row first, then stacks', () => {
		expect(freeSpot([], 4, 4)).toEqual({ x: 0, y: 3 });
		expect(freeSpot([at(0, 3, 1, 2)], 4, 4)).toEqual({ x: 2, y: 3 });
		expect(freeSpot([at(0, 3, 1, 2), at(2, 3, 1, 2)], 4, 4)).toEqual({ x: 0, y: 2 });
		expect(freeSpot([at(0, 0, 1, 3)], 3, 1)).toBeUndefined();
	});
});
