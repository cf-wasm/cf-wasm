import { loadWasm } from '@cf-wasm/internals/load-wasm';
import type { ReactNode } from 'react';
import satoriWasm, { init, type SatoriOptions } from 'satori/standalone';
import { initHarfbuzz } from './harfbuzz';

export type InitInput =
	| RequestInfo
	| URL
	| Response
	| BufferSource
	| Buffer
	| WebAssembly.Module;

export interface VNode {
	type: string;
	props: {
		style?: Record<string, unknown>;
		children?: string | VNode | VNode[];
		[prop: string]: unknown;
	};
}

/** Initializes satori asynchronously */
export function initSatori({
	layout,
	harfbuzz,
	trampolines,
}: {
	layout: InitInput | Promise<InitInput>;
	harfbuzz: InitInput | Promise<InitInput>;
	/**
	 * The precompiled `trampolines.wasm`, which harfbuzz needs to wrap JS callbacks
	 * without compiling wasm at runtime. Required on Cloudflare Workers, where
	 * compiling wasm inside a request isn't allowed.
	 */
	trampolines?: WebAssembly.Module | Promise<WebAssembly.Module>;
}): Promise<void> {
	if (initSatori.initialized) {
		throw new Error(
			'(@cf-wasm/satori): Function already called. The `initSatori()` function can be used only once.',
		);
	}
	if (!layout) {
		throw new Error('(@cf-wasm/satori): Option `layout` is not valid.');
	}
	if (!harfbuzz) {
		throw new Error('(@cf-wasm/satori): Option `harfbuzz` is not valid.');
	}
	initSatori.initialized = true;
	initSatori.promise = (async () => {
		await Promise.all([
			init(await layout),
			initHarfbuzz(
				async (imports) => loadWasm(await harfbuzz, imports),
				await trampolines,
			),
		]);
		initSatori.ready = true;
	})();
	return initSatori.promise;
}

initSatori.promise = null as Promise<void> | null;
/** Indicates whether satori is initialized */
initSatori.initialized = false;
/** Indicates whether satori is ready */
initSatori.ready = false;

/** Ensures satori is ready */
initSatori.ensure = (): Promise<void> => {
	if (!initSatori.promise) {
		throw new Error(
			'(@cf-wasm/satori): Function not called. Call `initSatori()` function first.',
		);
	}
	return initSatori.promise;
};

export async function satori(
	element: ReactNode | VNode,
	options: SatoriOptions,
): Promise<string> {
	await initSatori.ensure();
	return satoriWasm(element as ReactNode, options);
}

export type {
	Font,
	FontStyle,
	FontWeight,
	Locale,
	SatoriNode,
	SatoriOptions,
} from 'satori/standalone';
