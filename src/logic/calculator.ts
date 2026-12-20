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

export function isValidShelf(shelf: Shelf, machine: Machine): boolean {
	const kerf = machine.kerf ? machine.kerf : 0;
	if (typeof machine.processingArea.longSide === 'undefined') return false;
	else
		return (
			typeof shelf.height === 'number' &&
			typeof shelf.width === 'number' &&
			typeof shelf.depth === 'number' &&
			shelf.depth <= machine.processingArea.longSide + kerf
		);
}

export function isValidLongHeight(shelf: Shelf, machine: Machine, height: number): boolean {
	const kerf = machine.kerf ? machine.kerf : 0;
	return (
		typeof shelf.height !== 'undefined' &&
		typeof machine.processingArea.longSide !== 'undefined' &&
		shelf.height % height === 0 &&
		height <= machine.processingArea.longSide + kerf
	);
}

export function isValidShortHeight(shelf: Shelf, machine: Machine, height: number): boolean {
	const kerf = machine.kerf ? machine.kerf : 0;
	return (
		typeof shelf.height !== 'undefined' &&
		typeof machine.processingArea.shortSide !== 'undefined' &&
		shelf.height % height === 0 &&
		height <= machine.processingArea.shortSide + kerf
	);
}

export function isValidLongWidth(shelf: Shelf, machine: Machine, width: number): boolean {
	const kerf = machine.kerf ? machine.kerf : 0;
	return (
		typeof shelf.width !== 'undefined' &&
		typeof machine.processingArea.longSide !== 'undefined' &&
		shelf.width % width === 0 &&
		width <= machine.processingArea.longSide + kerf
	);
}

export function isValidShortWidth(shelf: Shelf, machine: Machine, width: number): boolean {
	const kerf = machine.kerf ? machine.kerf : 0;
	return (
		typeof shelf.width !== 'undefined' &&
		typeof machine.processingArea.shortSide !== 'undefined' &&
		shelf.width % width === 0 &&
		width <= machine.processingArea.shortSide + kerf
	);
}

export function isValidLongDepth(shelf: Shelf, machine: Machine, depth: number): boolean {
	const kerf = machine.kerf ? machine.kerf : 0;
	return (
		typeof machine.processingArea.longSide !== 'undefined' &&
		depth === shelf.depth &&
		depth <= machine.processingArea.longSide + kerf &&
		depth >= 0
	);
}

export function isValidShortDepth(shelf: Shelf, machine: Machine, depth: number): boolean {
	const kerf = machine.kerf ? machine.kerf : 0;
	return (
		typeof machine.processingArea.shortSide !== 'undefined' &&
		depth === shelf.depth &&
		depth <= machine.processingArea.shortSide + kerf &&
		depth >= 0
	);
}
