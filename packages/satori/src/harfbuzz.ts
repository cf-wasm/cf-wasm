// satori inlines harfbuzzjs, whose Emscripten factory runs on import and tries
// to locate and fetch `harfbuzz.wasm` itself, which can't work on workerd.
// At build time (see tsdown.config.ts) satori's harfbuzz promise is replaced
// with `setHarfBuzz()`, so the factory only runs once `initHarfBuzz()`
// provides a compiled module.
//
// harfbuzzjs also passes JS callbacks to wasm through Emscripten's `addFunction`,
// which compiles a small wasm module for each one. workerd forbids compiling wasm
// inside a request, so the patched build calls `wrapFunction()` first, which
// instantiates the precompiled `trampolines.wasm` instead.

type Factory = (options: Record<string, unknown>) => Promise<unknown>;
type Wrap = (instance: unknown) => unknown;

let factory: Factory | undefined;
let wrap: Wrap | undefined;
let trampolines: WebAssembly.Module | undefined;
let signatures: Set<string> | undefined;
let resolve: (value: unknown) => void;
let reject: (reason: unknown) => void;

const harfbuzz = new Promise<unknown>((res, rej) => {
	resolve = res;
	reject = rej;
});

/** Called by the patched satori build in place of harfbuzzjs's own init */
export function setHarfbuzz(
	createHarfBuzz: Factory,
	hbjs: Wrap,
): Promise<unknown> {
	factory = createHarfBuzz;
	wrap = hbjs;
	return harfbuzz;
}

/**
 * Called by the patched satori build in place of Emscripten's
 * `convertJsFunctionToWasm()`. Returns `undefined` to fall back to it,
 * when there are no trampolines or none for `signature`.
 */
export function wrapFunction(
	fn: (...args: never[]) => unknown,
	signature: string,
): unknown {
	if (!trampolines || !signatures?.has(signature)) {
		return undefined;
	}
	const imports: Record<string, typeof fn> = {};
	for (const name of signatures) {
		imports[name] = fn;
	}
	return new WebAssembly.Instance(trampolines, { e: imports }).exports[
		signature
	];
}

export function initHarfbuzz(
	callback: (imports: WebAssembly.Imports) => Promise<{
		instance: WebAssembly.Instance;
		module: WebAssembly.Module;
	}>,
	trampolinesModule?: WebAssembly.Module,
): Promise<unknown> {
	if (!factory || !wrap) {
		throw new Error('(@cf-wasm/satori): harfbuzz is not available.');
	}
	if (trampolinesModule) {
		trampolines = trampolinesModule;
		signatures = new Set(
			WebAssembly.Module.exports(trampolinesModule).map(({ name }) => name),
		);
	}
	const hbjs = wrap;
	// Errors thrown in these callbacks must reject `harfbuzz`,
	// otherwise satori waits for it forever
	factory({
		instantiateWasm(
			imports: WebAssembly.Imports,
			done: (
				instance: WebAssembly.Instance,
				module: WebAssembly.Module,
			) => void,
		) {
			callback(imports)
				.then(({ instance, module }) => done(instance, module))
				.catch(reject);
			return {};
		},
	})
		.then((instance) => resolve(hbjs(instance)))
		.catch(reject);
	return harfbuzz;
}
