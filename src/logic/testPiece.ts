import makerjs, { type IModel, unitType } from 'makerjs';
import { type Machine, type Material, type Unit, effectiveKerf, usesDogbones } from './calculator';
import { compensateKerf } from './kerf';
import { ENGRAVE_LAYER } from './labels';
import { textModel, textWidth } from './strokeFont';
import { toUnit, unitSymbols } from './units';
import { t } from '@/i18n';

/** Joint play values on the test piece, in millimeters */
export const TEST_PLAYS_MM = [-0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4];

/** Width of the tab and of the slots (without play), in millimeters */
const TAB_WIDTH_MM = 20;

/** The play values of the test piece in the unit in use */
export function testPlays(unit: Unit): number[] {
	const mm = makerjs.units.conversionScale(unitType.Millimeter, unitType[unit]);
	return TEST_PLAYS_MM.map((play) => play * mm);
}

/** Label of a play value, e.g. `+0.1`, `0` or `-0.2` */
export function playLabel(play: number): string {
	const rounded = Number(play.toPrecision(2));
	if (rounded === 0) return '0';
	return `${rounded > 0 ? '+' : ''}${rounded}`;
}

/**
 * A small test piece to find the right kerf and joint play before cutting the whole shelf:
 * a strip with one slot per play value (engraved below it) and a tab of the material
 * thickness. Push the tab into the slots: the value of the slot it fits best is the joint play.
 * Both parts are compensated for the kerf like the shelf parts.
 */
export function testPieceModel(material: Material, machine: Machine, unit: Unit, labelUnit: Unit = unit): IModel {
	const mm = makerjs.units.conversionScale(unitType.Millimeter, unitType[unit]);
	const thickness = material.thickness ?? 0;
	const dogboneRadius = machine.dogboneRadius ?? 0;
	const tabWidth = TAB_WIDTH_MM * mm;
	const margin = 10 * mm;
	const pitch = tabWidth + 10 * mm;
	const textHeight = 4 * mm;
	const plays = testPlays(unit);

	const slotsY = margin + textHeight + 3 * mm;
	const stripWidth = margin * 2 + pitch * (plays.length - 1) + tabWidth;
	const stripHeight = slotsY + thickness + margin + textHeight + 3 * mm;

	const strip: IModel = { models: { outline: new makerjs.models.Rectangle(stripWidth, stripHeight) } };
	const labels: IModel = { models: {}, layer: ENGRAVE_LAYER };

	plays.forEach((play, index) => {
		const x = margin + pitch * index;
		const w = tabWidth + play;
		const h = thickness + play;
		const slot: IModel = usesDogbones(machine) ? new makerjs.models.Dogbone(w, h, dogboneRadius) : new makerjs.models.Rectangle(w, h);
		slot.origin = [x - play / 2, slotsY - play / 2];
		strip.models![`slot${index}`] = slot;

		const text = playLabel(toUnit(play / mm, labelUnit));
		const label = textModel(text, textHeight);
		makerjs.model.move(label, [x + tabWidth / 2 - textWidth(text, textHeight) / 2, margin]);
		labels.models![`label${index}`] = label;
	});

	const title = `${t('parts.engraved.play')} ${unitSymbols[labelUnit].toUpperCase()}`;
	const titleModel = textModel(title, textHeight);
	makerjs.model.move(titleModel, [margin, slotsY + thickness + 3 * mm]);
	labels.models!.title = titleModel;

	// The tab: a strip as wide as the slots, long enough to hold
	const tab: IModel = { models: { outline: new makerjs.models.Rectangle(tabWidth, tabWidth * 2) } };

	const kerf = effectiveKerf(machine);
	const piece: IModel = {
		models: {
			strip: compensateKerf(strip, kerf),
			tab: makerjs.model.move(compensateKerf(tab, kerf), [stripWidth + margin, 0]),
		},
	};
	piece.models!.labels = labels;
	return piece;
}
