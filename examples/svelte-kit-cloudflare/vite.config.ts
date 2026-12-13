import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			// See https://svelte.dev/docs/kit/adapters for more information about adapters.
			adapter: adapter(),
		}),
	],
	ssr: {
		external: [
			'@cf-wasm/og',
			'@cf-wasm/resvg',
			'@cf-wasm/satori',
			'@cf-wasm/photon',
		],
	},
});
