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

	it('offers materials that suit the machine', () => {
		expect(materialPresetsFor(machineTypes.LASERCUTTER).every((p) => p.thickness <= 6)).toBe(true);
		expect(materialPresetsFor(machineTypes.CNC).every((p) => p.thickness >= 12)).toBe(true);
		const plywood6 = materialPresetsFor(machineTypes.LASERCUTTER).find((p) => p.id === 'plywood-6')!;
		expect(presetMaterial(plywood6, 'Millimeter')).toEqual({ type: 'plywood', thickness: 6 });
		expect(matchingMaterialPreset({ type: 'plywood', thickness: 6 }, 'Millimeter')?.id).toBe('plywood-6');
		expect(matchingMaterialPreset({ type: 'plywood', thickness: 5.7 }, 'Millimeter')).toBeUndefined();
	});
});
