import makerjs, { type IModel } from 'makerjs';
import { describe, expect, it } from 'vitest';
import { compensateKerf, offsetPolygon, type Point, signedArea } from './kerf';

const round = (points: Point[]) => points.map(([x, y]) => [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6]);

function extents(model: IModel) {
	const { low, high } = makerjs.measure.modelExtents(model)!;
	return { x: low[0], y: low[1], width: high[0] - low[0], height: high[1] - low[1] };
}

describe('offsetPolygon', () => {
	const square: Point[] = [
		[0, 0],
		[10, 0],
		[10, 10],
		[0, 10],
	];

	it('grows a polygon by moving every edge outward', () => {
		expect(round(offsetPolygon(square, 1))).toEqual([
			[-1, -1],
			[11, -1],
			[11, 11],
			[-1, 11],
		]);
	});

	it('works the same for clockwise polygons', () => {
		const clockwise = [...square].reverse();
		expect(signedArea(clockwise)).toBeLessThan(0);
		expect(round(offsetPolygon(clockwise, 1))).toEqual([
			[-1, 11],
			[11, 11],
			[11, -1],
			[-1, -1],
		]);
	});

	it('shrinks with a negative distance', () => {
		expect(round(offsetPolygon(square, -1))).toEqual([
			[1, 1],
			[9, 1],
			[9, 9],
			[1, 9],
		]);
	});

	it('narrows a notch while growing the outline around it', () => {
		// 20 x 10 plate with a 4 wide, 5 deep notch in the middle of its bottom edge
		const notched: Point[] = [
			[0, 0],
			[8, 0],
			[8, 5],
			[12, 5],
			[12, 0],
			[20, 0],
			[20, 10],
			[0, 10],
		];
		expect(round(offsetPolygon(notched, 0.5))).toEqual([
			[-0.5, -0.5],
			[8.5, -0.5],
			[8.5, 4.5],
			[11.5, 4.5],
			[11.5, -0.5],
			[20.5, -0.5],
			[20.5, 10.5],
			[-0.5, 10.5],
		]);
	});

	it('ignores repeated points and points in the middle of an edge', () => {
		const withExtraPoints: Point[] = [
			[0, 0],
			[5, 0],
			[10, 0],
			[10, 10],
			[10, 10],
			[0, 10],
			[0, 0],
		];
		expect(round(offsetPolygon(withExtraPoints, 1))).toEqual(round(offsetPolygon(square, 1)));
	});
});

describe('compensateKerf', () => {
	/** 100 x 50 plate with a 20 x 10 slot */
	function plateWithSlot(): IModel {
		const slot = new makerjs.models.Rectangle(20, 10);
		slot.origin = [40, 20];
		return { models: { plate: new makerjs.models.Rectangle(100, 50), slot } };
	}

	it('grows the outline and shrinks the slot by the kerf', () => {
		const result = compensateKerf(plateWithSlot(), 0.2);

		const outlines = Object.values(result.models!).map(extents);
		const plate = outlines.find((o) => o.width > 50)!;
		const slot = outlines.find((o) => o.width < 50)!;

		expect(plate.width).toBeCloseTo(100.2);
		expect(plate.height).toBeCloseTo(50.2);
		expect([plate.x, plate.y]).toEqual([expect.closeTo(-0.1), expect.closeTo(-0.1)]);

		expect(slot.width).toBeCloseTo(19.8);
		expect(slot.height).toBeCloseTo(9.8);
		expect([slot.x, slot.y]).toEqual([expect.closeTo(40.1), expect.closeTo(20.1)]);
	});

	it('returns the model unchanged without a kerf', () => {
		const model = plateWithSlot();
		expect(compensateKerf(model, 0)).toBe(model);
	});

	it('refuses outlines that are not closed', () => {
		const open: IModel = { paths: { line: new makerjs.paths.Line([0, 0], [10, 0]) } };
		expect(() => compensateKerf(open, 0.2)).toThrow('closed outlines');
	});
});
