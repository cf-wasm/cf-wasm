import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { useWorker } from '../utils/worker';

const server = useWorker(import.meta.url);

describe('photonWasmModule on workerd', () => {
	it('should be an instance of WebAssembly.Module', async () => {
		const response = await server.fetch('/module');

		expect(response.status).equals(200);
		expect(await response.json()).toEqual({
			isWasmModule: true,
			userAgent: 'Cloudflare-Workers',
		});
	});
});

describe('resize on workerd', () => {
	it('can resize images', async () => {
		const imageBytes = await readFile(
			new URL('./input-image.jpeg', import.meta.url),
		);

		const response = await server.fetch('/resize', {
			method: 'POST',
			body: imageBytes,
		});

		expect(response.status).equals(200);

		const result = (await response.json()) as Record<string, number>;

		expect(result.outputWidth).equals(Math.floor(result.inputWidth * 0.5));
		expect(result.outputHeight).equals(Math.floor(result.inputHeight * 0.5));
		// Same value as the Node.js test
		expect(result.outputByteLength).equals(11150);
	});
});
