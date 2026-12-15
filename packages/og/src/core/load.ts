import {
	type CacheStore,
	DEFAULT_CACHE_STORE,
	type ExecutionContext,
} from './cache';
import { FetchError } from './errors';
import type { MayBePromise } from './types';

/** The options every request is made with, all of them always set */
export interface FetchInit {
	method: 'GET';
	headers: Headers;
	redirect: RequestRedirect;
}

/** The request options {@link loadAsset} supports, the rest are set by it */
export interface LoadAssetInit {
	headers?: HeadersInit;
	/** @default 'follow' */
	redirect?: RequestRedirect;
}

/**
 * Represents a function for making requests, like `fetch`.
 *
 * It is always called with the url as a {@link URL} and a {@link FetchInit}.
 */
export type FetchFunction = (
	input: URL,
	init: FetchInit,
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
 * @param init The {@link LoadAssetInit} for the request
 * @param options The {@link LoadOptions}
 *
 * @returns A promise which resolves to the asset as {@link ArrayBuffer}
 */
export async function loadAsset(
	url: string,
	init?: LoadAssetInit,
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
		// Only the supported options are passed, so the request is always the same shape
		const fetchInit: FetchInit = {
			method: 'GET',
			headers: new Headers(init?.headers),
			redirect: init?.redirect ?? 'follow',
		};
		const response = await (fetchFunction ?? fetch)(new URL(url), fetchInit);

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
