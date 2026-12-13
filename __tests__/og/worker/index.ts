import { type CacheStore, ImageResponse } from '@cf-wasm/og';
import { htmlToReact } from '@cf-wasm/og/html-to-react';

interface ExecutionContext {
	waitUntil(promise: Promise<unknown>): void;
}

/** A cache store which keeps the assets in memory */
const memory = new Map<string, ArrayBuffer>();
const memoryStore: CacheStore = {
	get: (key) => memory.get(key),
	set: (key, value) => {
		memory.set(key, value);
	},
};

export default {
	async fetch(
		request: Request,
		_env: unknown,
		ctx: ExecutionContext,
	): Promise<Response> {
		const { pathname, searchParams } = new URL(request.url);
		const withCtx = searchParams.has('ctx');

		if (pathname === '/runtime') {
			return Response.json({ userAgent: navigator.userAgent });
		}

		if (pathname === '/svg' || pathname === '/png') {
			return new ImageResponse(htmlToReact('<div>Hello World!</div>'), {
				width: 300,
				height: 200,
				format: pathname === '/svg' ? 'svg' : 'png',
			});
		}

		// Renders an emoji, which is loaded from a CDN during rendering
		if (pathname === '/emoji') {
			const requests: string[] = [];

			const response = await ImageResponse.async(
				htmlToReact(`<div>${searchParams.get('emoji')}</div>`),
				{
					width: 300,
					height: 200,
					format: 'svg',
					executionCtx: withCtx ? ctx : undefined,
					cache: searchParams.has('memory') ? memoryStore : undefined,
					fetch: (input, init) => {
						requests.push(String(input));
						return fetch(input, init);
					},
				},
			);

			return Response.json({
				isSvg: /<svg\s[^>]*width="300".*<\/svg>/i.test(await response.text()),
				requests,
			});
		}

		// Reports whether a url is in the `Cache` used by default
		if (pathname === '/cached') {
			const store = await caches.open('cf-wasm-og-cache');
			const response = await store.match(searchParams.get('url') as string);

			return Response.json({ cached: response !== undefined });
		}

		// Reports the urls in the memory store
		if (pathname === '/memory') {
			return Response.json({ keys: [...memory.keys()] });
		}

		return new Response('Not found', { status: 404 });
	},
};
