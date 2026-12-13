import { describe, expect, it } from 'vitest';
import { useWorker } from '../utils/worker';

const server = useWorker(import.meta.url);

describe('pngWasmModule on workerd', () => {
	it('should be an instance of WebAssembly.Module', async () => {
		const response = await server.fetch('/module');

		expect(response.status).equals(200);
		expect(await response.json()).toEqual({
			isWasmModule: true,
			userAgent: 'Cloudflare-Workers',
		});
	});
});
