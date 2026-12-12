// satori inlines harfbuzzjs, whose Emscripten factory runs on import and tries
// to locate and fetch `harfbuzz.wasm` itself, which can't work on workerd.
// At build time (see tsdown.config.ts) satori's harfbuzz promise is replaced
// with `setHarfBuzz()`, so the factory only runs once `initHarfBuzz()`
// provides a compiled module.

type Factory = (options: Record<string, unknown>) => Promise<unknown>;
type Wrap = (instance: unknown) => unknown;

let factory: Factory | undefined;
let wrap: Wrap | undefined;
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

export function initHarfbuzz(
	callback: (imports: WebAssembly.Imports) => Promise<{
		instance: WebAssembly.Instance;
		module: WebAssembly.Module;
	}>,
): Promise<unknown> {
	if (!factory || !wrap) {
		throw new Error('(@cf-wasm/satori): harfbuzz is not available.');
	}
	const hbjs = wrap;
	factory({
		instantiateWasm(
			imports: WebAssembly.Imports,
			done: (
				instance: WebAssembly.Instance,
				module: WebAssembly.Module,
			) => void,
		) {
			callback(imports).then(
				({ instance, module }) => done(instance, module),
				reject,
			);
			return {};
		},
	}).then((instance) => {
		resolve(hbjs(instance));
	}, reject);
	return harfbuzz;
}
