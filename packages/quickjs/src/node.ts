import releaseSyncWasmBuffer from './lib/RELEASE_SYNC.wasm?buffer';
import {
	newQuickJSWASMModuleFromVariant,
	newVariant,
	type QuickJSWASMModule,
	RELEASE_SYNC,
} from './release';

const releaseSyncWasmModule = new WebAssembly.Module(releaseSyncWasmBuffer);

export const NodeReleaseSyncVariant = newVariant(RELEASE_SYNC, {
	wasmModule: releaseSyncWasmModule,
});

let singletonPromise: Promise<QuickJSWASMModule> | undefined;

export function getQuickJSWASMModule(): Promise<QuickJSWASMModule> {
	singletonPromise ??= newQuickJSWASMModuleFromVariant(NodeReleaseSyncVariant);
	return singletonPromise;
}

export * from './release';
export { releaseSyncWasmModule };
