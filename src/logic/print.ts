/**
 * Prints only the given element (e.g. the cut list or the build guide).
 * The print styles in App.vue hide everything else while `body.printing` is set.
 */
export function printElement(element: HTMLElement | undefined | null): void {
	if (!element) return;
	element.classList.add('print-target');
	document.body.classList.add('printing');
	const cleanUp = () => {
		element.classList.remove('print-target');
		document.body.classList.remove('printing');
		window.removeEventListener('afterprint', cleanUp);
	};
	window.addEventListener('afterprint', cleanUp);
	window.print();
	// Some browsers print synchronously and never fire afterprint
	setTimeout(cleanUp, 1000);
}
