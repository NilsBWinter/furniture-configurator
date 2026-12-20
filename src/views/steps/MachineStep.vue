<template>
	<div class="container--molecule">
		<h1>Machine</h1>
		<p class="hint">Which machine cuts the parts? Pick yours from the list, or choose “Other machine” and enter its values.</p>

		<div class="container--atom">
			<div class="container--atom__inner">
				<o-field label="Unit:">
					<o-select v-model="unit">
						<option v-for="(u, name) in unitType" :key="name" :value="name">{{ name }}</option>
					</o-select>
				</o-field>

				<o-field label="Your machine:">
					<o-select v-model="presetId" @update:model-value="choosePreset">
						<option v-for="preset in machinePresets" :key="preset.id" :value="preset.id">{{ preset.name }}</option>
						<option value="custom">Other machine</option>
					</o-select>
				</o-field>

				<o-field label="Machine type:">
					<o-select :model-value="machine.name" @update:model-value="project.setMachineType">
						<option v-for="m in machines" :key="m.name" :value="m.name">{{ machineLabels[m.name] ?? m.name }}</option>
					</o-select>
				</o-field>

				<o-field label="Bed, longer side:">
					<o-input
						type="number"
						step="any"
						v-model.number="machine.processingArea.longSide"
						min="0"
						oninput="validity.valid || (value = '')"
					/>
					<div class="afterSelectText">{{ unitType[unit] }}</div>
				</o-field>
				<o-field label="Bed, shorter side:">
					<o-input
						type="number"
						step="any"
						v-model.number="machine.processingArea.shortSide"
						min="0"
						oninput="validity.valid || (value = '')"
					/>
					<div class="afterSelectText">{{ unitType[unit] }}</div>
				</o-field>
				<HelpTip title="What is the bed size?">
					The bed is the area the machine can cut. Every part must fit on it, so it limits how big the compartments can be. Find it in the
					machine's manual or ask at your FabLab, or measure the largest sheet that fits.
				</HelpTip>

				<template v-if="machine.dogboneRadius !== undefined">
					<o-field label="Dogbone radius:">
						<o-input type="number" step="any" v-model.number="machine.dogboneRadius" min="0" />
						<div class="afterSelectText">{{ unitType[unit] }}</div>
					</o-field>
					<HelpTip title="What is the dogbone radius?">
						A milling bit is round, so it cannot cut sharp inside corners and square tabs would not go into their slots. Small round
						cut-outs, called dogbones, fix that. Enter the radius of your bit: half its diameter (a 6 mm bit has a radius of 3 mm). Your
						CAM software then follows the lines with the bit's centre offset to the outside.
					</HelpTip>
				</template>
				<template v-else>
					<o-field label="Kerf:">
						<o-input
							type="number"
							step="any"
							v-model.number="machine.kerf"
							min="0"
							placeholder="0"
							oninput="validity.valid || (value = '')"
						/>
						<div class="afterSelectText">{{ unitType[unit] }}</div>
					</o-field>
					<HelpTip title="What is kerf?">
						The laser burns away a thin line of material, the kerf, usually 0.1 to 0.3 mm wide. The parts are made that much bigger, so
						they come out at the right size and the joints are tight. If you do not know it, keep the suggested value and cut the test
						piece in the next step.
					</HelpTip>
				</template>

				<o-field label="Part labels:">
					<o-checkbox v-model="project.options.engraveLabels" variant="warning">Engrave part names onto the parts</o-checkbox>
				</o-field>
				<HelpTip title="How are the labels made?">
					The names (e.g. <em>C3 SIDE</em>) are drawn in <span class="engrave-color">red</span>, the cuts in black. Set your machine to
					engrave or score red lines (laser: low power, high speed; CNC: a V-bit, or leave the red lines out). Upright text shows which way
					is up, or on the top/bottom panels where the front is.
				</HelpTip>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { storeToRefs } from 'pinia';
import { unitType } from 'makerjs';
import { machineTypes, machines } from '@/logic/calculator';
import { machinePresets, matchingMachinePreset } from '@/logic/presets';
import { useProjectStore } from '@/store/project';
import HelpTip from '@/components/HelpTip.vue';

const project = useProjectStore();
const { machine, unit } = storeToRefs(project);

const machineLabels: Record<string, string> = {
	[machines[machineTypes.LASERCUTTER].name]: 'Laser cutter',
	[machines[machineTypes.CNC].name]: 'CNC router (mill)',
};

const presetId = ref(matchingMachinePreset(machine.value, unit.value)?.id ?? 'custom');

function choosePreset(id: string): void {
	const preset = machinePresets.find((p) => p.id === id);
	if (preset) project.applyMachinePreset(preset);
}
</script>
