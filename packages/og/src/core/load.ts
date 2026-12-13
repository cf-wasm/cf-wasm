import {
	type CacheStore,
	DEFAULT_CACHE_STORE,
	type ExecutionContext,
} from './cache';
import { FetchError } from './errors';
import type { MayBePromise } from './types';

/** Represents a function for making requests, like `fetch` */
export type FetchFunction = (
	input: RequestInfo | URL,
	init?: RequestInit,
) => MayBePromise<Response>;

/** An interface representing options for loading assets (i.e. fonts and emojis) */
export interface LoadOptions {
	/**
	 * A function to be used instead of `fetch` for all the requests
	 */
	fetch?: FetchFunction;

	/**
	 * The {@link CacheStore} for caching the downloaded assets,
	 * or `false` to disable caching.
	 *
	 * Uses the `Cache` api by default if it is supported.
	 */
	cache?: CacheStore | false;

	/**
	 * The execution context of the current request.
	 *
	 * If provided, the assets are written to cache
	 * after the response has been returned.
	 */
	executionCtx?: ExecutionContext;
}

/**
 * Loads an asset, from cache if it is cached otherwise by making a request
 *
 * @param url The url of the asset
 * @param init The options for the request
 * @param options The {@link LoadOptions}
 *
 * @returns A promise which resolves to the asset as {@link ArrayBuffer}
 */
export async function loadAsset(
	url: string,
	init?: RequestInit,
	{ fetch: fetchFunction, cache, executionCtx }: LoadOptions = {},
): Promise<ArrayBuffer> {
	const store = cache === false ? undefined : (cache ?? DEFAULT_CACHE_STORE);

	if (store) {
		try {
			const cached = await store.get(url);

			if (cached) {
				return cached;
			}
		} catch (e) {
			console.warn(
				`(@cf-wasm/og) [ WARN ] Failed to get \`${url}\` from cache.\n`,
				e,
			);
		}
	}

	let buffer: ArrayBuffer;

	try {
		const response = await (fetchFunction
			? fetchFunction(url, init)
			: fetch(url, init));

		if (!response.ok) {
			throw new FetchError(
				`Response was not successful (status: \`${response.status}\`, statusText: \`${response.statusText}\`)`,
				{ response },
			);
		}

		buffer = await response.arrayBuffer();
	} catch (e) {
		throw new FetchError(`An error occurred while fetching \`${url}\``, {
			cause: e,
			response: e instanceof FetchError ? e.response : undefined,
		});
	}

	if (store) {
		const promise = (async () => store.set(url, buffer))().catch((e) => {
			console.warn(
				`(@cf-wasm/og) [ WARN ] Failed to put \`${url}\` to cache.\n`,
				e,
			);
		});

		if (executionCtx) {
			executionCtx.waitUntil(promise);
		} else {
			await promise;
		}
	}

	return buffer;
}
