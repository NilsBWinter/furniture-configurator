import { strToU8, zipSync } from 'fflate';
import makerjs, { type IModel, unitType } from 'makerjs';
import { type Box, type Unit } from './calculator';
import { formatLength } from './units';
import { t } from '@/i18n';
import { PartKind, cutList, cutListText, partName, compartmentLabel } from './shelf';
import { type ExportSettings, modelToSVG, partModel, saveFile } from './svg';

/** A rectangle to pack: its size, and what it stands for */
export interface PackItem<T> {
	width: number;
	height: number;
	data: T;
}

export interface Placement<T> {
	item: PackItem<T>;
	x: number;
	y: number;
	/** Turned by 90°: then it takes `item.height` in x and `item.width` in y */
	rotated: boolean;
}

export interface PackResult<T> {
	sheets: Placement<T>[][];
	/** Items larger than an empty sheet */
	tooBig: PackItem<T>[];
}

interface Rect {
	x: number;
	y: number;
	width: number;
	height: number;
}

const EPSILON = 1e-9;

const contains = (a: Rect, b: Rect) =>
	b.x >= a.x - EPSILON && b.y >= a.y - EPSILON && b.x + b.width <= a.x + a.width + EPSILON && b.y + b.height <= a.y + a.height + EPSILON;

const intersects = (a: Rect, b: Rect) =>
	a.x < b.x + b.width - EPSILON && b.x < a.x + a.width - EPSILON && a.y < b.y + b.height - EPSILON && b.y < a.y + a.height - EPSILON;

/** One sheet in the MaxRects algorithm: the free space is kept as a list of maximal free rectangles */
class Sheet<T> {
	free: Rect[];
	placements: Placement<T>[] = [];

	constructor(width: number, height: number) {
		this.free = [{ x: 0, y: 0, width, height }];
	}

	/** The best spot for an item: the free rectangle with the least space left over on its shorter side */
	find(width: number, height: number): { rect: Rect; score: number } | undefined {
		let best: { rect: Rect; score: number } | undefined;
		for (const free of this.free) {
			if (width > free.width + EPSILON || height > free.height + EPSILON) continue;
			const score = Math.min(free.width - width, free.height - height);
			if (!best || score < best.score) best = { rect: { x: free.x, y: free.y, width, height }, score };
		}
		return best;
	}

	place(rect: Rect, placement: Placement<T>): void {
		this.placements.push(placement);
		const next: Rect[] = [];
		for (const free of this.free) {
			if (!intersects(free, rect)) {
				next.push(free);
				continue;
			}
			// Split the free rectangle into the (up to four) parts around the placed one
			if (rect.x > free.x) next.push({ x: free.x, y: free.y, width: rect.x - free.x, height: free.height });
			if (rect.x + rect.width < free.x + free.width)
				next.push({ x: rect.x + rect.width, y: free.y, width: free.x + free.width - rect.x - rect.width, height: free.height });
			if (rect.y > free.y) next.push({ x: free.x, y: free.y, width: free.width, height: rect.y - free.y });
			if (rect.y + rect.height < free.y + free.height)
				next.push({ x: free.x, y: rect.y + rect.height, width: free.width, height: free.y + free.height - rect.y - rect.height });
		}
		// Drop rectangles that lie inside others
		this.free = next.filter((a, i) => !next.some((b, j) => j !== i && contains(b, a) && (!contains(a, b) || j < i)));
	}
}

/**
 * Packs rectangles onto as few sheets as possible (MaxRects, best short side fit, items may be
 * turned by 90°). `gap` is kept free between items; the result's coordinates start at 0.
 */
export function pack<T>(items: PackItem<T>[], sheetWidth: number, sheetHeight: number, gap = 0): PackResult<T> {
	// The gap is added to every item and to the sheet, so there is a gap between items but not at the sheet edges
	const width = sheetWidth + gap;
	const height = sheetHeight + gap;
	const sorted = [...items].sort((a, b) => Math.max(b.width, b.height) - Math.max(a.width, a.height) || b.width * b.height - a.width * a.height);

	const sheets: Sheet<T>[] = [];
	const tooBig: PackItem<T>[] = [];

	for (const item of sorted) {
		const w = item.width + gap;
		const h = item.height + gap;
		const fitsEmpty = (w <= width + EPSILON && h <= height + EPSILON) || (h <= width + EPSILON && w <= height + EPSILON);
		if (!fitsEmpty) {
			tooBig.push(item);
			continue;
		}

		const tryPlace = (sheet: Sheet<T>) => {
			const normal = sheet.find(w, h);
			const turned = sheet.find(h, w);
			const rotated = !!turned && (!normal || turned.score < normal.score);
			const choice = rotated ? turned : normal;
			if (!choice) return false;
			sheet.place(choice.rect, { item, x: choice.rect.x, y: choice.rect.y, rotated });
			return true;
		};

		if (!sheets.some(tryPlace)) {
			const sheet = new Sheet<T>(width, height);
			sheets.push(sheet);
			tryPlace(sheet);
		}
	}

	return { sheets: sheets.map((s) => s.placements), tooBig };
}

/** One part to cut, as placed on a sheet */
export interface NestedPart {
	name: string;
	model: IModel;
}

export interface NestedSheets {
	/** SVG drawing of every sheet */
	sheets: string[];
	/** Part placements per sheet, for previews and tests */
	placements: Placement<NestedPart>[][];
	/** Names of parts larger than the machine bed */
	tooBig: string[];
	/** Size of a sheet (the machine bed) */
	sheetWidth: number;
	sheetHeight: number;
	/** Distance from the sheet edge and between parts */
	margin: number;
}

/** Puts a part model at x/y, turned by 90° if wanted */
function placedModel(model: IModel, x: number, y: number, rotated: boolean): IModel {
	if (rotated) makerjs.model.rotate(model, 90, [0, 0]);
	const extents = makerjs.measure.modelExtents(model)!;
	return { models: { part: model }, origin: [x - extents.low[0], y - extents.low[1]] };
}

/**
 * All parts of the shelf, packed onto sheets of the machine bed's size, with a margin of 5 mm
 * at the edges and between the parts. Every part is cut from the sheet as often as needed.
 */
export function nestShelf(boxes: readonly Box[], exportSettings: ExportSettings): NestedSheets {
	const settings = { ...exportSettings, boxes };
	const { machine, unit } = settings;
	const mm = makerjs.units.conversionScale(unitType.Millimeter, unitType[unit]);
	const margin = 5 * mm;
	const sheetWidth = machine.processingArea.longSide ?? 0;
	const sheetHeight = machine.processingArea.shortSide ?? 0;

	const list = cutList(boxes, settings.material, unit, settings.spareNotches);
	const items: PackItem<NestedPart>[] = [];
	const addItem = (box: Box, kind: PartKind, number: number | undefined, name: string) => {
		const model = partModel(box, kind, number, settings);
		const extents = makerjs.measure.modelExtents(model);
		if (extents) items.push({ width: extents.width, height: extents.height, data: { name, model } });
	};

	for (const compartment of list.compartments) {
		for (const part of compartment.parts) {
			for (let i = 0; i < part.quantity; i++)
				addItem(compartment.box, part.kind, compartment.number, `${compartmentLabel(compartment.number)} ${partName(part.kind)}`);
		}
	}
	const first = list.compartments[0];
	for (let i = 0; first && i < (list.connectors?.quantity ?? 0); i++)
		addItem(first.box, PartKind.connector, undefined, partName(PartKind.connector));
	for (let i = 0; first && i < (list.keys?.quantity ?? 0); i++) addItem(first.box, PartKind.key, undefined, partName(PartKind.key));

	const result = pack(items, sheetWidth - 2 * margin, sheetHeight - 2 * margin, margin);
	const sheets = result.sheets.map((placements) => {
		const sheet: IModel = { models: {} };
		placements.forEach((p, i) => {
			sheet.models![`p${i}`] = placedModel(p.item.data.model, p.x + margin, p.y + margin, p.rotated);
		});
		return modelToSVG(sheet, unit, {}, settings.svgUnit);
	});

	return { sheets, placements: result.sheets, tooBig: result.tooBig.map((item) => item.data.name), sheetWidth, sheetHeight, margin };
}

/** File name of a sheet, e.g. `sheet 2 of 3 (1000x600).svg` */
export function sheetFileName(index: number, count: number, width: number, height: number, unit: Unit = 'Millimeter'): string {
	const size = `${formatLength(width, unit, false)}x${formatLength(height, unit, false)}`;
	return `${t('files.sheet', { i: index + 1, n: count, size })}.svg`;
}

/** ZIP with one SVG per sheet and the cut list */
export function sheetsZip(boxes: readonly Box[], settings: ExportSettings): Uint8Array {
	const nested = nestShelf(boxes, settings);
	const files: Record<string, Uint8Array> = {};
	nested.sheets.forEach((svg, i) => {
		files[sheetFileName(i, nested.sheets.length, nested.sheetWidth, nested.sheetHeight, settings.svgUnit ?? settings.unit)] = strToU8(svg);
	});
	const list = cutList(boxes, settings.material, settings.unit, settings.spareNotches);
	files[`${t('files.cutList')}.txt`] = strToU8(cutListText(list, settings.svgUnit ?? settings.unit, settings.material.thickness));
	return zipSync(files);
}

/** Downloads the parts packed onto sheets as a ZIP file */
export function downloadSheets(boxes: readonly Box[], settings: ExportSettings): void {
	saveFile(sheetsZip(boxes, settings) as Uint8Array<ArrayBuffer>, 'application/zip', `${t('files.sheets')}.zip`);
}
