import { loadWasm } from '@cf-wasm/internals/load-wasm';
import { afterEach, describe, expect, it, vi } from 'vitest';

// (module (import "env" "offset" (global i32)) (func (export "add") (param i32 i32) (result i32)
//   local.get 0 local.get 1 i32.add global.get 0 i32.add))
const bytes = new Uint8Array([
	0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00, 0x01, 0x07, 0x01, 0x60, 0x02,
	0x7f, 0x7f, 0x01, 0x7f, 0x02, 0x0f, 0x01, 0x03, 0x65, 0x6e, 0x76, 0x06, 0x6f,
	0x66, 0x66, 0x73, 0x65, 0x74, 0x03, 0x7f, 0x00, 0x03, 0x02, 0x01, 0x00, 0x07,
	0x07, 0x01, 0x03, 0x61, 0x64, 0x64, 0x00, 0x00, 0x0a, 0x0c, 0x01, 0x0a, 0x00,
	0x20, 0x00, 0x20, 0x01, 0x6a, 0x23, 0x00, 0x6a, 0x0b,
]);

const imports = {
	env: { offset: new WebAssembly.Global({ value: 'i32' }, 10) },
};

type Add = (a: number, b: number) => number;

function add(source: WebAssembly.WebAssemblyInstantiatedSource): Add {
	return source.instance.exports.add as Add;
}

function wasmResponse(contentType = 'application/wasm', status = 200) {
	return new Response(bytes, {
		status,
		headers: { 'Content-Type': contentType },
	});
}

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe('loadWasm', () => {
	it('should instantiate a WebAssembly.Module', async () => {
		const module = new WebAssembly.Module(bytes);
		const result = await loadWasm(module, imports);

		expect(result.module).equals(module);
		expect(result.instance).instanceOf(WebAssembly.Instance);
		expect(add(result)(1, 2)).equals(13);
	});

	it('should instantiate an ArrayBuffer', async () => {
		const result = await loadWasm(bytes.slice().buffer, imports);

		expect(result.module).instanceOf(WebAssembly.Module);
		expect(add(result)(1, 2)).equals(13);
	});

	it('should instantiate a typed array', async () => {
		const result = await loadWasm(bytes, imports);

		expect(add(result)(2, 3)).equals(15);
	});

	it('should instantiate a Response with streaming', async () => {
		const streaming = vi.spyOn(WebAssembly, 'instantiateStreaming');
		const result = await loadWasm(wasmResponse(), imports);

		expect(streaming).toHaveBeenCalledOnce();
		expect(add(result)(1, 2)).equals(13);
	});

	it('should fall back to WebAssembly.instantiate for a wrong MIME type', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const streaming = vi.spyOn(WebAssembly, 'instantiateStreaming');
		const result = await loadWasm(
			wasmResponse('application/octet-stream'),
			imports,
		);

		expect(streaming).not.toHaveBeenCalled();
		expect(warn).toHaveBeenCalledOnce();
		expect(add(result)(1, 2)).equals(13);
	});

	it('should fall back to WebAssembly.instantiate for MIME type parameters', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const streaming = vi.spyOn(WebAssembly, 'instantiateStreaming');
		const result = await loadWasm(
			wasmResponse('application/wasm; charset=utf-8'),
			imports,
		);

		expect(streaming).not.toHaveBeenCalled();
		expect(add(result)(1, 2)).equals(13);
	});

	it('should throw for a non-OK Response', async () => {
		await expect(
			loadWasm(wasmResponse('application/wasm', 404), imports),
		).rejects.toThrow(/Failed to load Wasm.*404/);
	});

	it('should fetch a string, URL or Request', async () => {
		const fetchMock = vi.fn(async () => wasmResponse());
		vi.stubGlobal('fetch', fetchMock);

		const url = 'https://example.com/add.wasm';
		for (const input of [url, new URL(url), new Request(url)]) {
			const result = await loadWasm(input, imports);
			expect(add(result)(1, 2)).equals(13);
		}

		expect(fetchMock).toHaveBeenCalledTimes(3);
	});

	it('should reject when imports are missing', async () => {
		await expect(loadWasm(bytes, {})).rejects.toThrow();
	});
});
