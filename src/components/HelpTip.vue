<template>
	<details class="help-tip">
		<summary>{{ title }}</summary>
		<div class="help-tip__body"><slot /></div>
	</details>
</template>

<script setup lang="ts">
defineProps<{ title: string }>();
</script>

<style lang="scss">
.help-tip {
	max-width: 540px;
	margin: 4px auto 12px;
	text-align: left;
	font-size: 0.9em;

	summary {
		cursor: pointer;
		color: var(--color-primary);
		font-weight: bold;

		&::marker {
			content: '? ';
		}
	}

	&[open] summary::marker {
		content: '× ';
	}

	&__body {
		padding: 4px 0 0 16px;
	}
}
</style>
