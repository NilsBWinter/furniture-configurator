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
		// the back panel reaches from the bottom panel's lower face to the top panel's upper face
		expect(measure(parts.backSide).outline).toMatchObject({ width: 600 + kerf, height: 140 + kerf });
		expect(measure(parts.connector).outline).toMatchObject({ width: 80 + kerf, height: 160 + kerf });
	});

	it('moves outlines outward by half the kerf', () => {
		expect(measure(parts.leftSide).outline).toMatchObject({ x: -kerf / 2, y: -kerf / 2 });
	});

	it('makes every slot one kerf smaller than nominal', () => {
		const sideSlots = measure(parts.leftSide).holes;
		// 4 slots for top and bottom, 2 for the connector, 2 for the back panel
		expect(sideSlots).toHaveLength(8);
		const plate = sideSlots.filter((s) => s.width === 80 - kerf && s.height === 20 - kerf);
		const connector = sideSlots.filter((s) => s.width === 80 - kerf && s.height === 40 - kerf);
		const vertical = sideSlots.filter((s) => s.width < s.height);
		expect(plate).toHaveLength(4);
		expect(connector).toHaveLength(2);
		expect(vertical).toHaveLength(2);
		vertical.forEach((slot) => {
			expect(slot.width).toBeCloseTo(20 - kerf);
			expect(slot.height).toBeCloseTo(80 / 3 - kerf);
		});

		const groundSlots = measure(parts.groundSide).holes;
		expect(groundSlots).toEqual([expect.objectContaining({ width: 120 - kerf, height: 20 - kerf })]);
	});

	it('narrows the connector notch by one kerf', () => {
		// nominal opening: half the connector width (40); the edge moves out by half the kerf
		expect(notchOpening(parts.groundSide, 20 - kerf / 2)).toBeCloseTo(40 - kerf);
	});

	it('leaves the nominal geometry without a kerf', () => {
		const nominal = boxCoordinates(box(), material, laser(0));
		expect(measure(nominal.leftSide).outline).toMatchObject({ x: 0, y: 0, width: 400, height: 200 });
		expect(measure(nominal.leftSide).holes.filter((s) => s.width > s.height)).toContainEqual(expect.objectContaining({ width: 80, height: 20 }));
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

/**
 * Checks that the parts of a compartment actually go together: every tab must meet a
 * slot of the same size at the place where the parts meet in the assembled compartment.
 * Coordinates: side panel x = depth, y = height; top/bottom panel x = width, y = depth;
 * back panel x = width, y = height (measured from the bottom panel's lower face).
 */
describe('parts fit together', () => {
	const t = 20;
	const parts = boxCoordinates(box(), material, laser(0));
	const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
	type Range = [number, number];

	function shape(model: IModel) {
		const chains = makerjs.model.findChains(model, { contain: true }) as IChain[];
		const points = makerjs.chain.toKeyPoints(chains[0]).map((p) => [p[0], p[1]]);
		const holes = (chains[0].contains ?? []).map((chain) => {
			const ps = makerjs.chain.toKeyPoints(chain);
			const xs = ps.map((p) => p[0]);
			const ys = ps.map((p) => p[1]);
			return { x: [Math.min(...xs), Math.max(...xs)] as Range, y: [Math.min(...ys), Math.max(...ys)] as Range };
		});
		const xs = points.map((p) => p[0]);
		const ys = points.map((p) => p[1]);
		return { points, holes, width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
	}

	/** Ranges of the outline that lie on the line `axis = value` (e.g. the tips of tabs) */
	function onLine(points: number[][], axis: 0 | 1, value: number): Range[] {
		const other = axis === 0 ? 1 : 0;
		const ranges: Range[] = [];
		points.forEach((p, i) => {
			const q = points[(i + 1) % points.length];
			if (near(p[axis], value) && near(q[axis], value)) ranges.push([Math.min(p[other], q[other]), Math.max(p[other], q[other])]);
		});
		return ranges.sort((a, b) => a[0] - b[0]);
	}

	const side = shape(parts.leftSide);
	const ground = shape(parts.groundSide);
	const back = shape(parts.backSide);
	const connector = shape(parts.connector);

	const plateSlots = side.holes.filter((h) => near(h.y[1] - h.y[0], t) && !near(h.x[1] - h.x[0], t));
	const connectorSlots = side.holes.filter((h) => near(h.y[1] - h.y[0], 2 * t));
	const backSlots = side.holes.filter((h) => near(h.x[1] - h.x[0], t));
	const levels = [...new Set(plateSlots.map((h) => h.y[0]))].sort((a, b) => a - b);

	it('has slots for both panels, the connectors and the back panel', () => {
		expect(plateSlots).toHaveLength(4);
		expect(connectorSlots).toHaveLength(2);
		expect(backSlots).toHaveLength(2);
		expect(levels).toHaveLength(2);
	});

	it('puts the top/bottom panel tabs exactly into the side panel slots', () => {
		const tabs = onLine(ground.points, 0, 0);
		expect(tabs).toHaveLength(2);
		for (const level of levels) {
			const slots = plateSlots
				.filter((h) => near(h.y[0], level))
				.map((h) => h.x)
				.sort((a, b) => a[0] - b[0]);
			expect(slots).toEqual(tabs);
		}
	});

	it('fits the back panel between both panels and into the side panel slots', () => {
		const [bottom, top] = levels;
		expect(back.height).toBeCloseTo(top + t - bottom);
		const sideTabs = onLine(back.points, 0, 0).map(([a, b]): Range => [a + bottom, b + bottom]);
		expect(sideTabs).toEqual(backSlots.map((h) => h.y).sort((a, b) => a[0] - b[0]));
	});

	it('lines up the back panel slots of side and top/bottom panel', () => {
		const groundBackSlot = ground.holes.find((h) => near(h.y[1] - h.y[0], t));
		expect(groundBackSlot?.y).toEqual(backSlots[0].x);
		expect(groundBackSlot?.x).toEqual(onLine(back.points, 1, 0)[0]);
	});

	it('lets the connector pass through both side panels and lock into the notches', () => {
		const depth = 400;
		expect(connectorSlots.map((h) => h.y[0]).sort((a, b) => a - b)).toEqual(levels);
		for (const slot of connectorSlots) {
			expect(slot.x[1] - slot.x[0]).toBeCloseTo(connector.width);
			expect((slot.x[0] + slot.x[1]) / 2).toBeCloseTo(depth / 2);
		}
		// notch in the top/bottom panel: neck as wide as the connector's neck, deep enough for its head
		const notch = ground.points.filter((p) => p[0] > t + 1e-6 && p[0] < 600 / 2 && Math.abs(p[1] - depth / 2) <= connector.width / 2 + 1e-6);
		const notchDepth = Math.max(...notch.map((p) => p[0])) - t;
		expect(notchOpening(parts.groundSide, t)).toBeCloseTo(connector.width / 2);
		expect(connector.height).toBeCloseTo(2 * notchDepth + 2 * t);
	});

	it('keeps slots apart for shallow compartments', () => {
		const shallow = createTestBox({ height: 1000, width: 1000, depth: 150 }, { heights: [200], widths: [300], depth: 150 }, 0, 0, 200, 300);
		shallow.connectorLeft = true;
		shallow.backSide = true;
		const holes = shape(boxCoordinates(shallow, material, laser(0)).leftSide).holes;
		holes.forEach((a, i) =>
			holes.slice(i + 1).forEach((b) => {
				const overlap = a.x[0] < b.x[1] && b.x[0] < a.x[1] && a.y[0] < b.y[1] && b.y[0] < a.y[1];
				expect(overlap).toBe(false);
			}),
		);
	});
});

describe('joint play', () => {
	const play = 0.3;
	const nominal = boxCoordinates(box(), material, laser(0));
	const loose = boxCoordinates(box(), material, { ...laser(0), jointPlay: play });
	const sizes = (model: IModel) => measure(model).holes.map((h) => [h.width, h.height]);

	it('enlarges every slot by the play, around the same centre', () => {
		for (const component of [Components.leftSide, Components.groundSide]) {
			const before = measure(nominal[component]).holes;
			const after = measure(loose[component]).holes;
			expect(after).toHaveLength(before.length);
			after.forEach((hole, i) => {
				expect(hole.width).toBeCloseTo(before[i].width + play);
				expect(hole.height).toBeCloseTo(before[i].height + play);
				expect(hole.x + hole.width / 2).toBeCloseTo(before[i].x + before[i].width / 2);
				expect(hole.y + hole.height / 2).toBeCloseTo(before[i].y + before[i].height / 2);
			});
		}
		expect(sizes(loose.leftSide)).not.toEqual(sizes(nominal.leftSide));
	});

	it('widens the connector notches but keeps the outlines and tabs', () => {
		expect(notchOpening(loose.groundSide, 20)).toBeCloseTo(notchOpening(nominal.groundSide, 20) + play);
		for (const component of Object.values(Components)) {
			expect(measure(loose[component]).outline).toEqual(measure(nominal[component]).outline);
		}
	});
});
