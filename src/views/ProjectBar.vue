<template>
	<div class="container--molecule project-bar">
		<o-button @click="newProject">{{ t('project.new') }}</o-button>
		<o-button @click="saveProject">{{ t('project.save') }}</o-button>
		<o-button @click="fileInput?.click()">{{ t('project.open') }}</o-button>
		<o-button @click="loadExample">{{ t('project.example') }}</o-button>
		<o-button @click="loadTestShelf">{{ t('project.testShelf') }}</o-button>
		<label class="project-bar__language">
			{{ t('app.language') }}:
			<select :value="locale" @change="setLocale(($event.target as HTMLSelectElement).value as Locale)">
				<option v-for="(name, code) in locales" :key="code" :value="code">{{ name }}</option>
			</select>
		</label>
		<input ref="fileInput" type="file" accept=".json,application/json" hidden @change="openProject" />
		<p class="hint">{{ t('project.autosave') }}</p>
		<p v-if="message" :class="['project-bar__message', { 'project-bar__message--error': isError }]">
			{{ message.key ? t(message.key, message.params ?? {}) : message.text }}
		</p>
	</div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useProjectStore } from '@/store/project';
import { parseProject, projectFileName } from '@/logic/projectFile';
import { saveFile } from '@/logic/svg';
import { exampleProject, testShelfProject } from '@/logic/example';
import { useI18n } from 'vue-i18n';
import { type Locale, locales, setLocale } from '@/i18n';

const { t, locale } = useI18n();

const project = useProjectStore();
const fileInput = ref<HTMLInputElement>();
/** Message shown below the buttons: a text key (translated when shown) or a text */
const message = ref<{ key?: string; params?: Record<string, unknown>; text?: string }>();
const isError = ref(false);

function show(key: string, params: Record<string, unknown> = {}): void {
	message.value = { key, params };
	isError.value = false;
}

function showError(text: string): void {
	message.value = { text };
	isError.value = true;
}

const confirmReplace = (question: string) => project.userBoxes.length === 0 || window.confirm(`${question} ${t('project.keepHint')}`);

function newProject(): void {
	if (!confirmReplace(t('project.confirmNew'))) return;
	project.reset();
	project.step = 'machine';
	show('project.started');
}

function loadExample(): void {
	if (!confirmReplace(t('project.confirmExample'))) return;
	project.load(exampleProject());
	project.step = 'layout';
	show('project.exampleLoaded');
}

function loadTestShelf(): void {
	if (!confirmReplace(t('project.confirmTestShelf'))) return;
	project.load(testShelfProject());
	project.step = 'layout';
	show('project.testShelfLoaded');
}

function saveProject(): void {
	saveFile(JSON.stringify(project.toData(), null, '\t'), 'application/json', projectFileName(project.shelf));
	show('project.saved');
}

async function openProject(event: Event): Promise<void> {
	const input = event.target as HTMLInputElement;
	const file = input.files?.[0];
	input.value = '';
	if (!file) return;
	try {
		project.load(parseProject(await file.text()));
		show('project.opened', { name: file.name });
	} catch (error) {
		showError(error instanceof Error ? error.message : String(error));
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

	&__language {
		margin-left: 16px;
		white-space: nowrap;

		select {
			margin-left: 4px;
			font: inherit;
		}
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
