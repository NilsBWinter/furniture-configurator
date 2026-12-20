import { defineStore } from 'pinia';
import { computed, reactive, ref, watch } from 'vue';
import { type Box, type BoxDimensions, type Material, type Machine, type Shelf, type Unit, machines, machineTypes } from '@/logic/calculator';
import { calculatePossibleBasicBoxDimensions, calculatePossibleUserBoxDimensions, createBox } from '@/logic/box';
import { isValidShelf } from '@/logic/calculator';
import { type MachinePreset, type MaterialPreset, presetMachine, presetMaterial } from '@/logic/presets';
import { type Step } from '@/logic/steps';
import { checkLayout } from '@/logic/layoutChecks';
import { AUTOSAVE_KEY, type ProjectData, emptyProject, parseProject, serializeProject } from '@/logic/projectFile';
import type { ExportSettings } from '@/logic/svg';
import { useActiveBoxStore } from './activeBox';

/** How many basic compartments the shelf may be divided into (per direction) */
const basicBoxSteps = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/** How many basic compartments a compartment may span (per direction) */
const userBoxSteps = [1, 2, 3, 4, 5];

/** The machine definitions as shipped, to reset the (edited) machine settings */
const machineDefaults: Record<string, Machine> = Object.fromEntries(Object.values(machines).map((m) => [m.name, structuredClone(m)]));

const appVersion = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : undefined;
const storage = (): Storage | undefined => (typeof window === 'undefined' ? undefined : window.localStorage);

/**
 * Everything the user enters for one shelf project: settings, shelf and compartments.
 * Components read and change this state directly instead of passing it around.
 * The project is saved in the browser as it changes and restored on the next visit.
 */
export const useProjectStore = defineStore('project', () => {
	const unit = ref<Unit>('Millimeter');

	const machine = ref<Machine>(machines[machineTypes.LASERCUTTER]);

	const material = reactive<Material>({
		thickness: undefined,
		type: undefined,
	});

	const shelf = reactive<Shelf>({});

	/** The smallest compartment; its size defines the grid */
	const basicBox = reactive<Box>(createBox(shelf, { heights: [], widths: [], depth: 0 }));

	/** The compartments the user placed in the grid */
	const userBoxes = reactive<Box[]>([]);

	/** Options for the cutting files */
	const options = reactive({
		engraveLabels: true,
		/** Cut connector notches on both levels of every side with a connector, to rearrange the compartments later */
		spareNotches: false,
	});

	// All lengths are kept in millimeters; `unit` is only how they are shown and exported
	const exportSettings = computed<ExportSettings>(() => ({
		material,
		machine: machine.value,
		unit: 'Millimeter',
		svgUnit: unit.value,
		engraveLabels: options.engraveLabels,
		boxes: userBoxes,
		spareNotches: options.spareNotches,
	}));

	/** Sizes the basic compartment can have: they divide the shelf evenly and fit on the machine */
	const possibleBasicBoxDimensions = computed((): BoxDimensions => calculatePossibleBasicBoxDimensions(shelf, machine.value, basicBoxSteps));

	/** Sizes the compartments can have: multiples of the basic compartment */
	const possibleUserBoxDimensions = computed((): BoxDimensions =>
		calculatePossibleUserBoxDimensions(shelf, machine.value.processingArea, basicBox, userBoxSteps),
	);

	/** Size of the layout grid in basic compartments; rows count from the top, so `rows` is the floor */
	const rows = computed(() => (shelf.height && basicBox.height ? Math.floor(shelf.height / basicBox.height) : undefined));
	const columns = computed(() => (shelf.width && basicBox.width ? Math.floor(shelf.width / basicBox.width) : undefined));

	/** Problems of the layout, errors first */
	const layoutIssues = computed(() =>
		checkLayout(userBoxes, { floorRow: rows.value, machine: machine.value, material, unit: 'Millimeter', displayUnit: unit.value }),
	);

	/** The step of the guide the user is at */
	const step = ref<Step>('machine');

	// When the shelf changes, offer the basic compartment sizes that fit it. Keep the
	// current size if it still fits (e.g. after opening a project), else take the smallest.
	watch(shelf, () => {
		if (!isValidShelf(shelf, machine.value)) return;
		const possible = possibleBasicBoxDimensions.value;
		basicBox.possibleBoxDimensions = possible;
		if (!possible.heights.includes(basicBox.height)) basicBox.height = possible.heights[0];
		if (!possible.widths.includes(basicBox.width)) basicBox.width = possible.widths[0];
		basicBox.depth = shelf.depth ?? 0;
	});

	// Compartments follow the sizes the basic compartment allows
	watch(possibleUserBoxDimensions, (dimensions) => userBoxes.forEach((box) => (box.possibleBoxDimensions = dimensions)));

	/** Machine settings: the selected machine definition with the saved values */
	function applyMachine(saved: ProjectData['machine']): void {
		const target = Object.values(machines).find((m) => m.name === saved.name) ?? machines[machineTypes.LASERCUTTER];
		const defaults = structuredClone(machineDefaults[target.name]);
		// Assign through the reactive ref, so the page updates when the same machine is changed
		machine.value = target;
		Object.assign(machine.value, defaults, {
			processingArea: { ...saved.processingArea },
			kerf: saved.kerf ?? defaults.kerf,
			dogboneRadius: saved.dogboneRadius ?? defaults.dogboneRadius,
			jointPlay: saved.jointPlay ?? defaults.jointPlay,
		});
	}

	/** Takes the bed size, kerf and tool size of a typical machine */
	function applyMachinePreset(preset: MachinePreset): void {
		applyMachine({ ...presetMachine(preset, 'Millimeter'), jointPlay: machine.value.jointPlay });
	}

	/** Switches between laser cutter and CNC router, keeping the bed size */
	function setMachineType(name: string): void {
		const current = machine.value;
		applyMachine({ name, processingArea: { ...current.processingArea }, jointPlay: current.jointPlay });
	}

	/** Takes the material and nominal thickness of a typical sheet */
	function applyMaterialPreset(preset: MaterialPreset): void {
		Object.assign(material, presetMaterial(preset, 'Millimeter'));
	}

	/** Replaces the whole project with saved data */
	function load(data: ProjectData): void {
		useActiveBoxStore().setActiveBox(undefined);
		unit.value = data.unit;
		applyMachine(data.machine);
		Object.assign(material, { type: undefined, thickness: undefined }, data.material);
		Object.assign(shelf, { height: undefined, width: undefined, depth: undefined }, data.shelf);
		Object.assign(options, { engraveLabels: true, spareNotches: false }, data.options);

		const possible = possibleBasicBoxDimensions.value;
		basicBox.possibleBoxDimensions = possible;
		basicBox.height = data.basicBox.height ?? possible.heights[0];
		basicBox.width = data.basicBox.width ?? possible.widths[0];
		basicBox.depth = shelf.depth ?? 0;

		const dimensions = possibleUserBoxDimensions.value;
		userBoxes.splice(0, userBoxes.length, ...data.compartments.map((compartment) => Object.assign(createBox(shelf, dimensions), compartment)));
	}

	/** The project as saved data */
	function toData(): ProjectData {
		return serializeProject({ unit: unit.value, machine: machine.value, material, shelf, basicBox, userBoxes, options }, appVersion);
	}

	/** Starts an empty project */
	function reset(): void {
		load(emptyProject());
	}

	// Restore the last project from this browser, then keep saving it as it changes
	const saved = storage()?.getItem(AUTOSAVE_KEY);
	if (saved) {
		try {
			load(parseProject(saved));
		} catch (error) {
			console.warn('Could not restore the saved project', error);
		}
	}
	watch(
		() => JSON.stringify(toData()),
		(json) => storage()?.setItem(AUTOSAVE_KEY, json),
	);

	return {
		unit,
		machine,
		material,
		shelf,
		basicBox,
		userBoxes,
		options,
		exportSettings,
		possibleBasicBoxDimensions,
		possibleUserBoxDimensions,
		rows,
		columns,
		layoutIssues,
		step,
		applyMachinePreset,
		setMachineType,
		applyMaterialPreset,
		load,
		toData,
		reset,
	};
});
