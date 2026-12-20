import { type Box, type BoxDimensions, type Machine, type Material, type Shelf, isValidShelf } from './calculator';
import { type LayoutIssue } from './layoutChecks';

/** The steps from the machine to the finished shelf, in order */
export const steps = ['machine', 'material', 'shelf', 'layout', 'cut', 'build'] as const;
export type Step = (typeof steps)[number];

export const stepTitles: Record<Step, string> = {
	machine: 'Machine',
	material: 'Material',
	shelf: 'Shelf',
	layout: 'Layout',
	cut: 'Cut',
	build: 'Build',
};

export interface StepState {
	machine: Machine;
	material: Material;
	shelf: Shelf;
	possibleBasicBoxDimensions: BoxDimensions;
	userBoxes: readonly Box[];
	layoutIssues?: readonly LayoutIssue[];
}

const positive = (value: number | undefined) => typeof value === 'number' && value > 0;

/**
 * What is still missing before a step is done, in plain words; undefined when it is done.
 * Later steps need the earlier ones, so the first missing thing is reported.
 */
export function missingFor(step: Step, state: StepState): string | undefined {
	const { machine, material, shelf } = state;
	if (!positive(machine.processingArea.longSide) || !positive(machine.processingArea.shortSide)) return 'Enter the size of your machine bed.';
	if (step === 'machine') return undefined;
	if (!positive(material.thickness)) return 'Enter the thickness of your material.';
	if (step === 'material') return undefined;
	if (!positive(shelf.height) || !positive(shelf.width) || !positive(shelf.depth)) return 'Enter the height, width and depth of your shelf.';
	if (!isValidShelf(shelf, machine)) return 'The shelf is deeper than your machine bed. Make it less deep.';
	const { heights, widths } = state.possibleBasicBoxDimensions;
	if (heights.length === 0 || widths.length === 0) return 'No compartment size fits this shelf on your machine. Try other shelf sizes.';
	if (step === 'shelf') return undefined;
	if (state.userBoxes.length === 0) return 'Add at least one compartment.';
	if (state.userBoxes.some((box) => !box.validDimensions)) return 'Some compartments have a size that no longer fits. Change or delete them.';
	if (state.layoutIssues?.some((issue) => issue.severity === 'error')) return 'Fix the problems marked in red in the layout first.';
	return undefined;
}
