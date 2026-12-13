import { describe, expect, it } from 'vitest';
import { useWorker } from '../utils/worker';

const server = useWorker(import.meta.url);

describe('ImageResponse on workerd', () => {
	it('should run on workerd', async () => {
		const response = await server.fetch('/runtime');

		expect(await response.json()).toEqual({
			userAgent: 'Cloudflare-Workers',
		});
	});

	it('Response should have text in svg format', async () => {
		const response = await server.fetch('/svg');

		expect(response.status).equals(200);
		expect(response.headers.get('Content-Type')).equals('image/svg+xml');
		expect(await response.text())
			.match(/<svg\s[^>]*width="300".*<\/svg>/i)
			.match(/<svg\s[^>]*height="200".*<\/svg>/i);
	});

	it('Response should have an image in png format', async () => {
		const response = await server.fetch('/png');

		expect(response.status).equals(200);
		expect(response.headers.get('Content-Type')).equals('image/png');

		const bytes = new Uint8Array(await response.arrayBuffer());
		const view = new DataView(bytes.buffer);

		// PNG signature, followed by the width and height in the IHDR chunk
		expect([...bytes.subarray(0, 8)]).toEqual([
			0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
		]);
		expect(view.getUint32(16)).equals(300);
		expect(view.getUint32(20)).equals(200);
	});
});
