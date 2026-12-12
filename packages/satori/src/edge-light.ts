import harfbuzzWasmModule from './lib/harfbuzz.wasm?module';
import layoutWasmModule from './lib/layout.wasm?module';
import { initSatori, satori } from './satori';

initSatori({
	layout: layoutWasmModule,
	harfbuzz: harfbuzzWasmModule,
});

export default satori;
export * from './satori';
export { harfbuzzWasmModule, layoutWasmModule };
