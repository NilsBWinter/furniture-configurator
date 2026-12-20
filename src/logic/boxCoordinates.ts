import makerjs, { type IModel, type IModelMap, type IPathLine, type IPathMap, unitType } from 'makerjs';
import { type Box, type Material, type Machine, type Unit, effectiveKerf, usesDogbones } from './calculator';
import { compensateKerf } from './kerf';

/**
 * Enum for the different Coordinate Components of a Box
 */
export enum Components {
	leftSide = 'leftSide',
	rightSide = 'rightSide',
	connector = 'connector',
	/** The bottom panel */
	groundSide = 'groundSide',
	topSide = 'topSide',
	backSide = 'backSide',
	key = 'key',
}
/**
 * Typedefinition for the Coordinate Components of a Box
 */
export type Coordinates = {
	[key in Components]: IModel;
};

/** Width of a key's narrow half (in the lower compartment's top panel), in millimeters */
export const KEY_NARROW_MM = 40;
/** Width of a key's wide half (in the upper compartment's bottom panel), in millimeters */
export const KEY_WIDE_MM = 60;

/**
 * Where keys join a compartment to the ones above and below it: the middle of each key,
 * measured from the compartment's left edge, in the unit in use
 */
export interface KeySlots {
	/** Narrow slots in the top panel, for compartments standing on this one */
	top: number[];
	/** Wide slots in the bottom panel, for the compartments this one stands on */
	bottom: number[];
}

/** Where a compartment's side panels have a connector: at the bottom and/or the top, per side */
export interface ConnectorNotches {
	left: { bottom: boolean; top: boolean };
	right: { bottom: boolean; top: boolean };
}

/** Notches at the bottom and the top of every side with a connector, as ticked on the compartment */
export function notchesFromFlags(box: Pick<Box, 'connectorLeft' | 'connectorRight'>): ConnectorNotches {
	return {
		left: { bottom: box.connectorLeft, top: box.connectorLeft },
		right: { bottom: box.connectorRight, top: box.connectorRight },
	};
}

/**
 * The cut outlines of a compartment. It is built like a crate: the top and bottom panels lie
 * at the very top and bottom of the side panels, joined to them with fingers at the corners,
 * so compartments stand panel on panel and every compartment starts and ends on its grid line.
 *
 * Side panel (x = depth from the front, y = height): along the top and bottom edge, five fields
 * of a fifth of the depth each. The 2nd and 4th field are notched one material thickness deep;
 * the panels' tabs fill these notches, flush with the outside. With a connector on that side the
 * middle field is notched too, for the connector.
 *
 * Top/bottom panel (x = width, y = depth from the front): tabs on the 2nd and 4th field of the
 * left and right edge reach to the outside of the side panels; a T-shaped notch in the middle of
 * the edge holds a connector.
 *
 * Connector notches are only cut where `notches` says (by default on every level of a side with a
 * connector, see connectorNotches() for only the ones in use).
 *
 * Connector: lies in the plane of the top or bottom panels, across the two touching side panels,
 * its ends in the T-shaped notches of both compartments' panels. It drops in from above (top) or
 * is pushed in from below (bottom), and ends flush with the panels.
 *
 * Key: a stepped piece, two material thicknesses high, through a narrow slot in the lower
 * compartment's top panel and a wide slot in the upper compartment's bottom panel. The step
 * rests on the lower panel, so it cannot fall through, and it ends flush with both panels.
 *
 * All parts are drawn at their nominal size first. For machines that need it
 * (lasercutter), the outlines are then compensated for the kerf, see compensateKerf().
 *
 * @param box Box for the Coordinates
 * @param material Material of the Box
 * @param machine Machine the parts are cut with
 * @param unit Unit of all dimensions (box, material, machine)
 * @param keys Slots for the keys to the compartments above and below, see stackKeys()
 */
export function boxCoordinates(
	box: Box,
	material: Material,
	machine: Machine,
	unit: Unit = 'Millimeter',
	keys: KeySlots = { top: [], bottom: [] },
	notches: ConnectorNotches = notchesFromFlags(box),
): Coordinates {
	const dogboneRadius = machine.dogboneRadius ? machine.dogboneRadius : 0;

	const boxHeight = box.height;
	const boxWidth = box.width;
	const boxDepth = box.depth;

	// The fixed sizes below are defined in millimeters; convert them to the unit in use
	const mm = makerjs.units.conversionScale(unitType.Millimeter, unitType[unit]);

	const materialThickness = material.thickness ? material.thickness : 0;
	const t = materialThickness;
	const fields = 5;
	const field = boxDepth / fields;
	const slotHeight = materialThickness;

	// How the parts sit in a compartment (side panel coordinates: x = depth, y = height):
	// - the bottom panel's lower face is the compartment's bottom edge, the top panel's upper face its top edge
	// - the back panel stands `backInset` in front of the back edge, between both panels
	const bottomPlateY = 0;
	const topPlateY = boxHeight - materialThickness;
	const backInset = 10 * mm;
	const backHeight = topPlateY - bottomPlateY - materialThickness;
	const backGap = 10 * mm;

	const connectorTenonWidth = field;
	const connectorTenonLength = materialThickness * 2;

	// Tabs on the back panel's left/right edges; left out if the back panel is too low for them
	const backTenonWidthRaw = Math.min(backHeight / fields, (backHeight - 2 * backGap) / 3);
	const backTenonWidth = backTenonWidthRaw >= materialThickness / 2 ? backTenonWidthRaw : 0;
	const backTenonLength = materialThickness;
	const backTenonOffset = backGap;

	// Extra room in the holes and notches the tabs, connectors and keys go into
	const play = machine.jointPlay ?? 0;

	/** A slot (hole) of the nominal size with its lower left corner at x/y, enlarged by the joint play on all sides */
	function slot(width: number, height: number, x: number, y: number): IModel {
		const w = width + play;
		const h = height + play;
		const model: IModel = usesDogbones(machine) ? new makerjs.models.Dogbone(w, h, dogboneRadius) : new makerjs.models.Rectangle(w, h);
		model.origin = [x - play / 2, y - play / 2];
		return model;
	}

	/**
	 * A closed outline through the given corner points. Repeated points and points on a straight
	 * line are dropped. On a CNC mill, every inside corner gets a dogbone.
	 */
	function outlineModel(corners: number[][]): IModel {
		const same = (a: number[], b: number[]) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
		let points = corners.filter((p, i) => !same(p, corners[(i + corners.length - 1) % corners.length]));
		const turn = (a: number[], p: number[], b: number[]) => (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]);
		points = points.filter((p, i) => Math.abs(turn(points[(i + points.length - 1) % points.length], p, points[(i + 1) % points.length])) > 1e-9);
		// Counter-clockwise, so a clockwise turn is an inside corner
		const area = points.reduce((sum, p, i) => sum + p[0] * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * p[1], 0);
		if (area < 0) points.reverse();

		const lines: IPathLine[] = points.map((p, i) => new makerjs.paths.Line(p, points[(i + 1) % points.length]));
		const paths: IPathMap = {};
		lines.forEach((line, i) => (paths[`l${i}`] = line));
		if (usesDogbones(machine)) {
			points.forEach((p, i) => {
				if (turn(points[(i + points.length - 1) % points.length], p, points[(i + 1) % points.length]) >= 0) return;
				// The corner at point i joins the line ending there and the one starting there
				const before = (i + lines.length - 1) % lines.length;
				const dogbone = makerjs.path.dogbone(lines[before], lines[i], dogboneRadius);
				if (dogbone) paths[`dogbone${i}`] = dogbone;
			});
		}
		return { paths };
	}

	/**
	 * The side panel: fingers at the corners, notches for the panels' tabs (and the connector)
	 * along the top and bottom edge, slots for the back panel
	 */
	function boxSide(side: 'left' | 'right'): IModel {
		/** The fields of an edge that are notched, and where each field starts */
		const fieldsOf = (connector: boolean) => {
			const notched = (i: number) => i % 2 === 1 || (i === 2 && connector);
			// A notch is wider by the joint play, the finger beside it that much narrower
			const at = (i: number) => {
				if (i <= 0 || i >= fields || notched(i) === notched(i - 1)) return i * field;
				return i * field + (notched(i) ? -play / 2 : play / 2);
			};
			return { notched, at };
		};
		const bottom = fieldsOf(notches[side].bottom);
		const top = fieldsOf(notches[side].top);

		const outline: number[][] = [];
		for (let i = 0; i < fields; i++) {
			const y = bottom.notched(i) ? materialThickness : 0;
			outline.push([bottom.at(i), y], [bottom.at(i + 1), y]);
		}
		for (let i = fields - 1; i >= 0; i--) {
			const y = top.notched(i) ? boxHeight - materialThickness : boxHeight;
			outline.push([top.at(i + 1), y], [top.at(i), y]);
		}
		const model = outlineModel(outline);

		// Slots for the back panel's side tabs, near the back edge
		if (box.backSide && backTenonWidth > 0) {
			const x = boxDepth - backInset - slotHeight;
			model.models = {
				backBottom: slot(slotHeight, backTenonWidth, x, bottomPlateY + materialThickness + backTenonOffset),
				backTop: slot(slotHeight, backTenonWidth, x, topPlateY - backTenonOffset - backTenonWidth),
			};
		}
		return model;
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
	 * The top or bottom panel: tabs into the side panels' notches, a T-shaped notch for each
	 * connector and the slots for the keys
	 */
	function boxPlate(which: 'top' | 'bottom'): IModel {
		const w = boxWidth;
		const d = boxDepth;
		const length = connectorTenonLength;
		// Half widths of the T-shaped notch's neck and head, measured from the middle of the edge
		const neck = connectorTenonWidth / 4 + play / 2;
		const head = connectorTenonWidth / 2 + play / 2;

		/** One edge from front to back, at x = `inner` (the side panel's inside face); `out` points outwards (+1 right, -1 left) */
		function edge(inner: number, out: 1 | -1, connected: boolean): number[][] {
			const points: number[][] = [];
			for (let i = 0; i < fields; i++) {
				const from = i * field;
				const to = (i + 1) * field;
				if (i % 2 === 1) {
					points.push([inner, from], [inner + out * materialThickness, from], [inner + out * materialThickness, to], [inner, to]);
				} else if (i === 2 && connected) {
					const neckEnd = inner - out * (length / 2);
					const headEnd = inner - out * (length / 2 + length);
					points.push(
						[inner, from],
						[inner, d / 2 - neck],
						[neckEnd, d / 2 - neck],
						[neckEnd, d / 2 - head],
						[headEnd, d / 2 - head],
						[headEnd, d / 2 + head],
						[neckEnd, d / 2 + head],
						[neckEnd, d / 2 + neck],
						[inner, d / 2 + neck],
						[inner, to],
					);
				} else {
					points.push([inner, from], [inner, to]);
				}
			}
			return points;
		}

		const right = edge(w - materialThickness, 1, notches.right[which]);
		const left = edge(materialThickness, -1, notches.left[which]).reverse();
		const model = outlineModel([...right, ...left]);

		const holes: IModelMap = {};
		const keyWidth = (which === 'top' ? KEY_NARROW_MM : KEY_WIDE_MM) * mm;
		keys[which].forEach((x, i) => {
			holes[`key${i}`] = slot(keyWidth, slotHeight, x - keyWidth / 2, d / 2 - slotHeight / 2);
		});
		model.models = holes;
		return model;
	}

	/** The key: a narrow half below, a wide half above, one material thickness high each */
	function key(): IModel {
		const narrow = KEY_NARROW_MM * mm;
		const wide = KEY_WIDE_MM * mm;
		const a = (wide - narrow) / 2;
		return outlineModel([
			[a, 0],
			[a + narrow, 0],
			[a + narrow, t],
			[wide, t],
			[wide, 2 * t],
			[0, 2 * t],
			[0, t],
			[a, t],
		]);
	}

	/**
	 * The back panel: it stands between the bottom and the top panel, a little in front of the back
	 * edge, and (if it is high enough) two tabs on each side go into the side panels' slots.
	 *
	 * @param tenonWidth width of the tabs on the left/right edge (0: no side tabs)
	 * @param tenonLength length of the tabs (material thickness)
	 * @param tenonOffset distance of the side tabs from the bottom/top edge
	 */
	function backSide(tenonWidth: number, tenonLength: number, tenonOffset: number): IModel {
		const h = backHeight;
		const w = boxWidth;
		const outline: number[][] = [
			[tenonLength, 0],
			[w - tenonLength, 0],
		];
		if (tenonWidth > 0) {
			for (const y of [tenonOffset, h - tenonOffset - tenonWidth]) {
				outline.push([w - tenonLength, y], [w, y], [w, y + tenonWidth], [w - tenonLength, y + tenonWidth]);
			}
		}
		outline.push([w - tenonLength, h], [tenonLength, h]);
		if (tenonWidth > 0) {
			for (const y of [h - tenonOffset - tenonWidth, tenonOffset]) {
				outline.push([tenonLength, y + tenonWidth], [0, y + tenonWidth], [0, y], [tenonLength, y]);
			}
		}
		return outlineModel(outline);
	}

	const kerf = effectiveKerf(machine);

	return {
		leftSide: compensateKerf(boxSide('left'), kerf),
		rightSide: compensateKerf(boxSide('right'), kerf),
		connector: compensateKerf(connector(connectorTenonWidth, connectorTenonLength), kerf),
		groundSide: compensateKerf(boxPlate('bottom'), kerf),
		topSide: compensateKerf(boxPlate('top'), kerf),
		backSide: compensateKerf(backSide(backTenonWidth, backTenonLength, backTenonOffset), kerf),
		key: compensateKerf(key(), kerf),
	};
}
