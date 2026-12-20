// gridstack 3.x ships the HTML5 drag & drop bundle without its own typings.
// Its UMD wrapper sets `module.exports` to the GridStack class itself.
declare module 'gridstack/dist/gridstack-h5.js' {
	import { GridStack } from 'gridstack';
	export default GridStack;
}
