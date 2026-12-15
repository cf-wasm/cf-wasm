import layoutWasmBuffer from './lib/layout.wasm?buffer';
import { initSatori, satori } from './satori';

const layoutWasmModule = new WebAssembly.Module(layoutWasmBuffer);

initSatori(layoutWasmModule);

export default satori;
export * from './satori';
export { layoutWasmModule };
