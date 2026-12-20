<template>
	<div class="container--molecule">
		<h1>Build guide</h1>
		<p v-if="guide.length === 0">Add compartments to the grid to get step-by-step building instructions.</p>
		<template v-else>
			<p>Follow these steps after cutting. You need no glue, no screws and no tools except some fine sandpaper.</p>
			<div ref="printArea" class="build-guide">
				<h2 class="print-only">Build guide</h2>
				<section v-for="section in guide" :key="section.kind + (section.number ?? '')" class="build-guide__section">
					<svg v-if="section.number" class="build-guide__map" :viewBox="viewBox" aria-hidden="true">
						<rect
							v-for="box in boxes"
							:key="box.id"
							:x="box.x + 0.05"
							:y="box.y + 0.05"
							:width="box.w - 0.1"
							:height="box.h - 0.1"
							:class="mapClass(box.id, section.number)"
						/>
						<text
							v-for="box in boxes"
							:key="'t' + box.id"
							:x="box.x + box.w / 2"
							:y="box.y + box.h / 2"
							:class="{ 'build-guide__map-label--hidden': (numbers.get(box.id) ?? 0) > section.number }"
						>
							{{ compartmentLabel(numbers.get(box.id) ?? 0) }}
						</text>
					</svg>
					<div>
						<h2>{{ sectionTitle(section) }}</h2>
						<ol>
							<li
								v-for="(step, index) in section.steps"
								:key="index"
								:class="{ 'build-guide__warning': step.type === 'placeFloating' }"
							>
								{{ stepText(step) }}
							</li>
						</ol>
					</div>
				</section>
			</div>
			<o-button @click="print">Print build guide</o-button>
		</template>
	</div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useProjectStore } from '@/store/project';
import { compartmentLabel, cutList, numberCompartments } from '@/logic/shelf';
import { buildGuide, sectionTitle, stepText } from '@/logic/guide';
import { printElement } from '@/logic/print';

const project = useProjectStore();
const boxes = computed(() => project.userBoxes);
const numbers = computed(() => numberCompartments(boxes.value));
/** The grid row below the shelf: the floor */
const floorRow = computed(() =>
	project.shelf.height && project.basicBox.height ? Math.floor(project.shelf.height / project.basicBox.height) : undefined,
);
const guide = computed(() => buildGuide(boxes.value, cutList(boxes.value, project.material, project.unit).totalParts, floorRow.value));

const viewBox = computed(() => {
	const width = Math.max(1, ...boxes.value.map((box) => box.x + box.w));
	const top = Math.min(...boxes.value.map((box) => box.y));
	const bottom = Math.max(floorRow.value ?? 0, ...boxes.value.map((box) => box.y + box.h));
	return `0 ${top} ${width} ${bottom - top}`;
});

/** Already built compartments are filled, the current one highlighted, later ones only outlined */
function mapClass(id: number, current: number) {
	const number = numbers.value.get(id) ?? 0;
	if (number === current) return 'build-guide__map-current';
	return number < current ? 'build-guide__map-done' : 'build-guide__map-later';
}

const printArea = ref<HTMLElement>();
const print = () => printElement(printArea.value);
</script>

<style lang="scss">
.build-guide {
	text-align: left;

	&__section {
		display: flex;
		gap: 24px;
		align-items: flex-start;
		padding: 8px 0;
		border-top: 1px solid var(--color-primary-dark);
		break-inside: avoid;

		h2 {
			margin: 8px 0;
		}

		ol {
			margin: 0;
			padding-left: 20px;
		}

		li {
			margin-bottom: 6px;
		}
	}

	&__map {
		flex: 0 0 140px;
		max-height: 140px;
		margin-top: 12px;

		rect {
			stroke: #333;
			stroke-width: 0.03;
		}

		text {
			font-size: 0.3px;
			text-anchor: middle;
			dominant-baseline: middle;
		}
	}

	&__map-done {
		fill: #ccc;
	}

	&__map-current {
		fill: #f5a623;
	}

	&__map-later {
		fill: none;
		stroke-dasharray: 0.08 0.08;
	}

	&__map-label--hidden {
		display: none;
	}

	&__warning {
		color: #c00;
		font-weight: bold;
	}
}
</style>
