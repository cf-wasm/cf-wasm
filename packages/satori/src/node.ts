import harfbuzzWasmBuffer from './lib/harfbuzz.wasm.inline';
import layoutWasmBuffer from './lib/layout.wasm.inline';
import { initSatori, satori } from './satori';

const layoutWasmModule = new WebAssembly.Module(layoutWasmBuffer);
const harfbuzzWasmModule = new WebAssembly.Module(harfbuzzWasmBuffer);

initSatori({
	layout: layoutWasmModule,
	harfbuzz: harfbuzzWasmModule,
});

export default satori;
export * from './satori';
export { harfbuzzWasmModule, layoutWasmModule };
