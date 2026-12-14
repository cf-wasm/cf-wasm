import { buildWasmPack, createConfig } from '@cf-wasm/build';
import { defineConfig } from 'tsdown';

export default defineConfig(async () => {
	// Build wasm binaries and modules using wasm-pack, if they do not exist
	await buildWasmPack({
		name: 'photon_rs',
		crateDir: 'crate',
		outDir: 'src/lib',
	});

	return createConfig();
});
