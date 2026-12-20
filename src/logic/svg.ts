import { strToU8, zipSync } from 'fflate';
import { t } from '@/i18n';
import { formatLength } from './units';
import makerjs, { type IModel } from 'makerjs';
import { unitType } from 'makerjs';

import { type Box, type Material, type Machine, type Unit } from './calculator';
import { boxCoordinates, type Components } from './boxCoordinates';
import { ENGRAVE_COLOR, ENGRAVE_LAYER, labeledPart, partLabelText } from './labels';
import {
	type CompartmentParts,
	type CutList,
	type Part,
	PartKind,
	compartmentLabel,
	cutList,
	cutListText,
	connectorNotches,
	keySlots,
	numberCompartments,
	partComponents,
	partFileName,
	stackKeys,
} from './shelf';

/** Everything that decides how the cutting files look */
export interface ExportSettings {
	material: Material;
	machine: Machine;
	/** Unit of all dimensions (the app keeps them in millimeters) */
	unit: Unit;
	/** Unit of the SVG files; the drawings are converted to it. Default: `unit` */
	svgUnit?: Unit;
	/** Engrave the part names onto the parts (red lines) */
	engraveLabels?: boolean;
	/** All compartments of the shelf, for the key slots where they stand on each other and the connector notches in use */
	boxes?: readonly Box[];
	/** Cut connector notches on both levels of every side with a connector, see connectorNotches() */
	spareNotches?: boolean;
}

/**
 * Renders a model drawn in `unit` as SVG in `svgUnit`: cut lines black, engraved lines red
 */
export function modelToSVG(model: IModel, unit: Unit, svgOptions: makerjs.exporter.ISVGRenderOptions = {}, svgUnit: Unit = unit): string {
	let drawing = model;
	if (svgUnit !== unit) {
		drawing = makerjs.model.convertUnits({ models: { drawing: model }, units: unitType[unit] }, unitType[svgUnit]);
	}
	return makerjs.exporter.toSVG(drawing, {
		units: unitType[svgUnit],
		layerOptions: { [ENGRAVE_LAYER]: { stroke: ENGRAVE_COLOR } },
		...svgOptions,
	});
}

/**
 * Function to create a SVG as string of a Component(Side) of a Box
 *
 * @param box Box of the Component(Side)
 * @param material material that will be used to process
 * @param component component(Side) that should be given back as an SVG as a String
 * @param unit unit of all dimensions, also used as the SVG's unit
 * @param svgOptions Optional render Options of the SVG see maker.js Docu
 */
export function getSVG(
	box: Box,
	material: Material,
	machine: Machine,
	component: Components,
	unit: Unit = 'Millimeter',
	svgOptions: makerjs.exporter.ISVGRenderOptions = {},
): string {
	return modelToSVG(boxCoordinates(box, material, machine, unit)[component], unit, svgOptions);
}

/** The drawing of one part, with its engraved label if wanted */
export function partModel(box: Box, kind: PartKind, number: number | undefined, settings: ExportSettings): IModel {
	const keys = settings.boxes ? keySlots(box, stackKeys(settings.boxes, settings.material, settings.unit)) : undefined;
	const notches = connectorNotches(box, settings.boxes, settings.spareNotches);
	const model = boxCoordinates(box, settings.material, settings.machine, settings.unit, keys, notches)[partComponents[kind]];
	const middle = kind === PartKind.top || kind === PartKind.bottom ? 0.25 : 0.5;
	return settings.engraveLabels ? labeledPart(model, partLabelText(kind, number), settings.unit, middle) : model;
}

/** SVG of one part, with its engraved label if wanted */
export function partSVG(box: Box, kind: PartKind, number: number | undefined, settings: ExportSettings): string {
	return modelToSVG(partModel(box, kind, number, settings), settings.unit, {}, settings.svgUnit);
}

/**
 * Name of a compartment usable as file or folder name, e.g. `C3 200x600`
 */
export function compartmentFileName(number: number, box: Box, unit: Unit = 'Millimeter'): string {
	return `${compartmentLabel(number)} ${formatLength(box.height, unit, false)}x${formatLength(box.width, unit, false)}`;
}

/** SVG files of one compartment's parts, named with the quantity to cut */
export function compartmentFiles(compartment: CompartmentParts, settings: ExportSettings): Record<string, string> {
	const files: Record<string, string> = {};
	for (const part of compartment.parts) {
		files[partFileName(part)] = partSVG(compartment.box, part.kind, compartment.number, settings);
	}
	return files;
}

/** The SVG of the connectors or keys: they are the same for the whole shelf */
function sharedPartFile(list: CutList, kind: PartKind.connector | PartKind.key, settings: ExportSettings, quantity: number): Record<string, string> {
	const first = list.compartments[0];
	const shared = kind === PartKind.connector ? list.connectors : list.keys;
	if (!shared || !first || quantity <= 0) return {};
	const part: Part = { ...shared, quantity };
	return { [partFileName(part)]: partSVG(first.box, kind, undefined, settings) };
}

const encode = (files: Record<string, string>) => Object.fromEntries(Object.entries(files).map(([name, svg]) => [name, strToU8(svg)]));

/**
 * ZIP with everything to cut for the shelf: one folder per compartment, the connectors
 * and the cut list
 */
export function shelfZip(boxes: Box[], exportSettings: ExportSettings): Uint8Array {
	const settings = { ...exportSettings, boxes };
	const list = cutList(boxes, settings.material, settings.unit, settings.spareNotches);
	const tree: Record<string, Uint8Array | Record<string, Uint8Array>> = {};
	for (const compartment of list.compartments) {
		tree[compartmentFileName(compartment.number, compartment.box, settings.svgUnit ?? settings.unit)] = encode(
			compartmentFiles(compartment, settings),
		);
	}
	Object.assign(tree, encode(sharedPartFile(list, PartKind.connector, settings, list.connectors?.quantity ?? 0)));
	Object.assign(tree, encode(sharedPartFile(list, PartKind.key, settings, list.keys?.quantity ?? 0)));
	tree[`${t('files.cutList')}.txt`] = strToU8(cutListText(list, settings.svgUnit ?? settings.unit, settings.material.thickness));
	return zipSync(tree);
}

/**
 * ZIP with the parts of one compartment, including the connectors it brings along
 * for its right neighbour(s)
 */
export function compartmentZip(box: Box, boxes: Box[], exportSettings: ExportSettings): Uint8Array {
	const settings = { ...exportSettings, boxes };
	const list = cutList(boxes, settings.material, settings.unit, settings.spareNotches);
	const compartment = list.compartments.find((c) => c.box.id === box.id);
	if (!compartment) return zipSync({});
	const files = {
		...compartmentFiles(compartment, settings),
		...sharedPartFile(list, PartKind.connector, settings, compartment.connectors),
		...sharedPartFile(list, PartKind.key, settings, compartment.keys),
	};
	const single: CutList = {
		compartments: [compartment],
		connectors: list.connectors && compartment.connectors > 0 ? { ...list.connectors, quantity: compartment.connectors } : undefined,
		keys: list.keys && compartment.keys > 0 ? { ...list.keys, quantity: compartment.keys } : undefined,
		totalParts: compartment.parts.reduce((sum, p) => sum + p.quantity, 0) + compartment.connectors + compartment.keys,
	};
	return zipSync({
		...encode(files),
		[`${t('files.cutList')}.txt`]: strToU8(cutListText(single, settings.svgUnit ?? settings.unit, settings.material.thickness)),
	});
}

/** Lets the browser save the data as a file */
export function saveFile(data: BlobPart, type: string, fileName: string): void {
	const url = URL.createObjectURL(new Blob([data], { type }));
	const a = document.createElement('a');
	a.href = url;
	a.download = fileName;
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
	setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * Downloads the parts of one compartment as a ZIP file
 */
export function downloadBoxSVG(box: Box, boxes: Box[], settings: ExportSettings): void {
	const number = numberCompartments(boxes).get(box.id) ?? 0;
	saveFile(
		compartmentZip(box, boxes, settings) as Uint8Array<ArrayBuffer>,
		'application/zip',
		`${compartmentFileName(number, box, settings.svgUnit ?? settings.unit)}.zip`,
	);
}

/**
 * Downloads the parts of all compartments as one ZIP file
 */
export function downloadBoxesSVG(boxes: Box[], settings: ExportSettings): void {
	if (boxes.length === 0) return;
	saveFile(shelfZip(boxes, settings) as Uint8Array<ArrayBuffer>, 'application/zip', `${t('files.shelf')}.zip`);
}
