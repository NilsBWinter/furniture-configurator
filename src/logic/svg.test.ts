import { describe, expect, it } from 'vitest';
import { createTestBox } from './box';
import { Components } from './boxCoordinates';
import { type BoxDimensions, type Machine, type Material, type Shelf } from './calculator';
import { unzipSync, strFromU8 } from 'fflate';
import makerjs from 'makerjs';
import { compartmentFileName, compartmentZip, getSVG, partModel, partSVG, shelfZip } from './svg';
import { partLabelText } from './labels';
import { PartKind } from './shelf';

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
	const settings = { material, machine: lasercutter, unit: 'Millimeter' as const };
	const at = (x: number, y: number, height: number, width: number) => {
		const b = createTestBox(shelf, dimensions, x, y, height, width);
		return b;
	};

	it('names the files with the quantity to cut', () => {
		const single = at(0, 0, 200, 600);
		const files = unzipSync(compartmentZip(single, [single], settings));
		expect(Object.keys(files).sort()).toEqual(['bottom panel (cut 1x).svg', 'cut-list.txt', 'side panel (cut 2x).svg', 'top panel (cut 1x).svg']);
		expect(strFromU8(files['cut-list.txt'])).toContain('2x   Side panel');
	});

	it('zips one folder per compartment plus connectors and the cut list', () => {
		// two compartments side by side, connected, same height: two connectors
		const left = at(0, 0, 200, 600);
		const right = at(2, 0, 200, 600);
		left.connectorRight = true;
		right.connectorLeft = true;
		const files = unzipSync(shelfZip([left, right], settings));
		const names = Object.keys(files).filter((name) => !name.endsWith('/'));
		expect(names.sort()).toEqual([
			'C1 200x600/bottom panel (cut 1x).svg',
			'C1 200x600/left side panel (cut 1x).svg',
			'C1 200x600/right side panel (cut 1x).svg',
			'C1 200x600/top panel (cut 1x).svg',
			'C2 200x600/bottom panel (cut 1x).svg',
			'C2 200x600/left side panel (cut 1x).svg',
			'C2 200x600/right side panel (cut 1x).svg',
			'C2 200x600/top panel (cut 1x).svg',
			'connector (cut 2x).svg',
			'cut-list.txt',
		]);
		expect(strFromU8(files['connector (cut 2x).svg'])).toBe(getSVG(left, material, lasercutter, Components.connector));
	});

	it('adds the keys, and their slots in the panels, where a compartment stands on another', () => {
		const lower = at(0, 1, 200, 600);
		const upper = at(0, 0, 200, 600);
		const files = unzipSync(shelfZip([lower, upper], settings));
		expect(Object.keys(files)).toContain('key (cut 1x).svg');
		// A slot adds a closed shape to the drawing: more move-to commands
		const slots = (name: string) => (strFromU8(files[name]).match(/M/g) ?? []).length;
		expect(slots('C1 200x600/top panel (cut 1x).svg')).toBeGreaterThan(slots('C2 200x600/top panel (cut 1x).svg'));
		expect(slots('C2 200x600/bottom panel (cut 1x).svg')).toBeGreaterThan(slots('C1 200x600/bottom panel (cut 1x).svg'));
		// the upper compartment brings its key along
		expect(Object.keys(unzipSync(compartmentZip(upper, [lower, upper], settings)))).toContain('key (cut 1x).svg');
		expect(Object.keys(unzipSync(compartmentZip(lower, [lower, upper], settings)))).not.toContain('key (cut 1x).svg');
	});

	it('names compartments by their number and size', () => {
		expect(compartmentFileName(3, exampleBox())).toBe('C3 200x600');
	});
});

describe('engraved labels', () => {
	const settings = { material, machine: lasercutter, unit: 'Millimeter' as const, engraveLabels: true };

	it('adds the part name as red lines inside the part', () => {
		const svg = partSVG(exampleBox(), PartKind.side, 3, settings);
		expect(svg).toContain('#ff0000');
		const model = partModel(exampleBox(), PartKind.side, 3, settings);
		const label = makerjs.measure.modelExtents(model.models!.label)!;
		const part = makerjs.measure.modelExtents(model.models!.part)!;
		expect(label.low[0]).toBeGreaterThan(part.low[0]);
		expect(label.high[0]).toBeLessThan(part.high[0]);
		expect(label.low[1]).toBeGreaterThan(part.low[1]);
		expect(label.high[1]).toBeLessThan(part.high[1]);
	});

	it('keeps the label of the top and bottom panels clear of the key slots in the middle', () => {
		const model = partModel(exampleBox(), PartKind.top, 3, settings);
		const label = makerjs.measure.modelExtents(model.models!.label)!;
		const part = makerjs.measure.modelExtents(model.models!.part)!;
		const middle = (part.low[1] + part.high[1]) / 2;
		expect(label.high[1]).toBeLessThan(middle - material.thickness!);
		expect(label.low[1]).toBeGreaterThan(part.low[1]);
	});

	it('leaves the label out when switched off', () => {
		expect(partSVG(exampleBox(), PartKind.side, 3, { ...settings, engraveLabels: false })).not.toContain('#ff0000');
	});

	it('names the parts with their compartment', () => {
		expect(partLabelText(PartKind.top, 3)).toBe('C3 TOP');
		expect(partLabelText(PartKind.bottom, 3)).toBe('C3 BOTTOM');
		expect(partLabelText(PartKind.connector, 3)).toBe('CONNECTOR');
		expect(partLabelText(PartKind.key, 3)).toBe('KEY');
	});

	it('runs the label upwards on narrow parts', () => {
		const narrow = createTestBox({ height: 1000, width: 1000, depth: 150 }, { heights: [200], widths: [300], depth: 150 }, 0, 0, 200, 300);
		const model = partModel(narrow, PartKind.connector, undefined, settings);
		const label = makerjs.measure.modelExtents(model.models!.label)!;
		expect(label.high[1] - label.low[1]).toBeGreaterThan(label.high[0] - label.low[0]);
	});
});

describe('SVG unit', () => {
	it('converts the drawing to the unit of the file', () => {
		const settings = { material, machine: lasercutter, unit: 'Millimeter' as const };
		const mm = partSVG(exampleBox(), PartKind.bottom, 1, settings);
		const inch = partSVG(exampleBox(), PartKind.bottom, 1, { ...settings, svgUnit: 'Inch' });
		const size = (svg: string) => /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)!.slice(1).map(Number);
		expect(inch).toContain('in"');
		expect(size(inch)[0] * 25.4).toBeCloseTo(size(mm)[0], 1);
	});
});
