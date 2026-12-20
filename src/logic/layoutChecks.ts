import makerjs, { unitType } from 'makerjs';
import { type Box, type Machine, type Material, type Unit, effectiveKerf } from './calculator';
import { compartmentLabel, numberCompartments, partName, partSizes, partComponents, PartKind } from './shelf';
import { compartmentsBelow } from './guide';
import { formatLength } from './units';
import { i18n, t as translate } from '@/i18n';

/**
 * - error: the shelf cannot be built like this
 * - warning: it can be built, but will be wobbly or has unneeded slots
 * - tip: a suggestion
 */
export type Severity = 'error' | 'warning' | 'tip';

export type IssueKind =
	| 'floating'
	| 'unsupportedSide'
	| 'sagging'
	| 'connectorWithoutPartner'
	| 'connectorNoSharedPanel'
	| 'notConnected'
	| 'partTooBig'
	| 'tooLow'
	| 'tooNarrow';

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

/**
 * How far a top panel may span, in material thicknesses, before a compartment standing on its
 * middle makes it sag: 300 mm for 6 mm plywood. A rule of thumb for light loads, not a calculation.
 */
export const SPAN_PER_THICKNESS = 50;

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
		// Standing: on the floor or on compartments. Compartments stand panel on panel, so a side
		// panel only needs a compartment below it, not a side panel; it must not stick out past them.
		if (box.y + box.h !== floor) {
			const below = compartmentsBelow(box, boxes);
			if (below.length === 0) {
				add('floating', 'error', [box], translate('issues.floating', { c: label(box) }));
			} else {
				const leftHeld = below.some((b) => b.x <= box.x && box.x < b.x + b.w);
				const rightHeld = below.some((b) => b.x < box.x + box.w && box.x + box.w <= b.x + b.w);
				const loose = [...(leftHeld ? [] : [box.x]), ...(rightHeld ? [] : [box.x + box.w])];
				if (loose.length > 0) {
					const key = loose.length === 2 ? 'unsupportedBoth' : loose[0] === box.x ? 'unsupportedLeft' : 'unsupportedRight';
					add('unsupportedSide', 'warning', [box], translate(`issues.${key}`, { c: label(box) }));
				}
				// A side panel standing on the middle of a long top panel (not over a side panel below) bends it
				for (const lower of below) {
					const onMiddle = [box.x, box.x + box.w].some((x) => lower.x < x && x < lower.x + lower.w);
					const span = lower.width - 2 * t;
					if (t > 0 && onMiddle && span > SPAN_PER_THICKNESS * t) {
						add(
							'sagging',
							'warning',
							[box, lower],
							translate('issues.sagging', {
								c: label(box),
								below: label(lower),
								span: formatLength(span / mm, context.displayUnit ?? context.unit),
								thickness: formatLength(t / mm, context.displayUnit ?? context.unit),
							}),
						);
					}
				}
			}
		}

		// Connections
		if (box.connectorRight) {
			const partners = rightNeighbours(box, boxes).filter((b) => b.connectorLeft);
			if (partners.length === 0) add('connectorWithoutPartner', 'warning', [box], translate('issues.noPartnerRight', { c: label(box) }));
			for (const partner of partners.filter((b) => !sharesPanelHeight(box, b))) {
				add('connectorNoSharedPanel', 'warning', [box, partner], translate('issues.noSharedPanel', { a: label(box), b: label(partner) }));
			}
		}
		if (box.connectorLeft && leftNeighbours(box, boxes).filter((b) => b.connectorRight).length === 0) {
			add('connectorWithoutPartner', 'warning', [box], translate('issues.noPartnerLeft', { c: label(box) }));
		}
		for (const neighbour of rightNeighbours(box, boxes)) {
			if (sharesPanelHeight(box, neighbour) && !(box.connectorRight && neighbour.connectorLeft)) {
				add('notConnected', 'tip', [box, neighbour], translate('issues.notConnected', { a: label(box), b: label(neighbour) }));
			}
		}

		// Size: every part on the machine, room for the joints
		if (t > 0) {
			const sizes = partSizes(box, context.material, context.unit);
			const kinds = [PartKind.side, PartKind.bottom, ...(box.backSide ? [PartKind.back] : [])];
			const tooBig = kinds.filter((kind) => {
				const size = sizes[partComponents[kind]];
				return !fitsOnBed(size.width, size.height, context.machine);
			});
			if (tooBig.length > 0) {
				// English writes part names in lower case inside a sentence, German keeps its capitals
				const lower = i18n.global.locale.value === 'en';
				const names = tooBig.map((kind) => (lower ? partName(kind).toLowerCase() : partName(kind))).join(', ');
				add('partTooBig', 'error', [box], translate('issues.partTooBig', { c: label(box), parts: names }));
			}

			// Room between the top and bottom panel for the back panel's tabs (see boxCoordinates)
			if (box.height - 2 * t < 2 * t + 20 * mm) {
				add(
					'tooLow',
					'error',
					[box],
					translate('issues.tooLow', { c: label(box), thickness: formatLength(t / mm, context.displayUnit ?? context.unit) }),
				);
			}
			// The connector notches reach 4 t into the top/bottom panel from each side
			if (box.connector !== 'NONE' && box.width - 8 * t < t) {
				add('tooNarrow', 'error', [box], translate('issues.tooNarrow', { c: label(box) }));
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
