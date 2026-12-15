import layoutWasmModule from './lib/layout.wasm';
import { initSatori, satori } from './satori';

initSatori(layoutWasmModule);

export default satori;
export * from './satori';
export { layoutWasmModule };
