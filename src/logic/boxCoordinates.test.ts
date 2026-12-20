import makerjs, { type IChain, type IModel } from 'makerjs';
import { describe, expect, it } from 'vitest';
import { createTestBox } from './box';
import { KEY_NARROW_MM, KEY_WIDE_MM, boxCoordinates, Components } from './boxCoordinates';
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

/** Width of the connector notch opening at an edge of a top/bottom panel (the edge at x = edgeX) */
function notchOpening(model: IModel, edgeX: number): number {
	const points = (makerjs.model.findChains(model) as IChain[]).flatMap((c) => makerjs.chain.toKeyPoints(c));
	const onEdge = points.filter((p) => Math.abs(p[0] - edgeX) < 1e-6 && p[1] > 170 && p[1] < 230).map((p) => p[1]);
	return Math.max(...onEdge) - Math.min(...onEdge);
}

/** Slots for keys: 40 mm into the top panel of the compartment below, 60 mm into the bottom panel of the one above */
const keys = { top: [150, 450], bottom: [300] };

describe('kerf compensation (lasercutter)', () => {
	const kerf = 3;
	const parts = boxCoordinates(box(), material, laser(kerf), 'Millimeter', keys);

	it('makes every outline one kerf larger than the nominal part', () => {
		expect(measure(parts.leftSide).outline).toMatchObject({ width: 400 + kerf, height: 200 + kerf });
		expect(measure(parts.groundSide).outline).toMatchObject({ width: 600 + kerf, height: 400 + kerf });
		expect(measure(parts.topSide).outline).toMatchObject({ width: 600 + kerf, height: 400 + kerf });
		// the back panel stands between the bottom and the top panel
		expect(measure(parts.backSide).outline).toMatchObject({ width: 600 + kerf, height: 160 + kerf });
		expect(measure(parts.connector).outline).toMatchObject({ width: 80 + kerf, height: 160 + kerf });
		expect(measure(parts.key).outline).toMatchObject({ width: KEY_WIDE_MM + kerf, height: 40 + kerf });
	});

	it('moves outlines outward by half the kerf', () => {
		expect(measure(parts.leftSide).outline).toMatchObject({ x: -kerf / 2, y: -kerf / 2 });
	});

	it('makes every slot one kerf smaller than nominal', () => {
		// The panels and connectors go into notches at the edges: only the back panel has slots in the side panel
		const sideSlots = measure(parts.leftSide).holes;
		expect(sideSlots).toHaveLength(2);
		sideSlots.forEach((slot) => {
			expect(slot.width).toBeCloseTo(20 - kerf);
			expect(slot.height).toBeCloseTo(160 / 5 - kerf);
		});

		const narrow = expect.objectContaining({ width: KEY_NARROW_MM - kerf, height: 20 - kerf });
		const wide = expect.objectContaining({ width: KEY_WIDE_MM - kerf, height: 20 - kerf });
		expect(measure(parts.topSide).holes).toEqual([narrow, narrow]);
		expect(measure(parts.groundSide).holes).toEqual([wide]);
	});

	it('narrows the connector notch by one kerf', () => {
		// nominal opening: half the connector width (40); the edge moves out by half the kerf
		expect(notchOpening(parts.groundSide, 20 - kerf / 2)).toBeCloseTo(40 - kerf);
	});

	it('leaves the nominal geometry without a kerf', () => {
		const nominal = boxCoordinates(box(), material, laser(0));
		expect(measure(nominal.leftSide).outline).toMatchObject({ x: 0, y: 0, width: 400, height: 200 });
		expect(measure(nominal.key).outline).toMatchObject({ x: 0, y: 0, width: KEY_WIDE_MM, height: 40 });
	});
});

describe('part outlines', () => {
	const combinations = [true, false].flatMap((left) => [true, false].flatMap((right) => [true, false].map((back) => ({ left, right, back }))));

	it.each(combinations)('are closed for every part (connector left $left, right $right, back $back)', (options) => {
		const parts = boxCoordinates(box(options), material, laser(0.2), 'Millimeter', keys);
		for (const component of Object.values(Components)) {
			expect(() => measure(parts[component]), component).not.toThrow();
		}
	});

	it.each(combinations)('are closed with dogbones on a CNC mill (connector left $left, right $right, back $back)', (options) => {
		const parts = boxCoordinates(box(options), material, cnc, 'Millimeter', keys);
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
		inchBox.backSide = true;
		const parts = boxCoordinates(inchBox, { thickness: 0.75 }, laser(0), 'Inch');

		const { outline, holes } = measure(parts.leftSide);
		expect(outline).toMatchObject({ width: 16, height: 8 });
		// the back panel's slots: as wide as the material, 10 mm in front of the back edge
		expect(holes[0].width).toBeCloseTo(0.75);
		expect(holes[0].x + holes[0].width).toBeCloseTo(16 - 10 / 25.4);
		expect(measure(parts.key).outline.width).toBeCloseTo(KEY_WIDE_MM / 25.4);
	});
});

/**
 * Checks that the parts of a compartment actually go together: every tab must meet a
 * notch or slot of the same size at the place where the parts meet in the assembled compartment.
 * Coordinates: side panel x = depth, y = height; top/bottom panel x = width, y = depth;
 * back panel x = width, y = height (from the compartment's bottom edge).
 */
describe('parts fit together', () => {
	const t = 20;
	const height = 200;
	const depth = 400;
	const width = 600;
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

	/** Ranges of the outline that lie on the line `axis = value` (e.g. the tips of tabs, the bottoms of notches) */
	function onLine(points: number[][], axis: 0 | 1, value: number): Range[] {
		const other = axis === 0 ? 1 : 0;
		const ranges: Range[] = [];
		points.forEach((p, i) => {
			const q = points[(i + 1) % points.length];
			if (near(p[axis], value) && near(q[axis], value)) ranges.push([Math.min(p[other], q[other]), Math.max(p[other], q[other])]);
		});
		return ranges.sort((a, b) => a[0] - b[0]);
	}

	for (const connected of [true, false]) {
		describe(connected ? 'with connectors' : 'without connectors', () => {
			const parts = boxCoordinates(box({ left: connected, right: connected }), material, laser(0), 'Millimeter', keys);
			const side = shape(parts.leftSide);
			const bottom = shape(parts.groundSide);
			const top = shape(parts.topSide);
			const back = shape(parts.backSide);
			const connector = shape(parts.connector);

			it('puts the panels at the very top and bottom: the tabs fill the side panel notches flush', () => {
				// Tabs of the panels reach to the outside of the side panel (x = 0 and x = width)
				const tabs = onLine(bottom.points, 0, 0);
				expect(tabs).toEqual([
					[80, 160],
					[240, 320],
				]);
				expect(onLine(bottom.points, 0, width)).toEqual(tabs);
				expect(onLine(top.points, 0, 0)).toEqual(tabs);
				// Notches in the side panel: one material thickness deep at the bottom and the top edge
				const notches = connected ? [[80, 320]] : tabs;
				expect(onLine(side.points, 1, t)).toEqual(notches);
				expect(onLine(side.points, 1, height - t)).toEqual(notches);
				// Corners are fingers of the side panel, as high as the compartment
				expect(onLine(side.points, 1, 0)).toEqual(
					connected
						? [
								[0, 80],
								[320, 400],
							]
						: [
								[0, 80],
								[160, 240],
								[320, 400],
							],
				);
				expect(side.height).toBe(height);
			});

			it('fits the back panel between both panels and into the side panel slots', () => {
				expect(back.height).toBeCloseTo(height - 2 * t);
				expect(back.width).toBeCloseTo(width);
				// Drawn from the bottom panel's upper face
				const sideTabs = onLine(back.points, 0, 0).map(([a, b]): Range => [a + t, b + t]);
				expect(sideTabs).toEqual(side.holes.map((h) => h.y).sort((a, b) => a[0] - b[0]));
				// The slots stand 10 mm in front of the back edge
				expect(side.holes[0].x).toEqual([depth - 10 - t, depth - 10]);
				// No slots in the panels without keys
				const plain = boxCoordinates(box({ left: connected, right: connected }), material, laser(0));
				expect(shape(plain.groundSide).holes).toEqual([]);
			});

			if (connected) {
				it('lets the connector lie in the middle notch of both side panels and lock into the panels', () => {
					// The middle notch is as wide as the connector and one material thickness deep
					expect(connector.width).toBeCloseTo(depth / 5);
					// T-shaped notch: neck as wide as the connector's neck, deep enough for its head
					const notch = bottom.points.filter(
						(p) => p[0] > t + 1e-6 && p[0] < width / 2 && Math.abs(p[1] - depth / 2) <= connector.width / 2 + 1e-6,
					);
					const notchDepth = Math.max(...notch.map((p) => p[0])) - t;
					expect(notchOpening(parts.groundSide, t)).toBeCloseTo(connector.width / 2);
					expect(connector.height).toBeCloseTo(2 * notchDepth + 2 * t);
				});
			}
		});
	}

	it('makes the key fit both slots: the narrow half below, the wide half above', () => {
		const parts = boxCoordinates(box(), material, laser(0), 'Millimeter', keys);
		const key = shape(parts.key);
		expect(onLine(key.points, 1, 0)).toEqual([[(KEY_WIDE_MM - KEY_NARROW_MM) / 2, (KEY_WIDE_MM + KEY_NARROW_MM) / 2]]);
		expect(onLine(key.points, 1, 2 * t)).toEqual([[0, KEY_WIDE_MM]]);
		// The step rests on the lower panel: it cannot fall through the narrow slot
		expect(onLine(key.points, 1, t)).toHaveLength(2);
		const slots = (model: IModel) => shape(model).holes.filter((h) => near(h.y[0], depth / 2 - t / 2));
		expect(slots(parts.topSide).map((h) => h.x)).toEqual([
			[150 - KEY_NARROW_MM / 2, 150 + KEY_NARROW_MM / 2],
			[450 - KEY_NARROW_MM / 2, 450 + KEY_NARROW_MM / 2],
		]);
		expect(slots(parts.groundSide).map((h) => h.x)).toEqual([[300 - KEY_WIDE_MM / 2, 300 + KEY_WIDE_MM / 2]]);
	});
});

describe('connector notches', () => {
	const t = 20;
	/** Whether the side panel's edge runs at height y across the middle field (160 to 240): notched there */
	const middleNotch = (model: IModel, y: number) => {
		const points = (makerjs.model.findChains(model) as IChain[]).flatMap((c) => makerjs.chain.toKeyPoints(c));
		return points.some((p, i) => {
			const q = points[(i + 1) % points.length];
			return Math.abs(p[1] - y) < 1e-6 && Math.abs(q[1] - y) < 1e-6 && Math.min(p[0], q[0]) <= 160 && Math.max(p[0], q[0]) >= 240;
		});
	};
	const tNotch = (model: IModel) => notchOpening(model, t) > 0;

	it('cuts the notches only on the levels given', () => {
		const bottomOnly = { left: { bottom: true, top: false }, right: { bottom: false, top: false } };
		const parts = boxCoordinates(box(), material, laser(0), 'Millimeter', undefined, bottomOnly);
		// left side panel: notched at the bottom (the edge runs at y = t there), not at the top
		expect(middleNotch(parts.leftSide, t)).toBe(true);
		expect(middleNotch(parts.leftSide, 200 - t)).toBe(false);
		expect(middleNotch(parts.rightSide, t)).toBe(false);
		// the T-shaped notch only in the bottom panel, on the left
		expect(tNotch(parts.groundSide)).toBe(true);
		expect(tNotch(parts.topSide)).toBe(false);
		expect(measure(parts.groundSide).outline).toMatchObject({ width: 600, height: 400 });
	});
});

describe('joint play', () => {
	const play = 0.3;
	const nominal = boxCoordinates(box(), material, laser(0), 'Millimeter', keys);
	const loose = boxCoordinates(box(), material, { ...laser(0), jointPlay: play }, 'Millimeter', keys);

	it('enlarges every slot by the play, around the same centre', () => {
		for (const component of [Components.leftSide, Components.groundSide, Components.topSide]) {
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
	});

	it('widens the notches in the side panels and for the connector, but keeps the outlines and tabs', () => {
		const notch = (model: IModel) => {
			const points = (makerjs.model.findChains(model) as IChain[]).flatMap((c) => makerjs.chain.toKeyPoints(c));
			const xs = points.filter((p) => Math.abs(p[1] - 20) < 1e-6).map((p) => p[0]);
			return Math.max(...xs) - Math.min(...xs);
		};
		expect(notch(loose.leftSide)).toBeCloseTo(notch(nominal.leftSide) + play);
		expect(notchOpening(loose.groundSide, 20)).toBeCloseTo(notchOpening(nominal.groundSide, 20) + play);
		for (const component of Object.values(Components)) {
			expect(measure(loose[component]).outline).toEqual(measure(nominal[component]).outline);
		}
	});
});
