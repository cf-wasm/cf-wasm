import * as fs from 'node:fs/promises';
import { buildWasmPack, createConfig } from '@cf-wasm/build';
import { defineConfig } from 'tsdown';

export default defineConfig(async () => {
	await fs.mkdir('./src/lib', { recursive: true });

	// Build wasm binaries and modules using wasm-pack, if they do not exist
	await buildWasmPack({
		name: 'raster',
		crateDir: 'raster',
		outDir: 'src/lib',
		env: {
			RUSTFLAGS: '-C target-feature=+simd128',
		},
	});

	return createConfig({
		entry: [
			'src/**/*.{js,ts}',
			// Exclude tests
			'!src/**/*.test.ts',
			'!src/**/test-utils.ts',
		],
		deps: {
			neverBundle: ['react'],
		},
	});
});
