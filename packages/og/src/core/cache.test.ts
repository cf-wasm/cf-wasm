import { afterEach, describe, expect, it, vi } from 'vitest';
import { cacheApiStore } from './cache';
import { decode, encode } from './test-utils';

const url = 'https://assets.test/asset.txt';

/** Stubs the global `caches` with caches which keep the responses in maps */
function stubCaches() {
	const stores = new Map<string, Map<string, Response>>();

	vi.stubGlobal('caches', {
		open: async (name: string) => {
			const store = stores.get(name) ?? new Map<string, Response>();
			stores.set(name, store);

			return {
				match: async (key: string) => store.get(key)?.clone(),
				put: async (key: string, response: Response) => {
					store.set(key, response);
				},
			};
		},
	});

	return stores;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('cacheApiStore', () => {
	it('should do nothing when the Cache api is not supported', async () => {
		const store = cacheApiStore();

		await store.set(url, encode('asset'));

		expect(await store.get(url)).equals(undefined);
	});

	it('should put and get the asset', async () => {
		stubCaches();
		const store = cacheApiStore();

		expect(await store.get(url)).equals(undefined);

		await store.set(url, encode('asset'));

		expect(decode((await store.get(url)) as ArrayBuffer)).equals('asset');
		// It can be read more than once
		expect(decode((await store.get(url)) as ArrayBuffer)).equals('asset');
	});

	it('should use the default name and Cache-Control header', async () => {
		const stores = stubCaches();

		await cacheApiStore().set(url, encode('asset'));

		expect([...stores.keys()]).toEqual(['cf-wasm-og-cache']);
		expect(
			stores.get('cf-wasm-og-cache')?.get(url)?.headers.get('Cache-Control'),
		).equals('public, max-age=604800, s-maxage=43200');
	});

	it('should use the provided name and Cache-Control header', async () => {
		const stores = stubCaches();
		const store = cacheApiStore({
			name: 'custom',
			cacheControl: 'public, max-age=60',
		});

		await store.set(url, encode('asset'));

		expect([...stores.keys()]).toEqual(['custom']);
		expect(stores.get('custom')?.get(url)?.headers.get('Cache-Control')).equals(
			'public, max-age=60',
		);
	});

	it('should ignore a cached response which is not OK', async () => {
		const stores = stubCaches();
		const store = cacheApiStore();

		await store.set(url, encode('asset'));
		stores
			.get('cf-wasm-og-cache')
			?.set(url, new Response('Not found', { status: 404 }));

		expect(await store.get(url)).equals(undefined);
	});
});
