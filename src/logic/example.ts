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
