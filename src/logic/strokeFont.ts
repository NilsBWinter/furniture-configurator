import makerjs, { type IModel, type IPathMap } from 'makerjs';

/**
 * A tiny single-stroke font for engraving: every glyph is a set of polylines on a grid
 * 4 units wide and 6 units high (baseline at 0). Machines engrave lines, so a filled
 * font would be cut out instead of engraved.
 */
const O = '1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0';
const P = '0,0 0,6 3,6 4,5 4,4 3,3 0,3';
const A = '0,0 0,4 2,6 4,4 4,0|0,3 4,3';
const U = '0,6 0,1 1,0 3,0 4,1 4,6';
const dots = '|1,7 1,7.6|3,7 3,7.6';

const glyphs: Record<string, string> = {
	A,
	B: '0,0 0,6 3,6 4,5 4,4 3,3 0,3|3,3 4,2 4,1 3,0 0,0',
	C: '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1',
	D: '0,0 0,6 2,6 4,4 4,2 2,0 0,0',
	E: '4,6 0,6 0,0 4,0|0,3 3,3',
	F: '4,6 0,6 0,0|0,3 3,3',
	G: '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,3 2,3',
	H: '0,0 0,6|4,0 4,6|0,3 4,3',
	I: '1,6 3,6|2,6 2,0|1,0 3,0',
	J: '4,6 4,1 3,0 1,0 0,1',
	K: '0,0 0,6|4,6 0,2|1,3 4,0',
	L: '0,6 0,0 4,0',
	M: '0,0 0,6 2,3 4,6 4,0',
	N: '0,0 0,6 4,0 4,6',
	O,
	P,
	Q: `${O}|2,2 4,0`,
	R: `${P}|2,3 4,0`,
	S: '4,5 3,6 1,6 0,5 0,4 1,3 3,3 4,2 4,1 3,0 1,0 0,1',
	T: '0,6 4,6|2,6 2,0',
	U,
	V: '0,6 2,0 4,6',
	W: '0,6 1,0 2,3 3,0 4,6',
	X: '0,0 4,6|0,6 4,0',
	Y: '0,6 2,3 4,6|2,3 2,0',
	Z: '0,6 4,6 0,0 4,0',
	Ä: A + dots,
	Ö: O + dots,
	Ü: U + dots,
	'0': `${O}|4,5 0,1`,
	'1': '1,5 2,6 2,0|1,0 3,0',
	'2': '0,5 1,6 3,6 4,5 4,4 0,0 4,0',
	'3': '0,5 1,6 3,6 4,5 4,4 3,3 1,3|3,3 4,2 4,1 3,0 1,0 0,1',
	'4': '3,0 3,6 0,2 4,2',
	'5': '4,6 0,6 0,3 3,3 4,2 4,1 3,0 0,0',
	'6': '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,2 3,3 0,3',
	'7': '0,6 4,6 1,0',
	'8': '1,3 0,4 0,5 1,6 3,6 4,5 4,4 3,3 1,3 0,2 0,1 1,0 3,0 4,1 4,2 3,3',
	'9': '4,3 1,3 0,4 0,5 1,6 3,6 4,5 4,1 3,0 1,0 0,1',
	'-': '1,3 3,3',
	'+': '0.5,3 3.5,3|2,1.5 2,4.5',
	'.': '2,0 2,0.6',
	',': '2,0.6 1.5,-0.6',
	'/': '0,0 4,6',
	'(': '3,6 2,5 2,1 3,0',
	')': '1,6 2,5 2,1 1,0',
	':': '2,1 2,1.6|2,4 2,4.6',
	'×': '1,1 3,4|1,4 3,1',
	' ': '',
};

/** Glyph width plus spacing, in grid units */
const ADVANCE = 5;
const GLYPH_HEIGHT = 6;

/** Width of a text at the given letter height */
export function textWidth(text: string, height: number): number {
	const length = [...text].length;
	return length === 0 ? 0 : ((length * ADVANCE - 1) * height) / GLYPH_HEIGHT;
}

/**
 * Draws a text as lines, with its lower left corner at 0,0 and the given letter height.
 * Characters without a glyph are drawn as a space; lower case is drawn upper case.
 */
export function textModel(text: string, height: number): IModel {
	const scale = height / GLYPH_HEIGHT;
	const paths: IPathMap = {};
	let n = 0;
	[...text.toUpperCase()].forEach((char, index) => {
		const glyph = glyphs[char] ?? '';
		if (glyph === '') return;
		for (const stroke of glyph.split('|')) {
			const points = stroke.split(' ').map((pair) => pair.split(',').map(Number));
			for (let i = 0; i + 1 < points.length; i++) {
				const [x1, y1] = points[i];
				const [x2, y2] = points[i + 1];
				const offset = index * ADVANCE;
				paths[`l${n++}`] = new makerjs.paths.Line([(offset + x1) * scale, y1 * scale], [(offset + x2) * scale, y2 * scale]);
			}
		}
	});
	return { paths };
}
