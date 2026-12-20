<template>
	<div class="container--molecule">
		<h1>Basic Settings</h1>

		<!-- Button to fill in Testdata -->
		<o-button @click="fillTestData">Fill with Example Data</o-button>

		<div class="container--atom">
			<div class="container--atom__inner">
				<h2>Choose which unit should be used</h2>

				<o-field label="Unit:">
					<o-select v-model="unitRef">
						<option v-for="(u, index) in unitType" :key="index" :value="index">
							{{ index }}
						</option>
					</o-select>
				</o-field>
			</div>
		</div>

		<div class="container--atom">
			<div class="container--atom__inner">
				<h2>Choose your Machine</h2>

				<o-field label="Machinetype:">
					<o-select v-model="machineRef">
						<option v-for="(m, index) in machines" :key="index" :value="m">
							{{ m.name }}
						</option>
					</o-select>
				</o-field>

				<o-field v-if="machineRef.dogboneRadius" :label="`Dogbone radius:`">
					<o-input icon="diameter" type="number" step="any" v-model.number="machineRef.dogboneRadius" />
					<div class="afterSelectText">
						{{ unitType[unitRef] }}
					</div>
				</o-field>

				<o-field v-if="!machineRef.dogboneRadius" :label="`Kerf:`">
					<o-input type="number" step="any" v-model.number="machineRef.kerf" min="0" oninput="validity.valid || (value = '')" />
					<div class="afterSelectText">
						{{ unitType[unitRef] }}
					</div>
				</o-field>

				<o-field label="Part labels:">
					<o-checkbox v-model="options.engraveLabels" variant="warning">Engrave part names onto the parts</o-checkbox>
				</o-field>
				<p class="hint">
					The names (e.g. <em>C3 SIDE</em>) are drawn in <span class="engrave-color">red</span>, the cuts in black. Set your machine to
					engrave or score red lines (laser: low power; CNC: V-bit or leave them out). Upright text shows which way is up, or on the
					top/bottom panels where the front is.
				</p>

				<h2>Enter the specifications of your Processing</h2>

				<o-field :label="`Longer Side:`" variant="#222">
					<o-input
						type="number"
						step="any"
						v-model.number="machineRef.processingArea.longSide"
						min="0"
						oninput="validity.valid || (value = '')"
					/>
					<div class="afterSelectText">
						{{ unitType[unitRef] }}
					</div>
				</o-field>

				<o-field :label="`Shorter Side:`">
					<o-input
						type="number"
						step="any"
						v-model.number="machineRef.processingArea.shortSide"
						min="0"
						oninput="validity.valid || (value = '')"
					/>
					<div class="afterSelectText">
						{{ unitType[unitRef] }}
					</div>
				</o-field>

				<o-field :label="`Material Thickness:`">
					<o-input type="number" step="any" v-model.number="materialRef.thickness" min="0" oninput="validity.valid || (value = '')" />
					<div class="afterSelectText">
						{{ unitType[unitRef] }}
					</div>
				</o-field>
			</div>
		</div>

		<div class="container--atom">
			<div class="container--atom__inner">
				<h2>Test the fit before cutting the shelf</h2>
				<p class="hint">
					Every material and machine is a bit different. Cut this small test piece first: a strip with slots and a loose tab. Push the tab
					into the slots. It should go in by hand or with light taps and hold firmly. Enter the number under the slot that fits best as the
					joint play. If no slot fits, change the kerf and cut the test piece again.
				</p>
				<o-button :disabled="!materialRef.thickness" @click="downloadTestPiece">Download test piece (SVG)</o-button>

				<o-field :label="`Joint play:`">
					<o-input type="number" step="any" v-model.number="machineRef.jointPlay" placeholder="0" />
					<div class="afterSelectText">
						{{ unitType[unitRef] }}
					</div>
				</o-field>
				<p class="hint">More makes the joints looser, less (or negative) makes them tighter. It only changes the slots, not the parts.</p>
			</div>
		</div>

		<!-- <div> Future Code
            <h2>Select the type of your shelf</h2>

            <div>

                <input type="radio" id="box-system" name="box-system" value="box-system" checked>
                <label for="box-system">Box-System</label>
            </div>
        </div> -->

		<!-- <div>
            <h2>your Settings</h2>
            <p> Processing Area: {{ processingArea.longSide}}mm * {{ processingArea.shortSide}}mm</p>
            <p> Material: {{material.type}} , {{material.thickness}}</p>
            <p> Kerf: {{kerf}}mm</p>
        </div> -->
	</div>
</template>

<script lang="ts">
import { storeToRefs } from 'pinia';

import { machines } from '@/logic/calculator';
import { useProjectStore } from '@/store/project';
import { testPieceModel } from '@/logic/testPiece';
import { modelToSVG, saveFile } from '@/logic/svg';

import { unitType } from 'makerjs';

import { mdiDiameter, mdiDiameterOutline, mdiMagnify } from '@mdi/js';
import { registerIcons } from '@/Icons';

registerIcons({
	mdiDiameter,
	mdiDiameterOutline,
	mdiMagnify,
});

const testProcessingArea = {
	longSide: 3000,
	shortSide: 2000,
};

const testMaterial = {
	thickness: 20,
	type: 'wood',
};

export default {
	name: 'BasicSettings',

	setup() {
		const project = useProjectStore();
		const { machine: machineRef, unit: unitRef } = storeToRefs(project);
		const materialRef = project.material;
		const options = project.options;

		// Fills in Testdata to show User possible Inputs
		function fillTestData(): void {
			machineRef.value.processingArea = { ...testProcessingArea };
			machineRef.value.kerf = 0.2;
			materialRef.type = testMaterial.type;
			materialRef.thickness = testMaterial.thickness;
		}

		function downloadTestPiece(): void {
			const svg = modelToSVG(testPieceModel(materialRef, machineRef.value, unitRef.value), unitRef.value);
			saveFile(svg, 'image/svg+xml', 'test piece.svg');
		}

		return {
			materialRef,
			unitType,
			machineRef,
			machines,
			unitRef,
			options,

			//Functions
			fillTestData,
			downloadTestPiece,
		};
	},
};
</script>

<style></style>
