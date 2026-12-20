import makerjs, { unitType } from 'makerjs';
import { type Box, type Machine, type Material, type Unit, effectiveKerf } from './calculator';
import { compartmentLabel, numberCompartments, partNames, partSizes, partComponents, PartKind } from './shelf';
import { compartmentsBelow } from './guide';
import { formatLength } from './units';

/**
 * - error: the shelf cannot be built like this
 * - warning: it can be built, but will be wobbly or has unneeded slots
 * - tip: a suggestion
 */
export type Severity = 'error' | 'warning' | 'tip';

export type IssueKind =
	'floating' | 'unsupportedSide' | 'connectorWithoutPartner' | 'connectorNoSharedPanel' | 'notConnected' | 'partTooBig' | 'tooLow' | 'tooNarrow';

export interface LayoutIssue {
	kind: IssueKind;
	severity: Severity;
	/** Compartments the issue is about, to highlight them */
	boxIds: number[];
	message: string;
}

export interface LayoutContext {
	/** The grid row below the shelf; without it the lowest compartment stands on the floor */
	floorRow?: number;
	machine: Machine;
	material: Material;
	/** Unit of all dimensions */
	unit: Unit;
	/** Unit for lengths in the messages. Default: `unit` */
	displayUnit?: Unit;
}

const overlapsVertically = (a: Box, b: Box) => a.y < b.y + b.h && b.y < a.y + a.h;
const sharesPanelHeight = (a: Box, b: Box) => a.y + a.h === b.y + b.h || a.y === b.y;

/** Compartments touching a box's right side, which a connector could join to it */
function rightNeighbours(box: Box, boxes: readonly Box[]): Box[] {
	return boxes.filter((other) => other !== box && other.x === box.x + box.w && overlapsVertically(box, other));
}

function leftNeighbours(box: Box, boxes: readonly Box[]): Box[] {
	return boxes.filter((other) => other !== box && other.x + other.w === box.x && overlapsVertically(box, other));
}

/** Whether a part of the given size fits on the machine bed, turned either way, including the kerf */
export function fitsOnBed(width: number, height: number, machine: Machine): boolean {
	const long = machine.processingArea.longSide ?? 0;
	const short = machine.processingArea.shortSide ?? 0;
	const k = effectiveKerf(machine);
	const fits = (a: number, b: number) => a + k <= long + 1e-6 && b + k <= short + 1e-6;
	return fits(width, height) || fits(height, width);
}

/** All problems of a layout, errors first */
export function checkLayout(boxes: readonly Box[], context: LayoutContext): LayoutIssue[] {
	if (boxes.length === 0) return [];
	const numbers = numberCompartments(boxes);
	const label = (box: Box) => compartmentLabel(numbers.get(box.id) ?? 0);
	const issues: LayoutIssue[] = [];
	const add = (kind: IssueKind, severity: Severity, list: Box[], message: string) =>
		issues.push({ kind, severity, boxIds: list.map((b) => b.id), message });

	const floor = context.floorRow ?? Math.max(...boxes.map((box) => box.y + box.h));
	const t = context.material.thickness ?? 0;
	const mm = makerjs.units.conversionScale(unitType.Millimeter, unitType[context.unit]);

	for (const box of boxes) {
		// Standing: on the floor or on compartments, with its side panels on side panels below
		if (box.y + box.h !== floor) {
			const below = compartmentsBelow(box, boxes);
			if (below.length === 0) {
				add('floating', 'error', [box], `${label(box)} has nothing below it. Move it down onto the floor or onto another compartment.`);
			} else {
				const edges = new Set(below.flatMap((b) => [b.x, b.x + b.w]));
				const loose = [box.x, box.x + box.w].filter((x) => !edges.has(x));
				if (loose.length > 0) {
					const sides = loose.length === 2 ? 'Both side panels' : loose[0] === box.x ? 'The left side panel' : 'The right side panel';
					add(
						'unsupportedSide',
						'warning',
						[box],
						`${sides} of ${label(box)} do${loose.length === 2 ? '' : 'es'} not stand on a side panel below, only on a top panel, so ${label(box)} can wobble. Line up its sides with the compartments below.`,
					);
				}
			}
		}

		// Connections
		if (box.connectorRight) {
			const partners = rightNeighbours(box, boxes).filter((b) => b.connectorLeft);
			if (partners.length === 0)
				add('connectorWithoutPartner', 'warning', [box], `${label(box)} has a connection on the right, but no connected compartment there.`);
			for (const partner of partners.filter((b) => !sharesPanelHeight(box, b))) {
				add(
					'connectorNoSharedPanel',
					'warning',
					[box, partner],
					`${label(box)} and ${label(partner)} cannot be connected: their top and bottom panels are at different heights.`,
				);
			}
		}
		if (box.connectorLeft && leftNeighbours(box, boxes).filter((b) => b.connectorRight).length === 0) {
			add('connectorWithoutPartner', 'warning', [box], `${label(box)} has a connection on the left, but no connected compartment there.`);
		}
		for (const neighbour of rightNeighbours(box, boxes)) {
			if (sharesPanelHeight(box, neighbour) && !(box.connectorRight && neighbour.connectorLeft)) {
				add('notConnected', 'tip', [box, neighbour], `${label(box)} and ${label(neighbour)} stand side by side but are not connected.`);
			}
		}

		// Size: every part on the machine, room for the joints
		if (t > 0) {
			const sizes = partSizes(box, context.material, context.unit);
			const kinds = [PartKind.side, PartKind.plate, ...(box.backSide ? [PartKind.back] : [])];
			const tooBig = kinds.filter((kind) => {
				const size = sizes[partComponents[kind]];
				return !fitsOnBed(size.width, size.height, context.machine);
			});
			if (tooBig.length > 0) {
				const names = tooBig.map((kind) => partNames[kind].toLowerCase()).join(', ');
				add('partTooBig', 'error', [box], `${label(box)} is too big for your machine: the ${names} do not fit on the bed. Make it smaller.`);
			}

			// Room between the top and bottom panel (see boxCoordinates: 20 mm edge distance each, panels 3 t)
			if (box.height - 40 * mm - 3 * t < 2 * t) {
				add(
					'tooLow',
					'error',
					[box],
					`${label(box)} is too low for ${formatLength(t / mm, context.displayUnit ?? context.unit)} material. Make it higher.`,
				);
			}
			// The connector notches reach 4 t into the top/bottom panel from each side
			if (box.connector !== 'NONE' && box.width - 8 * t < t) {
				add('tooNarrow', 'error', [box], `${label(box)} is too narrow for its connectors. Make it wider or remove the connections.`);
			}
		}
	}

	const order: Record<Severity, number> = { error: 0, warning: 1, tip: 2 };
	return issues.sort((a, b) => order[a.severity] - order[b.severity]);
}

/**
 * Connects every pair of neighbouring compartments that share a top or bottom panel height.
 * Returns the number of new connections.
 */
export function addConnectors(boxes: readonly Box[]): number {
	let added = 0;
	for (const box of boxes) {
		for (const neighbour of rightNeighbours(box, boxes)) {
			if (!sharesPanelHeight(box, neighbour) || (box.connectorRight && neighbour.connectorLeft)) continue;
			box.connectorRight = true;
			neighbour.connectorLeft = true;
			added++;
		}
	}
	return added;
}

/**
 * Where a new basic compartment (1 × 1 cell) can go: the lowest free cell that stands on the
 * floor or on a compartment, leftmost first. Undefined if the grid is full.
 */
export function freeSpot(boxes: readonly Box[], columns: number, rows: number): { x: number; y: number } | undefined {
	const taken = (x: number, y: number) => boxes.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
	for (let y = rows - 1; y >= 0; y--) {
		for (let x = 0; x < columns; x++) {
			if (taken(x, y)) continue;
			if (y === rows - 1 || taken(x, y + 1)) return { x, y };
		}
	}
	return undefined;
}
