import { describe, expect, it } from 'vitest';
import { machineTypes, machines } from './calculator';
import { machinePresets, matchingMachinePreset, matchingMaterialPreset, materialPresetsFor, presetMachine, presetMaterial } from './presets';

describe('presets', () => {
	it('gives the machine settings of a preset in the unit in use', () => {
		const laser = machinePresets[0];
		expect(presetMachine(laser, 'Millimeter')).toEqual({
			name: 'Lasercutter',
			processingArea: { longSide: 600, shortSide: 400 },
			kerf: 0.2,
			dogboneRadius: undefined,
		});
		expect(presetMachine(laser, 'Centimeter').processingArea).toEqual({ longSide: 60, shortSide: 40 });
		expect(presetMachine(machinePresets[3], 'Millimeter')).toMatchObject({ name: 'CNC-Mill', dogboneRadius: 3 });
	});

	it('recognises a machine that matches a preset', () => {
		const machine = { ...machines[machineTypes.LASERCUTTER], processingArea: { longSide: 1000, shortSide: 600 } };
		expect(matchingMachinePreset(machine, 'Millimeter')?.id).toBe('laser-medium');
		expect(matchingMachinePreset({ ...machine, processingArea: { longSide: 999, shortSide: 600 } }, 'Millimeter')).toBeUndefined();
		expect(matchingMachinePreset({ ...machines[machineTypes.CNC], processingArea: machine.processingArea }, 'Millimeter')).toBeUndefined();
	});

	it('has the SCULPFUN S30 as a machine model', () => {
		const s30 = machinePresets.find((p) => p.id === 'sculpfun-s30')!;
		expect(s30.group).toBe('model');
		expect(presetMachine(s30, 'Millimeter')).toEqual({
			name: 'Lasercutter',
			processingArea: { longSide: 385, shortSide: 380 },
			kerf: 0.1,
			dogboneRadius: undefined,
		});
		const machine = { ...machines[machineTypes.LASERCUTTER], processingArea: { longSide: 385, shortSide: 380 } };
		expect(matchingMachinePreset(machine, 'Millimeter')?.id).toBe('sculpfun-s30');
		// A diode laser does not cut clear acrylic
		const materials = materialPresetsFor(machineTypes.LASERCUTTER, s30).map((p) => p.id);
		expect(materials).toContain('plywood-3');
		expect(materials.some((id) => id.startsWith('acrylic'))).toBe(false);
		// Every listed material exists
		expect(materials).toHaveLength(s30.materials!.length);
	});

	it('has unique preset ids and bed sizes', () => {
		expect(new Set(machinePresets.map((p) => p.id)).size).toBe(machinePresets.length);
		expect(new Set(machinePresets.map((p) => `${p.type} ${p.longSide} ${p.shortSide}`)).size).toBe(machinePresets.length);
		expect(machinePresets.every((p) => p.longSide >= p.shortSide)).toBe(true);
	});

	it('offers materials that suit the machine', () => {
		expect(materialPresetsFor(machineTypes.LASERCUTTER).every((p) => p.thickness <= 6)).toBe(true);
		expect(materialPresetsFor(machineTypes.CNC).every((p) => p.thickness >= 12)).toBe(true);
		// The model's list only applies to its own machine type
		expect(
			materialPresetsFor(
				machineTypes.CNC,
				machinePresets.find((p) => p.id === 'sculpfun-s30'),
			),
		).toEqual(materialPresetsFor(machineTypes.CNC));
		const plywood6 = materialPresetsFor(machineTypes.LASERCUTTER).find((p) => p.id === 'plywood-6')!;
		expect(presetMaterial(plywood6, 'Millimeter')).toEqual({ type: 'plywood', thickness: 6 });
		expect(matchingMaterialPreset({ type: 'plywood', thickness: 6 }, 'Millimeter')?.id).toBe('plywood-6');
		expect(matchingMaterialPreset({ type: 'plywood', thickness: 5.7 }, 'Millimeter')).toBeUndefined();
	});
});
