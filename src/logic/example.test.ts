import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { useProjectStore } from '@/store/project';
import { exampleProject, testShelfProject } from './example';
import { steps, missingFor } from './steps';
import { buildGuide } from './guide';
import { cutList, findConnections, PartKind } from './shelf';
import { nestShelf } from './nesting';
import { machinePresets } from './presets';

function load(data: ReturnType<typeof exampleProject>) {
	setActivePinia(createPinia());
	const project = useProjectStore();
	project.load(data);
	return project;
}

describe('example projects', () => {
	for (const [name, data] of [
		['example', exampleProject],
		['test shelf', testShelfProject],
	] as const) {
		it(`${name} is complete and buildable`, () => {
			const project = load(data());
			expect(project.basicBox.possibleBoxDimensions.heights).toContain(project.basicBox.height);
			expect(project.basicBox.possibleBoxDimensions.widths).toContain(project.basicBox.width);
			expect(project.userBoxes.every((box) => box.validDimensions)).toBe(true);
			for (const step of steps) expect(missingFor(step, project)).toBeUndefined();
			const guide = buildGuide(project.userBoxes, 0, project.rows);
			expect(guide.flatMap((s) => s.steps).some((s) => s.type === 'placeFloating')).toBe(false);
			expect(nestShelf(project.userBoxes, project.exportSettings).tooBig).toEqual([]);
		});
	}

	it('test shelf has no warnings or tips and covers every kind of joint', () => {
		const project = load(testShelfProject());
		expect(project.layoutIssues).toEqual([]);

		const connections = findConnections(project.userBoxes);
		expect(connections.some((c) => c.bottom && !c.top)).toBe(true);
		expect(connections.some((c) => c.top && !c.bottom)).toBe(true);
		expect(connections.some((c) => c.top && c.bottom)).toBe(true);

		const kinds = cutList(project.userBoxes, project.material, project.unit).compartments.flatMap((c) => c.parts.map((p) => p.kind));
		for (const kind of [PartKind.side, PartKind.leftSide, PartKind.rightSide, PartKind.bottom, PartKind.top, PartKind.back])
			expect(kinds).toContain(kind);

		const steps = buildGuide(project.userBoxes, 0, project.rows).flatMap((s) => s.steps);
		expect(steps.filter((s) => s.type === 'placeOnTop').length).toBeGreaterThanOrEqual(2);
		expect(steps.some((s) => s.type === 'placeOnTop' && s.below.length === 2)).toBe(true);
	});

	it('test shelf uses little material', () => {
		const project = load(testShelfProject());
		// about 0.49 m² of parts: three sheets of 600 × 400 mm
		expect(nestShelf(project.userBoxes, project.exportSettings).sheets.length).toBeLessThanOrEqual(3);
	});

	it('test shelf can be cut on a SCULPFUN S30', () => {
		const project = load(testShelfProject());
		project.applyMachinePreset(machinePresets.find((p) => p.id === 'sculpfun-s30')!);
		const nested = nestShelf(project.userBoxes, project.exportSettings);
		expect(nested.tooBig).toEqual([]);
		expect(nested.sheets.length).toBeGreaterThan(0);
	});
});
