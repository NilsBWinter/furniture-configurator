import { PROJECT_APP, PROJECT_FORMAT, type ProjectData } from './projectFile';

/**
 * A small shelf that can be built on a medium laser cutter from 6 mm plywood:
 * two connected compartments with a back panel on the floor, two stacked on them and a tall one beside them.
 * Grid: 4 rows of 300 mm, 4 columns of 375 mm.
 */
export function exampleProject(): ProjectData {
	const rows = 4;
	const compartment = (x: number, h: number, w: number, bottom: number, extra: Partial<ProjectData['compartments'][number]> = {}) => ({
		x,
		y: bottom - h,
		height: 300 * h,
		width: 375 * w,
		connectorLeft: false,
		connectorRight: false,
		backSide: false,
		...extra,
	});
	return {
		app: PROJECT_APP,
		format: PROJECT_FORMAT,
		unit: 'Millimeter',
		machine: { name: 'Lasercutter', processingArea: { longSide: 1000, shortSide: 600 }, kerf: 0.2 },
		material: { type: 'plywood', thickness: 6 },
		shelf: { height: 1200, width: 1500, depth: 300 },
		basicBox: { height: 300, width: 375 },
		compartments: [
			compartment(0, 2, 2, rows, { connectorRight: true, backSide: true }),
			compartment(2, 2, 1, rows, { connectorLeft: true }),
			compartment(0, 1, 2, rows - 2),
			compartment(2, 1, 1, rows - 2),
			compartment(3, 3, 1, rows),
		],
		options: { engraveLabels: true },
	};
}

/**
 * A small shelf to try every kind of joint before building a big one: 450 × 450 × 120 mm from
 * 3 mm plywood on a small laser cutter, cut from three sheets of 600 × 400 mm. Grid: 3 × 3 cells of 150 mm.
 *
 *     row 0   [ E (wide) ]
 *     row 1   [A ][ C ]
 *     row 2   [A ][ B ][ D ]
 *
 * - A is tall beside the stack B + C: a connector only at the bottom (A–B) and only at the top (A–C)
 * - B has connectors on both sides, at the bottom on the left but at the bottom and the top on the right,
 *   so it needs a left and a right side panel (with spare notches, the same one twice); so do A, C and D
 * - B–D share bottom and top: two connectors
 * - A and D have a back panel
 * - E is twice as wide and stands on A and C, three compartments high
 */
export function testShelfProject(): ProjectData {
	const compartment = (x: number, y: number, h: number, w: number, extra: Partial<ProjectData['compartments'][number]> = {}) => ({
		x,
		y,
		height: 150 * h,
		width: 150 * w,
		connectorLeft: false,
		connectorRight: false,
		backSide: false,
		...extra,
	});
	return {
		app: PROJECT_APP,
		format: PROJECT_FORMAT,
		unit: 'Millimeter',
		machine: { name: 'Lasercutter', processingArea: { longSide: 600, shortSide: 400 }, kerf: 0.2 },
		material: { type: 'plywood', thickness: 3 },
		shelf: { height: 450, width: 450, depth: 120 },
		basicBox: { height: 150, width: 150 },
		compartments: [
			compartment(0, 1, 2, 1, { connectorRight: true, backSide: true }),
			compartment(1, 2, 1, 1, { connectorLeft: true, connectorRight: true }),
			compartment(1, 1, 1, 1, { connectorLeft: true }),
			compartment(2, 2, 1, 1, { connectorLeft: true, backSide: true }),
			compartment(0, 0, 1, 2),
		],
		options: { engraveLabels: true },
	};
}
