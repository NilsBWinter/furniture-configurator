import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { useProjectStore } from '@/store/project';
import { exampleProject } from './example';
import { steps, missingFor } from './steps';
import { buildGuide } from './guide';

describe('example project', () => {
	it('is complete and buildable', () => {
		setActivePinia(createPinia());
		const project = useProjectStore();
		project.load(exampleProject());
		expect(project.basicBox.possibleBoxDimensions.heights).toContain(300);
		expect(project.basicBox.possibleBoxDimensions.widths).toContain(375);
		expect(project.userBoxes.every((box) => box.validDimensions)).toBe(true);
		for (const step of steps) expect(missingFor(step, project)).toBeUndefined();
		const guide = buildGuide(project.userBoxes, 0, 4);
		expect(guide.flatMap((s) => s.steps).some((s) => s.type === 'placeFloating')).toBe(false);
	});
});
