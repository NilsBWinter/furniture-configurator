import { type Box } from './calculator';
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

const sidePanels = (sides: 'same' | 'leftRight') => (sides === 'same' ? 'a side panel' : 'the LEFT SIDE panel');

/** English wording of a step */
export function stepText(step: GuideStep): string {
	switch (step.type) {
		case 'cut':
			return `Cut all ${step.parts} parts. Cut the red lines as an engraving (low power, or a V-bit on a CNC router), the black lines all the way through.`;
		case 'clean':
			return 'Take the parts out of the sheet and remove burn marks or splinters at the edges with fine sandpaper. Do not sand the tabs, or the joints become loose.';
		case 'sort':
			return 'Sort the parts into piles by the compartment number engraved on them (C1, C2, …). The connectors are the same for all compartments.';
		case 'testFit':
			return 'Push a tab of a top/bottom panel into a slot of a side panel. It should go in by hand or with light taps and hold without glue. If it is too tight or too loose, cut the test piece from the basic settings and set the joint play.';
		case 'backToPlate':
			return 'Push the bottom tab of the BACK panel into the slot of a TOP/BOTTOM panel, near its back edge. The engraved text on the back panel is upright.';
		case 'secondPlate':
			return 'Put the second TOP/BOTTOM panel onto the top tab of the back panel. You now have a U-shape lying on its side.';
		case 'sideFlat':
			return `Lay ${sidePanels(step.sides)} flat on the table, engraved text upright, the slots for the back panel at the back. Lower the U-shape onto it so all tabs go into the slots.`;
		case 'plateIntoSide':
			return `Lay ${sidePanels(step.sides)} flat on the table and push both TOP/BOTTOM panels into its slots, the engraved text readable from the front.`;
		case 'secondSide':
			return step.sides === 'same'
				? 'Put the second side panel onto the free tabs on top and press it down evenly.'
				: 'Put the RIGHT SIDE panel onto the free tabs on top and press it down evenly. The side panels with the extra slots go where a neighbouring compartment is connected.';
		case 'standUp':
			return 'Stand the compartment upright, the opening at the front.';
		case 'placeOnFloor':
			return 'Place it on the floor at its position in the shelf.';
		case 'placeOnTop':
			return `Place it on top of ${step.below.map(compartmentLabel).join(' and ')}: the notches at the bottom of its side panels go onto the tabs at the top of the side panels below.`;
		case 'placeFloating':
			return 'Warning: there is nothing below this compartment to stand on. Check the layout.';
		case 'connect': {
			const where =
				step.bottom && step.top
					? 'one just above the bottom panels and one just above the top panels'
					: step.bottom
						? 'just above the bottom panels'
						: 'just above the top panels';
			const count = step.bottom && step.top ? 'two connectors' : 'a connector';
			return `Connect ${compartmentLabel(step.left)} and ${compartmentLabel(step.right)} with ${count}, ${where}: push the connector through the slots of both touching side panels, then press it down into the T-shaped notches in the edges of the top/bottom panels.${step.top ? ' Do this before anything is placed on top.' : ''}`;
		}
		case 'wallFixing':
			return 'Check that every joint is pressed in fully. A high or narrow shelf can tip over: fix it to the wall with an angle bracket.';
	}
}

/** English heading of a section */
export function sectionTitle(section: GuideSection): string {
	if (section.kind === 'prepare') return 'Before you start';
	if (section.kind === 'finish') return 'Finish';
	return `Compartment ${compartmentLabel(section.number ?? 0)}`;
}
