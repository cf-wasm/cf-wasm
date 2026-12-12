import {
	DEBUG_SYNC,
	newQuickJSWASMModuleFromVariant,
	newVariant,
	type QuickJSWASMModule,
} from './debug';
import debugSyncWasmModule from './lib/DEBUG_SYNC.wasm';
import debugSyncWasmModuleSourceMap from './lib/DEBUG_SYNC.wasm.map.txt.inline';

export const WorkerdDebugSyncVariant = newVariant(DEBUG_SYNC, {
	wasmModule: debugSyncWasmModule,
	wasmSourceMapData: debugSyncWasmModuleSourceMap,
});

let singletonPromise: Promise<QuickJSWASMModule> | undefined;

export function getQuickJSWASMModule(): Promise<QuickJSWASMModule> {
	singletonPromise ??= newQuickJSWASMModuleFromVariant(WorkerdDebugSyncVariant);
	return singletonPromise;
}

export * from './debug';
export { debugSyncWasmModule, debugSyncWasmModuleSourceMap };
