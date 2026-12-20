import { strToU8, zipSync } from 'fflate';
import makerjs from 'makerjs';
import { unitType } from 'makerjs';

import { type Box, type Material, type Machine, type Unit } from './calculator';
import {
	type CompartmentParts,
	type CutList,
	compartmentLabel,
	cutList,
	cutListText,
	numberCompartments,
	partComponents,
	partFileName,
} from './shelf';
import { boxCoordinates, Components } from './boxCoordinates';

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
	return makerjs.exporter.toSVG(boxCoordinates(box, material, machine, unit)[component], { units: unitType[unit], ...svgOptions });
}

/**
 * Name of a compartment usable as file or folder name, e.g. `C3 200x600`
 */
export function compartmentFileName(number: number, box: Box): string {
	return `${compartmentLabel(number)} ${box.height}x${box.width}`;
}

/** SVG files of one compartment's parts, named with the quantity to cut */
export function compartmentFiles(compartment: CompartmentParts, material: Material, machine: Machine, unit: Unit): Record<string, string> {
	const files: Record<string, string> = {};
	for (const part of compartment.parts) {
		files[partFileName(part)] = getSVG(compartment.box, material, machine, partComponents[part.kind], unit);
	}
	return files;
}

function connectorFile(list: CutList, material: Material, machine: Machine, unit: Unit, quantity: number): Record<string, string> {
	const first = list.compartments[0];
	if (!list.connectors || !first || quantity <= 0) return {};
	const part = { ...list.connectors, quantity };
	return { [partFileName(part)]: getSVG(first.box, material, machine, Components.connector, unit) };
}

const encode = (files: Record<string, string>) => Object.fromEntries(Object.entries(files).map(([name, svg]) => [name, strToU8(svg)]));

/**
 * ZIP with everything to cut for the shelf: one folder per compartment, the connectors
 * and the cut list
 */
export function shelfZip(boxes: Box[], material: Material, machine: Machine, unit: Unit): Uint8Array {
	const list = cutList(boxes, material, unit);
	const tree: Record<string, Uint8Array | Record<string, Uint8Array>> = {};
	for (const compartment of list.compartments) {
		tree[compartmentFileName(compartment.number, compartment.box)] = encode(compartmentFiles(compartment, material, machine, unit));
	}
	Object.assign(tree, encode(connectorFile(list, material, machine, unit, list.connectors?.quantity ?? 0)));
	tree['cut-list.txt'] = strToU8(cutListText(list, unitType[unit], material.thickness));
	return zipSync(tree);
}

/**
 * ZIP with the parts of one compartment, including the connectors it brings along
 * for its right neighbour(s)
 */
export function compartmentZip(box: Box, boxes: Box[], material: Material, machine: Machine, unit: Unit): Uint8Array {
	const list = cutList(boxes, material, unit);
	const compartment = list.compartments.find((c) => c.box.id === box.id);
	if (!compartment) return zipSync({});
	const files = {
		...compartmentFiles(compartment, material, machine, unit),
		...connectorFile(list, material, machine, unit, compartment.connectors),
	};
	const single: CutList = {
		compartments: [compartment],
		connectors: list.connectors && compartment.connectors > 0 ? { ...list.connectors, quantity: compartment.connectors } : undefined,
		totalParts: compartment.parts.reduce((sum, p) => sum + p.quantity, 0) + compartment.connectors,
	};
	return zipSync({ ...encode(files), 'cut-list.txt': strToU8(cutListText(single, unitType[unit], material.thickness)) });
}

function saveFile(data: BlobPart, type: string, fileName: string): void {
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
export function downloadBoxSVG(box: Box, boxes: Box[], material: Material, machine: Machine, unit: Unit): void {
	const number = numberCompartments(boxes).get(box.id) ?? 0;
	saveFile(
		compartmentZip(box, boxes, material, machine, unit) as Uint8Array<ArrayBuffer>,
		'application/zip',
		`${compartmentFileName(number, box)}.zip`,
	);
}

/**
 * Downloads the parts of all compartments as one ZIP file
 */
export function downloadBoxesSVG(boxes: Box[], material: Material, machine: Machine, unit: Unit): void {
	if (boxes.length === 0) return;
	saveFile(shelfZip(boxes, material, machine, unit) as Uint8Array<ArrayBuffer>, 'application/zip', 'shelf.zip');
}
