export type WasmSource =
	| RequestInfo
	| URL
	| Response
	| BufferSource
	| WebAssembly.Module;

export async function loadWasm(
	input: WasmSource,
	imports: WebAssembly.Imports,
): Promise<WebAssembly.WebAssemblyInstantiatedSource> {
	if (input instanceof WebAssembly.Module) {
		const instance = await WebAssembly.instantiate(input, imports);
		return { instance, module: input };
	}

	const source = isFetchable(input) ? await fetch(input) : input;

	if (typeof Response === 'function' && source instanceof Response) {
		return instantiateResponse(source, imports);
	}

	return WebAssembly.instantiate(source as BufferSource, imports);
}

function isFetchable(input: WasmSource): input is RequestInfo | URL {
	return (
		typeof input === 'string' ||
		(typeof Request === 'function' && input instanceof Request) ||
		(typeof URL === 'function' && input instanceof URL)
	);
}

async function instantiateResponse(
	response: Response,
	imports: WebAssembly.Imports,
): Promise<WebAssembly.WebAssemblyInstantiatedSource> {
	if (!response.ok) {
		throw new Error(
			`Failed to load Wasm from ${response.url || 'response'}: ${response.status} ${response.statusText}`,
		);
	}

	if (typeof WebAssembly.instantiateStreaming === 'function') {
		// Some runtimes (e.g. Node.js) reject any value but exactly `application/wasm`,
		// even with parameters such as `; charset=utf-8`
		if (response.headers.get('Content-Type') === 'application/wasm') {
			return WebAssembly.instantiateStreaming(response, imports);
		}

		console.warn(
			'`WebAssembly.instantiateStreaming` requires Wasm to be served with the `application/wasm` MIME type. Falling back to `WebAssembly.instantiate`, which is slower.',
		);
	}

	return WebAssembly.instantiate(await response.arrayBuffer(), imports);
}
