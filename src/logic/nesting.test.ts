import makerjs from 'makerjs';
import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { type Machine, machineTypes, machines } from './calculator';
import { type PackItem, type Placement, nestShelf, pack, sheetFileName, sheetsZip } from './nesting';
import { exampleProject } from './example';
import { cutList } from './shelf';
import { useProjectStore } from '@/store/project';

const item = (width: number, height: number, data = '') => ({ width, height, data });

/** Placed rectangle of a placement */
const rect = <T>(p: Placement<T>) => ({ x: p.x, y: p.y, w: p.rotated ? p.item.height : p.item.width, h: p.rotated ? p.item.width : p.item.height });

function expectValid<T>(sheets: Placement<T>[][], width: number, height: number, gap: number) {
	for (const sheet of sheets) {
		const rects = sheet.map(rect);
		for (const r of rects) {
			expect(r.x).toBeGreaterThanOrEqual(0);
			expect(r.y).toBeGreaterThanOrEqual(0);
			expect(r.x + r.w).toBeLessThanOrEqual(width + 1e-9);
			expect(r.y + r.h).toBeLessThanOrEqual(height + 1e-9);
		}
		rects.forEach((a, i) =>
			rects.slice(i + 1).forEach((b) => {
				const apart =
					a.x + a.w + gap <= b.x + 1e-9 || b.x + b.w + gap <= a.x + 1e-9 || a.y + a.h + gap <= b.y + 1e-9 || b.y + b.h + gap <= a.y + 1e-9;
				expect(apart).toBe(true);
			}),
		);
	}
}

describe('pack', () => {
	it('puts items that fit together on one sheet', () => {
		const result = pack([item(50, 50), item(50, 50), item(50, 50), item(50, 50)], 100, 100);
		expect(result.sheets).toHaveLength(1);
		expect(result.tooBig).toEqual([]);
		expectValid(result.sheets, 100, 100, 0);
	});

	it('opens a new sheet when one is full', () => {
		const result = pack([item(60, 60), item(60, 60), item(60, 60)], 100, 100);
		expect(result.sheets.map((s) => s.length)).toEqual([1, 1, 1]);
	});

	it('turns items that only fit turned', () => {
		const result = pack([item(40, 100)], 100, 40);
		expect(result.sheets[0][0].rotated).toBe(true);
		expectValid(result.sheets, 100, 40, 0);
	});

	it('keeps a gap between items', () => {
		const items: PackItem<string>[] = Array.from({ length: 12 }, (_, i) => item(20 + (i % 4) * 7, 15 + (i % 3) * 9, String(i)));
		const result = pack(items, 120, 80, 5);
		expectValid(result.sheets, 120, 80, 5);
		expect(result.sheets.flat()).toHaveLength(12);
		// two 50 wide items need 105 with the gap
		expect(pack([item(50, 10), item(50, 10)], 100, 10, 5).sheets).toHaveLength(2);
	});

	it('reports items larger than a sheet', () => {
		const result = pack([item(150, 10, 'long'), item(10, 10, 'small')], 100, 100);
		expect(result.tooBig.map((i) => i.data)).toEqual(['long']);
		expect(result.sheets.flat()).toHaveLength(1);
	});

	it('packs many random items validly', () => {
		let seed = 1;
		const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
		const items = Array.from({ length: 80 }, (_, i) => item(5 + random() * 60, 5 + random() * 40, String(i)));
		const result = pack(items, 200, 100, 2);
		expectValid(result.sheets, 200, 100, 2);
		expect(result.sheets.flat()).toHaveLength(80);
		const used = items.reduce((sum, i) => sum + i.width * i.height, 0);
		expect(result.sheets.length).toBeLessThanOrEqual(Math.ceil((used / (200 * 100)) * 1.6) + 1);
	});
});

describe('nestShelf', () => {
	setActivePinia(createPinia());
	const project = useProjectStore();
	project.load(exampleProject());
	const settings = project.exportSettings;

	it('places every part of the shelf on sheets of the bed size', () => {
		const nested = nestShelf(project.userBoxes, settings);
		const parts = nested.placements.flat();
		expect(parts).toHaveLength(cutList(project.userBoxes, project.material, project.unit).totalParts);
		expect(nested.tooBig).toEqual([]);
		expect(nested.sheets.length).toBe(nested.placements.length);
		expectValid(nested.placements, 1000 - 10, 600 - 10, 5);
		for (const svg of nested.sheets) {
			const size = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)!;
			expect(Number(size[1])).toBeLessThanOrEqual(1000);
			expect(Number(size[2])).toBeLessThanOrEqual(600);
		}
	});

	it('reports parts larger than the bed', () => {
		const tiny: Machine = { ...machines[machineTypes.LASERCUTTER], processingArea: { longSide: 400, shortSide: 300 }, kerf: 0.2 };
		const nested = nestShelf(project.userBoxes, { ...settings, machine: tiny });
		expect(nested.tooBig.length).toBeGreaterThan(0);
	});

	it('zips one file per sheet and the cut list', () => {
		const files = Object.keys(unzipSync(sheetsZip(project.userBoxes, settings)));
		expect(files).toContain('cut-list.txt');
		expect(files.filter((f) => f.startsWith('sheet '))).toHaveLength(nestShelf(project.userBoxes, settings).sheets.length);
		expect(sheetFileName(1, 3, 1000, 600)).toBe('sheet 2 of 3 (1000x600).svg');
	});

	it('draws the parts where they were placed', () => {
		const nested = nestShelf(project.userBoxes, settings);
		const placement = nested.placements[0][0];
		const model = placement.item.data.model;
		expect(makerjs.measure.modelExtents(model)).toBeTruthy();
	});
});
