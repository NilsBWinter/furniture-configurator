import makerjs, { type IModel } from 'makerjs';
import { type Box, type Machine, type Material } from './calculator';
import { boxCoordinates } from './boxCoordinates';
import { PartKind, connectorNotches, findConnections, keySlots, stackKeys } from './shelf';

export type Point = [number, number];
export type Vector = [number, number, number];

/**
 * A part of the assembled shelf: its cut outline (with tabs, notches and slots) laid
 * into the shelf, in millimeters. A point (a, b) of the outline, raised by c (0 to the
 * thickness), sits at origin + a·u + b·v + c·normal.
 * Shelf axes: x left to right, y floor upwards, z front to back.
 */
export interface Part3D {
	kind: PartKind;
	/** The compartment the part belongs to; a connector belongs to the left one, a key to the upper one */
	boxId: number;
	outline: Point[];
	holes: Point[][];
	thickness: number;
	origin: Vector;
	u: Vector;
	v: Vector;
	normal: Vector;
}

const X: Vector = [1, 0, 0];
const Y: Vector = [0, 1, 0];
const Z: Vector = [0, 0, 1];

/** Distance of the back panel from the back edge, as in boxCoordinates */
const BACK_INSET = 10;

/** The height of the bottom and the top panel's lower face above the compartment's bottom edge */
export function plateHeights(box: Pick<Box, 'height'>, thickness: number): { bottom: number; top: number } {
	return { bottom: 0, top: box.height - thickness };
}

const area = (points: Point[]) =>
	Math.abs(
		points.reduce((sum, [x1, y1], i) => {
			const [x2, y2] = points[(i + 1) % points.length];
			return sum + x1 * y2 - x2 * y1;
		}, 0),
	) / 2;

/** The closed outlines of a part: the largest is the outline, the others are holes */
export function outlines(model: IModel): { outline: Point[]; holes: Point[][] } {
	const chains = (makerjs.model.findChains(model) as makerjs.IChain[]).filter((chain) => chain.endless);
	const shapes = chains.map((chain) => makerjs.chain.toKeyPoints(chain, 1) as Point[]).sort((a, b) => area(b) - area(a));
	return { outline: shapes[0] ?? [], holes: shapes.slice(1) };
}

/**
 * All parts of the shelf where they sit when it is assembled, drawn from the same
 * outlines as the cut files (at nominal size, without kerf compensation).
 * `rows` is the number of grid rows, so the floor is at row `rows`.
 */
export function shelfParts(
	boxes: readonly Box[],
	basicBox: Pick<Box, 'height' | 'width'>,
	rows: number,
	material: Material,
	machine: Machine,
	spareNotches = false,
): Part3D[] {
	const t = material.thickness ?? 0;
	if (t <= 0) return [];
	const nominal: Machine = { ...machine, kerf: 0 };
	const parts: Part3D[] = [];
	const add = (kind: PartKind, boxId: number, model: IModel, origin: Vector, u: Vector, v: Vector, normal: Vector) =>
		parts.push({ kind, boxId, ...outlines(model), thickness: t, origin, u, v, normal });
	const bottomOf = (box: Box) => (rows - box.y - box.h) * basicBox.height;
	const keys = stackKeys(boxes, material);
	let connector: IModel | undefined;
	let key: IModel | undefined;

	for (const box of boxes) {
		const coordinates = boxCoordinates(box, material, nominal, 'Millimeter', keySlots(box, keys), connectorNotches(box, boxes, spareNotches));
		connector ??= coordinates.connector;
		key ??= coordinates.key;
		const x = box.x * basicBox.width;
		const y = bottomOf(box);
		const plates = plateHeights(box, t);
		// Side panels: drawn with the depth across and the height up
		add(PartKind.leftSide, box.id, coordinates.leftSide, [x, y, 0], Z, Y, X);
		add(PartKind.rightSide, box.id, coordinates.rightSide, [x + box.width - t, y, 0], Z, Y, X);
		// Top and bottom panels: drawn with the width across and the depth up (front at 0)
		add(PartKind.bottom, box.id, coordinates.groundSide, [x, y + plates.bottom, 0], X, Z, Y);
		add(PartKind.top, box.id, coordinates.topSide, [x, y + plates.top, 0], X, Z, Y);
		// Back panel: stands on the bottom panel, its tabs in the side panels' slots
		if (box.backSide) add(PartKind.back, box.id, coordinates.backSide, [x, y + plates.bottom + t, box.depth - BACK_INSET - t], X, Y, Z);
	}

	// Connectors lie in the plane of the top/bottom panels, across the two touching side panels.
	// Drawn with their width across and their length (8 × thickness) up.
	if (connector) {
		const { outline, holes } = outlines(connector);
		const width = Math.max(...outline.map(([a]) => a));
		const length = Math.max(...outline.map(([, b]) => b));
		for (const { left, right, bottom, top } of findConnections(boxes)) {
			const seam = right.x * basicBox.width;
			// Bottoms or tops line up, so the left compartment's panel heights are the right one's too
			const plates = plateHeights(left, t);
			const heights = [...(bottom ? [bottomOf(left) + plates.bottom] : []), ...(top ? [bottomOf(left) + plates.top] : [])];
			for (const height of heights) {
				parts.push({
					kind: PartKind.connector,
					boxId: left.id,
					outline,
					holes,
					thickness: t,
					origin: [seam - length / 2, height, left.depth / 2 - width / 2],
					u: Z,
					v: X,
					normal: Y,
				});
			}
		}
	}

	// Keys stand upright in the middle of the depth: the narrow half in the lower compartment's top panel,
	// the wide half in the upper compartment's bottom panel. Drawn with their width across and their height up.
	if (key) {
		const { outline, holes } = outlines(key);
		const width = Math.max(...outline.map(([a]) => a));
		for (const { upper, column } of keys) {
			const middle = column * basicBox.width;
			parts.push({
				kind: PartKind.key,
				boxId: upper.id,
				outline,
				holes,
				thickness: t,
				origin: [middle - width / 2, bottomOf(upper) - t, upper.depth / 2 - t / 2],
				u: X,
				v: Y,
				normal: Z,
			});
		}
	}
	return parts;
}

/** The space a part takes up in the shelf: lowest and highest corner */
export function partBounds(part: Part3D): { min: Vector; max: Vector } {
	const min: Vector = [Infinity, Infinity, Infinity];
	const max: Vector = [-Infinity, -Infinity, -Infinity];
	for (const [a, b] of part.outline) {
		for (const c of [0, part.thickness]) {
			for (let i = 0; i < 3; i++) {
				const value = part.origin[i] + a * part.u[i] + b * part.v[i] + c * part.normal[i];
				min[i] = Math.min(min[i], value);
				max[i] = Math.max(max[i], value);
			}
		}
	}
	return { min, max };
}
