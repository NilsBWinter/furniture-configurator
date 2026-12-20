import { unitType } from 'makerjs';
import { type Box, type Machine, type Material, type Shelf, type Unit } from './calculator';
import { fromUnit } from './units';
import { t } from '@/i18n';

/** Marks a file as a project of this app */
export const PROJECT_APP = 'furniture-configurator';

/** Version of the file format; raise it (and migrate old files in parseProject) when the format changes */
export const PROJECT_FORMAT = 2;

/** Key of the autosaved project in the browser's localStorage */
export const AUTOSAVE_KEY = 'furniture-configurator:project';

export interface ProjectCompartment {
	x: number;
	y: number;
	height: number;
	width: number;
	connectorLeft: boolean;
	connectorRight: boolean;
	backSide: boolean;
}

/** Everything the user entered, as saved in a project file */
export interface ProjectData {
	app: typeof PROJECT_APP;
	format: number;
	/** App version that wrote the file, for information only */
	appVersion?: string;
	unit: Unit;
	machine: Pick<Machine, 'name' | 'processingArea' | 'kerf' | 'dogboneRadius' | 'jointPlay'>;
	material: Material;
	shelf: Shelf;
	basicBox: { height?: number; width?: number };
	compartments: ProjectCompartment[];
	options: { engraveLabels: boolean; spareNotches?: boolean };
}

export interface ProjectState {
	unit: Unit;
	machine: Machine;
	material: Material;
	shelf: Shelf;
	basicBox: Box;
	userBoxes: readonly Box[];
	options: { engraveLabels: boolean; spareNotches?: boolean };
}

/** The savable part of the project state: plain values only, no getters or derived data */
export function serializeProject(state: ProjectState, appVersion?: string): ProjectData {
	const { machine } = state;
	return {
		app: PROJECT_APP,
		format: PROJECT_FORMAT,
		appVersion,
		unit: state.unit,
		machine: {
			name: machine.name,
			processingArea: { ...machine.processingArea },
			kerf: machine.kerf,
			dogboneRadius: machine.dogboneRadius,
			jointPlay: machine.jointPlay,
		},
		material: { type: state.material.type, thickness: state.material.thickness },
		shelf: { height: state.shelf.height, width: state.shelf.width, depth: state.shelf.depth },
		basicBox: { height: state.basicBox.height, width: state.basicBox.width },
		compartments: state.userBoxes.map((box) => ({
			x: box.x,
			y: box.y,
			height: box.height,
			width: box.width,
			connectorLeft: box.connectorLeft,
			connectorRight: box.connectorRight,
			backSide: box.backSide,
		})),
		options: { engraveLabels: state.options.engraveLabels, spareNotches: state.options.spareNotches === true },
	};
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const optionalNumber = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);
const number = (value: unknown, fallback = 0): number => optionalNumber(value) ?? fallback;

/**
 * Reads a project file. Throws an error with a message for the user if the file is not a
 * project of this app or was written by a newer version. Unknown or broken values are
 * replaced with empty ones, so an old or hand-edited file still opens.
 */
export function parseProject(text: string): ProjectData {
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		throw new Error(t('project.errors.notJson'));
	}
	if (!isObject(raw) || raw.app !== PROJECT_APP) throw new Error(t('project.errors.notProject'));
	if (typeof raw.format !== 'number' || raw.format > PROJECT_FORMAT) {
		throw new Error(t('project.errors.tooNew'));
	}

	const machine = isObject(raw.machine) ? raw.machine : {};
	const area = isObject(machine.processingArea) ? machine.processingArea : {};
	const material = isObject(raw.material) ? raw.material : {};
	const shelf = isObject(raw.shelf) ? raw.shelf : {};
	const basicBox = isObject(raw.basicBox) ? raw.basicBox : {};
	const options = isObject(raw.options) ? raw.options : {};
	const compartments = Array.isArray(raw.compartments) ? raw.compartments.filter(isObject) : [];
	const unit: Unit = typeof raw.unit === 'string' && raw.unit in unitType ? (raw.unit as Unit) : 'Millimeter';

	// Format 1 kept the lengths in the unit shown; since format 2 they are in millimeters
	const scale = raw.format < 2 ? fromUnit(1, unit) : 1;
	const length = (value: unknown) => {
		const n = optionalNumber(value);
		return n === undefined ? undefined : n * scale;
	};

	return {
		app: PROJECT_APP,
		format: PROJECT_FORMAT,
		appVersion: typeof raw.appVersion === 'string' ? raw.appVersion : undefined,
		unit,
		machine: {
			name: typeof machine.name === 'string' ? machine.name : '',
			processingArea: { longSide: length(area.longSide), shortSide: length(area.shortSide) },
			kerf: length(machine.kerf),
			dogboneRadius: length(machine.dogboneRadius),
			jointPlay: length(machine.jointPlay),
		},
		material: { type: typeof material.type === 'string' ? material.type : undefined, thickness: length(material.thickness) },
		shelf: { height: length(shelf.height), width: length(shelf.width), depth: length(shelf.depth) },
		basicBox: { height: length(basicBox.height), width: length(basicBox.width) },
		compartments: compartments.map((c) => ({
			x: number(c.x),
			y: number(c.y),
			height: length(c.height) ?? 0,
			width: length(c.width) ?? 0,
			connectorLeft: c.connectorLeft === true,
			connectorRight: c.connectorRight === true,
			backSide: c.backSide === true,
		})),
		options: { engraveLabels: options.engraveLabels !== false, spareNotches: options.spareNotches === true },
	};
}

/** An empty project: no shelf, no compartments, the default machine */
export function emptyProject(): ProjectData {
	return parseProject(JSON.stringify({ app: PROJECT_APP, format: PROJECT_FORMAT, machine: { name: 'Lasercutter' } }));
}

/** File name for a project, e.g. `shelf 2000x3000x400.shelf.json` */
export function projectFileName(shelf: Shelf): string {
	const size = shelf.height && shelf.width && shelf.depth ? ` ${shelf.height}x${shelf.width}x${shelf.depth}` : '';
	return `shelf${size}.shelf.json`;
}
