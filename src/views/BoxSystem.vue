<template>
	<div class="container--molecule">
		<h1>Layout</h1>
		<p class="hint">
			Each grid cell is one basic compartment. Add compartments, drag them into place and drag their lower right corner to make them bigger. A
			shelf stands on the floor: start at the bottom row and put compartments on top of each other.
		</p>

		<o-button @click="addCompartment">Add compartment</o-button>
		<o-button :disabled="userBoxes.length === 0" @click="deleteAllBoxes()">Delete all compartments</o-button>
		<div v-if="invalidBoxes.length > 0" class="layout__warning">
			{{ invalidBoxes.length }} compartment(s) (hatched) have a size that no longer fits. Change their size or delete them.
		</div>
		<div id="grid">
			<div class="grid-stack"></div>
		</div>

		<div v-if="userBoxes.length > 0 && project.rows" class="layout__3d">
			<o-button @click="show3d = !show3d">{{ show3d ? 'Hide 3D view' : 'Show 3D view' }}</o-button>
			<template v-if="show3d">
				<ShelfPreview3D :panels="panels" :highlight="activeBox?.id" />
				<p class="hint">Drag to turn the shelf, scroll to zoom. The selected compartment is orange.</p>
			</template>
		</div>

		<div v-if="project.layoutIssues.length > 0" class="layout-issues">
			<h2>Check your layout</h2>
			<ul>
				<li v-for="(issue, index) in project.layoutIssues" :key="index" :class="`layout-issues--${issue.severity}`">
					<button type="button" @click="select(issue.boxIds[0])">
						<strong>{{ severityLabels[issue.severity] }}:</strong> {{ issue.message }}
					</button>
				</li>
			</ul>
			<o-button v-if="project.layoutIssues.some((i) => i.kind === 'notConnected')" @click="connectAll">Connect all neighbours</o-button>
		</div>
		<p v-else-if="userBoxes.length > 0" class="layout-issues--ok">✓ The layout looks good.</p>

		<div v-if="activeBox">
			<div class="container--atom">
				<div class="container--atom__inner">
					<h2>
						Compartment {{ compartmentLabel(compartmentNumbers.get(activeBox.id) ?? 0) }}:
						{{ formatSize(activeBox.height, activeBox.width, unit) }}
					</h2>

					<o-field label="Height:">
						<o-select v-model="activeBox.height">
							<option v-for="(height, index) in possibleUserBoxDimensions.heights" :key="index" :value="height">
								{{ formatLength(height, unit, false) }}
							</option>
						</o-select>
						<div class="afterSelectText">
							{{ unitSymbols[unit] }}
						</div>
					</o-field>

					<o-field label="Width:">
						<o-select v-model="activeBox.width">
							<option v-for="(width, index) in possibleUserBoxDimensions.widths" :key="index" :value="width">
								{{ formatLength(width, unit, false) }}
							</option>
						</o-select>
						<div class="afterSelectText">
							{{ unitSymbols[unit] }}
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

					<template v-if="activeParts.length > 0">
						<h3>Parts to cut for this compartment</h3>
						<div class="layout__parts">
							<PartPreview
								v-for="part in activeParts"
								:key="part.kind"
								:box="activeBox"
								:kind="part.kind"
								:number="compartmentNumbers.get(activeBox.id)"
								:scale="partScale"
								:caption="`${partNames[part.kind]} · ${part.quantity}× · ${formatSize(part.width, part.height, unit)}`"
							/>
						</div>
					</template>

					<o-button @click="downloadBoxSVG(activeBox, userBoxes, project.exportSettings)">Download the parts of this compartment</o-button>
					<o-button @click="deleteBox()">Delete compartment</o-button>
				</div>
			</div>
		</div>
		<p v-else-if="userBoxes.length > 0">Click a compartment to change its size, connections and back panel.</p>
	</div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import 'gridstack/dist/gridstack.css';
import { type GridStackOptions } from 'gridstack';
import { formatLength, formatSize, unitSymbols } from '@/logic/units';

import { type Box, type Shelf } from '@/logic/calculator';
import { createBox } from '@/logic/box';
import { type Severity, addConnectors, freeSpot } from '@/logic/layoutChecks';
import { calculateGrid, resetGrid } from '@/logic/boxGrid';
import { downloadBoxSVG } from '@/logic/svg';
import { compartmentLabel, compartmentParts, numberCompartments, partNames } from '@/logic/shelf';
import PartPreview from '@/components/PartPreview.vue';
import { shelfPanels } from '@/logic/shelf3d';

// three.js is large: load the 3D view only when it is shown
const ShelfPreview3D = defineAsyncComponent(() => import('@/components/ShelfPreview3D.vue'));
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

const show3d = ref(false);
const panels = computed(() => shelfPanels(userBoxes, basicBox, project.rows ?? 0, project.material));

/** The parts of the selected compartment, drawn at one scale so their sizes compare */
const activeParts = computed(() =>
	activeBox.value && project.material.thickness ? compartmentParts(activeBox.value, project.material, 'Millimeter') : [],
);
const partScale = computed(() => 180 / Math.max(1, ...activeParts.value.flatMap((p) => [p.width, p.height])));

const severityLabels: Record<Severity, string> = { error: 'Problem', warning: 'Warning', tip: 'Tip' };

/** Grid highlight per compartment: the most severe problem it has */
const highlight = computed(() => {
	const classes = new Map<number, string>();
	for (const issue of [...project.layoutIssues].reverse()) {
		if (issue.severity === 'tip') continue;
		issue.boxIds.forEach((id) => classes.set(id, `box--${issue.severity}`));
	}
	return classes;
});

let mounted = false;
const drawGrid = () => calculateGrid(gridOptions(shelf, basicBox), shelf, basicBox, userBoxes, highlight.value);

onMounted(() => {
	mounted = true;
	drawGrid();
});

watch([shelf, basicBox, userBoxes, highlight, unit], () => {
	if (!mounted) return;
	resetGrid('grid');
	drawGrid();
});

/** Adds a basic compartment at the lowest free place, standing on the floor or on another compartment */
function addCompartment(): void {
	const box = createBox(shelf, possibleUserBoxDimensions.value);
	const spot = project.columns && project.rows ? freeSpot(userBoxes, project.columns, project.rows) : undefined;
	if (spot) Object.assign(box, spot);
	userBoxes.push(box);
}

function select(id: number | undefined): void {
	const box = userBoxes.find((b) => b.id === id);
	if (box) store.setActiveBox(box);
}

function connectAll(): void {
	addConnectors(userBoxes);
}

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
.layout__parts {
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	align-items: flex-end;
	gap: 8px;
	margin-bottom: 16px;
}

.layout__3d {
	margin-top: 16px;
}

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

	&--error {
		outline: 4px solid #c00;
		outline-offset: -4px;
	}

	&--warning {
		outline: 4px dashed #e08a00;
		outline-offset: -4px;
	}
}

.layout-issues {
	text-align: left;
	max-width: 720px;
	margin: 16px auto;

	h2 {
		text-align: center;
	}

	ul {
		list-style: none;
		padding: 0;
	}

	li {
		margin-bottom: 6px;
		padding-left: 8px;
		border-left: 4px solid;

		&.layout-issues--error {
			border-color: #c00;
			color: #900;
		}

		&.layout-issues--warning {
			border-color: #e08a00;
		}

		&.layout-issues--tip {
			border-color: #4c8c4a;
		}
	}

	button {
		border: none;
		background: none;
		padding: 2px 0;
		font: inherit;
		color: inherit;
		text-align: left;
		cursor: pointer;
	}

	&--ok {
		color: #2d6b2b;
		font-weight: bold;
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
