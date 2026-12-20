import { describe, expect, it } from 'vitest';
import { createTestBox } from './box';
import { PartKind } from './shelf';
import { shelfPanels } from './shelf3d';

const dims = { heights: [300, 600], widths: [375, 750], depth: 300 };
const at = (x: number, y: number, h: number, w: number, back = false) => {
	const box = createTestBox({ height: 1200, width: 1500, depth: 300 }, dims, x, y, h, w);
	box.backSide = back;
	return box;
};

describe('shelfPanels', () => {
	it('builds every compartment from two sides, two plates and the back panel', () => {
		const panels = shelfPanels([at(0, 2, 600, 750, true)], { height: 300, width: 375 }, 4, { thickness: 6 });
		expect(panels.map((p) => p.kind)).toEqual([PartKind.side, PartKind.side, PartKind.plate, PartKind.plate, PartKind.back]);
		const [left, right, bottom, top, back] = panels;
		expect(left).toMatchObject({ x: 0, y: 0, width: 6, height: 600, depth: 300 });
		expect(right.x).toBe(744);
		expect(bottom).toMatchObject({ x: 6, y: 20, width: 738 });
		expect(top.y).toBe(600 - 20 - 12);
		expect(back.y).toBe(bottom.y + 6);
		expect(back.y + back.height).toBe(top.y);
		expect(back.z + back.depth).toBe(290);
	});

	it('puts stacked compartments on top of the ones below', () => {
		const panels = shelfPanels([at(0, 3, 300, 375), at(0, 2, 300, 375)], { height: 300, width: 375 }, 4, { thickness: 6 });
		expect(panels[0].y).toBe(0);
		expect(panels[4].y).toBe(300);
	});
});
