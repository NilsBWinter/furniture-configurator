<template>
	<div class="container--molecule project-bar">
		<o-button @click="newProject">New project</o-button>
		<o-button @click="saveProject">Save project file</o-button>
		<o-button @click="fileInput?.click()">Open project file</o-button>
		<input ref="fileInput" type="file" accept=".json,application/json" hidden @change="openProject" />
		<p class="hint">
			Your project is saved in this browser automatically. Save a project file to keep it safe, to continue on another computer or to share it.
		</p>
		<p v-if="message" :class="['project-bar__message', { 'project-bar__message--error': isError }]">{{ message }}</p>
	</div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useProjectStore } from '@/store/project';
import { parseProject, projectFileName } from '@/logic/projectFile';
import { saveFile } from '@/logic/svg';

const project = useProjectStore();
const fileInput = ref<HTMLInputElement>();
const message = ref('');
const isError = ref(false);

function show(text: string, error = false): void {
	message.value = text;
	isError.value = error;
}

function newProject(): void {
	if (project.userBoxes.length > 0 && !window.confirm('Start a new project? Save a project file first if you want to keep the current one.'))
		return;
	project.reset();
	show('Started a new project.');
}

function saveProject(): void {
	saveFile(JSON.stringify(project.toData(), null, '\t'), 'application/json', projectFileName(project.shelf));
	show('Project file saved to your downloads.');
}

async function openProject(event: Event): Promise<void> {
	const input = event.target as HTMLInputElement;
	const file = input.files?.[0];
	input.value = '';
	if (!file) return;
	try {
		project.load(parseProject(await file.text()));
		show(`Opened ${file.name}.`);
	} catch (error) {
		show(error instanceof Error ? error.message : String(error), true);
	}
}
</script>

<style lang="scss">
.project-bar {
	text-align: center;

	.hint {
		margin-top: 8px;
		margin-bottom: 0;
		max-width: none;
		text-align: center;
	}

	&__message {
		margin: 8px 0 0;
		font-weight: bold;

		&--error {
			color: #c00;
		}
	}
}
</style>
