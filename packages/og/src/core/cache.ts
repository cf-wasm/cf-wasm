import type { MayBePromise } from './types';

/** The execution context interface */
export interface ExecutionContext {
	waitUntil(promise: Promise<unknown>): void;
}

/**
 * An interface representing a store for caching the assets downloaded
 * during rendering (i.e. fonts and emojis).
 *
 * It can be implemented for any storage, for example a database:
 *
 * ```ts
 * const store: CacheStore = {
 *   get: async (key) => (await env.KV.get(key, "arrayBuffer")) ?? undefined,
 *   set: (key, value) => env.KV.put(key, value),
 * };
 * ```
 */
export interface CacheStore {
	/**
	 * Gets a cached asset
	 *
	 * @param key The cache key, it is the url of the asset
	 *
	 * @returns The asset if it is cached, otherwise `undefined`
	 */
	get(key: string): MayBePromise<ArrayBuffer | undefined>;

	/**
	 * Caches an asset
	 *
	 * @param key The cache key, it is the url of the asset
	 * @param value The asset
	 */
	set(key: string, value: ArrayBuffer): MayBePromise<void>;
}

/** An interface representing options for {@link cacheApiStore} */
export interface CacheApiStoreOptions {
	/**
	 * The name of the {@link Cache} to be opened
	 *
	 * @default 'cf-wasm-og-cache'
	 */
	name?: string;

	/**
	 * The `Cache-Control` header to set for the cached assets
	 *
	 * @default 'public, max-age=604800, s-maxage=43200'
	 */
	cacheControl?: string;
}

/**
 * Creates a {@link CacheStore} which uses the {@link Cache} api.
 *
 * It does nothing if the {@link Cache} api is not supported
 * in current environment.
 *
 * @param options The {@link CacheApiStoreOptions}
 *
 * @returns The {@link CacheStore}
 */
export function cacheApiStore({
	name = 'cf-wasm-og-cache',
	cacheControl = 'public, max-age=604800, s-maxage=43200',
}: CacheApiStoreOptions = {}): CacheStore {
	return {
		async get(key) {
			if (typeof caches === 'undefined') {
				return undefined;
			}

			const store = await caches.open(name);
			const response = await store.match(key);

			return response?.ok ? response.arrayBuffer() : undefined;
		},
		async set(key, value) {
			if (typeof caches === 'undefined') {
				return;
			}

			const store = await caches.open(name);

			await store.put(
				key,
				new Response(value, {
					headers: {
						'Cache-Control': cacheControl,
						'Content-Type': 'application/octet-stream',
					},
				}),
			);
		},
	};
}

/** The {@link CacheStore} used when none is provided */
export const DEFAULT_CACHE_STORE = cacheApiStore();
