import makerjs, { unitType } from 'makerjs';
import { type Unit } from './calculator';

/** Short symbols shown after lengths */
export const unitSymbols: Record<Unit, string> = {
	Millimeter: 'mm',
	Centimeter: 'cm',
	Meter: 'm',
	Inch: 'in',
	Foot: 'ft',
};

/** Decimals shown for a length, enough for kerf and joint play */
const decimals: Record<Unit, number> = {
	Millimeter: 2,
	Centimeter: 3,
	Meter: 5,
	Inch: 3,
	Foot: 4,
};

/** All lengths are stored in millimeters; this converts one to the unit shown */
export function toUnit(mm: number, unit: Unit): number {
	return mm * makerjs.units.conversionScale(unitType.Millimeter, unitType[unit]);
}

/** Converts a length entered in the unit shown to millimeters */
export function fromUnit(value: number, unit: Unit): number {
	return value * makerjs.units.conversionScale(unitType[unit], unitType.Millimeter);
}

/** A length in the unit shown, rounded for display, e.g. `12.7` */
export function roundLength(mm: number, unit: Unit, extraDecimals = 0): number {
	const factor = 10 ** (decimals[unit] + extraDecimals);
	return Math.round(toUnit(mm, unit) * factor) / factor;
}

/** A length for display, e.g. `300 mm` or `11.811 in` */
export function formatLength(mm: number | undefined, unit: Unit, withSymbol = true): string {
	if (mm === undefined || !Number.isFinite(mm)) return '';
	const value = String(roundLength(mm, unit));
	return withSymbol ? `${value} ${unitSymbols[unit]}` : value;
}

/** Two lengths for display, e.g. `300 × 600 mm` */
export function formatSize(width: number, height: number, unit: Unit): string {
	return `${formatLength(width, unit, false)} × ${formatLength(height, unit, false)} ${unitSymbols[unit]}`;
}
