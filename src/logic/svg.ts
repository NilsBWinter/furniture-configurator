import { strToU8, zipSync } from 'fflate';
import makerjs from 'makerjs';
import { unitType } from 'makerjs';

import { type Box, type Material, Connector, type Machine, type Unit } from './calculator';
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
 * SVG files of one box: file name -> SVG content.
 * Left side and ground are always needed; the other parts depend on connectors and back panel.
 */
export function boxSVGFiles(box: Box, material: Material, machine: Machine, unit: Unit): Record<string, string> {
	const files: Record<string, string> = {
		'left.svg': getSVG(box, material, machine, Components.leftSide, unit),
		'ground.svg': getSVG(box, material, machine, Components.groundSide, unit),
	};
	if (box.connector === Connector.RIGHT || box.connector === Connector.BOTH)
		files['right.svg'] = getSVG(box, material, machine, Components.rightSide, unit);
	if (box.connector !== Connector.NONE) files['connector.svg'] = getSVG(box, material, machine, Components.connector, unit);
	if (box.backSide) files['back.svg'] = getSVG(box, material, machine, Components.backSide, unit);
	return files;
}

/**
 * Name of a box usable as file or folder name, e.g. `Books 200x600`
 */
export function boxFileName(box: Box): string {
	const label = box.content.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'compartment';
	return `${label} ${box.height}x${box.width}`;
}

/**
 * ZIP with the SVG files of all boxes, one numbered folder per box so that
 * equal boxes do not overwrite each other
 */
export function boxesZip(boxes: Box[], material: Material, machine: Machine, unit: Unit): Uint8Array {
	const digits = String(boxes.length).length;
	const tree: Record<string, Record<string, Uint8Array>> = {};
	boxes.forEach((box, index) => {
		const folder = `${String(index + 1).padStart(digits, '0')} ${boxFileName(box)}`;
		tree[folder] = Object.fromEntries(Object.entries(boxSVGFiles(box, material, machine, unit)).map(([name, svg]) => [name, strToU8(svg)]));
	});
	return zipSync(tree);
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
 * Downloads the SVGs of one box as a ZIP file
 */
export function downloadBoxSVG(box: Box, material: Material, machine: Machine, unit: Unit): void {
	const files = Object.fromEntries(Object.entries(boxSVGFiles(box, material, machine, unit)).map(([name, svg]) => [name, strToU8(svg)]));
	saveFile(zipSync(files) as Uint8Array<ArrayBuffer>, 'application/zip', `${boxFileName(box)}.zip`);
}

/**
 * Downloads the SVGs of all boxes as one ZIP file
 */
export function downloadBoxesSVG(boxes: Box[], material: Material, machine: Machine, unit: Unit): void {
	if (boxes.length === 0) return;
	saveFile(boxesZip(boxes, material, machine, unit) as Uint8Array<ArrayBuffer>, 'application/zip', 'shelf.zip');
}
