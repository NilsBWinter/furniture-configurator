import makerjs from 'makerjs';
import { describe, expect, it } from 'vitest';
import { type Machine, machineTypes, machines } from './calculator';
import { TEST_PLAYS_MM, playLabel, testPieceModel, testPlays } from './testPiece';

const material = { thickness: 4 };
const laser: Machine = { ...machines[machineTypes.LASERCUTTER], kerf: 0 };

/** Size of every closed shape of a model, largest first */
function shapes(model: makerjs.IModel) {
	const chains = makerjs.model.findChains(model) as makerjs.IChain[];
	return chains
		.map((chain) => {
			const points = makerjs.chain.toKeyPoints(chain);
			const xs = points.map((p) => p[0]);
			const ys = points.map((p) => p[1]);
			return { width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
		})
		.sort((a, b) => b.width * b.height - a.width * a.height);
}

describe('test piece', () => {
	it('labels the play values', () => {
		expect(TEST_PLAYS_MM.map(playLabel)).toEqual(['-0.2', '-0.1', '0', '+0.1', '+0.2', '+0.3', '+0.4']);
		expect(testPlays('Centimeter')[3]).toBeCloseTo(0.01);
	});

	it('has one slot per play value, enlarged by the play', () => {
		const piece = testPieceModel(material, laser, 'Millimeter');
		const slots = shapes(piece.models!.strip).slice(1);
		const expected = TEST_PLAYS_MM.map((play) => ({ width: 20 + play, height: 4 + play }));
		for (const slot of expected) {
			expect(slots.some((s) => Math.abs(s.width - slot.width) < 1e-9 && Math.abs(s.height - slot.height) < 1e-9)).toBe(true);
		}
	});

	it('has a tab as wide as the nominal slot', () => {
		const tab = makerjs.measure.modelExtents(testPieceModel(material, laser, 'Millimeter').models!.tab)!;
		expect(tab.width).toBeCloseTo(20);
	});

	it('compensates the kerf like the shelf parts', () => {
		const piece = testPieceModel(material, { ...laser, kerf: 0.2 }, 'Millimeter');
		expect(makerjs.measure.modelExtents(piece.models!.tab)!.width).toBeCloseTo(20.2);
		const zeroSlot = shapes(piece.models!.strip).find((s) => Math.abs(s.height - 3.8) < 1e-6);
		expect(zeroSlot?.width).toBeCloseTo(19.8);
	});

	it('engraves the values on their own layer', () => {
		expect(testPieceModel(material, laser, 'Millimeter').models!.labels.layer).toBe('engrave');
	});
});
