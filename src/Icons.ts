import { defineComponent, h } from 'vue';

import { mdiMenuDown } from '@mdi/js';

export interface IconDefinition {
	[index: string]: string;
}

const iconList: IconDefinition = {};

// These are used by oruga
registerIcons({
	mdiMenuDown,
	mdiCaretDown: mdiMenuDown,
});

/**
 * Registers Icons to be used via o-icon
 *
 * To use an icon named `mdiBell`, you need to do the following:
 * ```ts
 * import {mdiBell} from '@mdi/js';
 * import {registerIcons} from '@/Icons';
 *
 * registerIcons({
 *  mdiBell,
 * });
 * ```
 * Now you can use the icon like this:
 * ```html
 * <o-icon icon="bell" />
 * ```
 *
 * This also works for any component internally using o-icon.
 *
 * Example of components which use o-icon are:
 * * FAB
 * * o-select
 * * o-button
 *
 * @param icons Object containing icon names as key and paths as values
 */
export function registerIcons(icons: IconDefinition): void {
	Object.keys(icons).forEach((key) => {
		const newKey = key.replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`);

		icons[newKey] = icons[key];
	});

	Object.keys(icons).forEach((key) => (iconList[key] = icons[key]));
}

export default iconList;

export const iconMdi = defineComponent({
	name: 'icon-mdi',

	props: {
		/** Full icon name including the pack prefix, e.g. `mdi-diameter` (passed by o-icon) */
		icon: {
			required: true,
			type: String,
			validator: (value: string) => typeof iconList[value] === 'string',
		},
	},

	render() {
		return h(
			'svg',
			{
				class: 'icon',
				viewBox: '0 0 24 24',
			},
			[
				h('path', {
					d: iconList[this.icon],
					fill: 'currentColor',
				}),
			],
		);
	},
});
