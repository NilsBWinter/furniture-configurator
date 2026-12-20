<template>
	<div class="container--molecule">
		<h1>Cut list</h1>
		<p v-if="list.compartments.length === 0">Add compartments to the grid to see which parts you need to cut.</p>
		<template v-else>
			<p>
				You need <strong>{{ list.totalParts }} parts</strong> in total. In the download, every file is named with how often you need to cut
				it, e.g. <em>side panel (cut 2x).svg</em>.
			</p>

			<div ref="printArea" class="cut-list">
				<h2 class="print-only">Cut list</h2>
				<p class="print-only">Material thickness: {{ material.thickness }} {{ unitSymbol }}</p>
				<table>
					<thead>
						<tr>
							<th>Compartment</th>
							<th>Part</th>
							<th>Cut</th>
							<th>Size (width × height)</th>
							<th>Shape</th>
						</tr>
					</thead>
					<tbody>
						<template v-for="compartment in list.compartments" :key="compartment.box.id">
							<tr v-for="(part, index) in compartment.parts" :key="part.kind" :class="{ 'cut-list__first': index === 0 }">
								<td v-if="index === 0" :rowspan="compartment.parts.length">
									<strong>{{ compartmentLabel(compartment.number) }}</strong><br />
									<small>{{ compartment.box.height }} × {{ compartment.box.width }} {{ unitSymbol }}</small>
								</td>
								<td>{{ partNames[part.kind] }}</td>
								<td>{{ part.quantity }}×</td>
								<td>{{ part.width }} × {{ part.height }} {{ unitSymbol }}</td>
								<td><PartPreview :box="compartment.box" :kind="part.kind" :number="compartment.number" :max-size="70" /></td>
							</tr>
						</template>
						<tr v-if="list.connectors" class="cut-list__first">
							<td><strong>All</strong></td>
							<td>{{ partNames[list.connectors.kind] }}</td>
							<td>{{ list.connectors.quantity }}×</td>
							<td>{{ list.connectors.width }} × {{ list.connectors.height }} {{ unitSymbol }}</td>
							<td><PartPreview :box="project.userBoxes[0]" :kind="list.connectors.kind" :max-size="70" /></td>
						</tr>
					</tbody>
				</table>
			</div>

			<o-button @click="print">Print cut list</o-button>
			<o-button @click="downloadBoxesSVG(project.userBoxes, project.exportSettings)">Download all parts (ZIP)</o-button>
		</template>
	</div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { unitType } from 'makerjs';
import { useProjectStore } from '@/store/project';
import { compartmentLabel, cutList, partNames } from '@/logic/shelf';
import { downloadBoxesSVG } from '@/logic/svg';
import { printElement } from '@/logic/print';
import PartPreview from '@/components/PartPreview.vue';

const project = useProjectStore();
const material = project.material;
const unitSymbol = computed(() => unitType[project.unit]);
const list = computed(() => cutList(project.userBoxes, project.material, project.unit));

const printArea = ref<HTMLElement>();
const print = () => printElement(printArea.value);
</script>

<style lang="scss">
.cut-list {
	overflow-x: auto;

	table {
		margin: 16px auto;
		border-collapse: collapse;
	}

	th,
	td {
		padding: 4px 12px;
		text-align: left;
	}

	thead th {
		border-bottom: 2px solid var(--color-primary-dark);
	}

	.cut-list__first td {
		border-top: 1px solid var(--color-primary-dark);
	}
}
</style>
