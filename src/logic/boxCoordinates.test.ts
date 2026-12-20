import makerjs, { type IChain, type IModel } from 'makerjs';
import { describe, expect, it } from 'vitest';
import { createTestBox } from './box';
import { boxCoordinates, Components } from './boxCoordinates';
import { type BoxDimensions, type Machine, type Material, type Shelf } from './calculator';

const shelf: Shelf = { height: 2000, width: 3000, depth: 400 };
const material: Material = { type: 'wood', thickness: 20 };
const dimensions: BoxDimensions = { heights: [200, 400], widths: [300, 600], depth: 400 };

const laser = (kerf: number): Machine => ({ name: 'Lasercutter', processingArea: { longSide: 3000, shortSide: 2000 }, kerf });
const cnc: Machine = { name: 'CNC-Mill', processingArea: { longSide: 3000, shortSide: 2000 }, dogboneRadius: 1, kerf: 3 };

function box({ left = true, right = true, back = true } = {}) {
	const b = createTestBox(shelf, dimensions, 0, 0, 200, 600);
	b.connectorLeft = left;
	b.connectorRight = right;
	b.backSide = back;
	return b;
}

interface Outline {
	width: number;
	height: number;
	x: number;
	y: number;
}

/** The outer outline of a part and the holes (slots) inside it, measured */
function measure(model: IModel): { outline: Outline; holes: Outline[] } {
	const extents = (chain: IChain): Outline => {
		const points = makerjs.chain.toKeyPoints(chain);
		const xs = points.map((p) => p[0]);
		const ys = points.map((p) => p[1]);
		return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
	};
	const chains = makerjs.model.findChains(model, { contain: true }) as IChain[];
	expect(chains).toHaveLength(1);
	return { outline: extents(chains[0]), holes: (chains[0].contains ?? []).map(extents) };
}

/** Width of the connector notch opening at the left edge of the ground part */
function notchOpening(model: IModel, edgeX: number): number {
	const points = (makerjs.model.findChains(model) as IChain[]).flatMap((c) => makerjs.chain.toKeyPoints(c));
	const onEdge = points.filter((p) => Math.abs(p[0] - edgeX) < 1e-6 && p[1] > 150 && p[1] < 250).map((p) => p[1]);
	return Math.max(...onEdge) - Math.min(...onEdge);
}

describe('kerf compensation (lasercutter)', () => {
	const kerf = 3;
	const parts = boxCoordinates(box(), material, laser(kerf));

	it('makes every outline one kerf larger than the nominal part', () => {
		expect(measure(parts.leftSide).outline).toMatchObject({ width: 400 + kerf, height: 200 + kerf });
		expect(measure(parts.groundSide).outline).toMatchObject({ width: 600 + kerf, height: 400 + kerf });
		expect(measure(parts.backSide).outline).toMatchObject({ width: 600 + kerf, height: 200 + kerf });
		expect(measure(parts.connector).outline).toMatchObject({ width: 80 + kerf, height: 160 + kerf });
	});

	it('moves outlines outward by half the kerf', () => {
		expect(measure(parts.leftSide).outline).toMatchObject({ x: -kerf / 2, y: -kerf / 2 });
	});

	it('makes every slot one kerf smaller than nominal', () => {
		const sideSlots = measure(parts.leftSide).holes;
		// 4 slots for top and bottom, 2 for the connector, 2 for the back panel
		expect(sideSlots).toHaveLength(8);
		const horizontal = sideSlots.filter((s) => s.width > s.height);
		const vertical = sideSlots.filter((s) => s.width < s.height);
		horizontal.forEach((slot) => expect(slot).toMatchObject({ width: 80 - kerf, height: 20 - kerf }));
		vertical.forEach((slot) => expect(slot).toMatchObject({ width: 20 - kerf, height: 40 - kerf }));

		const groundSlots = measure(parts.groundSide).holes;
		expect(groundSlots).toEqual([expect.objectContaining({ width: 40 - kerf, height: 20 - kerf })]);
	});

	it('narrows the connector notch by one kerf', () => {
		// nominal opening: half the connector width (40); the edge moves out by half the kerf
		expect(notchOpening(parts.groundSide, 20 - kerf / 2)).toBeCloseTo(40 - kerf);
	});

	it('leaves the nominal geometry without a kerf', () => {
		const nominal = boxCoordinates(box(), material, laser(0));
		expect(measure(nominal.leftSide).outline).toMatchObject({ x: 0, y: 0, width: 400, height: 200 });
		expect(measure(nominal.leftSide).holes.filter((s) => s.width > s.height)[0]).toMatchObject({ width: 80, height: 20 });
	});
});

describe('part outlines', () => {
	const combinations = [true, false].flatMap((left) => [true, false].flatMap((right) => [true, false].map((back) => ({ left, right, back }))));

	it.each(combinations)('are closed for every part (connector left $left, right $right, back $back)', (options) => {
		const parts = boxCoordinates(box(options), material, laser(0.2));
		for (const component of Object.values(Components)) {
			expect(() => measure(parts[component]), component).not.toThrow();
		}
	});

	it('are not kerf compensated on a CNC mill (dogbones instead)', () => {
		const parts = boxCoordinates(box(), material, cnc);
		const outline = makerjs.measure.modelExtents(parts.leftSide)!;
		expect([outline.low[0], outline.high[0]]).toEqual([0, 400]);
	});
});

describe('units', () => {
	it('converts the fixed millimeter sizes to inches', () => {
		const inchBox = createTestBox(shelf, { heights: [8], widths: [24], depth: 16 }, 0, 0, 8, 24);
		inchBox.depth = 16;
		const parts = boxCoordinates(inchBox, { thickness: 0.75 }, laser(0), 'Inch');

		const { outline, holes } = measure(parts.leftSide);
		expect(outline).toMatchObject({ width: 16, height: 8 });
		// the lowest slot sits 10 mm (edge) + 10 mm (tenon) above the bottom
		expect(Math.min(...holes.map((h) => h.y))).toBeCloseTo(20 / 25.4);
		// slots are as high as the material is thick
		expect(holes.filter((h) => h.width > h.height)[0].height).toBeCloseTo(0.75);
	});
});
