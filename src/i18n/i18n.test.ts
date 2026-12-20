import makerjs from 'makerjs';
import { afterEach, describe, expect, it } from 'vitest';
import { i18n, setLocale, t } from '.';
import en from './en';
import de from './de';
import { textModel } from '@/logic/strokeFont';
import { partLabelText } from '@/logic/labels';
import { PartKind, compartmentLabel, partFileName } from '@/logic/shelf';
import { stepText } from '@/logic/guide';
import { missingFor } from '@/logic/steps';
import { machineTypes, machines } from '@/logic/calculator';

/** All keys of a message object, e.g. `guide.step.cut` */
function keys(messages: object, prefix = ''): string[] {
	return Object.entries(messages).flatMap(([key, value]) => (typeof value === 'object' ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`]));
}

describe('translations', () => {
	afterEach(() => setLocale('en'));

	it('has the same texts in English and German', () => {
		expect(keys(de).sort()).toEqual(keys(en).sort());
		for (const key of keys(de)) expect(t(key), key).not.toBe('');
	});

	it('switches the texts made by the logic', () => {
		setLocale('de');
		expect(i18n.global.locale.value).toBe('de');
		expect(compartmentLabel(3)).toBe('F3');
		expect(partLabelText(PartKind.back, 2)).toBe('F2 RÜCKWAND');
		expect(partFileName({ kind: PartKind.side, quantity: 2, width: 0, height: 0 })).toBe('seitenteil (2x schneiden).svg');
		expect(stepText({ type: 'placeOnTop', below: [1, 2] })).toContain('F1 und F2');
		const machine = { ...machines[machineTypes.LASERCUTTER], processingArea: {} };
		expect(
			missingFor('machine', {
				machine,
				material: {},
				shelf: {},
				possibleBasicBoxDimensions: { heights: [], widths: [], depth: 0 },
				userBoxes: [],
			}),
		).toMatch(/Arbeitsfläche/);
	});

	it('can engrave every engraved word in both languages', () => {
		for (const messages of [en, de]) {
			for (const word of [...Object.values(messages.parts.engraved), messages.parts.prefix]) {
				for (const char of word.replace(/ /g, '')) {
					const paths = makerjs.model.findChains(textModel(char, 6)) as unknown[];
					const model = textModel(char, 6);
					expect(Object.keys(model.paths ?? {}).length + paths.length, `${word}: ${char}`).toBeGreaterThan(0);
				}
			}
		}
	});
});
