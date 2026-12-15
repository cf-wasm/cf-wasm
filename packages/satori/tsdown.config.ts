import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createConfig } from '@cf-wasm/build';
import { defineConfig } from 'tsdown';

export default defineConfig(async () => {
	await fs.mkdir('./src/lib', { recursive: true });

	// Copy satori's layout wasm, which also does the text shaping
	await fs.copyFile(
		path.join(
			fileURLToPath(import.meta.resolve('satori')),
			'../../layout.wasm',
		),
		'./src/lib/layout.wasm',
	);

	return createConfig({
		deps: {
			neverBundle: ['react'],
		},
	});
});
