import { afterEach, describe, expect, it, vi } from 'vitest';
import { FetchError } from './errors';
import { loadAsset } from './load';
import { createFetch, createStore, decode, encode } from './test-utils';

const url = 'https://assets.test/asset.txt';

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe('loadAsset', () => {
	it('should fetch the asset using the provided fetch', async () => {
		const { requests, fetch } = createFetch(() => new Response('asset'));
		const buffer = await loadAsset(
			url,
			{ headers: { 'User-Agent': 'test' } },
			{ fetch, cache: false },
		);

		expect(decode(buffer)).equals('asset');
		expect(requests).toEqual([
			{
				url,
				init: {
					method: 'GET',
					headers: new Headers({ 'User-Agent': 'test' }),
					redirect: 'follow',
				},
			},
		]);
	});

	it('should call the fetch with a `URL` and the same options without headers', async () => {
		const fetch = vi.fn(async () => new Response('asset'));

		await loadAsset(url, undefined, { fetch, cache: false });

		expect(fetch).toHaveBeenCalledExactlyOnceWith(new URL(url), {
			method: 'GET',
			headers: new Headers(),
			redirect: 'follow',
		});
	});

	it('should pass only the supported options', async () => {
		const fetch = vi.fn(async () => new Response('asset'));

		await loadAsset(
			url,
			// @ts-expect-error only `headers` and `redirect` are supported
			{ redirect: 'error', method: 'POST', body: 'x', cache: 'no-store' },
			{ fetch, cache: false },
		);

		expect(fetch).toHaveBeenCalledExactlyOnceWith(new URL(url), {
			method: 'GET',
			headers: new Headers(),
			redirect: 'error',
		});
	});

	it('should use the global fetch by default', async () => {
		const fetchMock = vi.fn(async () => new Response('asset'));
		vi.stubGlobal('fetch', fetchMock);

		const buffer = await loadAsset(url, undefined, { cache: false });

		expect(decode(buffer)).equals('asset');
		expect(fetchMock).toHaveBeenCalledExactlyOnceWith(new URL(url), {
			method: 'GET',
			headers: new Headers(),
			redirect: 'follow',
		});
	});

	it('should return the asset from cache without fetching', async () => {
		const { requests, fetch } = createFetch(() => new Response('fetched'));
		const { store } = createStore({ [url]: encode('cached') });

		const buffer = await loadAsset(url, undefined, { fetch, cache: store });

		expect(decode(buffer)).equals('cached');
		expect(requests).toEqual([]);
	});

	it('should put the fetched asset to cache', async () => {
		const { fetch } = createFetch(() => new Response('asset'));
		const { map, store } = createStore();

		await loadAsset(url, undefined, { fetch, cache: store });

		expect([...map.keys()]).toEqual([url]);
		expect(decode(map.get(url) as ArrayBuffer)).equals('asset');
	});

	it('should not use the cache if it is disabled', async () => {
		const { requests, fetch } = createFetch(() => new Response('asset'));
		const caches = { open: vi.fn() };
		vi.stubGlobal('caches', caches);

		await loadAsset(url, undefined, { fetch, cache: false });

		expect(requests.length).equals(1);
		expect(caches.open).not.toHaveBeenCalled();
	});

	it('should work when the Cache api is not supported', async () => {
		const { fetch } = createFetch(() => new Response('asset'));

		expect(typeof caches).equals('undefined');
		expect(decode(await loadAsset(url, undefined, { fetch }))).equals('asset');
	});

	it('should wait for the asset to be cached without an execution context', async () => {
		const { fetch } = createFetch(() => new Response('asset'));
		let cached = false;

		await loadAsset(url, undefined, {
			fetch,
			cache: {
				get: () => undefined,
				set: async () => {
					await new Promise((resolve) => setTimeout(resolve, 10));
					cached = true;
				},
			},
		});

		expect(cached).equals(true);
	});

	it('should cache the asset using the execution context if provided', async () => {
		const { fetch } = createFetch(() => new Response('asset'));
		const { map, store } = createStore();
		const promises: Promise<unknown>[] = [];

		await loadAsset(url, undefined, {
			fetch,
			cache: store,
			executionCtx: { waitUntil: (promise) => promises.push(promise) },
		});

		expect(promises.length).equals(1);

		await Promise.all(promises);

		expect(map.has(url)).equals(true);
	});

	it('should fetch the asset if the cache store fails to get', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { fetch } = createFetch(() => new Response('asset'));

		const buffer = await loadAsset(url, undefined, {
			fetch,
			cache: {
				get: () => {
					throw new Error('get failed');
				},
				set: () => {},
			},
		});

		expect(decode(buffer)).equals('asset');
		expect(warn).toHaveBeenCalledOnce();
	});

	it('should return the asset if the cache store fails to set', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { fetch } = createFetch(() => new Response('asset'));

		const buffer = await loadAsset(url, undefined, {
			fetch,
			cache: {
				get: () => undefined,
				set: () => Promise.reject(new Error('set failed')),
			},
		});

		expect(decode(buffer)).equals('asset');
		expect(warn).toHaveBeenCalledOnce();
	});

	it('should throw FetchError for a non-OK response', async () => {
		const { fetch } = createFetch(
			() => new Response('Not found', { status: 404 }),
		);
		const { map, store } = createStore();

		const error = await loadAsset(url, undefined, {
			fetch,
			cache: store,
		}).catch((e) => e);

		expect(error).instanceOf(FetchError);
		expect(error.message).contains(url);
		expect(error.response).instanceOf(Response);
		expect(error.response.status).equals(404);
		expect(error.cause).instanceOf(FetchError);
		// A failed response is never cached
		expect(map.size).equals(0);
	});

	it('should throw FetchError if fetch throws', async () => {
		const cause = new TypeError('network error');
		const { fetch } = createFetch(() => {
			throw cause;
		});

		const error = await loadAsset(url, undefined, {
			fetch,
			cache: false,
		}).catch((e) => e);

		expect(error).instanceOf(FetchError);
		expect(error.cause).equals(cause);
		expect(error.response).equals(undefined);
	});
});
