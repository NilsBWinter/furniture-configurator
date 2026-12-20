import makerjs, { unitType } from 'makerjs';
import { type Machine, type Material, type Unit, machineTypes, machines } from './calculator';

/**
 * A machine; sizes in millimeters. Either a typical size ('size') or a
 * specific machine model ('model') with the values of that machine.
 */
export interface MachinePreset {
	id: string;
	name: string;
	group: 'size' | 'model';
	type: machineTypes;
	longSide: number;
	shortSide: number;
	kerf?: number;
	dogboneRadius?: number;
	/** The material presets the machine cuts well; all of its type when left out */
	materials?: string[];
}

/** A typical sheet material; thickness in millimeters */
export interface MaterialPreset {
	id: string;
	name: string;
	type: string;
	thickness: number;
	machine: machineTypes;
}

export const machinePresets: MachinePreset[] = [
	{
		id: 'laser-small',
		name: 'Small laser cutter (600 × 400 mm)',
		group: 'size',
		type: machineTypes.LASERCUTTER,
		longSide: 600,
		shortSide: 400,
		kerf: 0.2,
	},
	{
		id: 'laser-medium',
		name: 'Medium laser cutter (1000 × 600 mm)',
		group: 'size',
		type: machineTypes.LASERCUTTER,
		longSide: 1000,
		shortSide: 600,
		kerf: 0.2,
	},
	{
		id: 'laser-large',
		name: 'Large laser cutter (1300 × 900 mm)',
		group: 'size',
		type: machineTypes.LASERCUTTER,
		longSide: 1300,
		shortSide: 900,
		kerf: 0.25,
	},
	{
		id: 'cnc-router',
		name: 'CNC router (2500 × 1250 mm)',
		group: 'size',
		type: machineTypes.CNC,
		longSide: 2500,
		shortSide: 1250,
		dogboneRadius: 3,
	},
	/*
	 * SCULPFUN S30 series (5, 10 and 20 W diode laser). The bed is sold as
	 * 410 × 400 mm; with the limit switches fitted about 385 × 380 mm can be
	 * reached. The blue diode light passes through clear and light acrylic,
	 * so only wood-based sheets are offered.
	 */
	{
		id: 'sculpfun-s30',
		name: 'SCULPFUN S30',
		group: 'model',
		type: machineTypes.LASERCUTTER,
		longSide: 385,
		shortSide: 380,
		kerf: 0.1,
		materials: ['plywood-3', 'plywood-4', 'plywood-6', 'mdf-3', 'mdf-6'],
	},
];

export const materialPresets: MaterialPreset[] = [
	{ id: 'plywood-3', name: 'Plywood 3 mm', type: 'plywood', thickness: 3, machine: machineTypes.LASERCUTTER },
	{ id: 'plywood-4', name: 'Plywood 4 mm', type: 'plywood', thickness: 4, machine: machineTypes.LASERCUTTER },
	{ id: 'plywood-6', name: 'Plywood 6 mm', type: 'plywood', thickness: 6, machine: machineTypes.LASERCUTTER },
	{ id: 'mdf-3', name: 'MDF 3 mm', type: 'MDF', thickness: 3, machine: machineTypes.LASERCUTTER },
	{ id: 'mdf-6', name: 'MDF 6 mm', type: 'MDF', thickness: 6, machine: machineTypes.LASERCUTTER },
	{ id: 'acrylic-3', name: 'Acrylic 3 mm', type: 'acrylic', thickness: 3, machine: machineTypes.LASERCUTTER },
	{ id: 'acrylic-5', name: 'Acrylic 5 mm', type: 'acrylic', thickness: 5, machine: machineTypes.LASERCUTTER },
	{ id: 'plywood-12', name: 'Plywood 12 mm', type: 'plywood', thickness: 12, machine: machineTypes.CNC },
	{ id: 'plywood-15', name: 'Plywood 15 mm', type: 'plywood', thickness: 15, machine: machineTypes.CNC },
	{ id: 'plywood-18', name: 'Plywood 18 mm', type: 'plywood', thickness: 18, machine: machineTypes.CNC },
	{ id: 'plywood-21', name: 'Plywood 21 mm', type: 'plywood', thickness: 21, machine: machineTypes.CNC },
	{ id: 'mdf-19', name: 'MDF 19 mm', type: 'MDF', thickness: 19, machine: machineTypes.CNC },
];

const scale = (unit: Unit) => makerjs.units.conversionScale(unitType.Millimeter, unitType[unit]);
const close = (a: number | undefined, b: number) => typeof a === 'number' && Math.abs(a - b) < 1e-6;

/** The machine type (laser cutter or CNC router) of a machine */
export function machineTypeOf(machine: Machine): machineTypes {
	return machine.name === machines[machineTypes.CNC].name ? machineTypes.CNC : machineTypes.LASERCUTTER;
}

/** The machine settings of a preset, in the unit in use */
export function presetMachine(preset: MachinePreset, unit: Unit): Pick<Machine, 'name' | 'processingArea' | 'kerf' | 'dogboneRadius'> {
	const s = scale(unit);
	return {
		name: machines[preset.type].name,
		processingArea: { longSide: preset.longSide * s, shortSide: preset.shortSide * s },
		kerf: preset.kerf === undefined ? undefined : preset.kerf * s,
		dogboneRadius: preset.dogboneRadius === undefined ? undefined : preset.dogboneRadius * s,
	};
}

/** The preset the machine settings match (bed size and type), if any */
export function matchingMachinePreset(machine: Machine, unit: Unit): MachinePreset | undefined {
	const s = scale(unit);
	return machinePresets.find(
		(p) =>
			p.type === machineTypeOf(machine) &&
			close(machine.processingArea.longSide, p.longSide * s) &&
			close(machine.processingArea.shortSide, p.shortSide * s),
	);
}

/** The material presets for a machine type, or only those a machine model cuts well */
export function materialPresetsFor(type: machineTypes, machinePreset?: MachinePreset): MaterialPreset[] {
	const ids = machinePreset?.type === type ? machinePreset.materials : undefined;
	return materialPresets.filter((p) => p.machine === type && (!ids || ids.includes(p.id)));
}

/** The material of a preset, in the unit in use */
export function presetMaterial(preset: MaterialPreset, unit: Unit): Material {
	return { type: preset.type, thickness: preset.thickness * scale(unit) };
}

/** The preset the material matches (type and nominal thickness), if any */
export function matchingMaterialPreset(material: Material, unit: Unit): MaterialPreset | undefined {
	return materialPresets.find((p) => p.type === material.type && close(material.thickness, p.thickness * scale(unit)));
}
