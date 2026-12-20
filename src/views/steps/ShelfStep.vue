<template>
	<div class="container--molecule">
		<h1>{{ $t('steps.shelf') }}</h1>
		<p class="hint">{{ $t('shelf.intro') }}</p>

		<div class="container--atom">
			<div class="container--atom__inner">
				<o-field :label="$t('shelf.height')">
					<LengthInput v-model="shelf.height" :unit="unit" :min="0" />
				</o-field>
				<o-field :label="$t('shelf.width')">
					<LengthInput v-model="shelf.width" :unit="unit" :min="0" />
				</o-field>
				<o-field :label="$t('shelf.depth')">
					<LengthInput v-model="shelf.depth" :unit="unit" :min="0" />
				</o-field>
				<HelpTip :title="$t('shelf.sizeHelpTitle')">{{ $t('shelf.sizeHelp') }}</HelpTip>
			</div>
		</div>

		<div class="container--atom">
			<div class="container--atom__inner">
				<h2>{{ $t('shelf.basic') }}</h2>
				<o-field class="basicBoxSelect" :label="$t('shelf.basicHeight')">
					<o-select v-model="basicBox.height">
						<option v-for="(height, index) in basicBox.possibleBoxDimensions.heights" :key="index" :value="height">
							{{ formatLength(height, unit, false) }}
						</option>
					</o-select>
					<div class="afterSelectText">{{ unitSymbols[unit] }}</div>
				</o-field>
				<o-field class="basicBoxSelect" :label="$t('shelf.basicWidth')">
					<o-select v-model="basicBox.width">
						<option v-for="(width, index) in basicBox.possibleBoxDimensions.widths" :key="index" :value="width">
							{{ formatLength(width, unit, false) }}
						</option>
					</o-select>
					<div class="afterSelectText">{{ unitSymbols[unit] }}</div>
				</o-field>
				<o-field :label="$t('shelf.basicDepth')">
					<div class="afterSelectText">{{ formatLength(shelf.depth, unit) }}</div>
				</o-field>
				<HelpTip :title="$t('shelf.basicHelpTitle')">{{ $t('shelf.basicHelp') }}</HelpTip>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { formatLength, unitSymbols } from '@/logic/units';
import { useProjectStore } from '@/store/project';
import HelpTip from '@/components/HelpTip.vue';
import LengthInput from '@/components/LengthInput.vue';

const project = useProjectStore();
const { unit } = storeToRefs(project);
const { shelf, basicBox } = project;
</script>
