import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';

import Oruga from '@oruga-ui/oruga-next';
import { iconMdi } from './Icons';
import '@oruga-ui/oruga-next/dist/oruga.css';

const app = createApp(App);
app.use(createPinia());
app.use(Oruga, {
	iconComponent: 'icon-mdi',
	iconPack: 'mdijs',
	customIconPacks: {
		mdijs: {
			iconPrefix: 'mdi-',
		},
	},
});
app.component('icon-mdi', iconMdi);

app.use(router);

app.mount('#app');
