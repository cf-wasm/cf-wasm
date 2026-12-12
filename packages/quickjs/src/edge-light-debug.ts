import {
	DEBUG_SYNC,
	newQuickJSWASMModuleFromVariant,
	newVariant,
	type QuickJSWASMModule,
} from './debug';
import debugSyncWasmModule from './lib/DEBUG_SYNC.wasm?module';
import debugSyncWasmModuleSourceMap from './lib/DEBUG_SYNC.wasm.map.txt.inline';

export const EdgeLightDebugSyncVariant = newVariant(DEBUG_SYNC, {
	wasmModule: debugSyncWasmModule,
	wasmSourceMapData: debugSyncWasmModuleSourceMap,
});

let singletonPromise: Promise<QuickJSWASMModule> | undefined;

export function getQuickJSWASMModule(): Promise<QuickJSWASMModule> {
	singletonPromise ??= newQuickJSWASMModuleFromVariant(
		EdgeLightDebugSyncVariant,
	);
	return singletonPromise;
}

export * from './debug';
export { debugSyncWasmModule };
