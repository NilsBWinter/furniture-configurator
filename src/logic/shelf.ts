import makerjs from 'makerjs';
import { formatLength, formatSize } from './units';
import { t } from '@/i18n';
import { type Box, type Material, type Machine, type Unit, machines, machineTypes } from './calculator';
import { KEY_WIDE_MM, type ConnectorNotches, type KeySlots, boxCoordinates, Components, notchesFromFlags } from './boxCoordinates';
import { unitType } from 'makerjs';

/**
 * Kinds of parts a shelf is made of. A compartment whose side panels are the same
 * (no connector, or connectors on both sides) needs one side panel twice; otherwise
 * left and right side panel differ.
 */
export enum PartKind {
	side = 'side',
	leftSide = 'leftSide',
	rightSide = 'rightSide',
	bottom = 'bottom',
	top = 'top',
	back = 'back',
	connector = 'connector',
	key = 'key',
}

/** Name of a part as shown to the user, e.g. `Side panel` */
export function partName(kind: PartKind): string {
	return t(`parts.${kind}`);
}

/** Which drawing a part is cut from */
export const partComponents: Record<PartKind, Components> = {
	[PartKind.side]: Components.leftSide,
	[PartKind.leftSide]: Components.leftSide,
	[PartKind.rightSide]: Components.rightSide,
	[PartKind.bottom]: Components.groundSide,
	[PartKind.top]: Components.topSide,
	[PartKind.back]: Components.backSide,
	[PartKind.connector]: Components.connector,
	[PartKind.key]: Components.key,
};

export interface Part {
	kind: PartKind;
	quantity: number;
	/** Nominal size of the part (without kerf), in the project's unit */
	width: number;
	height: number;
}

export interface CompartmentParts {
	/** Number of the compartment (1 = bottom left), used on labels and in the build guide */
	number: number;
	box: Box;
	parts: Part[];
	/** Connectors this compartment brings along for the connection(s) to its right neighbour */
	connectors: number;
	/** Keys this compartment brings along to stand on the compartment(s) below */
	keys: number;
}

export interface CutList {
	compartments: CompartmentParts[];
	/** All connectors of the shelf (they are all the same) */
	connectors: Part | undefined;
	/** All keys of the shelf (they are all the same) */
	keys: Part | undefined;
	totalParts: number;
}

/**
 * A connection between two compartments standing side by side, both with a connector
 * on the touching side. A connector joins them where their bottom panels and/or their
 * top panels are at the same height.
 */
export interface Connection {
	left: Box;
	right: Box;
	bottom: boolean;
	top: boolean;
}

/** Short name of a compartment, e.g. `C3` */
export function compartmentLabel(number: number): string {
	return `${t('parts.prefix')}${number}`;
}

/**
 * Numbers the compartments in building order: bottom row first, left to right.
 * Grid rows count from the top, so a larger bottom edge (y + h) is lower in the shelf.
 */
export function numberCompartments(boxes: readonly Box[]): Map<number, number> {
	const sorted = [...boxes].sort((a, b) => b.y + b.h - (a.y + a.h) || a.x - b.x || a.id - b.id);
	return new Map(sorted.map((box, index) => [box.id, index + 1]));
}

/** Boxes in building order */
export function sortedCompartments(boxes: readonly Box[]): Box[] {
	const numbers = numberCompartments(boxes);
	return [...boxes].sort((a, b) => (numbers.get(a.id) ?? 0) - (numbers.get(b.id) ?? 0));
}

/** All connections between neighbouring compartments that both have a connector on the touching side */
export function findConnections(boxes: readonly Box[]): Connection[] {
	const result: Connection[] = [];
	for (const left of boxes) {
		if (!left.connectorRight) continue;
		for (const right of boxes) {
			if (right === left || !right.connectorLeft || right.x !== left.x + left.w) continue;
			const overlaps = left.y < right.y + right.h && right.y < left.y + left.h;
			if (!overlaps) continue;
			const bottom = left.y + left.h === right.y + right.h;
			const top = left.y === right.y;
			if (bottom || top) result.push({ left, right, bottom, top });
		}
	}
	return result;
}

/** Compartments directly below a box: their top edge is the box's bottom edge and they overlap horizontally */
export function compartmentsBelow(box: Box, boxes: readonly Box[]): Box[] {
	return boxes.filter((other) => other !== box && other.y === box.y + box.h && other.x < box.x + box.w && box.x < other.x + other.w);
}

/** A key joining a compartment to one it stands on */
export interface StackKey {
	upper: Box;
	lower: Box;
	/** Where the middle of the key is, in grid columns from the left edge of the shelf */
	column: number;
}

/**
 * The keys of a shelf: one in the middle of where a compartment stands on another. It is left
 * out where they touch over too short a length to keep the key away from the connectors (which
 * reach 4 material thicknesses from the side panels).
 */
export function stackKeys(boxes: readonly Box[], material: Material, unit: Unit = 'Millimeter'): StackKey[] {
	const mm = makerjs.units.conversionScale(unitType.Millimeter, unitType[unit]);
	const t = material.thickness ?? 0;
	const keys: StackKey[] = [];
	for (const upper of boxes) {
		const cell = upper.width / upper.w;
		for (const lower of compartmentsBelow(upper, boxes)) {
			const from = Math.max(upper.x, lower.x);
			const to = Math.min(upper.x + upper.w, lower.x + lower.w);
			if (((to - from) * cell) / 2 < (KEY_WIDE_MM / 2) * mm + 4 * t + 2 * mm) continue;
			keys.push({ upper, lower, column: (from + to) / 2 });
		}
	}
	return keys;
}

/** The key slots in a compartment's top and bottom panel */
export function keySlots(box: Box, keys: readonly StackKey[]): KeySlots {
	const cell = box.width / box.w;
	const at = (key: StackKey) => (key.column - box.x) * cell;
	return { top: keys.filter((k) => k.lower === box).map(at), bottom: keys.filter((k) => k.upper === box).map(at) };
}

/**
 * Where a compartment needs connector notches: only at the levels where a connector actually goes.
 * With `spare` (or without the other compartments), on both levels of every side with a connector
 * ticked, so the compartments can be rearranged later.
 */
export function connectorNotches(box: Box, boxes?: readonly Box[], spare = false): ConnectorNotches {
	if (spare || !boxes) return notchesFromFlags(box);
	const notches: ConnectorNotches = { left: { bottom: false, top: false }, right: { bottom: false, top: false } };
	for (const connection of findConnections(boxes)) {
		const side = connection.left === box ? notches.right : connection.right === box ? notches.left : undefined;
		if (!side) continue;
		side.bottom ||= connection.bottom;
		side.top ||= connection.top;
	}
	return notches;
}

/** Whether the left and the right side panel are the same drawing */
export function sameSides(notches: ConnectorNotches): boolean {
	return notches.left.bottom === notches.right.bottom && notches.left.top === notches.right.top;
}

/** Number of connectors a connection needs: one at each shared panel height */
export function connectorsOf(connection: Connection): number {
	return (connection.bottom ? 1 : 0) + (connection.top ? 1 : 0);
}

const nominalMachine: Machine = { ...machines[machineTypes.LASERCUTTER], kerf: 0 };

/** Nominal (kerf free) width and height of every drawing of a box */
export function partSizes(box: Box, material: Material, unit: Unit): Record<Components, { width: number; height: number }> {
	const coordinates = boxCoordinates(box, material, nominalMachine, unit);
	const sizes = {} as Record<Components, { width: number; height: number }>;
	for (const component of Object.values(Components)) {
		const extents = makerjs.measure.modelExtents(coordinates[component]);
		sizes[component] = extents ? { width: round(extents.width), height: round(extents.height) } : { width: 0, height: 0 };
	}
	return sizes;
}

function round(value: number): number {
	return Math.round(value * 100) / 100;
}

/** The parts of one compartment (without connectors) */
export function compartmentParts(box: Box, material: Material, unit: Unit, notches: ConnectorNotches = notchesFromFlags(box)): Part[] {
	const sizes = partSizes(box, material, unit);
	const part = (kind: PartKind, quantity: number): Part => ({ kind, quantity, ...sizes[partComponents[kind]] });

	const parts: Part[] = [];
	if (sameSides(notches)) parts.push(part(PartKind.side, 2));
	else parts.push(part(PartKind.leftSide, 1), part(PartKind.rightSide, 1));
	parts.push(part(PartKind.bottom, 1), part(PartKind.top, 1));
	if (box.backSide) parts.push(part(PartKind.back, 1));
	return parts;
}

/** Everything that has to be cut for the shelf, per compartment and in building order */
export function cutList(boxes: readonly Box[], material: Material, unit: Unit, spareNotches = false): CutList {
	const connections = findConnections(boxes);
	const keys = stackKeys(boxes, material, unit);
	const numbers = numberCompartments(boxes);

	const compartments = sortedCompartments(boxes).map((box) => ({
		number: numbers.get(box.id) ?? 0,
		box,
		parts: compartmentParts(box, material, unit, connectorNotches(box, boxes, spareNotches)),
		connectors: connections.filter((c) => c.left === box).reduce((sum, c) => sum + connectorsOf(c), 0),
		keys: keys.filter((k) => k.upper === box).length,
	}));

	const connectorCount = compartments.reduce((sum, c) => sum + c.connectors, 0);
	const connectors: Part | undefined =
		connectorCount > 0 && boxes.length > 0
			? { kind: PartKind.connector, quantity: connectorCount, ...partSizes(boxes[0], material, unit)[Components.connector] }
			: undefined;

	const keyPart: Part | undefined =
		keys.length > 0 ? { kind: PartKind.key, quantity: keys.length, ...partSizes(boxes[0], material, unit)[Components.key] } : undefined;

	const totalParts = compartments.reduce((sum, c) => sum + c.parts.reduce((s, p) => s + p.quantity, 0), 0) + connectorCount + keys.length;
	return { compartments, connectors, keys: keyPart, totalParts };
}

/** File name of a part's drawing, e.g. `side panel (cut 2x).svg` */
export function partFileName(part: Part): string {
	return `${t('files.part', { name: partName(part.kind).toLowerCase().replace('/', '-'), n: part.quantity })}.svg`;
}

/** Plain text version of the cut list, added to the downloads */
export function cutListText(list: CutList, unit: Unit, materialThickness: number | undefined): string {
	// Lengths are in millimeters and shown in `unit`
	const size = (p: Part) => formatSize(p.width, p.height, unit).replace('×', 'x');
	const line = (p: Part) => `  ${`${p.quantity}x`.padEnd(5)}${partName(p.kind).padEnd(20)}${size(p)}`;
	const lines = [
		t('cut.text.title'),
		t('cut.thickness', { t: formatLength(materialThickness, unit) || '?' }),
		t('cut.text.total', { n: list.totalParts }),
		'',
	];
	for (const compartment of list.compartments) {
		lines.push(
			t('cut.text.compartment', {
				c: compartmentLabel(compartment.number),
				size: formatSize(compartment.box.height, compartment.box.width, unit).replace('×', 'x'),
			}),
		);
		compartment.parts.forEach((p) => lines.push(line(p)));
		lines.push('');
	}
	if (list.connectors) {
		lines.push(t('cut.text.connectors'));
		lines.push(line(list.connectors));
		lines.push('');
	}
	if (list.keys) {
		lines.push(t('cut.text.keys'));
		lines.push(line(list.keys));
		lines.push('');
	}
	return lines.join('\n');
}
