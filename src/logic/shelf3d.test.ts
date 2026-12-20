import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { useProjectStore } from '@/store/project';
import { createTestBox } from './box';
import { machineTypes, machines } from './calculator';
import { exampleProject, testShelfProject } from './example';
import { PartKind } from './shelf';
import { type Part3D, type Point, type Vector, partBounds, shelfParts } from './shelf3d';

const dims = { heights: [300, 600], widths: [375, 750], depth: 300 };
const laser = { ...machines[machineTypes.LASERCUTTER], kerf: 0.2 };
const at = (x: number, y: number, h: number, w: number, extra: { back?: boolean; left?: boolean; right?: boolean } = {}) => {
	const box = createTestBox({ height: 1200, width: 1500, depth: 300 }, dims, x, y, h, w);
	box.backSide = !!extra.back;
	box.connectorLeft = !!extra.left;
	box.connectorRight = !!extra.right;
	return box;
};
const basicBox = { height: 300, width: 375 };
const round = (v: Vector) => v.map((n) => Math.round(n * 1000) / 1000);
const bounds = (part: Part3D) => {
	const { min, max } = partBounds(part);
	return { min: round(min), max: round(max) };
};

function inPolygon([x, y]: Point, polygon: Point[]): boolean {
	let inside = false;
	for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
		const [xi, yi] = polygon[i];
		const [xj, yj] = polygon[j];
		if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
	}
	return inside;
}

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Whether a point of the shelf lies inside the material of a part */
function contains(part: Part3D, point: Vector): boolean {
	const local = minus(point, part.origin);
	const c = dot(local, part.normal);
	if (c <= 0 || c >= part.thickness) return false;
	const p: Point = [dot(local, part.u), dot(local, part.v)];
	return inPolygon(p, part.outline) && !part.holes.some((hole) => inPolygon(p, hole));
}

/** Points spread through the material of a part (off any edge, so touching faces do not count) */
function samples(part: Part3D, step: number): Vector[] {
	const as = part.outline.map(([a]) => a);
	const bs = part.outline.map(([, b]) => b);
	const points: Vector[] = [];
	for (let a = Math.min(...as) + step * 0.37; a < Math.max(...as); a += step) {
		for (let b = Math.min(...bs) + step * 0.41; b < Math.max(...bs); b += step) {
			if (!inPolygon([a, b], part.outline) || part.holes.some((hole) => inPolygon([a, b], hole))) continue;
			const c = part.thickness / 2;
			points.push([0, 1, 2].map((i) => part.origin[i] + a * part.u[i] + b * part.v[i] + c * part.normal[i]) as Vector);
		}
	}
	return points;
}

function overlaps(parts: Part3D[], step: number): string[] {
	const boxes = parts.map(partBounds);
	const found: string[] = [];
	parts.forEach((part, i) => {
		const points = samples(part, step);
		parts.forEach((other, j) => {
			if (j === i) return;
			const { min, max } = boxes[j];
			const hit = points.find((p) => p.every((v, k) => v > min[k] && v < max[k]) && contains(other, p));
			if (hit) found.push(`${part.kind} of ${part.boxId} and ${other.kind} of ${other.boxId} at ${round(hit)}`);
		});
	});
	return found;
}

function load(data: ReturnType<typeof exampleProject>) {
	setActivePinia(createPinia());
	const project = useProjectStore();
	project.load(data);
	return shelfParts(project.userBoxes, project.basicBox, project.rows ?? 0, project.material, project.machine);
}

describe('shelfParts', () => {
	it('lays the cut outlines of every part into the compartment', () => {
		const parts = shelfParts([at(0, 2, 600, 750, { back: true })], basicBox, 4, { thickness: 6 }, laser);
		expect(parts.map((p) => p.kind)).toEqual([PartKind.leftSide, PartKind.rightSide, PartKind.plate, PartKind.plate, PartKind.back]);
		const [left, right, bottom, top, back] = parts.map(bounds);
		expect(left).toEqual({ min: [0, 0, 0], max: [6, 600, 300] });
		expect(right).toEqual({ min: [744, 0, 0], max: [750, 600, 300] });
		// The tabs of the panels reach through the side panels
		expect(bottom).toEqual({ min: [0, 20, 0], max: [750, 26, 300] });
		expect(top).toEqual({ min: [0, 600 - 20 - 12, 0], max: [750, 600 - 20 - 6, 300] });
		// The back panel's tabs reach into the side panels and into the top and bottom panels
		expect(back).toEqual({ min: [0, 20, 284], max: [750, 574, 290] });
		// Slots are holes, at nominal size (the kerf is left out)
		expect(parts[0].holes.length).toBeGreaterThanOrEqual(6);
	});

	it('puts stacked compartments on top of the ones below', () => {
		const parts = shelfParts([at(0, 3, 300, 375), at(0, 2, 300, 375)], basicBox, 4, { thickness: 6 }, laser);
		expect(bounds(parts[0]).min[1]).toBe(0);
		expect(bounds(parts[4]).min[1]).toBe(300);
	});

	it('lays connectors across the touching side panels into both notches', () => {
		const boxes = [at(0, 2, 600, 375, { right: true }), at(1, 2, 600, 375, { left: true })];
		const connectors = shelfParts(boxes, basicBox, 4, { thickness: 6 }, laser).filter((p) => p.kind === PartKind.connector);
		expect(connectors.map(bounds)).toEqual([
			{ min: [375 - 24, 20, 120], max: [375 + 24, 26, 180] },
			{ min: [375 - 24, 568, 120], max: [375 + 24, 574, 180] },
		]);
	});

	it('draws nothing without a material thickness', () => {
		expect(shelfParts([at(0, 2, 600, 750)], basicBox, 4, {}, laser)).toEqual([]);
	});

	it('fits every tab into its slot: no two parts of the test shelf overlap', () => {
		const parts = load(testShelfProject());
		expect(parts.filter((p) => p.kind === PartKind.connector)).toHaveLength(4);
		expect(overlaps(parts, 1.1)).toEqual([]);
	});

	it('fits every tab into its slot in the main example and with dogbones', () => {
		expect(overlaps(load(exampleProject()), 3)).toEqual([]);
		setActivePinia(createPinia());
		const project = useProjectStore();
		project.load(testShelfProject());
		project.setMachineType(machines[machineTypes.CNC].name);
		project.machine.dogboneRadius = 1;
		const parts = shelfParts(project.userBoxes, project.basicBox, project.rows ?? 0, project.material, project.machine);
		expect(parts[0].outline.length).toBeGreaterThan(4);
		expect(overlaps(parts, 1.1)).toEqual([]);
	});

	it('finds an overlap when a part is out of place', () => {
		const parts = load(testShelfProject());
		const plate = parts.find((p) => p.kind === PartKind.plate)!;
		plate.origin = [plate.origin[0], plate.origin[1] + 2, plate.origin[2]];
		expect(overlaps(parts, 1.1).length).toBeGreaterThan(0);
	});
});
