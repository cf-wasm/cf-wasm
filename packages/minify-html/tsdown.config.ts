import * as fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createConfig } from '@cf-wasm/build';
import { defineConfig } from 'tsdown';

export default defineConfig(async () => {
	await fs.mkdir('./src/lib', { recursive: true });
	await fs.copyFile(
		fileURLToPath(import.meta.resolve('@minify-html/wasm/index_bg.js')),
		'./src/lib/index_bg.js',
	);
	await fs.copyFile(
		fileURLToPath(import.meta.resolve('@minify-html/wasm/index_bg.wasm')),
		'./src/lib/index_bg.wasm',
	);
	await fs.writeFile(
		'./src/lib/index_bg.d.ts',
		'export function __wbg_set_wasm(exports: WebAssembly.Exports): void;\n\nexport function minify(code: Uint8Array, cfg: unknown): Uint8Array;\n',
	);
	await fs.writeFile(
		'./src/lib/index_bg.wasm.d.ts',
		'declare const module: WebAssembly.Module;\nexport default module;\n',
	);

	return createConfig();
});
