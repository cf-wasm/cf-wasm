import * as fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createConfig } from '@cf-wasm/build';
import { defineConfig } from 'tsdown';

export default defineConfig(async () => {
	await fs.mkdir('./src/lib', { recursive: true });
	await fs.copyFile(
		fileURLToPath(import.meta.resolve('@resvg/resvg-wasm/index_bg.wasm')),
		'./src/lib/resvg.wasm',
	);

	return createConfig();
});
