import { defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'cf-wasm-svelte-kit-cloudflare-example',
		compatibilityDate: '2026-12-01',
		observability: {
			enabled: true,
		},
	},
});
