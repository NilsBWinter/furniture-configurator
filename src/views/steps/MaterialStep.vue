<template>
	<div class="container--molecule">
		<h1>Material</h1>
		<p class="hint">What do you cut the shelf from? The material's thickness decides how wide the slots are.</p>

		<div class="container--atom">
			<div class="container--atom__inner">
				<o-field label="Your material:">
					<o-select v-model="presetId" @update:model-value="choosePreset">
						<option v-for="preset in presets" :key="preset.id" :value="preset.id">{{ preset.name }}</option>
						<option value="custom">Other material</option>
					</o-select>
				</o-field>

				<o-field label="Measured thickness:">
					<o-input type="number" step="any" v-model.number="material.thickness" min="0" oninput="validity.valid || (value = '')" />
					<div class="afterSelectText">{{ unitType[unit] }}</div>
				</o-field>
				<p class="hint">
					Sheets are rarely as thick as sold: 6 mm plywood is often between 5.6 and 6.2 mm. Measure your sheet with a caliper in a few
					places and enter the average.
				</p>
			</div>
		</div>

		<div class="container--atom">
			<div class="container--atom__inner">
				<h2>Test the fit before cutting the shelf</h2>
				<p class="hint">
					Every material and machine is a bit different. Cut this small test piece first: a strip with slots and a loose tab. Push the tab
					into the slots. It should go in by hand or with light taps and hold firmly. Enter the number under the slot that fits best as the
					joint play. If no slot fits, change the kerf in the machine step and cut the test piece again.
				</p>
				<o-button :disabled="!material.thickness" @click="downloadTestPiece">Download test piece (SVG)</o-button>

				<o-field label="Joint play:">
					<o-input type="number" step="any" v-model.number="machine.jointPlay" placeholder="0" />
					<div class="afterSelectText">{{ unitType[unit] }}</div>
				</o-field>
				<p class="hint">More makes the joints looser, less (or negative) makes them tighter. It only changes the slots, not the parts.</p>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { unitType } from 'makerjs';
import { machineTypeOf, matchingMaterialPreset, materialPresetsFor } from '@/logic/presets';
import { testPieceModel } from '@/logic/testPiece';
import { modelToSVG, saveFile } from '@/logic/svg';
import { useProjectStore } from '@/store/project';

const project = useProjectStore();
const { machine, unit } = storeToRefs(project);
const material = project.material;

const presets = computed(() => materialPresetsFor(machineTypeOf(machine.value)));
const presetId = ref(matchingMaterialPreset(material, unit.value)?.id ?? 'custom');

function choosePreset(id: string): void {
	const preset = presets.value.find((p) => p.id === id);
	if (preset) project.applyMaterialPreset(preset);
}

function downloadTestPiece(): void {
	const svg = modelToSVG(testPieceModel(material, machine.value, unit.value), unit.value);
	saveFile(svg, 'image/svg+xml', 'test piece.svg');
}
</script>
