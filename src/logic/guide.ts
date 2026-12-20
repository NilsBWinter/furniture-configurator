import { type Box } from './calculator';
import { t } from '@/i18n';
import {
	type StackKey,
	compartmentLabel,
	compartmentsBelow,
	connectorNotches,
	findConnections,
	numberCompartments,
	sameSides,
	sortedCompartments,
	stackKeys,
} from './shelf';

/**
 * One instruction of the build guide. Steps are data, the wording comes from {@link stepText},
 * so the guide can be tested and translated.
 */
export type GuideStep =
	| { type: 'cut'; parts: number }
	| { type: 'clean' }
	| { type: 'sort' }
	| { type: 'testFit' }
	| { type: 'plateIntoSide'; sides: 'same' | 'leftRight' }
	| { type: 'backIntoSide' }
	| { type: 'secondSide'; sides: 'same' | 'leftRight' }
	| { type: 'standUp' }
	| { type: 'keys'; below: number[] }
	| { type: 'connectorOut'; right: number }
	| { type: 'placeOnFloor' }
	| { type: 'placeOnTop'; below: number[] }
	| { type: 'placeFloating' }
	| { type: 'connectBottom'; left: number; right: number }
	| { type: 'connectTop'; left: number; right: number }
	| { type: 'wallFixing' };

export interface GuideSection {
	/** Compartment number, or undefined for the preparation and finishing sections */
	number?: number;
	kind: 'prepare' | 'compartment' | 'finish';
	steps: GuideStep[];
}

export { compartmentsBelow };

/**
 * The build guide for a shelf: prepare the parts, then build and place every compartment in building order.
 * `floorRow` is the grid row below the shelf (the number of rows); without it the lowest compartment stands on the floor.
 * `keys` are the keys between stacked compartments, see stackKeys().
 *
 * Connectors: one at the bottom is pushed into the left compartment from below before it is placed,
 * so the right one is lowered over it (the left one is always built first, as their bottoms line up).
 * One at the top drops in from above once both stand, before anything is placed on them.
 */
export function buildGuide(
	boxes: readonly Box[],
	totalParts: number,
	floorRow?: number,
	keys: readonly StackKey[] = stackKeys(boxes, {}),
	spareNotches = false,
): GuideSection[] {
	if (boxes.length === 0) return [];

	const numbers = numberCompartments(boxes);
	const numberOf = (box: Box) => numbers.get(box.id) ?? 0;
	const floor = floorRow ?? Math.max(...boxes.map((box) => box.y + box.h));
	const connections = findConnections(boxes);

	const sections: GuideSection[] = [
		{
			kind: 'prepare',
			steps: [{ type: 'cut', parts: totalParts }, { type: 'clean' }, { type: 'sort' }, { type: 'testFit' }],
		},
	];

	for (const box of sortedCompartments(boxes)) {
		const number = numberOf(box);
		const sides = sameSides(connectorNotches(box, boxes, spareNotches)) ? 'same' : 'leftRight';
		const steps: GuideStep[] = [
			{ type: 'plateIntoSide', sides },
			...(box.backSide ? [{ type: 'backIntoSide' } as const] : []),
			{ type: 'secondSide', sides },
			{ type: 'standUp' },
		];

		const keyed = keys.filter((key) => key.upper === box).map((key) => numberOf(key.lower));
		if (keyed.length > 0) steps.push({ type: 'keys', below: keyed.sort((a, b) => a - b) });
		for (const connection of connections) {
			if (connection.bottom && connection.left === box) steps.push({ type: 'connectorOut', right: numberOf(connection.right) });
		}

		if (box.y + box.h === floor) steps.push({ type: 'placeOnFloor' });
		else {
			const below = compartmentsBelow(box, boxes).map(numberOf);
			steps.push(below.length > 0 ? { type: 'placeOnTop', below: below.sort((a, b) => a - b) } : { type: 'placeFloating' });
		}

		for (const connection of connections) {
			const left = numberOf(connection.left);
			const right = numberOf(connection.right);
			if (connection.bottom && connection.right === box) steps.push({ type: 'connectBottom', left, right });
			// The top connector goes in as soon as both compartments stand in place
			if (connection.top && Math.max(left, right) === number) steps.push({ type: 'connectTop', left, right });
		}

		sections.push({ kind: 'compartment', number, steps });
	}

	sections.push({ kind: 'finish', steps: [{ type: 'wallFixing' }] });
	return sections;
}

const sidePanel = (sides: 'same' | 'leftRight') => (sides === 'same' ? t('guide.aSidePanel') : t('guide.leftSidePanel'));

/** Wording of a step in the current language */
export function stepText(step: GuideStep): string {
	switch (step.type) {
		case 'cut':
			return t('guide.step.cut', { n: step.parts });
		case 'plateIntoSide':
			return t(`guide.step.${step.type}`, { side: sidePanel(step.sides) });
		case 'secondSide':
			return t(step.sides === 'same' ? 'guide.step.secondSide' : 'guide.step.secondSideRight');
		case 'placeOnTop':
		case 'keys':
			return t(`guide.step.${step.type}`, { below: step.below.map(compartmentLabel).join(t('guide.and')), n: step.below.length });
		case 'connectorOut':
			return t('guide.step.connectorOut', { b: compartmentLabel(step.right) });
		case 'connectBottom':
		case 'connectTop':
			return t(`guide.step.${step.type}`, { a: compartmentLabel(step.left), b: compartmentLabel(step.right) });
		default:
			return t(`guide.step.${step.type}`);
	}
}

/** Heading of a section in the current language */
export function sectionTitle(section: GuideSection): string {
	if (section.kind === 'prepare') return t('guide.prepare');
	if (section.kind === 'finish') return t('guide.finish');
	return t('guide.compartment', { c: compartmentLabel(section.number ?? 0) });
}
