import { type Shelf, type Box } from './calculator';
import {
	GridStack,
	type GridHTMLElement,
	type GridItemHTMLElement,
	type GridStackNode,
	type GridStackOptions,
	type GridStackWidget,
} from 'gridstack';
import { type BoxGridChange, updateBoxGridPosition, updateBoxSize } from './box';
import { useActiveBoxStore } from '@/store/activeBox';
import { compartmentLabel, numberCompartments } from './shelf';
import { formatSize } from './units';
import { useProjectStore } from '@/store/project';

/**
 * Creates the gridstack widget options for a box.
 * Gridstack gets a plain copy, so it never writes into the (reactive) box,
 * whose `w`/`h`/`maxW`/`maxH` are getters derived from its dimensions.
 */
function boxToWidget(box: Box): GridStackWidget {
	return {
		id: String(box.id),
		x: box.x,
		y: box.y,
		w: box.w,
		h: box.h,
		minW: box.minW,
		maxW: box.maxW,
		minH: box.minH,
		maxH: box.maxH,
		noMove: box.noMove,
	};
}

function nodeToChange(node: GridStackNode): BoxGridChange {
	return {
		id: Number(node.id),
		x: node.x ?? 0,
		y: node.y ?? 0,
		w: node.w ?? 1,
		h: node.h ?? 1,
	};
}

export function resetGrid(gridParentElementId: string): void {
	const gridParentElement = document.getElementById(gridParentElementId);

	if (gridParentElement == null) {
		console.error('No Grid Element');
		return;
	}

	// Free the old grid instance (event listeners, drag & drop) before replacing its element
	gridParentElement.querySelectorAll<GridHTMLElement>('.grid-stack').forEach((element) => element.gridstack?.destroy(false));
	gridParentElement.replaceChildren();

	const gridElement = document.createElement('div');
	gridElement.classList.add('grid-stack');
	gridParentElement.appendChild(gridElement);
}

/**
 * Draws the compartments into the grid.
 * @param highlight CSS class per compartment id, e.g. to mark problems
 */
export function calculateGrid(
	gridOptions: GridStackOptions,
	shelf: Shelf,
	basicBox: Box,
	userBoxes: Box[],
	highlight: Map<number, string> = new Map(),
): void {
	const grid = GridStack.init(gridOptions);
	if (!grid) {
		console.error('No Grid Element');
		return;
	}

	initGridDragged(grid, userBoxes);
	initGridResize(grid, userBoxes);

	grid.removeAll();

	const numbers = numberCompartments(userBoxes);
	userBoxes.forEach((box) => {
		const item = grid.addWidget(boxToWidget(box));
		if (!item) return;

		item.addEventListener('click', () => useActiveBoxStore().setActiveBox(box));
		if (!box.validDimensions) item.classList.add('box--invalid');
		if (box.backSide) item.classList.add('box--backside');
		const highlightClass = highlight.get(box.id);
		if (highlightClass) item.classList.add(highlightClass);

		const content = item.querySelector('.grid-stack-item-content');
		if (content)
			content.textContent = `${compartmentLabel(numbers.get(box.id) ?? 0)} (${formatSize(box.height, box.width, useProjectStore().unit)})`;
	});
}

export function initGridDragged(grid: GridStack, userBoxes: Box[]): void {
	grid.on('dragstop', (_event: Event, element: GridItemHTMLElement) => {
		if (element.gridstackNode) updateBoxGridPosition(userBoxes, nodeToChange(element.gridstackNode));
	});
}

export function initGridResize(grid: GridStack, userBoxes: Box[]): void {
	grid.on('resizestop', (_event: Event, element: GridItemHTMLElement) => {
		if (element.gridstackNode) updateBoxSize(userBoxes, nodeToChange(element.gridstackNode));
	});
}
