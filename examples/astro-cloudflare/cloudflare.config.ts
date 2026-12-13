import { defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'cf-wasm-astro-cloudflare-example',
		compatibilityDate: '2026-12-01',
		compatibilityFlags: ['nodejs_compat', 'global_fetch_strictly_public'],
		observability: {
			enabled: true,
		},
	},
});
