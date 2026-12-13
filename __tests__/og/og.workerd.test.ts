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

describe('fetch and cache options on workerd', () => {
	const emojiUrl = (code: string) =>
		`https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/${code}.svg`;

	const renderEmoji = async (emoji: string, query = '') => {
		const response = await server.fetch(
			`/emoji?emoji=${encodeURIComponent(emoji)}${query}`,
		);

		expect(response.status).equals(200);

		return (await response.json()) as { isSvg: boolean; requests: string[] };
	};

	const isCached = async (url: string): Promise<boolean> => {
		const response = await server.fetch(
			`/cached?url=${encodeURIComponent(url)}`,
		);
		return ((await response.json()) as { cached: boolean }).cached;
	};

	it('should use the provided fetch and cache in the Cache api', async () => {
		const result = await renderEmoji('😀');

		expect(result.isSvg).equals(true);
		expect(result.requests).toEqual([emojiUrl('1f600')]);
		// Without an execution context, it is cached before the response is returned
		expect(await isCached(emojiUrl('1f600'))).equals(true);
	});

	it('should cache after the response is returned when executionCtx is passed', async () => {
		const result = await renderEmoji('😎', '&ctx');

		expect(result.isSvg).equals(true);
		expect(result.requests).toEqual([emojiUrl('1f60e')]);

		await expect
			.poll(() => isCached(emojiUrl('1f60e')), { timeout: 5000 })
			.equals(true);
	});

	it('should use the provided cache store', async () => {
		const result = await renderEmoji('🚀', '&memory');

		expect(result.isSvg).equals(true);
		expect(result.requests).toEqual([emojiUrl('1f680')]);

		const response = await server.fetch('/memory');

		expect(await response.json()).toEqual({ keys: [emojiUrl('1f680')] });
		expect(await isCached(emojiUrl('1f680'))).equals(false);
	});
});
