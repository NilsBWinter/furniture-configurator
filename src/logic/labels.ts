import makerjs, { type IModel, unitType } from 'makerjs';
import { type Unit } from './calculator';
import { PartKind, compartmentLabel } from './shelf';
import { textModel, textWidth } from './strokeFont';

/** Layer name for engraved lines; exported in red so the machine can engrave instead of cut */
export const ENGRAVE_LAYER = 'engrave';
export const ENGRAVE_COLOR = '#ff0000';

const labelWords: Record<PartKind, string> = {
	[PartKind.side]: 'SIDE',
	[PartKind.leftSide]: 'LEFT SIDE',
	[PartKind.rightSide]: 'RIGHT SIDE',
	[PartKind.plate]: 'TOP/BOTTOM',
	[PartKind.back]: 'BACK',
	[PartKind.connector]: 'CONNECTOR',
};

/** Text engraved on a part, e.g. `C3 SIDE`; connectors are the same everywhere and get no number */
export function partLabelText(kind: PartKind, number?: number): string {
	if (kind === PartKind.connector || number === undefined) return labelWords[kind];
	return `${compartmentLabel(number)} ${labelWords[kind]}`;
}

/**
 * Places a label in the middle of a part. The letters scale with the part (3-12 mm) and
 * shrink to fit; on narrow, tall parts the label runs upwards. Upright text also shows
 * which way is up (side and back panel) or where the front is (top/bottom panel).
 */
export function labelModel(text: string, part: IModel, unit: Unit): IModel | undefined {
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
	makerjs.model.move(label, [extents.center[0] - width / 2, extents.center[1] - height / 2]);
	if (rotate) makerjs.model.rotate(label, 90, extents.center);
	label.layer = ENGRAVE_LAYER;
	return label;
}

/** A part together with its engraved label */
export function labeledPart(part: IModel, text: string, unit: Unit): IModel {
	const label = labelModel(text, part, unit);
	return label ? { models: { part, label } } : part;
}
