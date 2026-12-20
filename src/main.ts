import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';

import { createOruga, Button, Checkbox, Field, Icon, Input, Select } from '@oruga-ui/oruga-next';
import '@oruga-ui/theme-oruga/style.css';
import { iconMdi } from './Icons';

const app = createApp(App);
app.use(createPinia());
// Only the Oruga components used by the app are registered (tree-shaking)
const oruga = createOruga();
[Button, Checkbox, Field, Icon, Input, Select].forEach((component) => oruga.use(component));
app.use(oruga, {
	iconComponent: iconMdi,
	iconPack: 'mdijs',
	customIconPacks: {
		mdijs: {
			iconPrefix: 'mdi-',
		},
	},
});

app.use(router);

app.mount('#app');
