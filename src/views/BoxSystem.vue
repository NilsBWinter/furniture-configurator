<template>
	<div class="container--molecule">
		<h1>Layout</h1>
		<p class="hint">
			Each grid cell is one basic compartment. Add compartments, drag them into place and drag their lower right corner to make them bigger. A
			shelf stands on the floor: start at the bottom row and put compartments on top of each other.
		</p>

		<o-button @click="createBoxToArray(userBoxes, shelf, possibleUserBoxDimensions)">Add compartment</o-button>
		<o-button :disabled="userBoxes.length === 0" @click="deleteAllBoxes()">Delete all compartments</o-button>
		<div v-if="invalidBoxes.length > 0" class="layout__warning">
			{{ invalidBoxes.length }} compartment(s) (hatched) have a size that no longer fits. Change their size or delete them.
		</div>
		<div id="grid">
			<div class="grid-stack"></div>
		</div>

		<div v-if="activeBox">
			<div class="container--atom">
				<div class="container--atom__inner">
					<h2>
						Compartment {{ compartmentLabel(compartmentNumbers.get(activeBox.id) ?? 0) }}: {{ activeBox.height }} × {{ activeBox.width }}
						{{ unitType[unit] }}
					</h2>

					<o-field label="Height:">
						<o-select v-model="activeBox.height">
							<option v-for="(height, index) in possibleUserBoxDimensions.heights" :key="index" :value="height">
								{{ height }}
							</option>
						</o-select>
						<div class="afterSelectText">
							{{ unitType[unit] }}
						</div>
					</o-field>

					<o-field label="Width:">
						<o-select v-model="activeBox.width">
							<option v-for="(width, index) in possibleUserBoxDimensions.widths" :key="index" :value="width">
								{{ width }}
							</option>
						</o-select>
						<div class="afterSelectText">
							{{ unitType[unit] }}
						</div>
					</o-field>

					<o-field>
						<o-checkbox v-model="activeBox.connectorLeft" variant="warning">Connect to the compartment on the left</o-checkbox>
						<o-checkbox v-model="activeBox.connectorRight" variant="warning">Connect to the compartment on the right</o-checkbox>
					</o-field>
					<HelpTip title="What does a connection do?">
						Compartments standing side by side can be joined with a small connector piece, so they cannot slide apart. Tick the box on
						both compartments: the right side of the left one and the left side of the right one. A connector goes where their bottom
						panels or their top panels are at the same height.
					</HelpTip>

					<o-field>
						<o-checkbox v-model="activeBox.backSide" variant="warning">Back panel</o-checkbox>
					</o-field>
					<HelpTip title="Do I need a back panel?">
						A back panel keeps the compartment square, so it cannot lean to one side. Give at least the bottom compartments of a high or
						wide shelf a back panel. Compartments with a back panel are shown dark in the grid.
					</HelpTip>

					<o-button @click="downloadBoxSVG(activeBox, userBoxes, project.exportSettings)">Download the parts of this compartment</o-button>
					<o-button @click="deleteBox()">Delete compartment</o-button>
				</div>
			</div>
		</div>
		<p v-else-if="userBoxes.length > 0">Click a compartment to change its size, connections and back panel.</p>
	</div>
</template>

<script setup lang="ts">
import { computed, onMounted, watch } from 'vue';
import { storeToRefs } from 'pinia';
import 'gridstack/dist/gridstack.css';
import { type GridStackOptions } from 'gridstack';
import { unitType } from 'makerjs';

import { type Box, type Shelf } from '@/logic/calculator';
import { createBoxToArray } from '@/logic/box';
import { calculateGrid, resetGrid } from '@/logic/boxGrid';
import { downloadBoxSVG } from '@/logic/svg';
import { compartmentLabel, numberCompartments } from '@/logic/shelf';
import { useActiveBoxStore } from '@/store/activeBox';
import { useProjectStore } from '@/store/project';
import HelpTip from '@/components/HelpTip.vue';

function gridOptions(shelf: Shelf, basicBox: Box): GridStackOptions {
	return {
		column: (shelf.width ?? 0) / basicBox.width,
		row: (shelf.height ?? 0) / basicBox.height,
		mode: 'float',
		cellHeight: `50px`,
	};
}

const store = useActiveBoxStore();
const project = useProjectStore();
const { unit, possibleUserBoxDimensions } = storeToRefs(project);
const { shelf, userBoxes, basicBox } = project;

const activeBox = computed(() => store.activeBox);
const compartmentNumbers = computed(() => numberCompartments(userBoxes));
const invalidBoxes = computed(() => userBoxes.filter((box) => !box.validDimensions));

let mounted = false;
const drawGrid = () => calculateGrid(gridOptions(shelf, basicBox), shelf, basicBox, userBoxes);

onMounted(() => {
	mounted = true;
	drawGrid();
});

watch([shelf, basicBox, userBoxes], () => {
	if (!mounted) return;
	resetGrid('grid');
	drawGrid();
});

// Remove boxes from the existing reactive array (never reassign it): the
// template and watchers keep a reference to it and redraw the grid.
function deleteBox(): void {
	const box = activeBox.value;
	if (!box) return;
	const index = userBoxes.findIndex((b) => b.id === box.id);
	if (index !== -1) userBoxes.splice(index, 1);
	store.setActiveBox(undefined);
}

function deleteAllBoxes(): void {
	if (!window.confirm('Delete all compartments?')) return;
	userBoxes.splice(0);
	store.setActiveBox(undefined);
}
</script>

<style lang="scss">
.layout__warning {
	color: #c00;
	font-weight: bold;
	margin: 8px 0;
}

.box {
	&--invalid {
		background: repeating-linear-gradient(45deg, rgb(168, 40, 40), rgb(168, 40, 40) 10px, hsla(0, 0%, 100%, 0) 10px, hsla(0, 0%, 100%, 0) 20px);
	}

	&--backside {
		background-color: black;
	}
}

.grid-stack {
	border: 1px solid var(--color-primary-dark);
	border-radius: 4px;
	margin-top: 16px;

	&-item {
		border: 3px solid;

		&-content {
			position: relative !important;
			inset: 0 !important;
			height: 100%;

			display: flex;
			justify-content: center;

			background-color: var(--color-primary-light);

			& button {
				width: 100%;

				background-color: var(--color-primary-light);
			}
		}
	}
}
</style>
