<template>
	<div class="container--molecule">
		<h1>{{ $t('steps.layout') }}</h1>
		<p class="hint">{{ $t('layout.intro') }}</p>

		<o-button @click="addCompartment">{{ $t('layout.add') }}</o-button>
		<o-button :disabled="userBoxes.length === 0" @click="deleteAllBoxes()">{{ $t('layout.deleteAll') }}</o-button>
		<div v-if="invalidBoxes.length > 0" class="layout__warning">
			{{ $t('layout.invalid', invalidBoxes.length, { named: { n: invalidBoxes.length } }) }}
		</div>
		<div id="grid">
			<div class="grid-stack"></div>
		</div>

		<div v-if="userBoxes.length > 0 && project.rows" class="layout__3d">
			<o-button @click="show3d = !show3d">{{ show3d ? $t('layout.hide3d') : $t('layout.show3d') }}</o-button>
			<template v-if="show3d">
				<ShelfPreview3D :parts="parts3d" :highlight="activeBox?.id" />
				<p class="hint">{{ $t('layout.hint3d') }}</p>
			</template>
		</div>

		<div v-if="project.layoutIssues.length > 0" class="layout-issues">
			<h2>{{ $t('layout.check') }}</h2>
			<ul>
				<li v-for="(issue, index) in project.layoutIssues" :key="index" :class="`layout-issues--${issue.severity}`">
					<button type="button" @click="select(issue.boxIds[0])">
						<strong>{{ $t(`layout.severity.${issue.severity}`) }}:</strong> {{ issue.message }}
					</button>
				</li>
			</ul>
			<o-button v-if="project.layoutIssues.some((i) => i.kind === 'notConnected')" @click="connectAll">{{ $t('layout.connectAll') }}</o-button>
		</div>
		<p v-else-if="userBoxes.length > 0" class="layout-issues--ok">{{ $t('layout.ok') }}</p>

		<div v-if="activeBox">
			<div class="container--atom">
				<div class="container--atom__inner">
					<h2>
						{{
							$t('layout.compartment', {
								label: compartmentLabel(compartmentNumbers.get(activeBox.id) ?? 0),
								size: formatSize(activeBox.height, activeBox.width, unit),
							})
						}}
					</h2>

					<o-field :label="$t('layout.height')">
						<o-select v-model="activeBox.height">
							<option v-for="(height, index) in possibleUserBoxDimensions.heights" :key="index" :value="height">
								{{ formatLength(height, unit, false) }}
							</option>
						</o-select>
						<div class="afterSelectText">
							{{ unitSymbols[unit] }}
						</div>
					</o-field>

					<o-field :label="$t('layout.width')">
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
						<o-checkbox v-model="activeBox.connectorLeft" variant="warning">{{ $t('layout.connectLeft') }}</o-checkbox>
						<o-checkbox v-model="activeBox.connectorRight" variant="warning">{{ $t('layout.connectRight') }}</o-checkbox>
					</o-field>
					<HelpTip :title="$t('layout.connectionHelpTitle')">{{ $t('layout.connectionHelp') }}</HelpTip>

					<o-field>
						<o-checkbox v-model="activeBox.backSide" variant="warning">{{ $t('layout.back') }}</o-checkbox>
					</o-field>
					<HelpTip :title="$t('layout.backHelpTitle')">{{ $t('layout.backHelp') }}</HelpTip>

					<template v-if="activeParts.length > 0">
						<h3>{{ $t('layout.parts') }}</h3>
						<div class="layout__parts">
							<PartPreview
								v-for="part in activeParts"
								:key="part.kind"
								:box="activeBox"
								:kind="part.kind"
								:number="compartmentNumbers.get(activeBox.id)"
								:scale="partScale"
								:caption="`${partName(part.kind)} · ${part.quantity}× · ${formatSize(part.width, part.height, unit)}`"
							/>
						</div>
					</template>

					<o-button @click="downloadBoxSVG(activeBox, userBoxes, project.exportSettings)">{{ $t('layout.download') }}</o-button>
					<o-button @click="deleteBox()">{{ $t('layout.delete') }}</o-button>
				</div>
			</div>
		</div>
		<p v-else-if="userBoxes.length > 0">{{ $t('layout.clickHint') }}</p>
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
import { addConnectors, freeSpot } from '@/logic/layoutChecks';
import { calculateGrid, resetGrid } from '@/logic/boxGrid';
import { downloadBoxSVG } from '@/logic/svg';
import { compartmentLabel, compartmentParts, connectorNotches, numberCompartments, partName } from '@/logic/shelf';
import PartPreview from '@/components/PartPreview.vue';
import { shelfParts } from '@/logic/shelf3d';

// three.js is large: load the 3D view only when it is shown
const ShelfPreview3D = defineAsyncComponent(() => import('@/components/ShelfPreview3D.vue'));
import { useActiveBoxStore } from '@/store/activeBox';
import { useProjectStore } from '@/store/project';
import { useI18n } from 'vue-i18n';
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
const { t, locale } = useI18n();
const project = useProjectStore();
const { unit, possibleUserBoxDimensions } = storeToRefs(project);
const { shelf, userBoxes, basicBox } = project;

const activeBox = computed(() => store.activeBox);
const compartmentNumbers = computed(() => numberCompartments(userBoxes));
const invalidBoxes = computed(() => userBoxes.filter((box) => !box.validDimensions));

const show3d = ref(false);
const parts3d = computed(() => shelfParts(userBoxes, basicBox, project.rows ?? 0, project.material, project.machine, project.options.spareNotches));

/** The parts of the selected compartment, drawn at one scale so their sizes compare */
const activeParts = computed(() =>
	activeBox.value && project.material.thickness
		? compartmentParts(
				activeBox.value,
				project.material,
				'Millimeter',
				connectorNotches(activeBox.value, userBoxes, project.options.spareNotches),
			)
		: [],
);
const partScale = computed(() => 180 / Math.max(1, ...activeParts.value.flatMap((p) => [p.width, p.height])));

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

watch([shelf, basicBox, userBoxes, highlight, unit, locale], () => {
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
	if (!window.confirm(t('layout.confirmDeleteAll'))) return;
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

	li button {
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
