import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createConfig, fsExists } from '@cf-wasm/build';
import { defineConfig } from 'tsdown';

const LIB_VARIANTS = ['DEBUG_SYNC', 'RELEASE_SYNC'];
const LIB_OUT_DIR = './src/lib';

export default defineConfig(async () => {
	await fs.mkdir('./src/lib', { recursive: true });
	await Promise.all(
		LIB_VARIANTS.map(async (variant) => {
			const wasmModulePath = fileURLToPath(
				import.meta.resolve(
					`@jitl/quickjs-wasmfile-${variant.toLowerCase().replace(/_/g, '-')}/wasm`,
				),
			);
			await fs.copyFile(
				wasmModulePath,
				path.join(LIB_OUT_DIR, `${variant}.wasm`),
			);
			const wasmModuleSourceMapPath = `${wasmModulePath}.map`;
			if (await fsExists(wasmModuleSourceMapPath)) {
				await fs.copyFile(
					wasmModuleSourceMapPath,
					path.join(LIB_OUT_DIR, `${variant}.wasm.map.txt`),
				);
			}
		}),
	);

	return createConfig();
});
