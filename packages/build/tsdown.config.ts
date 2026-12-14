import { defineConfig } from 'tsdown';

export default defineConfig({
	entry: ['src/**/*.{js,ts}'],
	format: 'esm',
	platform: 'node',
	target: 'node22',
	outDir: 'dist',
	fixedExtension: false,
	sourcemap: true,
	unbundle: true,
	deps: {
		neverBundle: true,
	},
	dts: true,
	clean: true,
	ignoreWatch: ['.turbo'],
});
