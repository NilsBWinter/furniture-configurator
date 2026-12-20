<template>
	<o-input
		type="number"
		step="any"
		:model-value="shown"
		:min="min === undefined ? undefined : roundLength(min, unit)"
		:placeholder="placeholder"
		:aria-label="ariaLabel"
		@update:model-value="update"
	/>
	<div class="afterSelectText">{{ unitSymbols[unit] }}</div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { type Unit } from '@/logic/calculator';
import { fromUnit, roundLength, unitSymbols } from '@/logic/units';

/**
 * Number input for a length. The value (v-model) is in millimeters;
 * it is shown and entered in the unit the user chose.
 */
const props = defineProps<{
	modelValue: number | undefined;
	unit: Unit;
	min?: number;
	placeholder?: string;
	ariaLabel?: string;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: number | undefined] }>();

const shown = computed(() => (props.modelValue === undefined || props.modelValue === null ? '' : roundLength(props.modelValue, props.unit, 2)));

function update(value: unknown): void {
	const number = typeof value === 'number' ? value : value === '' || value === null ? NaN : Number(value);
	if (!Number.isFinite(number) || (props.min !== undefined && number < roundLength(props.min, props.unit))) {
		emit('update:modelValue', undefined);
		return;
	}
	emit('update:modelValue', fromUnit(number, props.unit));
}
</script>
