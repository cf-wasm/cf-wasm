import resvgWasmBuffer from './lib/resvg.wasm?buffer';
import { initResvg } from './resvg';

const resvgWasmModule = new WebAssembly.Module(resvgWasmBuffer);

initResvg(resvgWasmModule);

export * from './resvg';
export { resvgWasmModule };
