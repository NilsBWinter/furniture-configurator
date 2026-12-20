import { defineStore } from 'pinia';
import { reactive, ref } from 'vue';
import { type Box, type Material, type Machine, type Shelf, type Unit, machines, machineTypes } from '@/logic/calculator';
import { createBox } from '@/logic/box';

/**
 * Everything the user enters for one shelf project: settings, shelf and compartments.
 * Components read and change this state directly instead of passing it around.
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

	return { unit, machine, material, shelf, basicBox, userBoxes };
});
