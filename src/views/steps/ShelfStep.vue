<template>
	<div class="container--molecule">
		<h1>Shelf</h1>
		<p class="hint">How big should the whole shelf be? Then choose the size of the smallest compartment.</p>

		<div class="container--atom">
			<div class="container--atom__inner">
				<o-field label="Shelf height:">
					<o-input type="number" step="any" v-model.number="shelf.height" min="0" oninput="validity.valid || (value = '')" />
					<div class="afterSelectText">{{ unitType[unit] }}</div>
				</o-field>
				<o-field label="Shelf width:">
					<o-input type="number" step="any" v-model.number="shelf.width" min="0" oninput="validity.valid || (value = '')" />
					<div class="afterSelectText">{{ unitType[unit] }}</div>
				</o-field>
				<o-field label="Shelf depth:">
					<o-input
						type="number"
						step="any"
						v-model.number="shelf.depth"
						useHtml5Validation
						:max="machine.processingArea.longSide"
						min="0"
						oninput="validity.valid || (value = '')"
					/>
					<div class="afterSelectText">{{ unitType[unit] }}</div>
				</o-field>
				<HelpTip title="How big can the shelf be?">
					The shelf is built from compartments, so it can be much bigger than your machine. Only every single part has to fit on the machine
					bed: the side panels are as deep as the shelf, the top and bottom panels as wide as a compartment.
				</HelpTip>
			</div>
		</div>

		<div class="container--atom">
			<div class="container--atom__inner">
				<h2>Basic compartment</h2>
				<o-field class="basicBoxSelect" label="Height:">
					<o-select v-model="basicBox.height">
						<option v-for="(height, index) in basicBox.possibleBoxDimensions.heights" :key="index" :value="height">{{ height }}</option>
					</o-select>
					<div class="afterSelectText">{{ unitType[unit] }}</div>
				</o-field>
				<o-field class="basicBoxSelect" label="Width:">
					<o-select v-model="basicBox.width">
						<option v-for="(width, index) in basicBox.possibleBoxDimensions.widths" :key="index" :value="width">{{ width }}</option>
					</o-select>
					<div class="afterSelectText">{{ unitType[unit] }}</div>
				</o-field>
				<o-field label="Depth:">
					<div class="afterSelectText">{{ shelf.depth }} {{ unitType[unit] }}</div>
				</o-field>
				<HelpTip title="What is the basic compartment?">
					It is the smallest compartment and one cell of the layout grid. All other compartments are 1 to 5 times as high and as wide, so
					they always line up. The sizes offered divide the shelf evenly and fit on your machine.
				</HelpTip>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { unitType } from 'makerjs';
import { useProjectStore } from '@/store/project';
import HelpTip from '@/components/HelpTip.vue';

const project = useProjectStore();
const { machine, unit } = storeToRefs(project);
const { shelf, basicBox } = project;
</script>
