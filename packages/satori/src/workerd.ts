import harfbuzzWasmModule from './lib/harfbuzz.wasm';
import layoutWasmModule from './lib/layout.wasm';
import trampolinesWasmModule from './lib/trampolines.wasm';
import { initSatori, satori } from './satori';

initSatori({
	layout: layoutWasmModule,
	harfbuzz: harfbuzzWasmModule,
	trampolines: trampolinesWasmModule,
});

export default satori;
export * from './satori';
export { harfbuzzWasmModule, layoutWasmModule, trampolinesWasmModule };
