import { type Box, type Material } from './calculator';
import { PartKind } from './shelf';

/**
 * A panel of the assembled shelf as a block, in millimeters.
 * x: left to right, y: floor upwards, z: front to back.
 */
export interface Panel {
	kind: PartKind;
	boxId: number;
	x: number;
	y: number;
	z: number;
	width: number;
	height: number;
	depth: number;
}

/** Edge distance of the top/bottom panels, as in boxCoordinates */
const PLATE_EDGE = 20;
/** Distance of the back panel from the back edge, as in boxCoordinates */
const BACK_INSET = 10;

/**
 * The panels of all compartments where they stand in the assembled shelf (nominal sizes,
 * without tabs). `rows` is the number of grid rows, so the floor is at row `rows`.
 */
export function shelfPanels(boxes: readonly Box[], basicBox: Pick<Box, 'height' | 'width'>, rows: number, material: Material): Panel[] {
	const t = material.thickness ?? 0;
	const panels: Panel[] = [];
	for (const box of boxes) {
		const x = box.x * basicBox.width;
		const y = (rows - box.y - box.h) * basicBox.height;
		const { width: W, height: H, depth: D } = box;
		const panel = (kind: PartKind, px: number, py: number, pz: number, width: number, height: number, depth: number) =>
			panels.push({ kind, boxId: box.id, x: px, y: py, z: pz, width, height, depth });

		panel(PartKind.side, x, y, 0, t, H, D);
		panel(PartKind.side, x + W - t, y, 0, t, H, D);
		const bottom = y + PLATE_EDGE;
		const top = y + H - PLATE_EDGE - 2 * t;
		panel(PartKind.plate, x + t, bottom, 0, W - 2 * t, t, D);
		panel(PartKind.plate, x + t, top, 0, W - 2 * t, t, D);
		if (box.backSide) panel(PartKind.back, x + t, bottom + t, D - BACK_INSET - t, W - 2 * t, top - bottom - t, t);
	}
	return panels;
}
