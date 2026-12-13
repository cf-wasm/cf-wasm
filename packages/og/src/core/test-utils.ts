import type { CacheStore } from './cache';
import type { FetchFunction } from './load';

/** A request recorded by the fetch function created using {@link createFetch} */
export interface RecordedRequest {
	url: string;
	init: RequestInit | undefined;
}

/**
 * Creates a fetch function which records the requests
 *
 * @param respond A function which provides the response for a url
 */
export function createFetch(
	respond: (url: string) => Response | Promise<Response>,
): {
	requests: RecordedRequest[];
	urls: () => string[];
	fetch: FetchFunction;
} {
	const requests: RecordedRequest[] = [];

	return {
		requests,
		urls: () => requests.map((request) => request.url),
		fetch: (input, init) => {
			const url = String(input);
			requests.push({ url, init });
			return respond(url);
		},
	};
}

/** Creates a cache store which keeps the assets in a map */
export function createStore(entries: Record<string, ArrayBuffer> = {}): {
	map: Map<string, ArrayBuffer>;
	store: CacheStore;
} {
	const map = new Map(Object.entries(entries));

	return {
		map,
		store: {
			get: (key) => map.get(key),
			set: (key, value) => {
				map.set(key, value);
			},
		},
	};
}

/** Encodes a string to {@link ArrayBuffer} */
export function encode(text: string): ArrayBuffer {
	return new TextEncoder().encode(text).buffer as ArrayBuffer;
}

/** Decodes an {@link ArrayBuffer} to string */
export function decode(buffer: ArrayBuffer): string {
	return new TextDecoder().decode(buffer);
}
