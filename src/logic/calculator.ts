import type { unitType } from 'makerjs';

/**
 * Name of a unit supported by makerjs, e.g. `Millimeter`
 */
export type Unit = keyof typeof unitType;

/**
 * Enum holding types for different machines
 */
export enum machineTypes {
	LASERCUTTER = 'LASERCUTTER',
	CNC = 'CNC',
}

/**
 * Interface for a machine
 */
export interface Machine {
	name: string;
	processingArea: ProcessingArea;
	kerf?: number;
	dogboneRadius?: number;
	/**
	 * Extra room in every slot and notch (in the unit in use): positive makes the joints
	 * looser, negative tighter. Found with the test piece, see testPiece.ts.
	 */
	jointPlay?: number;
}

/**
 * A definition for a machine type
 */
export type MachineTypeDefinition = {
	[k in machineTypes]: Machine;
};

/**
 * Const holding the supported machine types
 */
export const machines: MachineTypeDefinition = {
	[machineTypes.LASERCUTTER]: {
		name: 'Lasercutter',
		processingArea: {},
	},
	[machineTypes.CNC]: {
		name: 'CNC-Mill',
		processingArea: {},
		dogboneRadius: 1,
	},
};

/**
 * Whether the machine cuts with a round tool (CNC mill) and therefore needs
 * dogbones in inside corners so that tenons fit into slots
 */
export function usesDogbones(machine: Machine): boolean {
	return machine.name === machines[machineTypes.CNC].name;
}

/**
 * Kerf the generated parts are compensated for. Only applies to machines
 * without dogbones (lasercutter); for a CNC mill the tool radius is handled
 * by the dogbones and the CAM software's tool compensation.
 */
export function effectiveKerf(machine: Machine): number {
	return usesDogbones(machine) ? 0 : (machine.kerf ?? 0);
}

/**
 * Interface for the Material to be processed
 */
export interface Material {
	type?: string;
	thickness?: number;
}

/**
 * Interface for the maximum possible processing area
 */
export interface ProcessingArea {
	longSide?: number;
	shortSide?: number;
}

/**
 * Interface of a Box of the Shelf
 *
 * @param x gridposition x-Axis
 * @param y gridposition y-Axis
 * @param w dimension width in Grid
 * @param h dimension height in Grid
 * @param minW min width Dimension for Grid
 * @param maxW max width Dimension for Grid
 * @param minH min height Dimension for Grid
 * @param maxH max height Dimension for Grid
 */
export interface Box {
	height: number;
	width: number;
	depth: number;

	/**
	 * Grid
	 */
	id: number;
	x: number;
	y: number;
	w: number;
	h: number;
	minW?: number;
	maxW?: number;
	minH?: number;
	maxH?: number;
	noMove?: boolean;

	content: string;

	connectorLeft: boolean;
	connectorRight: boolean;
	connector: Connector;

	backSide: boolean;

	possibleBoxDimensions: BoxDimensions;

	validDimensions: boolean;
}

/**
 * Interface of a Connector to connect to boxes horizontal
 */
export enum Connector {
	LEFT = 'LEFT',
	RIGHT = 'RIGHT',
	BOTH = 'BOTH',
	NONE = 'NONE',
}

/**
 * interface of a Shelf
 */
export interface Shelf {
	height?: number;
	width?: number;
	depth?: number;
}

/**
 * Interface for possible Box Dimensions
 */
export interface BoxDimensions {
	heights: number[];
	widths: number[];
	depth: number;
}

/**
 * Sizes offered for boxes are kept on a grid of 0.1 units, so that they can
 * be entered, displayed and cut without endless decimals (e.g. 2000 / 3).
 */
export const SIZE_PRECISION = 10;

const EPSILON = 1e-6;

/**
 * Rounds a size to the size grid (removes floating point noise like 0.30000000000000004)
 */
export function roundSize(size: number): number {
	return Math.round(size * SIZE_PRECISION) / SIZE_PRECISION;
}

/**
 * Whether `part` lies on the size grid and fits into `total` a whole number of times
 */
export function dividesEvenly(total: number, part: number): boolean {
	if (!(part > 0)) return false;
	const onGrid = Math.abs(part * SIZE_PRECISION - Math.round(part * SIZE_PRECISION)) < EPSILON;
	const count = Math.round(total / part);
	return onGrid && count >= 1 && Math.abs(count * part - total) < EPSILON;
}

/**
 * Whether a part of the given nominal size fits on a side of the machine bed.
 * The cut outline is larger than the nominal size by the kerf.
 */
export function fitsOnMachine(size: number, machine: Machine, side: number | undefined): boolean {
	return typeof side === 'number' && size >= 0 && size + effectiveKerf(machine) <= side + EPSILON;
}

export function isValidShelf(shelf: Shelf, machine: Machine): boolean {
	return (
		typeof shelf.height === 'number' &&
		typeof shelf.width === 'number' &&
		typeof shelf.depth === 'number' &&
		fitsOnMachine(shelf.depth, machine, machine.processingArea.longSide)
	);
}

export function isValidLongHeight(shelf: Shelf, machine: Machine, height: number): boolean {
	return typeof shelf.height === 'number' && dividesEvenly(shelf.height, height) && fitsOnMachine(height, machine, machine.processingArea.longSide);
}

export function isValidShortHeight(shelf: Shelf, machine: Machine, height: number): boolean {
	return (
		typeof shelf.height === 'number' && dividesEvenly(shelf.height, height) && fitsOnMachine(height, machine, machine.processingArea.shortSide)
	);
}

export function isValidLongWidth(shelf: Shelf, machine: Machine, width: number): boolean {
	return typeof shelf.width === 'number' && dividesEvenly(shelf.width, width) && fitsOnMachine(width, machine, machine.processingArea.longSide);
}

export function isValidShortWidth(shelf: Shelf, machine: Machine, width: number): boolean {
	return typeof shelf.width === 'number' && dividesEvenly(shelf.width, width) && fitsOnMachine(width, machine, machine.processingArea.shortSide);
}

export function isValidLongDepth(shelf: Shelf, machine: Machine, depth: number): boolean {
	return depth === shelf.depth && fitsOnMachine(depth, machine, machine.processingArea.longSide);
}

export function isValidShortDepth(shelf: Shelf, machine: Machine, depth: number): boolean {
	return depth === shelf.depth && fitsOnMachine(depth, machine, machine.processingArea.shortSide);
}
