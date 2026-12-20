import { describe, expect, it } from 'vitest';
import { createTestBox } from './box';
import { Components } from './boxCoordinates';
import { type BoxDimensions, type Machine, type Material, type Shelf } from './calculator';
import { unzipSync, strFromU8 } from 'fflate';
import { boxFileName, boxSVGFiles, boxesZip, getSVG } from './svg';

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
	it('contains only the parts a box needs', () => {
		const box = createTestBox(shelf, dimensions, 0, 0, 200, 600);
		expect(Object.keys(boxSVGFiles(box, material, lasercutter, 'Millimeter'))).toEqual(['left.svg', 'ground.svg']);
		expect(Object.keys(boxSVGFiles(exampleBox(), material, lasercutter, 'Millimeter')).sort()).toEqual([
			'back.svg',
			'connector.svg',
			'ground.svg',
			'left.svg',
			'right.svg',
		]);
	});

	it('names boxes safely for the file system', () => {
		expect(boxFileName(exampleBox())).toBe('Compartment 1.2 200x600');
		expect(boxFileName({ ...exampleBox(), content: 'Books/Records: "A"' })).toBe('Books_Records_ _A_ 200x600');
		expect(boxFileName({ ...exampleBox(), content: '  ' })).toBe('compartment 200x600');
	});

	it('zips equal boxes into separate folders', () => {
		const boxes = [exampleBox(), exampleBox()].map((box) => ({ ...box, content: 'Box' }));
		const files = unzipSync(boxesZip(boxes, material, lasercutter, 'Millimeter'));
		const names = Object.keys(files).filter((name) => name.endsWith('.svg'));
		expect(names).toHaveLength(10);
		expect(names).toContain('1 Box 200x600/left.svg');
		expect(names).toContain('2 Box 200x600/left.svg');
		expect(strFromU8(files['1 Box 200x600/connector.svg'])).toBe(getSVG(boxes[0], material, lasercutter, Components.connector));
	});
});
