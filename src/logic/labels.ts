import makerjs, { type IModel, unitType } from 'makerjs';
import { type Unit } from './calculator';
import { PartKind, compartmentLabel } from './shelf';
import { textModel, textWidth } from './strokeFont';
import { t } from '@/i18n';

/** Layer name for engraved lines; exported in red so the machine can engrave instead of cut */
export const ENGRAVE_LAYER = 'engrave';
export const ENGRAVE_COLOR = '#ff0000';

/** Text engraved on a part, e.g. `C3 SIDE`; connectors are the same everywhere and get no number */
export function partLabelText(kind: PartKind, number?: number): string {
	const word = t(`parts.engraved.${kind}`);
	if (kind === PartKind.connector || kind === PartKind.key || number === undefined) return word;
	return `${compartmentLabel(number)} ${word}`;
}

/**
 * Places a label in the middle of a part. The letters scale with the part (3-12 mm) and
 * shrink to fit; on narrow, tall parts the label runs upwards. Upright text also shows
 * which way is up (side and back panel) or where the front is (top/bottom panel).
 * `middle` is how far up the part the label's middle is (0 to 1): the top and bottom panels have
 * their key slots in the middle, so their label goes nearer to the front.
 */
export function labelModel(text: string, part: IModel, unit: Unit, middle = 0.5): IModel | undefined {
	const extents = makerjs.measure.modelExtents(part);
	if (!extents || text.length === 0) return undefined;
	const mm = makerjs.units.conversionScale(unitType.Millimeter, unitType[unit]);

	let height = Math.min(12 * mm, Math.max(3 * mm, Math.min(extents.width, extents.height) * 0.1));
	let rotate = false;
	const fits = (space: number) => textWidth(text, height) <= space * 0.7;
	if (!fits(extents.width)) {
		if (extents.height > extents.width && textWidth(text, height) <= extents.height * 0.7) rotate = true;
		else height = (extents.width * 0.7 * height) / textWidth(text, height);
	}

	const label = textModel(text, height);
	const width = textWidth(text, height);
	const center = [extents.center[0], extents.low[1] + extents.height * middle];
	makerjs.model.move(label, [center[0] - width / 2, center[1] - height / 2]);
	if (rotate) makerjs.model.rotate(label, 90, center);
	label.layer = ENGRAVE_LAYER;
	return label;
}

/** A part together with its engraved label */
export function labeledPart(part: IModel, text: string, unit: Unit, middle = 0.5): IModel {
	const label = labelModel(text, part, unit, middle);
	return label ? { models: { part, label } } : part;
}
