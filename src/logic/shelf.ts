import makerjs from 'makerjs';
import { formatLength, formatSize } from './units';
import { type Box, type Material, type Machine, type Unit, machines, machineTypes } from './calculator';
import { boxCoordinates, Components } from './boxCoordinates';

/**
 * Kinds of parts a shelf is made of. A compartment whose side panels are the same
 * (no connector, or connectors on both sides) needs one side panel twice; otherwise
 * left and right side panel differ.
 */
export enum PartKind {
	side = 'side',
	leftSide = 'leftSide',
	rightSide = 'rightSide',
	plate = 'plate',
	back = 'back',
	connector = 'connector',
}

/** Names of the parts as shown to the user */
export const partNames: Record<PartKind, string> = {
	[PartKind.side]: 'Side panel',
	[PartKind.leftSide]: 'Left side panel',
	[PartKind.rightSide]: 'Right side panel',
	[PartKind.plate]: 'Top/bottom panel',
	[PartKind.back]: 'Back panel',
	[PartKind.connector]: 'Connector',
};

/** Which drawing a part is cut from */
export const partComponents: Record<PartKind, Components> = {
	[PartKind.side]: Components.leftSide,
	[PartKind.leftSide]: Components.leftSide,
	[PartKind.rightSide]: Components.rightSide,
	[PartKind.plate]: Components.groundSide,
	[PartKind.back]: Components.backSide,
	[PartKind.connector]: Components.connector,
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
}

export interface CutList {
	compartments: CompartmentParts[];
	/** All connectors of the shelf (they are all the same) */
	connectors: Part | undefined;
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
	return `C${number}`;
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
export function compartmentParts(box: Box, material: Material, unit: Unit): Part[] {
	const sizes = partSizes(box, material, unit);
	const part = (kind: PartKind, quantity: number): Part => ({ kind, quantity, ...sizes[partComponents[kind]] });

	const parts: Part[] = [];
	if (box.connectorLeft === box.connectorRight) parts.push(part(PartKind.side, 2));
	else parts.push(part(PartKind.leftSide, 1), part(PartKind.rightSide, 1));
	parts.push(part(PartKind.plate, 2));
	if (box.backSide) parts.push(part(PartKind.back, 1));
	return parts;
}

/** Everything that has to be cut for the shelf, per compartment and in building order */
export function cutList(boxes: readonly Box[], material: Material, unit: Unit): CutList {
	const connections = findConnections(boxes);
	const numbers = numberCompartments(boxes);

	const compartments = sortedCompartments(boxes).map((box) => ({
		number: numbers.get(box.id) ?? 0,
		box,
		parts: compartmentParts(box, material, unit),
		connectors: connections.filter((c) => c.left === box).reduce((sum, c) => sum + connectorsOf(c), 0),
	}));

	const connectorCount = compartments.reduce((sum, c) => sum + c.connectors, 0);
	const connectors: Part | undefined =
		connectorCount > 0 && boxes.length > 0
			? { kind: PartKind.connector, quantity: connectorCount, ...partSizes(boxes[0], material, unit)[Components.connector] }
			: undefined;

	const totalParts = compartments.reduce((sum, c) => sum + c.parts.reduce((s, p) => s + p.quantity, 0), 0) + connectorCount;
	return { compartments, connectors, totalParts };
}

/** File name of a part's drawing, e.g. `side panel (cut 2x).svg` */
export function partFileName(part: Part): string {
	return `${partNames[part.kind].toLowerCase().replace('/', '-')} (cut ${part.quantity}x).svg`;
}

/** Plain text version of the cut list, added to the downloads */
export function cutListText(list: CutList, unit: Unit, materialThickness: number | undefined): string {
	// Lengths are in millimeters and shown in `unit`
	const size = (p: Part) => formatSize(p.width, p.height, unit).replace('×', 'x');
	const line = (p: Part) => `  ${`${p.quantity}x`.padEnd(5)}${partNames[p.kind].padEnd(20)}${size(p)}`;
	const lines = [`CUT LIST`, `Material thickness: ${formatLength(materialThickness, unit) || '?'}`, `Parts in total: ${list.totalParts}`, ''];
	for (const compartment of list.compartments) {
		lines.push(
			`Compartment ${compartmentLabel(compartment.number)} (${formatSize(compartment.box.height, compartment.box.width, unit).replace('×', 'x')})`,
		);
		compartment.parts.forEach((p) => lines.push(line(p)));
		lines.push('');
	}
	if (list.connectors) {
		lines.push('Connectors (join compartments standing side by side)');
		lines.push(line(list.connectors));
		lines.push('');
	}
	return lines.join('\n');
}
