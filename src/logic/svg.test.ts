import { describe, expect, it } from 'vitest';
import { createTestBox } from './box';
import { Components } from './boxCoordinates';
import { type BoxDimensions, type Machine, type Material, type Shelf } from './calculator';
import { unzipSync, strFromU8 } from 'fflate';
import { compartmentFileName, compartmentZip, getSVG, shelfZip } from './svg';

// Same values as the "Fill with Example Data" buttons in the app
const shelf: Shelf = { height: 2000, width: 3000, depth: 400 };
const material: Material = { type: 'wood', thickness: 20 };
const lasercutter: Machine = {
	name: 'Lasercutter',
	processingArea: { longSide: 3000, shortSide: 2000 },
	kerf: 3,
};
const cnc: Machine = {
	name: 'CNC-Mill',
	processingArea: { longSide: 3000, shortSide: 2000 },
	dogboneRadius: 1,
};
const dimensions: BoxDimensions = {
	heights: [200, 400, 600, 800, 1000],
	widths: [300, 600, 900, 1200, 1500],
	depth: 400,
};

/** The compartment used in the app's example data (200 x 600) with every part switched on */
function exampleBox() {
	const box = createTestBox(shelf, dimensions, 0, 0, 200, 600);
	box.connectorLeft = true;
	box.connectorRight = true;
	box.backSide = true;
	return box;
}

/**
 * These snapshots pin the generated cutting geometry, so a change in the
 * calculations or in makerjs shows up as a failing test. If a change is
 * intended, review the new SVGs and update with `bun run test -u`.
 */
describe('SVG geometry', () => {
	for (const component of Object.values(Components)) {
		it(`lasercutter: ${component}`, () => {
			expect(getSVG(exampleBox(), material, lasercutter, component)).toMatchSnapshot();
		});
	}

	it('CNC: left side with dogbones', () => {
		expect(getSVG(exampleBox(), material, cnc, Components.leftSide)).toMatchSnapshot();
	});
});

describe('SVG downloads', () => {
	const at = (x: number, y: number, height: number, width: number) => {
		const b = createTestBox(shelf, dimensions, x, y, height, width);
		return b;
	};

	it('names the files with the quantity to cut', () => {
		const single = at(0, 0, 200, 600);
		const files = unzipSync(compartmentZip(single, [single], material, lasercutter, 'Millimeter'));
		expect(Object.keys(files).sort()).toEqual(['cut-list.txt', 'side panel (cut 2x).svg', 'top-bottom panel (cut 2x).svg']);
		expect(strFromU8(files['cut-list.txt'])).toContain('2x   Side panel');
	});

	it('zips one folder per compartment plus connectors and the cut list', () => {
		// two compartments side by side, connected, same height: two connectors
		const left = at(0, 0, 200, 600);
		const right = at(2, 0, 200, 600);
		left.connectorRight = true;
		right.connectorLeft = true;
		const files = unzipSync(shelfZip([left, right], material, lasercutter, 'Millimeter'));
		const names = Object.keys(files).filter((name) => !name.endsWith('/'));
		expect(names.sort()).toEqual([
			'C1 200x600/left side panel (cut 1x).svg',
			'C1 200x600/right side panel (cut 1x).svg',
			'C1 200x600/top-bottom panel (cut 2x).svg',
			'C2 200x600/left side panel (cut 1x).svg',
			'C2 200x600/right side panel (cut 1x).svg',
			'C2 200x600/top-bottom panel (cut 2x).svg',
			'connector (cut 2x).svg',
			'cut-list.txt',
		]);
		expect(strFromU8(files['connector (cut 2x).svg'])).toBe(getSVG(left, material, lasercutter, Components.connector));
	});

	it('names compartments by their number and size', () => {
		expect(compartmentFileName(3, exampleBox())).toBe('C3 200x600');
	});
});
