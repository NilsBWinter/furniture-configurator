import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';

const routes: Array<RouteRecordRaw> = [
	{
		path: '/',
		name: 'Calculator',
		component: () => import('../views/Calculator.vue'),
	},
	{
		path: '/about',
		name: 'About',
		// route level code-splitting: lazy-loaded when the route is visited
		component: () => import('../views/About.vue'),
	},
];

const router = createRouter({
	history: createWebHistory(import.meta.env.BASE_URL),
	routes,
});

export default router;
