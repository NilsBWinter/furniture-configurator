<template>
	<div class="calculator">
		<h1>Shelf-Configurator</h1>

		<ProjectBar />
		<BasicSettings />
		<BoxSystem />
		<CutList />
		<BuildGuide />
	</div>
</template>

<script lang="ts">
import BasicSettings from './BasicSettings.vue';
import BoxSystem from './BoxSystem.vue';
import BuildGuide from './BuildGuide.vue';
import ProjectBar from './ProjectBar.vue';
import CutList from './CutList.vue';

export default {
	components: {
		ProjectBar,
		BasicSettings,
		BoxSystem,
		CutList,
		BuildGuide,
	},
};
</script>

<style lang="scss">
.calculator {
	max-width: 1080px;

	margin-left: auto;
	margin-right: auto;

	// background-color: var(--color-background);

	.container--atom {
		// justify-content: center;
		text-align: -webkit-center;
		text-align: -moz-center;

		border: solid 1px;
		border-radius: 4px;

		margin: 16px;

		&__inner {
			margin-left: auto;
			margin-right: auto;

			padding-bottom: 16px;

			max-width: 720px;
			width: 100%;
		}
	}

	.container--molecule {
		background-color: var(--color-background);

		border-radius: 4px;

		margin: 16px;
		padding: 16px;
	}

	.afterSelectText {
		padding-left: 16px;
	}
}
</style>
