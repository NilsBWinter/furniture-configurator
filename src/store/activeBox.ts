import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { Box } from '@/logic/calculator';

export const useActiveBoxStore = defineStore('activeBox', () => {
	const activeBox = ref<Box | undefined>(undefined);

	function setActiveBox(newBox: Box | undefined): void {
		activeBox.value = newBox;
	}

	return { activeBox, setActiveBox };
});
