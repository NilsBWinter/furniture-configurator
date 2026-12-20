import makerjs, { type IModel, type IModelMap, type IPathLine, type IPathMap, unitType } from 'makerjs';
import { type Box, type Material, Connector, type Machine, type Unit, effectiveKerf, usesDogbones } from './calculator';
import { compensateKerf } from './kerf';

/**
 * Enum for the different Coordinate Components of a Box
 */
export enum Components {
	leftSide = 'leftSide',
	rightSide = 'rightSide',
	connector = 'connector',
	groundSide = 'groundSide',
	backSide = 'backSide',
}
/**
 * Typedefinition for the Coordinate Components of a Box
 */
export type Coordinates = {
	[key in Components]: IModel;
};

/**
 * Function to create the Coordinates of a box for rendering & export
 *
 * All parts are drawn at their nominal size first. For machines that need it
 * (lasercutter), the outlines are then compensated for the kerf, see compensateKerf().
 *
 * @param box Box for the Coordinates
 * @param material Material of the Box
 * @param machine Machine the parts are cut with
 * @param unit Unit of all dimensions (box, material, machine)
 */
export function boxCoordinates(box: Box, material: Material, machine: Machine, unit: Unit = 'Millimeter'): Coordinates {
	const dogboneRadius = machine.dogboneRadius ? machine.dogboneRadius : 0;

	const boxHeight = box.height;
	const boxWidth = box.width;
	const boxDepth = box.depth;

	// The fixed sizes below are defined in millimeters; convert them to the unit in use
	const mm = makerjs.units.conversionScale(unitType.Millimeter, unitType[unit]);

	const materialThickness = material.thickness ? material.thickness : 0;
	const boxTenonSize = 10 * mm;
	const boxPositiveTenons = 2;
	const boxNegativeTenons = boxPositiveTenons + 1;
	const boxTenonsSum = boxPositiveTenons + boxNegativeTenons;

	const slotOffSetEdgeX = 20 * mm;
	const slotOffSetEdgeY = 10 * mm + boxTenonSize;
	const slotHeight = materialThickness;
	const slotWidth = boxDepth / boxTenonsSum;

	// How the parts sit in a compartment (side panel coordinates: x = depth, y = height):
	// - the top/bottom panels' tabs sit `plateTenonOffset` from the front and back edge
	// - the bottom panel's lower face is `bottomPlateY` above the bottom edge
	// - the top panel sits one material thickness lower than the mirrored position, so
	//   the connector slot above it (2 × thickness tall) stays closed below the top edge
	// - the back panel stands `backInset` in front of the back edge, between both panels
	const plateTenonOffset = Math.min(slotOffSetEdgeX * 2, boxDepth / 10);
	const bottomPlateY = slotOffSetEdgeY;
	const topPlateY = boxHeight - slotOffSetEdgeY - 2 * materialThickness;
	const backInset = slotOffSetEdgeX / 2;
	const backHeight = topPlateY + materialThickness - bottomPlateY;
	const backGap = 10 * mm;

	const connectorTenonWidth = slotWidth;
	const connectorTenonLength = materialThickness * 2;

	// Tabs on the back panel's left/right edges; left out if the back panel is too low for them
	const backTenonWidthRaw = Math.min(backHeight / boxTenonsSum, (backHeight - 2 * (materialThickness + backGap)) / 3);
	const backTenonWidth = backTenonWidthRaw >= materialThickness / 2 ? backTenonWidthRaw : 0;
	const backTenonLength = materialThickness;
	const backTenonOffset = materialThickness + backGap;
	const backCenterTenonWidth = boxWidth / boxTenonsSum;

	/**
	 * function to create the Coordinates of a Side Component of a Box
	 *
	 * @param connector Connector Type of the Box
	 * @param side Side if left or right side should be created
	 */
	function boxSide(connector: Connector, side: 'LEFT' | 'RIGHT'): IModel {
		const bottomLine: IModel = {};
		const topLine: IModel = {};

		for (let i = 0; i < boxTenonsSum; i++) {
			const points1 = [(boxDepth / boxTenonsSum) * i, i % 2 !== 0 ? boxTenonSize : 0];
			const points2 = [(boxDepth / boxTenonsSum) * (i + 1), i % 2 !== 0 ? boxTenonSize : 0];
			if (typeof bottomLine.paths === 'undefined') bottomLine.paths = {};
			bottomLine.paths[i] = new makerjs.paths.Line(points1, points2);
			if (i + 1 < boxTenonsSum) {
				const points3 = [(boxDepth / boxTenonsSum) * (i + 1), (i + 1) % 2 !== 0 ? boxTenonSize : 0];
				bottomLine.paths[`${i}.${i}`] = new makerjs.paths.Line(points2, points3);
			}
		}

		for (let i = 0; i < boxTenonsSum; i++) {
			const points1 = [(boxDepth / boxTenonsSum) * i, boxHeight - (i % 2 !== 0 ? 0 : boxTenonSize)];
			const points2 = [(boxDepth / boxTenonsSum) * (i + 1), boxHeight - (i % 2 !== 0 ? 0 : boxTenonSize)];
			if (typeof topLine.paths === 'undefined') topLine.paths = {};
			topLine.paths[i] = new makerjs.paths.Line(points1, points2);
			if (i + 2 <= boxTenonsSum) {
				const points3 = [(boxDepth / boxTenonsSum) * (i + 1), boxHeight - ((i + 1) % 2 !== 0 ? 0 : boxTenonSize)];
				topLine.paths[`${i}.${i}`] = new makerjs.paths.Line(points2, points3);
			}
		}

		// if machine is from type CNC (future: if a machine needs dogbones)
		if (usesDogbones(machine)) {
			const bottomLineDogbone: IModel = {};
			const topLineDogbone: IModel = {};
			for (let i = 0; i < boxTenonsSum - 1; i++) {
				if (typeof bottomLineDogbone.paths === 'undefined') bottomLineDogbone.paths = {};
				if (typeof topLineDogbone.paths === 'undefined') topLineDogbone.paths = {};
				if (typeof bottomLine.paths === 'undefined') throw new Error('No path for bottomLine.paths');
				if (typeof topLine.paths === 'undefined') throw new Error('No path for topLine.paths');

				if (i % 2 === 0) {
					bottomLineDogbone.paths[`dogbone-${i}`] = makerjs.path.dogbone(
						bottomLine.paths[`${i}.${i}`] as IPathLine,
						bottomLine.paths[`${i + 1}`] as IPathLine,
						dogboneRadius,
					);
					topLineDogbone.paths[`dogbone-${i}`] = makerjs.path.dogbone(
						topLine.paths[`${i}`] as IPathLine,
						topLine.paths[`${i}.${i}`] as IPathLine,
						dogboneRadius,
					);
				} else {
					bottomLineDogbone.paths[`dogbone-${i}`] = makerjs.path.dogbone(
						bottomLine.paths[`${i}`] as IPathLine,
						bottomLine.paths[`${i}.${i}`] as IPathLine,
						dogboneRadius,
					);
					topLineDogbone.paths[`dogbone-${i}`] = makerjs.path.dogbone(
						topLine.paths[`${i}.${i}`] as IPathLine,
						topLine.paths[`${i + 1}`] as IPathLine,
						dogboneRadius,
					);
				}
			}

			bottomLine.paths = { ...bottomLine.paths, ...bottomLineDogbone.paths };
			topLine.paths = { ...topLine.paths, ...topLineDogbone.paths };
		}

		const leftLine = new makerjs.paths.Line([0, 0], [0, boxHeight - boxTenonSize]);
		const rightLine = new makerjs.paths.Line([boxDepth, 0], [boxDepth, boxHeight - boxTenonSize]);

		/**
		 * Function to create the Points of the Horizontal Slots of the side Components for the bottom & top Component
		 *
		 * @param side left or right side to create horizontal slots on
		 * @param height height of the slots
		 * @param width width of the slots
		 * @param offSetEdgeY offset to the outer Edge on the Y Axis
		 * @param offSetEdgeX offset to the outer Edge on the X Axis
		 */
		function slotPointsHorizontal(side: 'LEFT' | 'RIGHT', height: number, width: number, offSetEdgeY: number, offSetEdgeX: number): IModel[] {
			let bottomLeft: IModel;
			let bottomRight: IModel;
			let bottomMid: IModel;
			let topLeft: IModel;
			let topRight: IModel;
			let topMid: IModel;

			// if machine is from type CNC (future: if a machine needs dogbones)
			// The connector slots are twice as tall as the panel: the connector is pushed
			// through above the panel and then dropped into the panel's T-shaped notch
			const connectorSlotHeight = height * 2;
			if (usesDogbones(machine)) {
				bottomLeft = new makerjs.models.Dogbone(width, height, dogboneRadius);
				bottomRight = new makerjs.models.Dogbone(width, height, dogboneRadius);
				bottomMid = new makerjs.models.Dogbone(width, connectorSlotHeight, dogboneRadius);
				topLeft = new makerjs.models.Dogbone(width, height, dogboneRadius);
				topRight = new makerjs.models.Dogbone(width, height, dogboneRadius);
				topMid = new makerjs.models.Dogbone(width, connectorSlotHeight, dogboneRadius);
			} else {
				// normal Rectangles e.g for lasercutting
				bottomLeft = new makerjs.models.Rectangle(width, height);
				bottomRight = new makerjs.models.Rectangle(width, height);
				bottomMid = new makerjs.models.Rectangle(width, connectorSlotHeight);
				topLeft = new makerjs.models.Rectangle(width, height);
				topRight = new makerjs.models.Rectangle(width, height);
				topMid = new makerjs.models.Rectangle(width, connectorSlotHeight);
			}

			bottomLeft.origin = [offSetEdgeX, offSetEdgeY];
			bottomRight.origin = [boxDepth - offSetEdgeX - width, offSetEdgeY];
			topLeft.origin = [offSetEdgeX, topPlateY];
			topRight.origin = [boxDepth - offSetEdgeX - width, topPlateY];
			bottomMid.origin = [boxDepth / 2 - width / 2, offSetEdgeY];
			topMid.origin = [boxDepth / 2 - width / 2, topPlateY];

			const models: IModel[] = [
				// new makerjs.models.ConnectTheDots(true, bottomLeft),
				bottomLeft,
				bottomRight,
				topLeft,
				topRight,
			];

			if (connector === side || connector === 'BOTH') {
				models.push(bottomMid);
				models.push(topMid);
			}

			return models;
		}

		/**
		 * Function to create the Points of the Vertical Slots of the side Components for the back Component
		 *
		 * @param side left or right side to create horizontal slots on
		 * @param height height of the slots
		 * @param width width of the slots
		 * @param offSetEdgeY offset to the outer Edge on the Y Axis
		 * @param offSetEdgeX offset to the outer Edge on the X Axis
		 * @param box box to create Coordinates for
		 */
		function slotPointsVertical(
			backSlotHeight: number,
			backSlotWidth: number,
			offSetEdgeY: number,
			offSetEdgeX: number,
		): { top: IModel; bottom: IModel } {
			const xPos = boxDepth - offSetEdgeX - backSlotWidth;

			let top: IModel;
			let bottom: IModel;

			// if machine is from type CNC (future: if a machine needs dogbones)
			if (usesDogbones(machine)) {
				top = new makerjs.models.Dogbone(backSlotWidth, backSlotHeight, dogboneRadius);
				bottom = new makerjs.models.Dogbone(backSlotWidth, backSlotHeight, dogboneRadius);
			} else {
				// normal Rectangles e.g for lasercutting
				top = new makerjs.models.Rectangle(backSlotWidth, backSlotHeight);
				bottom = new makerjs.models.Rectangle(backSlotWidth, backSlotHeight);
			}

			top.origin = [xPos, topPlateY - backGap - backSlotHeight];
			bottom.origin = [xPos, offSetEdgeY];

			const models: { top: IModel; bottom: IModel } = {
				top,
				bottom,
			};

			return models;
		}

		let slotVTop = {};
		let slotVBottom = {};

		if (box.backSide && backTenonWidth > 0) {
			const slots = slotPointsVertical(backTenonWidth, slotHeight, bottomPlateY + backTenonOffset, backInset);
			slotVTop = slots.top;
			slotVBottom = slots.bottom;
		}

		const boxSidePaths: IModel = {
			models: {
				top: topLine,
				bottom: bottomLine,
				slotPointsVerticalTop: slotVTop,
				slotPointsVerticalBottom: slotVBottom,
			},
			paths: {
				left: leftLine,
				right: rightLine,
			},
		};

		// Add the horizontal slots keyed by their index ('0', '1', ...), as Object.assign did with the array before
		const slotModels: IModelMap = {};
		slotPointsHorizontal(side, slotHeight, slotWidth, bottomPlateY, plateTenonOffset).forEach((model, index) => {
			slotModels[index] = model;
		});
		boxSidePaths.models = { ...boxSidePaths.models, ...slotModels };

		return boxSidePaths;
	}

	/**
	 * Function to create the Coordinates of the Connector Component of a Box based on the size of the dimensions of a tenon
	 *
	 * @param tenonWidth width of a tenon
	 * @param tenonLength height of a tenon
	 */
	function connector(tenonWidth: number, tenonLength: number): IModel {
		const connectorPaths: IPathMap = {
			bottom: new makerjs.paths.Line([0, 0], [tenonWidth, 0]),
			right1: new makerjs.paths.Line([tenonWidth, 0], [tenonWidth, tenonLength]),
			right2: new makerjs.paths.Line([tenonWidth, tenonLength], [(tenonWidth / 4) * 3, tenonLength]),
			right3: new makerjs.paths.Line([(tenonWidth / 4) * 3, tenonLength], [(tenonWidth / 4) * 3, tenonLength + tenonLength / 2]),
			right4: new makerjs.paths.Line([(tenonWidth / 4) * 3, tenonLength + tenonLength / 2], [tenonWidth, tenonLength + tenonLength / 2]),
			right5: new makerjs.paths.Line([tenonWidth, tenonLength + tenonLength / 2], [tenonWidth, tenonLength * 2 + tenonLength / 2]),
			right6: new makerjs.paths.Line(
				[tenonWidth, tenonLength * 2 + tenonLength / 2],
				[(tenonWidth / 4) * 3, tenonLength * 2 + tenonLength / 2],
			),
			right7: new makerjs.paths.Line([(tenonWidth / 4) * 3, tenonLength * 2 + tenonLength / 2], [(tenonWidth / 4) * 3, tenonLength * 3]),
			right8: new makerjs.paths.Line([(tenonWidth / 4) * 3, tenonLength * 3], [tenonWidth, tenonLength * 3]),
			right9: new makerjs.paths.Line([tenonWidth, tenonLength * 3], [tenonWidth, tenonLength * 4]),
			top: new makerjs.paths.Line([tenonWidth, tenonLength * 4], [0, tenonLength * 4]),
			left9: new makerjs.paths.Line([0, tenonLength * 4], [0, tenonLength * 3]),
			left8: new makerjs.paths.Line([0, tenonLength * 3], [tenonWidth / 4, tenonLength * 3]),
			left7: new makerjs.paths.Line([tenonWidth / 4, tenonLength * 3], [tenonWidth / 4, tenonLength * 2 + tenonLength / 2]),
			left6: new makerjs.paths.Line([tenonWidth / 4, tenonLength * 2 + tenonLength / 2], [0, tenonLength * 2 + tenonLength / 2]),
			left5: new makerjs.paths.Line([0, tenonLength * 2 + tenonLength / 2], [0, tenonLength + tenonLength / 2]),
			left4: new makerjs.paths.Line([0, tenonLength + tenonLength / 2], [tenonWidth / 4, tenonLength + tenonLength / 2]),
			left3: new makerjs.paths.Line([tenonWidth / 4, tenonLength + tenonLength / 2], [tenonWidth / 4, tenonLength]),
			left2: new makerjs.paths.Line([tenonWidth / 4, tenonLength], [0, tenonLength]),
			left1: new makerjs.paths.Line([0, tenonLength], [0, 0]),
		};

		const c: IModel = {
			paths: connectorPaths,
		};

		// if machine is from type CNC (future: if a machine needs dogbones)
		if (usesDogbones(machine)) {
			const connectorDogBones: IPathMap = {
				dogboneRight1: makerjs.path.dogbone(connectorPaths.right2 as IPathLine, connectorPaths.right3 as IPathLine, dogboneRadius),
				dogboneRight2: makerjs.path.dogbone(connectorPaths.right3 as IPathLine, connectorPaths.right4 as IPathLine, dogboneRadius),
				dogboneRight3: makerjs.path.dogbone(connectorPaths.right6 as IPathLine, connectorPaths.right7 as IPathLine, dogboneRadius),
				dogboneRight4: makerjs.path.dogbone(connectorPaths.right7 as IPathLine, connectorPaths.right8 as IPathLine, dogboneRadius),

				dogboneLeft1: makerjs.path.dogbone(connectorPaths.left2 as IPathLine, connectorPaths.left3 as IPathLine, dogboneRadius),
				dogboneLeft2: makerjs.path.dogbone(connectorPaths.left3 as IPathLine, connectorPaths.left4 as IPathLine, dogboneRadius),
				dogboneLeft3: makerjs.path.dogbone(connectorPaths.left6 as IPathLine, connectorPaths.left7 as IPathLine, dogboneRadius),
				dogboneLeft4: makerjs.path.dogbone(connectorPaths.left7 as IPathLine, connectorPaths.left8 as IPathLine, dogboneRadius),
			};

			c.paths = { ...c.paths, ...connectorDogBones };
		}

		return c;
	}

	/**
	 * Function to create the Coordinates of a ground Component of the Box, includes top & bottom Component
	 *
	 * @param box Box for which the Component should be created for
	 * @param material Material of the Box
	 * @param tenonWidth width of the Tenons of the Box
	 * @param offSetEdgeX offSet on the X-Axis of the Tenons to the Outer Edge
	 * @param connectorTenonWidth width of the Connector Tenon (Connector Component to Connect 2 Boxes vertically)
	 * @param connectorTenonLength length of the Connector Tenon (Connector Component to Connect 2 Boxes vertically)
	 */
	function boxGround(
		box: Box,
		material: Material,
		tenonWidth: number,
		offSetEdgeX: number,
		connectorTenonWidth: number,
		connectorTenonLength: number,
	): IModel {
		const materialThickness = material.thickness ? material.thickness : 0;
		const tenonLength = materialThickness;
		// const sideTenonWidth = slotWidth;
		const connector = box.connector;

		const backSlotWidth = backCenterTenonWidth;
		const backSlotHeight = slotHeight;
		const offSetEdgeY = backInset;

		// Sides
		const frontLine = new makerjs.paths.Line([tenonLength, 0], [boxWidth - tenonLength, 0]);
		const backLine = new makerjs.paths.Line([tenonLength, boxDepth], [boxWidth - tenonLength, boxDepth]);

		let leftLine: IPathMap = {
			left1: new makerjs.paths.Line([tenonLength, 0], [tenonLength, offSetEdgeX]),
			left2: new makerjs.paths.Line([tenonLength, offSetEdgeX], [0, offSetEdgeX]),
			left3: new makerjs.paths.Line([0, offSetEdgeX], [0, offSetEdgeX + tenonWidth]),
			left4: new makerjs.paths.Line([0, offSetEdgeX + tenonWidth], [tenonLength, offSetEdgeX + tenonWidth]),
			left5: new makerjs.paths.Line([tenonLength, offSetEdgeX + tenonWidth], [tenonLength, boxDepth - tenonWidth - offSetEdgeX]),
			left6: new makerjs.paths.Line([tenonLength, boxDepth - tenonWidth - offSetEdgeX], [0, boxDepth - tenonWidth - offSetEdgeX]),
			left7: new makerjs.paths.Line([0, boxDepth - tenonWidth - offSetEdgeX], [0, boxDepth - offSetEdgeX]),
			left8: new makerjs.paths.Line([0, boxDepth - offSetEdgeX], [tenonLength, boxDepth - offSetEdgeX]),
			left9: new makerjs.paths.Line([tenonLength, boxDepth - offSetEdgeX], [tenonLength, boxDepth]),
		};

		let rightLine: IPathMap = {
			right1: new makerjs.paths.Line([boxWidth - tenonLength, 0], [boxWidth - tenonLength, offSetEdgeX]),
			right2: new makerjs.paths.Line([boxWidth - tenonLength, offSetEdgeX], [boxWidth, offSetEdgeX]),
			right3: new makerjs.paths.Line([boxWidth, offSetEdgeX], [boxWidth, offSetEdgeX + tenonWidth]),
			right4: new makerjs.paths.Line([boxWidth, offSetEdgeX + tenonWidth], [boxWidth - tenonLength, offSetEdgeX + tenonWidth]),
			right5: new makerjs.paths.Line(
				[boxWidth - tenonLength, offSetEdgeX + tenonWidth],
				[boxWidth - tenonLength, boxDepth - tenonWidth - offSetEdgeX],
			),
			right6: new makerjs.paths.Line(
				[boxWidth - tenonLength, boxDepth - tenonWidth - offSetEdgeX],
				[boxWidth, boxDepth - tenonWidth - offSetEdgeX],
			),
			right7: new makerjs.paths.Line([boxWidth, boxDepth - tenonWidth - offSetEdgeX], [boxWidth, boxDepth - offSetEdgeX]),
			right8: new makerjs.paths.Line([boxWidth, boxDepth - offSetEdgeX], [boxWidth - tenonLength, boxDepth - offSetEdgeX]),
			right9: new makerjs.paths.Line([boxWidth - tenonLength, boxDepth - offSetEdgeX], [boxWidth - tenonLength, boxDepth]),
		};

		// if machine is from type CNC (future: if a machine needs dogbones)
		if (usesDogbones(machine)) {
			const leftLineDogBones: IPathMap = {
				dogboneLeft1: makerjs.path.dogbone(leftLine.left1 as IPathLine, leftLine.left2 as IPathLine, dogboneRadius),
				dogboneLeft2: makerjs.path.dogbone(leftLine.left4 as IPathLine, leftLine.left5 as IPathLine, dogboneRadius),
				dogboneLeft3: makerjs.path.dogbone(leftLine.left5 as IPathLine, leftLine.left6 as IPathLine, dogboneRadius),
				dogboneLeft4: makerjs.path.dogbone(leftLine.left8 as IPathLine, leftLine.left9 as IPathLine, dogboneRadius),
			};

			const rightLineDogBones: IPathMap = {
				dogboneRight1: makerjs.path.dogbone(rightLine.right1 as IPathLine, rightLine.right2 as IPathLine, dogboneRadius),
				dogboneRight2: makerjs.path.dogbone(rightLine.right4 as IPathLine, rightLine.right5 as IPathLine, dogboneRadius),
				dogboneRight3: makerjs.path.dogbone(rightLine.right5 as IPathLine, rightLine.right6 as IPathLine, dogboneRadius),
				dogboneRight4: makerjs.path.dogbone(rightLine.right8 as IPathLine, rightLine.right9 as IPathLine, dogboneRadius),
			};

			leftLine = { ...leftLine, ...leftLineDogBones };
			rightLine = { ...rightLine, ...rightLineDogBones };
		}

		let connectorSlotLeft: IPathMap = {
			leftC1: new makerjs.paths.Line(
				[tenonLength, boxDepth / 2 - connectorTenonWidth / 4],
				[tenonLength + connectorTenonLength / 2, boxDepth / 2 - connectorTenonWidth / 4],
			),
			leftC2: new makerjs.paths.Line(
				[tenonLength + connectorTenonLength / 2, boxDepth / 2 - connectorTenonWidth / 4],
				[tenonLength + connectorTenonLength / 2, boxDepth / 2 - connectorTenonWidth / 2],
			),
			leftC3: new makerjs.paths.Line(
				[tenonLength + connectorTenonLength / 2, boxDepth / 2 - connectorTenonWidth / 2],
				[tenonLength + connectorTenonLength + connectorTenonLength / 2, boxDepth / 2 - connectorTenonWidth / 2],
			),
			leftC4: new makerjs.paths.Line(
				[tenonLength + connectorTenonLength + connectorTenonLength / 2, boxDepth / 2 - connectorTenonWidth / 2],
				[tenonLength + connectorTenonLength + connectorTenonLength / 2, boxDepth / 2 + connectorTenonWidth / 2],
			),
			leftC5: new makerjs.paths.Line(
				[tenonLength + connectorTenonLength + connectorTenonLength / 2, boxDepth / 2 + connectorTenonWidth / 2],
				[tenonLength + connectorTenonLength / 2, boxDepth / 2 + connectorTenonWidth / 2],
			),
			leftC6: new makerjs.paths.Line(
				[tenonLength + connectorTenonLength / 2, boxDepth / 2 + connectorTenonWidth / 2],
				[tenonLength + connectorTenonLength / 2, boxDepth / 2 + connectorTenonWidth / 4],
			),
			leftC7: new makerjs.paths.Line(
				[tenonLength + connectorTenonLength / 2, boxDepth / 2 + connectorTenonWidth / 4],
				[tenonLength, boxDepth / 2 + connectorTenonWidth / 4],
			),
		};

		let connectorSlotRight: IPathMap = {
			rightC1: new makerjs.paths.Line(
				[boxWidth - tenonLength, boxDepth / 2 - connectorTenonWidth / 4],
				[boxWidth - tenonLength - connectorTenonLength / 2, boxDepth / 2 - connectorTenonWidth / 4],
			),
			rightC3: new makerjs.paths.Line(
				[boxWidth - tenonLength - connectorTenonLength / 2, boxDepth / 2 - connectorTenonWidth / 4],
				[boxWidth - tenonLength - connectorTenonLength / 2, boxDepth / 2 - connectorTenonWidth / 2],
			),
			rightC4: new makerjs.paths.Line(
				[boxWidth - tenonLength - connectorTenonLength / 2, boxDepth / 2 - connectorTenonWidth / 2],
				[boxWidth - tenonLength - connectorTenonLength - connectorTenonLength / 2, boxDepth / 2 - connectorTenonWidth / 2],
			),
			rightC5: new makerjs.paths.Line(
				[boxWidth - tenonLength - connectorTenonLength - connectorTenonLength / 2, boxDepth / 2 - connectorTenonWidth / 2],
				[boxWidth - tenonLength - connectorTenonLength - connectorTenonLength / 2, boxDepth / 2 + connectorTenonWidth / 2],
			),
			rightC6: new makerjs.paths.Line(
				[boxWidth - tenonLength - connectorTenonLength - connectorTenonLength / 2, boxDepth / 2 + connectorTenonWidth / 2],
				[boxWidth - tenonLength - connectorTenonLength / 2, boxDepth / 2 + connectorTenonWidth / 2],
			),
			rightC7: new makerjs.paths.Line(
				[boxWidth - tenonLength - connectorTenonLength / 2, boxDepth / 2 + connectorTenonWidth / 2],
				[boxWidth - tenonLength - connectorTenonLength / 2, boxDepth / 2 + connectorTenonWidth / 4],
			),
			rightC8: new makerjs.paths.Line(
				[boxWidth - tenonLength - connectorTenonLength / 2, boxDepth / 2 + connectorTenonWidth / 4],
				[boxWidth - tenonLength, boxDepth / 2 + connectorTenonWidth / 4],
			),
		};

		// if machine is from type CNC (future: if a machine needs dogbones)
		if (usesDogbones(machine)) {
			const leftConnectorDogBones: IPathMap = {
				dogboneLeftC1: makerjs.path.dogbone(connectorSlotLeft.leftC2 as IPathLine, connectorSlotLeft.leftC3 as IPathLine, dogboneRadius),
				dogboneLeftC2: makerjs.path.dogbone(connectorSlotLeft.leftC3 as IPathLine, connectorSlotLeft.leftC4 as IPathLine, dogboneRadius),
				dogboneLeftC3: makerjs.path.dogbone(connectorSlotLeft.leftC4 as IPathLine, connectorSlotLeft.leftC5 as IPathLine, dogboneRadius),
				dogboneLeftC4: makerjs.path.dogbone(connectorSlotLeft.leftC5 as IPathLine, connectorSlotLeft.leftC6 as IPathLine, dogboneRadius),
			};

			const rightConnectorDogBones: IPathMap = {
				dogboneRightC1: makerjs.path.dogbone(connectorSlotRight.rightC3 as IPathLine, connectorSlotRight.rightC4 as IPathLine, dogboneRadius),
				dogboneRightC2: makerjs.path.dogbone(connectorSlotRight.rightC4 as IPathLine, connectorSlotRight.rightC5 as IPathLine, dogboneRadius),
				dogboneRightC3: makerjs.path.dogbone(connectorSlotRight.rightC5 as IPathLine, connectorSlotRight.rightC6 as IPathLine, dogboneRadius),
				dogboneRightC4: makerjs.path.dogbone(connectorSlotRight.rightC6 as IPathLine, connectorSlotRight.rightC7 as IPathLine, dogboneRadius),
			};

			connectorSlotLeft = { ...connectorSlotLeft, ...leftConnectorDogBones };
			connectorSlotRight = { ...connectorSlotRight, ...rightConnectorDogBones };
		}

		// Slots
		let slotBack: IModel;

		// if machine is from type CNC (future: if a machine needs dogbones)
		if (usesDogbones(machine)) {
			slotBack = new makerjs.models.Dogbone(backSlotWidth, backSlotHeight, dogboneRadius);
		} else {
			// normal Rectangles e.g for lasercutting
			slotBack = new makerjs.models.Rectangle(backSlotWidth, backSlotHeight);
		}

		slotBack.origin = [boxWidth / 2 - backSlotWidth / 2, boxDepth - offSetEdgeY - backSlotHeight];

		// if ([Connector.LEFT, Connector.BOTH].includes(connector)) slotLeftLine = slotLeft;
		// The connector notch sits in the middle of the edge between the two tenons:
		// split that edge so the notch becomes part of one closed outline. The
		// edge's own end points are kept (dogbones shorten the lines they join).
		if ([Connector.LEFT, Connector.BOTH].includes(connector)) {
			const { left5: edge, ...rest } = leftLine as Record<string, IPathLine>;
			leftLine = {
				...rest,
				left5a: new makerjs.paths.Line(edge.origin, [tenonLength, boxDepth / 2 - connectorTenonWidth / 4]),
				left5b: new makerjs.paths.Line([tenonLength, boxDepth / 2 + connectorTenonWidth / 4], edge.end),
				...connectorSlotLeft,
			};
		}
		if ([Connector.RIGHT, Connector.BOTH].includes(connector)) {
			const { right5: edge, ...rest } = rightLine as Record<string, IPathLine>;
			rightLine = {
				...rest,
				right5a: new makerjs.paths.Line(edge.origin, [boxWidth - tenonLength, boxDepth / 2 - connectorTenonWidth / 4]),
				right5b: new makerjs.paths.Line([boxWidth - tenonLength, boxDepth / 2 + connectorTenonWidth / 4], edge.end),
				...connectorSlotRight,
			};
		}

		let backSlotLine: IModel = {};

		if (box.backSide) {
			backSlotLine = slotBack;
		}

		const boxGroundPaths: IModel = {
			models: {
				backSlot: backSlotLine,
			},
			paths: {
				front: frontLine,
				back: backLine,
			},
		};

		boxGroundPaths.paths = { ...boxGroundPaths.paths, ...leftLine, ...rightLine };
		return boxGroundPaths;
	}

	/**
	 * Function to create the Coordinates of the Backside of the Box.
	 * The back panel stands on the bottom panel and reaches up to the top panel; a tab in
	 * the middle of its top and bottom edge goes through both panels, and (if the panel is
	 * high enough) two tabs on each side go into the side panels.
	 *
	 * @param tenonWidth width of the tabs on the left/right edge (0: no side tabs)
	 * @param tenonLength length of all tabs (material thickness)
	 * @param tenonOffset distance of the side tabs from the bottom/top edge
	 */
	function backSide(tenonWidth: number, tenonLength: number, tenonOffset: number): IModel {
		const h = backHeight;
		const w = boxWidth;
		const centerWidth = backCenterTenonWidth;
		const lines: IPathMap = {};
		const corners: [IPathLine, IPathLine][] = [];

		/** Adds a closed outline through the given points, remembering inside corners for dogbones */
		const outline: number[][] = [];
		const point = (x: number, y: number) => outline.push([x, y]);

		// bottom edge with the middle tab, left to right
		point(tenonLength, tenonLength);
		point(w / 2 - centerWidth / 2, tenonLength);
		point(w / 2 - centerWidth / 2, 0);
		point(w / 2 + centerWidth / 2, 0);
		point(w / 2 + centerWidth / 2, tenonLength);
		point(w - tenonLength, tenonLength);
		// right edge, bottom to top
		if (tenonWidth > 0) {
			point(w - tenonLength, tenonOffset);
			point(w, tenonOffset);
			point(w, tenonOffset + tenonWidth);
			point(w - tenonLength, tenonOffset + tenonWidth);
			point(w - tenonLength, h - tenonOffset - tenonWidth);
			point(w, h - tenonOffset - tenonWidth);
			point(w, h - tenonOffset);
			point(w - tenonLength, h - tenonOffset);
		}
		point(w - tenonLength, h - tenonLength);
		// top edge with the middle tab, right to left
		point(w / 2 + centerWidth / 2, h - tenonLength);
		point(w / 2 + centerWidth / 2, h);
		point(w / 2 - centerWidth / 2, h);
		point(w / 2 - centerWidth / 2, h - tenonLength);
		point(tenonLength, h - tenonLength);
		// left edge, top to bottom
		if (tenonWidth > 0) {
			point(tenonLength, h - tenonOffset);
			point(0, h - tenonOffset);
			point(0, h - tenonOffset - tenonWidth);
			point(tenonLength, h - tenonOffset - tenonWidth);
			point(tenonLength, tenonOffset + tenonWidth);
			point(0, tenonOffset + tenonWidth);
			point(0, tenonOffset);
			point(tenonLength, tenonOffset);
		}

		const paths: IPathLine[] = outline.map((p, i) => new makerjs.paths.Line(p, outline[(i + 1) % outline.length]));
		paths.forEach((path, i) => (lines[`back${i}`] = path));

		// Inside corners (where a tab meets the panel edge) need dogbones on a CNC mill.
		// The outline runs counter-clockwise, so a clockwise turn is an inside corner.
		if (usesDogbones(machine)) {
			paths.forEach((path, i) => {
				const next = paths[(i + 1) % paths.length];
				const d1 = [path.end[0] - path.origin[0], path.end[1] - path.origin[1]];
				const d2 = [next.end[0] - next.origin[0], next.end[1] - next.origin[1]];
				if (d1[0] * d2[1] - d1[1] * d2[0] < 0) corners.push([path, next]);
			});
			corners.forEach(([a, b], i) => {
				const dogbone = makerjs.path.dogbone(a, b, dogboneRadius);
				if (dogbone) lines[`dogbone${i}`] = dogbone;
			});
		}

		return { paths: lines };
	}

	const kerf = effectiveKerf(machine);

	return {
		leftSide: compensateKerf(boxSide(box.connector, 'LEFT'), kerf),
		rightSide: compensateKerf(boxSide(box.connector, 'RIGHT'), kerf),
		connector: compensateKerf(connector(connectorTenonWidth, connectorTenonLength), kerf),
		groundSide: compensateKerf(boxGround(box, material, slotWidth, plateTenonOffset, connectorTenonWidth, connectorTenonLength), kerf),
		backSide: compensateKerf(backSide(backTenonWidth, backTenonLength, backTenonOffset), kerf),
	};
}
