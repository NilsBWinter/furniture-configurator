import { toRaw } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { machineTypes, machines } from './calculator';
import { PROJECT_FORMAT, emptyProject, parseProject, projectFileName } from './projectFile';
import { useProjectStore } from '@/store/project';

/** Fills the store like a user would: settings, shelf, basic compartment and two compartments */
function fillProject() {
	const project = useProjectStore();
	project.machine.processingArea = { longSide: 1000, shortSide: 600 };
	project.machine.kerf = 0.15;
	project.machine.jointPlay = 0.1;
	project.material.thickness = 6;
	Object.assign(project.shelf, { height: 1200, width: 1500, depth: 300 });
	project.basicBox.possibleBoxDimensions = project.possibleBasicBoxDimensions;
	project.basicBox.height = 300;
	project.basicBox.width = 500;
	project.load(
		parseProject(
			JSON.stringify({
				...project.toData(),
				compartments: [
					{ x: 0, y: 3, height: 300, width: 500, connectorLeft: false, connectorRight: true, backSide: true },
					{ x: 1, y: 2, height: 600, width: 500, connectorLeft: true, connectorRight: false, backSide: false },
				],
			}),
		),
	);
	return project;
}

describe('project files', () => {
	beforeEach(() => setActivePinia(createPinia()));

	it('saves and restores a project', () => {
		const data = fillProject().toData();
		expect(data.format).toBe(PROJECT_FORMAT);
		expect(data.compartments).toHaveLength(2);

		setActivePinia(createPinia());
		const restored = useProjectStore();
		restored.reset();
		restored.load(parseProject(JSON.stringify(data)));

		expect(restored.toData()).toEqual(data);
		expect(restored.machine.kerf).toBe(0.15);
		expect(restored.machine.jointPlay).toBe(0.1);
		expect(restored.basicBox.possibleBoxDimensions.heights).toContain(300);
		const [first, second] = restored.userBoxes;
		expect([first.x, first.y, first.h, first.w, first.connectorRight, first.backSide]).toEqual([0, 3, 1, 1, true, true]);
		expect([second.h, second.validDimensions, second.connectorLeft]).toEqual([2, true, true]);
	});

	it('keeps the spare notches option, off for older files', () => {
		const project = fillProject();
		project.options.spareNotches = true;
		const data = project.toData();
		expect(data.options.spareNotches).toBe(true);
		expect(parseProject(JSON.stringify(data)).options.spareNotches).toBe(true);
		const older = { ...data, options: { engraveLabels: true } };
		expect(parseProject(JSON.stringify(older)).options.spareNotches).toBe(false);
		project.load(parseProject(JSON.stringify(older)));
		expect(project.options.spareNotches).toBe(false);
	});

	it('starts a new project empty', () => {
		const project = fillProject();
		project.reset();
		expect(project.userBoxes).toHaveLength(0);
		expect(project.shelf.height).toBeUndefined();
		expect(project.material.thickness).toBeUndefined();
		expect(toRaw(project.machine)).toBe(machines[machineTypes.LASERCUTTER]);
		expect(project.machine.kerf).toBeUndefined();
		expect(project.options.engraveLabels).toBe(true);
	});

	it('restores the machine type', () => {
		const project = useProjectStore();
		project.load({ ...emptyProject(), machine: { name: 'CNC-Mill', processingArea: { longSide: 2500, shortSide: 1250 } } });
		expect(toRaw(project.machine)).toBe(machines[machineTypes.CNC]);
		expect(project.machine.dogboneRadius).toBe(1);
		project.reset();
	});

	it('refuses files that are not projects or too new', () => {
		expect(() => parseProject('not json')).toThrow(/not a shelf project/);
		expect(() => parseProject('{"hello": 1}')).toThrow(/not a shelf project/);
		expect(() => parseProject(JSON.stringify({ app: 'furniture-configurator', format: PROJECT_FORMAT + 1 }))).toThrow(/newer version/);
	});

	it('replaces broken values with empty ones', () => {
		const data = parseProject(
			JSON.stringify({ app: 'furniture-configurator', format: 1, unit: 'Parsec', shelf: { height: 'high' }, compartments: [{ x: 2 }, 5] }),
		);
		expect(data.unit).toBe('Millimeter');
		expect(data.shelf.height).toBeUndefined();
		expect(data.compartments).toEqual([{ x: 2, y: 0, height: 0, width: 0, connectorLeft: false, connectorRight: false, backSide: false }]);
	});

	it('names the file after the shelf', () => {
		expect(projectFileName({ height: 2000, width: 3000, depth: 400 })).toBe('shelf 2000x3000x400.shelf.json');
		expect(projectFileName({})).toBe('shelf.shelf.json');
	});
});

describe('project file format 1', () => {
	it('converts lengths saved in the unit shown to millimeters', () => {
		const data = parseProject(
			JSON.stringify({
				app: 'furniture-configurator',
				format: 1,
				unit: 'Inch',
				machine: { name: 'Lasercutter', processingArea: { longSide: 40, shortSide: 20 }, kerf: 0.01 },
				material: { thickness: 0.25 },
				shelf: { height: 48, width: 60, depth: 12 },
				basicBox: { height: 12, width: 15 },
				compartments: [{ x: 0, y: 3, height: 12, width: 15 }],
			}),
		);
		expect(data.format).toBe(PROJECT_FORMAT);
		expect(data.unit).toBe('Inch');
		expect(data.machine.processingArea.longSide).toBeCloseTo(1016);
		expect(data.machine.kerf).toBeCloseTo(0.254);
		expect(data.material.thickness).toBeCloseTo(6.35);
		expect(data.shelf.depth).toBeCloseTo(304.8);
		expect(data.basicBox.width).toBeCloseTo(381);
		expect(data.compartments[0].height).toBeCloseTo(304.8);
	});

	it('keeps millimeter files as they are', () => {
		const data = parseProject(JSON.stringify({ app: 'furniture-configurator', format: 1, unit: 'Millimeter', shelf: { height: 1200 } }));
		expect(data.shelf.height).toBe(1200);
	});
});
