import * as fs from 'node:fs/promises';
import { createConfig } from '@cf-wasm/build';
import { defineConfig } from 'tsdown';

export default defineConfig(async () => {
	await fs.mkdir('./src/lib', { recursive: true });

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
