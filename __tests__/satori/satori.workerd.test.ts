import { describe, expect, it } from 'vitest';
import { useWorker } from '../utils/worker';

const server = useWorker(import.meta.url);

describe('layoutWasmModule on workerd', () => {
	it('should be an instance of WebAssembly.Module', async () => {
		const response = await server.fetch('/module');

		expect(response.status).equals(200);
		expect(await response.json()).toEqual({
			isWasmModule: true,
			userAgent: 'Cloudflare-Workers',
		});
	});
});

describe('satori on workerd', () => {
	it('can convert VNode to SVG', async () => {
		const JetBrainsMonoBuffer = await (
			await fetch(
				'https://github.com/JetBrains/JetBrainsMono/raw/master/fonts/ttf/JetBrainsMono-Regular.ttf',
			)
		).arrayBuffer();

		const response = await server.fetch('/svg', {
			method: 'POST',
			body: JetBrainsMonoBuffer,
		});

		expect(response.status).equals(200);
		// Same value as the Node.js test
		expect((await response.text()).length).equals(3840);
	});
});
