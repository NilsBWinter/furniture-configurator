import { describe, expect, it } from 'vitest';
import { createTestBox } from './box';
import { type Box, machineTypes, machines } from './calculator';
import { type StepState, missingFor } from './steps';

function state(overrides: Partial<StepState> = {}): StepState {
	return {
		machine: { ...machines[machineTypes.LASERCUTTER], processingArea: { longSide: 1000, shortSide: 600 }, kerf: 0.2 },
		material: { thickness: 6 },
		shelf: { height: 1200, width: 1500, depth: 300 },
		possibleBasicBoxDimensions: { heights: [300], widths: [375], depth: 300 },
		userBoxes: [createTestBox({ depth: 300 }, { heights: [300], widths: [375], depth: 300 }, 0, 0, 300, 375)],
		...overrides,
	};
}

describe('missingFor', () => {
	it('is done for every step of a complete project', () => {
		for (const step of ['machine', 'material', 'shelf', 'layout', 'cut', 'build'] as const) expect(missingFor(step, state())).toBeUndefined();
	});

	it('names the first thing that is missing', () => {
		expect(missingFor('build', state({ machine: { ...machines[machineTypes.LASERCUTTER], processingArea: {} } }))).toMatch(/machine bed/);
		expect(missingFor('machine', state({ material: {} }))).toBeUndefined();
		expect(missingFor('material', state({ material: {} }))).toMatch(/thickness/);
		expect(missingFor('shelf', state({ shelf: { height: 1200 } }))).toMatch(/height, width and depth/);
		expect(missingFor('shelf', state({ shelf: { height: 1200, width: 1500, depth: 2000 } }))).toMatch(/deeper/);
		expect(missingFor('shelf', state({ possibleBasicBoxDimensions: { heights: [], widths: [], depth: 0 } }))).toMatch(/No compartment size/);
		expect(missingFor('shelf', state({ userBoxes: [] }))).toBeUndefined();
		expect(missingFor('layout', state({ userBoxes: [] }))).toMatch(/at least one/);
	});

	it('asks to fix layout errors, but not warnings', () => {
		const issue = { kind: 'floating' as const, boxIds: [1], message: '' };
		expect(missingFor('cut', state({ layoutIssues: [{ ...issue, severity: 'error' }] }))).toMatch(/marked in red/);
		expect(missingFor('cut', state({ layoutIssues: [{ ...issue, severity: 'warning' }] }))).toBeUndefined();
		expect(missingFor('shelf', state({ layoutIssues: [{ ...issue, severity: 'error' }] }))).toBeUndefined();
	});

	it('asks to fix compartments that no longer fit', () => {
		const box: Box = state().userBoxes[0];
		box.height = 250;
		expect(missingFor('cut', state({ userBoxes: [box] }))).toMatch(/no longer fits/);
	});
});
