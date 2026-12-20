import { type Box, type BoxDimensions, type Machine, type Material, type Shelf, isValidShelf } from './calculator';
import { type LayoutIssue } from './layoutChecks';
import { t } from '@/i18n';

/** The steps from the machine to the finished shelf, in order */
export const steps = ['machine', 'material', 'shelf', 'layout', 'cut', 'build'] as const;
export type Step = (typeof steps)[number];

/** Name of a step in the current language */
export function stepTitle(step: Step): string {
	return t(`steps.${step}`);
}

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
	if (!positive(machine.processingArea.longSide) || !positive(machine.processingArea.shortSide)) return t('steps.missing.bed');
	if (step === 'machine') return undefined;
	if (!positive(material.thickness)) return t('steps.missing.thickness');
	if (step === 'material') return undefined;
	if (!positive(shelf.height) || !positive(shelf.width) || !positive(shelf.depth)) return t('steps.missing.shelfSize');
	if (!isValidShelf(shelf, machine)) return t('steps.missing.tooDeep');
	const { heights, widths } = state.possibleBasicBoxDimensions;
	if (heights.length === 0 || widths.length === 0) return t('steps.missing.noBasicSize');
	if (step === 'shelf') return undefined;
	if (state.userBoxes.length === 0) return t('steps.missing.noCompartments');
	if (state.userBoxes.some((box) => !box.validDimensions)) return t('steps.missing.invalidSizes');
	if (state.layoutIssues?.some((issue) => issue.severity === 'error')) return t('steps.missing.layoutErrors');
	return undefined;
}
