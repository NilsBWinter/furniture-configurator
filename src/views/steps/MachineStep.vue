<template>
	<div class="container--molecule">
		<h1>{{ $t('steps.machine') }}</h1>
		<p class="hint">{{ $t('machine.intro') }}</p>

		<div class="container--atom">
			<div class="container--atom__inner">
				<o-field :label="$t('machine.unit')">
					<o-select v-model="unit">
						<option v-for="(symbol, name) in unitSymbols" :key="name" :value="name">{{ $t(`units.${name}`) }} ({{ symbol }})</option>
					</o-select>
				</o-field>

				<o-field :label="$t('machine.yours')">
					<o-select v-model="presetId" @update:model-value="choosePreset">
						<optgroup :label="$t('machine.sizes')">
							<option v-for="preset in sizePresets" :key="preset.id" :value="preset.id">{{ $t(`presets.${preset.id}`) }}</option>
						</optgroup>
						<optgroup :label="$t('machine.models')">
							<option v-for="preset in modelPresets" :key="preset.id" :value="preset.id">{{ $t(`presets.${preset.id}`) }}</option>
						</optgroup>
						<option value="custom">{{ $t('machine.other') }}</option>
					</o-select>
				</o-field>
				<p v-if="currentPreset?.group === 'model'" class="hint">{{ $t(`machine.notes.${currentPreset.id}`) }}</p>

				<o-field :label="$t('machine.type')">
					<o-select :model-value="machine.name" @update:model-value="project.setMachineType">
						<option v-for="m in machines" :key="m.name" :value="m.name">{{ machineLabel(m.name) }}</option>
					</o-select>
				</o-field>

				<o-field :label="$t('machine.bedLong')">
					<LengthInput v-model="machine.processingArea.longSide" :unit="unit" :min="0" />
				</o-field>
				<o-field :label="$t('machine.bedShort')">
					<LengthInput v-model="machine.processingArea.shortSide" :unit="unit" :min="0" />
				</o-field>
				<HelpTip :title="$t('machine.bedHelpTitle')">{{ $t('machine.bedHelp') }}</HelpTip>

				<template v-if="machine.dogboneRadius !== undefined">
					<o-field :label="$t('machine.dogbone')">
						<LengthInput v-model="machine.dogboneRadius" :unit="unit" :min="0" />
					</o-field>
					<HelpTip :title="$t('machine.dogboneHelpTitle')">{{ $t('machine.dogboneHelp') }}</HelpTip>
				</template>
				<template v-else>
					<o-field :label="$t('machine.kerf')">
						<LengthInput v-model="machine.kerf" :unit="unit" placeholder="0" :min="0" />
					</o-field>
					<HelpTip :title="$t('machine.kerfHelpTitle')">{{ $t('machine.kerfHelp') }}</HelpTip>
				</template>

				<o-field :label="$t('machine.labels')">
					<o-checkbox v-model="project.options.engraveLabels" variant="warning">{{ $t('machine.engrave') }}</o-checkbox>
				</o-field>
				<HelpTip :title="$t('machine.labelsHelpTitle')">{{ $t('machine.labelsHelp') }}</HelpTip>

				<o-field :label="$t('machine.notches')">
					<o-checkbox v-model="project.options.spareNotches" variant="warning">{{ $t('machine.spareNotches') }}</o-checkbox>
				</o-field>
				<HelpTip :title="$t('machine.notchesHelpTitle')">{{ $t('machine.notchesHelp') }}</HelpTip>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { machineTypes, machines } from '@/logic/calculator';
import { useI18n } from 'vue-i18n';
import { unitSymbols } from '@/logic/units';
import { machinePresets, matchingMachinePreset } from '@/logic/presets';
import { useProjectStore } from '@/store/project';
import HelpTip from '@/components/HelpTip.vue';
import LengthInput from '@/components/LengthInput.vue';

const project = useProjectStore();
const { machine, unit } = storeToRefs(project);

const { t } = useI18n();
const machineLabel = (name: string) => (name === machines[machineTypes.CNC].name ? t('machine.cnc') : t('machine.laser'));

const sizePresets = machinePresets.filter((p) => p.group === 'size');
const modelPresets = machinePresets.filter((p) => p.group === 'model');
/** The preset the machine settings match now, also after they were edited or loaded */
const currentPreset = computed(() => matchingMachinePreset(machine.value, 'Millimeter'));
const presetId = ref(currentPreset.value?.id ?? 'custom');

function choosePreset(id: string): void {
	const preset = machinePresets.find((p) => p.id === id);
	if (preset) project.applyMachinePreset(preset);
}
</script>
