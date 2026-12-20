import { type Box } from './calculator';
import { t } from '@/i18n';
import { compartmentLabel, connectorsOf, findConnections, numberCompartments, sortedCompartments } from './shelf';

/**
 * One instruction of the build guide. Steps are data, the wording comes from {@link stepText},
 * so the guide can be tested and translated.
 */
export type GuideStep =
	| { type: 'cut'; parts: number }
	| { type: 'clean' }
	| { type: 'sort' }
	| { type: 'testFit' }
	| { type: 'backToPlate' }
	| { type: 'secondPlate' }
	| { type: 'sideFlat'; sides: 'same' | 'leftRight' }
	| { type: 'plateIntoSide'; sides: 'same' | 'leftRight' }
	| { type: 'secondSide'; sides: 'same' | 'leftRight' }
	| { type: 'standUp' }
	| { type: 'placeOnFloor' }
	| { type: 'placeOnTop'; below: number[] }
	| { type: 'placeFloating' }
	| { type: 'connect'; left: number; right: number; bottom: boolean; top: boolean }
	| { type: 'wallFixing' };

export interface GuideSection {
	/** Compartment number, or undefined for the preparation and finishing sections */
	number?: number;
	kind: 'prepare' | 'compartment' | 'finish';
	steps: GuideStep[];
}

/** Compartments directly below a box: their top edge is the box's bottom edge and they overlap horizontally */
export function compartmentsBelow(box: Box, boxes: readonly Box[]): Box[] {
	return boxes.filter((other) => other !== box && other.y === box.y + box.h && other.x < box.x + box.w && box.x < other.x + other.w);
}

/**
 * The build guide for a shelf: prepare the parts, then build and place every compartment in building order.
 * `floorRow` is the grid row below the shelf (the number of rows); without it the lowest compartment stands on the floor.
 */
export function buildGuide(boxes: readonly Box[], totalParts: number, floorRow?: number): GuideSection[] {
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
		const sides = box.connectorLeft === box.connectorRight ? 'same' : 'leftRight';
		const steps: GuideStep[] = box.backSide
			? [{ type: 'backToPlate' }, { type: 'secondPlate' }, { type: 'sideFlat', sides }, { type: 'secondSide', sides }, { type: 'standUp' }]
			: [{ type: 'plateIntoSide', sides }, { type: 'secondSide', sides }, { type: 'standUp' }];

		if (box.y + box.h === floor) steps.push({ type: 'placeOnFloor' });
		else {
			const below = compartmentsBelow(box, boxes).map(numberOf);
			steps.push(below.length > 0 ? { type: 'placeOnTop', below: below.sort((a, b) => a - b) } : { type: 'placeFloating' });
		}

		// A connector goes in as soon as both of its compartments stand in place
		for (const connection of connections) {
			const left = numberOf(connection.left);
			const right = numberOf(connection.right);
			if (Math.max(left, right) === number && connectorsOf(connection) > 0) {
				steps.push({ type: 'connect', left, right, bottom: connection.bottom, top: connection.top });
			}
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
		case 'sideFlat':
		case 'plateIntoSide':
			return t(`guide.step.${step.type}`, { side: sidePanel(step.sides) });
		case 'secondSide':
			return t(step.sides === 'same' ? 'guide.step.secondSide' : 'guide.step.secondSideRight');
		case 'placeOnTop':
			return t('guide.step.placeOnTop', { below: step.below.map(compartmentLabel).join(t('guide.and')) });
		case 'connect': {
			const key = step.bottom && step.top ? 'connectBoth' : step.bottom ? 'connectBottom' : 'connectTop';
			return t(`guide.step.${key}`, { a: compartmentLabel(step.left), b: compartmentLabel(step.right) });
		}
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
