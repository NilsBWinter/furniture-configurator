<template>
	<div class="calculator">
		<h1>{{ $t('app.title') }}</h1>
		<ProjectBar />

		<nav class="stepper" :aria-label="$t('steps.label')">
			<ol>
				<li v-for="(s, index) in steps" :key="s">
					<button
						type="button"
						:class="{ 'stepper__step--current': s === project.step, 'stepper__step--done': !missing[s] }"
						:aria-current="s === project.step ? 'step' : undefined"
						@click="project.step = s"
					>
						<span class="stepper__number">{{ missing[s] ? index + 1 : '✓' }}</span>
						{{ stepTitle(s) }}
					</button>
				</li>
			</ol>
		</nav>

		<component :is="stepComponents[project.step]" />

		<div class="stepper__nav">
			<o-button v-if="previous" @click="project.step = previous">← {{ stepTitle(previous) }}</o-button>
			<span v-if="missing[project.step]" class="stepper__missing">{{ missing[project.step] }}</span>
			<o-button v-if="next" :disabled="!!missing[project.step]" @click="project.step = next">{{ stepTitle(next) }} →</o-button>
		</div>
	</div>
</template>

<script setup lang="ts">
import { type Component, computed, watch } from 'vue';
import { type Step, missingFor, stepTitle, steps } from '@/logic/steps';
import { useProjectStore } from '@/store/project';
import ProjectBar from './ProjectBar.vue';
import MachineStep from './steps/MachineStep.vue';
import MaterialStep from './steps/MaterialStep.vue';
import ShelfStep from './steps/ShelfStep.vue';
import BoxSystem from './BoxSystem.vue';
import CutList from './CutList.vue';
import BuildGuide from './BuildGuide.vue';

const stepComponents: Record<Step, Component> = {
	machine: MachineStep,
	material: MaterialStep,
	shelf: ShelfStep,
	layout: BoxSystem,
	cut: CutList,
	build: BuildGuide,
};

const project = useProjectStore();
const missing = computed(() => Object.fromEntries(steps.map((s) => [s, missingFor(s, project)])) as Record<Step, string | undefined>);
const index = computed(() => steps.indexOf(project.step));
const previous = computed(() => steps[index.value - 1]);
const next = computed(() => steps[index.value + 1]);

watch(
	() => project.step,
	() => window.scrollTo({ top: 0 }),
);
</script>

<style lang="scss">
.calculator {
	max-width: 1080px;
	margin-left: auto;
	margin-right: auto;

	.container--atom {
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

.stepper {
	margin: 16px;

	ol {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
		list-style: none;
		margin: 0;
		padding: 0;
	}

	button {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 6px 14px 6px 6px;
		border: 1px solid var(--color-primary-dark);
		border-radius: 20px;
		background: #fff;
		color: var(--color-primary-dark);
		font: inherit;
		cursor: pointer;
	}

	&__number {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: var(--color-background);
		font-weight: bold;
	}

	&__step--done &__number {
		background: #4c8c4a;
		color: #fff;
	}

	&__step--current {
		background: var(--color-primary-light) !important;
		font-weight: bold;
	}

	&__nav {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		margin: 16px;

		> :last-child {
			margin-left: auto;
		}
	}

	&__missing {
		color: #c00;
	}
}

@media print {
	.stepper,
	.stepper__nav,
	.project-bar {
		display: none !important;
	}
}
</style>
