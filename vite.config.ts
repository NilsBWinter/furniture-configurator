import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as { version: string };

export default defineConfig(({ command, isPreview }) => ({
	define: {
		// App version from package.json, shown in the page footer
		__APP_VERSION__: JSON.stringify(version),
	},
	// GitHub Pages serves the app from /furniture-configurator/
	base: command === 'build' || isPreview ? '/furniture-configurator/' : '/',
	plugins: [
		vue(),
		VitePWA({
			registerType: 'autoUpdate',
			includeAssets: ['favicon.ico', 'robots.txt', 'img/icons/*.png', 'img/icons/*.svg'],
			manifest: {
				name: 'Shelf Configurator',
				short_name: 'Shelf Configurator',
				theme_color: '#A60D0D',
				background_color: '#D9D5D2',
				display: 'standalone',
				icons: [
					{ src: 'img/icons/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
					{ src: 'img/icons/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
					{ src: 'img/icons/android-chrome-maskable-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
					{ src: 'img/icons/android-chrome-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
				],
			},
		}),
	],
	resolve: {
		alias: {
			'@': fileURLToPath(new URL('./src', import.meta.url)),
		},
	},
}));
