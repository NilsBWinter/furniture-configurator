import { describe, expect, it } from 'vitest';
import {
	boxDimensionValid,
	calculatePossibleBasicBoxDimensions,
	calculatePossibleUserBoxDimensions,
	createBox,
	createTestBox,
	updateBoxGridPosition,
	updateBoxSize,
} from './box';
import { type BoxDimensions, Connector, type Machine, type Shelf } from './calculator';

// Same values as the "Fill with Example Data" buttons in the app
const machine: Machine = {
	name: 'Lasercutter',
	processingArea: { longSide: 3000, shortSide: 2000 },
	kerf: 0.2,
};
const shelf: Shelf = { height: 2000, width: 3000, depth: 400 };
const basicBoxSteps = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const userBoxSteps = [1, 2, 3, 4, 5];

const userDimensions: BoxDimensions = {
	heights: [200, 400, 600, 800, 1000],
	widths: [300, 600, 900, 1200, 1500],
	depth: 400,
};

describe('calculatePossibleBasicBoxDimensions', () => {
	it('offers the even divisions of the shelf that fit the short side', () => {
		// the depth fits the long side, so heights and widths plus kerf must fit the short side (2000)
		expect(calculatePossibleBasicBoxDimensions(shelf, machine, basicBoxSteps)).toEqual({
			heights: [200, 250, 400, 500, 1000],
			widths: [300, 375, 500, 600, 750, 1000, 1500],
			depth: 400,
		});
	});

	it('returns nothing while the machine has no processing area', () => {
		expect(calculatePossibleBasicBoxDimensions(shelf, { name: 'empty', processingArea: {} }, basicBoxSteps)).toEqual({
			heights: [],
			widths: [],
			depth: 400,
		});
	});
});

describe('calculatePossibleUserBoxDimensions', () => {
	it('offers multiples of the basic box that fit in the shelf', () => {
		const basicBox = createTestBox(shelf, userDimensions, 0, 0, 200, 300);
		expect(calculatePossibleUserBoxDimensions(shelf, machine.processingArea, basicBox, userBoxSteps)).toEqual(userDimensions);
	});

	it('drops multiples larger than the shelf', () => {
		const basicBox = createTestBox(shelf, userDimensions, 0, 0, 500, 750);
		expect(calculatePossibleUserBoxDimensions(shelf, machine.processingArea, basicBox, userBoxSteps)).toEqual({
			heights: [500, 1000, 1500, 2000],
			widths: [750, 1500, 2250, 3000],
			depth: 400,
		});
	});
});

describe('createBox', () => {
	it('starts with the smallest dimensions and derives its grid size from them', () => {
		const box = createBox(shelf, userDimensions);
		expect(box).toMatchObject({ height: 200, width: 300, depth: 400, x: 0, y: 0, w: 1, h: 1, maxW: 5, maxH: 5 });
		expect(box.content).toBe('Compartment 1.1');
		expect(box.validDimensions).toBe(true);
	});

	it('updates grid size, label and validity when the dimensions change', () => {
		const box = createBox(shelf, userDimensions);
		box.width = 900;
		box.height = 400;
		expect(box).toMatchObject({ w: 3, h: 2, content: 'Compartment 2.3', validDimensions: true });

		box.width = 1000;
		expect(box.validDimensions).toBe(false);
	});

	it('derives the connector from the two side flags', () => {
		const box = createBox(shelf, userDimensions);
		expect(box.connector).toBe(Connector.NONE);
		box.connectorLeft = true;
		expect(box.connector).toBe(Connector.LEFT);
		box.connectorRight = true;
		expect(box.connector).toBe(Connector.BOTH);
		box.connectorLeft = false;
		expect(box.connector).toBe(Connector.RIGHT);
	});
});

describe('boxDimensionValid', () => {
	it('checks height and width against the allowed dimensions', () => {
		const box = createTestBox(shelf, userDimensions, 0, 0, 400, 600);
		expect(boxDimensionValid(box, userDimensions)).toBe(true);
		expect(boxDimensionValid(box, { ...userDimensions, widths: [300] })).toBe(false);
	});
});

describe('grid changes', () => {
	it('moves only the box with the matching id', () => {
		const a = createTestBox(shelf, userDimensions, 0, 0, 200, 300);
		const b = createTestBox(shelf, userDimensions, 1, 0, 200, 300);
		b.id = a.id + 1;

		updateBoxGridPosition([a, b], { id: b.id, x: 4, y: 2, w: 1, h: 1 });

		expect([a.x, a.y]).toEqual([0, 0]);
		expect([b.x, b.y]).toEqual([4, 2]);
	});

	it('turns a resize in grid cells into new dimensions', () => {
		const box = createTestBox(shelf, userDimensions, 0, 0, 200, 300);

		updateBoxSize([box], { id: box.id, x: 0, y: 0, w: 3, h: 2 });

		expect([box.height, box.width]).toEqual([400, 900]);
		expect([box.w, box.h]).toEqual([3, 2]);
	});

	it('ignores a resize beyond the allowed dimensions', () => {
		const box = createTestBox(shelf, userDimensions, 0, 0, 200, 300);

		updateBoxSize([box], { id: box.id, x: 0, y: 0, w: 6, h: 1 });

		expect([box.height, box.width]).toEqual([200, 300]);
	});
});

describe('box ids', () => {
	it('gives every box its own id', () => {
		const dims = { heights: [200], widths: [300], depth: 400 };
		const ids = new Set(Array.from({ length: 1000 }, () => createBox(shelf, dims).id));
		expect(ids.size).toBe(1000);
	});
});
