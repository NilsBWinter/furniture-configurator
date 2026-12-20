import makerjs, { type IChain, type IModel } from 'makerjs';

const EPSILON = 1e-9;

/** A 2D point as [x, y] */
export type Point = [number, number];

/**
 * Signed area of a polygon: positive if its points run counter-clockwise.
 */
export function signedArea(points: Point[]): number {
	let area = 0;
	points.forEach(([x1, y1], i) => {
		const [x2, y2] = points[(i + 1) % points.length];
		area += x1 * y2 - x2 * y1;
	});
	return area / 2;
}

/**
 * Removes repeated points, a closing point equal to the first one, and points
 * in the middle of a straight edge, so that adjacent edges are never parallel.
 */
function simplifyPolygon(points: Point[]): Point[] {
	const same = (a: Point, b: Point) => Math.abs(a[0] - b[0]) < EPSILON && Math.abs(a[1] - b[1]) < EPSILON;
	let result = points.filter((point, i) => !same(point, points[(i + 1) % points.length]));

	let changed = true;
	while (changed && result.length > 3) {
		changed = false;
		for (let i = 0; i < result.length; i++) {
			const prev = result[(i - 1 + result.length) % result.length];
			const point = result[i];
			const next = result[(i + 1) % result.length];
			const cross = (point[0] - prev[0]) * (next[1] - point[1]) - (point[1] - prev[1]) * (next[0] - point[0]);
			if (Math.abs(cross) < EPSILON) {
				result = result.filter((_, j) => j !== i);
				changed = true;
				break;
			}
		}
	}
	return result;
}

/**
 * Moves every edge of a closed polygon (made of straight lines) by `distance`
 * along its normal and joins the moved edges with sharp corners.
 *
 * @param distance positive grows the enclosed area, negative shrinks it
 */
export function offsetPolygon(points: Point[], distance: number): Point[] {
	const polygon = simplifyPolygon(points);
	// For a counter-clockwise polygon the outward normal of an edge (dx, dy) is (dy, -dx)
	const orientation = signedArea(polygon) > 0 ? 1 : -1;

	const movedEdge = (from: Point, to: Point): { point: Point; direction: Point } => {
		const dx = to[0] - from[0];
		const dy = to[1] - from[1];
		const length = Math.hypot(dx, dy);
		const normal: Point = [(orientation * dy) / length, (orientation * -dx) / length];
		return { point: [from[0] + normal[0] * distance, from[1] + normal[1] * distance], direction: [dx, dy] };
	};

	return polygon.map((point, i) => {
		const prev = polygon[(i - 1 + polygon.length) % polygon.length];
		const next = polygon[(i + 1) % polygon.length];
		const a = movedEdge(prev, point);
		const b = movedEdge(point, next);

		// Intersect a.point + t * a.direction with b.point + s * b.direction
		const denominator = a.direction[0] * b.direction[1] - a.direction[1] * b.direction[0];
		const t = ((b.point[0] - a.point[0]) * b.direction[1] - (b.point[1] - a.point[1]) * b.direction[0]) / denominator;
		return [a.point[0] + t * a.direction[0], a.point[1] + t * a.direction[1]];
	});
}

/**
 * Compensates a part for the kerf, the width of material the laser burns away
 * around its cutting path: outlines are moved outward and holes (slots) inward
 * by half the kerf, so the cut part and its slots end up at their nominal size.
 *
 * The model must consist of straight lines forming closed outlines.
 */
export function compensateKerf(model: IModel, kerf: number): IModel {
	if (kerf <= 0) return model;

	const result: IModel = { models: {} };
	let count = 0;

	const addChain = (chain: IChain, depth: number) => {
		if (!chain.endless) throw new Error('Kerf compensation needs closed outlines');

		const points = makerjs.chain.toKeyPoints(chain).map((point): Point => [point[0], point[1]]);
		// even depth: outline of material (grow), odd depth: hole in the material (shrink)
		const distance = depth % 2 === 0 ? kerf / 2 : -kerf / 2;
		result.models![`outline${count++}`] = new makerjs.models.ConnectTheDots(true, offsetPolygon(points, distance));

		chain.contains?.forEach((inner) => addChain(inner, depth + 1));
	};

	makerjs.model.findChains(
		model,
		(chains, loose) => {
			if (loose.length > 0)
				throw new Error(`Kerf compensation needs closed outlines, found loose paths: ${loose.map((p) => p.pathId).join(', ')}`);
			chains.forEach((chain) => addChain(chain, 0));
		},
		{ contain: true },
	);
	return result;
}
