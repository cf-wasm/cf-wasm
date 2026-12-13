import harfbuzzWasmBuffer from './lib/harfbuzz.wasm.inline';
import layoutWasmBuffer from './lib/layout.wasm.inline';
import trampolinesWasmBuffer from './lib/trampolines.wasm.inline';
import { initSatori, satori } from './satori';

const layoutWasmModule = new WebAssembly.Module(layoutWasmBuffer);
const harfbuzzWasmModule = new WebAssembly.Module(harfbuzzWasmBuffer);
const trampolinesWasmModule = new WebAssembly.Module(trampolinesWasmBuffer);

initSatori({
	layout: layoutWasmModule,
	harfbuzz: harfbuzzWasmModule,
	trampolines: trampolinesWasmModule,
});

export default satori;
export * from './satori';
export { harfbuzzWasmModule, layoutWasmModule, trampolinesWasmModule };
