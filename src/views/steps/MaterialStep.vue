<template>
	<div class="container--molecule">
		<h1>{{ $t('steps.material') }}</h1>
		<p class="hint">{{ $t('material.intro') }}</p>

		<div class="container--atom">
			<div class="container--atom__inner">
				<o-field :label="$t('material.yours')">
					<o-select v-model="presetId" @update:model-value="choosePreset">
						<option v-for="preset in presets" :key="preset.id" :value="preset.id">{{ $t(`presets.${preset.id}`) }}</option>
						<option value="custom">{{ $t('material.other') }}</option>
					</o-select>
				</o-field>
				<p v-if="unsuitable" class="hint material-warning">
					{{ $t('material.unsuitable', { machine: machinePreset!.name }) }}
				</p>

				<o-field :label="$t('material.thickness')">
					<LengthInput v-model="material.thickness" :unit="unit" :min="0" />
				</o-field>
				<p class="hint">{{ $t('material.caliper') }}</p>
			</div>
		</div>

		<div class="container--atom">
			<div class="container--atom__inner">
				<h2>{{ $t('material.testTitle') }}</h2>
				<p class="hint">{{ $t('material.testText') }}</p>
				<o-button :disabled="!material.thickness" @click="downloadTestPiece">{{ $t('material.testDownload') }}</o-button>

				<o-field :label="$t('material.jointPlay')">
					<LengthInput v-model="machine.jointPlay" :unit="unit" placeholder="0" />
				</o-field>
				<p class="hint">{{ $t('material.jointPlayHint') }}</p>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { machineTypeOf, matchingMachinePreset, matchingMaterialPreset, materialPresetsFor } from '@/logic/presets';
import { testPieceModel } from '@/logic/testPiece';
import { modelToSVG, saveFile } from '@/logic/svg';
import { useProjectStore } from '@/store/project';
import { useI18n } from 'vue-i18n';
import LengthInput from '@/components/LengthInput.vue';

const project = useProjectStore();
const { t } = useI18n();
const { machine, unit } = storeToRefs(project);
const material = project.material;

/** A machine model limits the materials to those it cuts well */
const machinePreset = computed(() => matchingMachinePreset(machine.value, 'Millimeter'));
const presets = computed(() => materialPresetsFor(machineTypeOf(machine.value), machinePreset.value));
const initial = matchingMaterialPreset(material, 'Millimeter');
const presetId = ref(initial && presets.value.includes(initial) ? initial.id : 'custom');
/** The material is of a kind the machine model does not cut well (e.g. acrylic on a diode laser) */
const unsuitable = computed(() => !!machinePreset.value?.materials && !!material.type && !presets.value.some((p) => p.type === material.type));

function choosePreset(id: string): void {
	const preset = presets.value.find((p) => p.id === id);
	if (preset) project.applyMaterialPreset(preset);
}

function downloadTestPiece(): void {
	const svg = modelToSVG(testPieceModel(material, machine.value, 'Millimeter', unit.value), 'Millimeter', {}, unit.value);
	saveFile(svg, 'image/svg+xml', `${t('material.testFile')}.svg`);
}
</script>

<style lang="scss">
.material-warning {
	color: #c00;
	font-weight: bold;
}
</style>
