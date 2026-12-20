import { describe, expect, it } from 'vitest';
import { createTestBox } from './box';
import { type BoxDimensions, type Shelf } from './calculator';
import { buildGuide, compartmentsBelow, sectionTitle, stepText, type GuideStep } from './guide';

const shelf: Shelf = { height: 2000, width: 3000, depth: 400 };
const dimensions: BoxDimensions = { heights: [200, 400, 600], widths: [300, 600, 900], depth: 400 };

function at(x: number, y: number, h = 1, w = 1, options: { left?: boolean; right?: boolean; back?: boolean } = {}) {
	const box = createTestBox(shelf, dimensions, x, y, dimensions.heights[h - 1], dimensions.widths[w - 1]);
	box.connectorLeft = options.left ?? false;
	box.connectorRight = options.right ?? false;
	box.backSide = options.back ?? false;
	return box;
}

const types = (steps: GuideStep[]) => steps.map((step) => step.type);

describe('buildGuide', () => {
	it('is empty without compartments', () => {
		expect(buildGuide([], 0)).toEqual([]);
	});

	it('prepares the parts, builds every compartment in order and finishes', () => {
		const top = at(0, 0);
		const bottom = at(0, 1, 1, 1, { back: true });
		const guide = buildGuide([top, bottom], 9);
		expect(guide.map(sectionTitle)).toEqual(['Before you start', 'Compartment C1', 'Compartment C2', 'Finish']);
		expect(guide[0].steps[0]).toEqual({ type: 'cut', parts: 9 });

		expect(types(guide[1].steps)).toEqual(['plateIntoSide', 'backIntoSide', 'secondSide', 'standUp', 'placeOnFloor']);
		expect(types(guide[2].steps)).toEqual(['plateIntoSide', 'secondSide', 'standUp', 'keys', 'placeOnTop']);
		expect(guide[2].steps[3]).toEqual({ type: 'keys', below: [1] });
		expect(guide[2].steps.at(-1)).toEqual({ type: 'placeOnTop', below: [1] });
	});

	it('stacks a wide compartment on all compartments below it', () => {
		const left = at(0, 1);
		const right = at(1, 1);
		const wide = at(0, 0, 1, 2);
		expect(compartmentsBelow(wide, [left, right, wide])).toEqual([left, right]);
		expect(buildGuide([wide, right, left], 9)[3].steps.at(-1)).toEqual({ type: 'placeOnTop', below: [1, 2] });
	});

	it('uses the bottom row of the grid as the floor', () => {
		const box = at(0, 0);
		expect(buildGuide([box], 0, 1)[1].steps.at(-1)).toEqual({ type: 'placeOnFloor' });
		expect(buildGuide([box], 0, 5)[1].steps.at(-1)).toEqual({ type: 'placeFloating' });
	});

	it('warns about a compartment with nothing below', () => {
		const floor = at(0, 2);
		const floating = at(3, 0);
		expect(buildGuide([floor, floating], 0)[2].steps.at(-1)).toEqual({ type: 'placeFloating' });
	});

	it('tells to use left and right side panels when only one side has a connector', () => {
		const a = at(0, 0, 1, 1, { right: true });
		const b = at(1, 0, 1, 1, { left: true });
		const guide = buildGuide([a, b], 0);
		expect(guide[1].steps[0]).toEqual({ type: 'plateIntoSide', sides: 'leftRight' });
		expect(stepText(guide[1].steps[0])).toContain('LEFT SIDE');
	});

	it('pushes the bottom connector into the left compartment before placing it, the top one in once both stand', () => {
		const a = at(0, 1, 1, 1, { right: true });
		const b = at(1, 1, 1, 1, { left: true });
		const above = at(0, 0);
		const guide = buildGuide([a, b, above], 0);
		expect(types(guide[1].steps).slice(-2)).toEqual(['connectorOut', 'placeOnFloor']);
		expect(stepText(guide[1].steps.at(-2)!)).toContain('sticks out to the right, for C2');
		expect(guide[2].steps.slice(-3)).toEqual([
			{ type: 'placeOnFloor' },
			{ type: 'connectBottom', left: 1, right: 2 },
			{ type: 'connectTop', left: 1, right: 2 },
		]);
		expect(stepText(guide[2].steps.at(-1)!)).toContain('before anything is placed on top');
	});

	it('connects a tall compartment at the top once the stack beside it is high enough', () => {
		const tall = at(0, 0, 2, 1, { right: true });
		const lower = at(1, 1, 1, 1, { left: true });
		const upper = at(1, 0, 1, 1, { left: true });
		const guide = buildGuide([tall, lower, upper], 0);
		expect(sectionTitle(guide[1])).toBe('Compartment C1');
		expect(types(guide[1].steps)).toContain('connectorOut');
		expect(types(guide[2].steps)).toContain('connectBottom');
		expect(guide[3].steps.slice(-3)).toEqual([
			{ type: 'keys', below: [2] },
			{ type: 'placeOnTop', below: [2] },
			{ type: 'connectTop', left: 1, right: 3 },
		]);
	});

	it('has a text for every step', () => {
		const a = at(0, 1, 1, 1, { right: true, back: true });
		const b = at(1, 1, 1, 1, { left: true });
		const c = at(0, 0);
		for (const section of buildGuide([a, b, c], 5)) {
			for (const step of section.steps) expect(stepText(step).length).toBeGreaterThan(20);
		}
	});
});
