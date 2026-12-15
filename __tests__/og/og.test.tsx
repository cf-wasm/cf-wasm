import {
	type CacheStore,
	CustomFont,
	GoogleFont,
	ImageResponse,
	loadGoogleFont,
	render,
} from '@cf-wasm/og';
import { htmlToReact } from '@cf-wasm/og/html-to-react';
import { html } from 'satori-html';
import { describe, expect, it, vi } from 'vitest';

describe('CustomFont', () => {
	const customFont = new CustomFont('JetBrains Mono', () =>
		fetch(
			'https://github.com/JetBrains/JetBrainsMono/raw/cd5227bd1f61dff3bbd6c814ceaf7ffd95e947d9/fonts/ttf/JetBrainsMono-Regular.ttf',
		).then((res) => res.arrayBuffer()),
	);

	it('should load font from ArrayBuffer', async () => {
		expect(customFont).property('name').equals('JetBrains Mono');
		expect(customFont).property('weight').equals(400);
		expect(customFont).property('style').equals('normal');
		expect(customFont).property('data').instanceOf(Promise);

		const data = await customFont.data;

		expect(data).instanceOf(ArrayBuffer);
		// The loaded data is reused
		expect(await customFont.load()).equals(data);
		expect(data.byteLength).equals(273900);
	});
});

describe('GoogleFont', () => {
	const googleFont = new GoogleFont('Inclusive Sans');

	it('should load font from Google fonts', async () => {
		expect(googleFont).property('family').equals('Inclusive Sans');
		expect(googleFont).property('name').equals('Inclusive Sans');
		expect(googleFont).property('weight').equals(400);
		expect(googleFont).property('style').equals('normal');
		expect(googleFont).property('subset').equals('latin');
		expect(googleFont).property('data').instanceOf(Promise);

		const data = await googleFont.data;

		expect(data).instanceOf(ArrayBuffer);
		// The loaded data is reused
		expect(await googleFont.load()).equals(data);
		expect(data.byteLength).equals(59512);
	});
});

describe('loadGoogleFont', () => {
	const fontUrl = 'https://fonts.test/font.ttf';
	const fontBytes = new Uint8Array([1, 2, 3, 4]);

	/** Creates a fetch function which serves a fake font, and records the requests */
	const createFetch = () => {
		const requests: { url: string; userAgent: string | null }[] = [];

		const fetchFunction = async (
			input: RequestInfo | URL,
			init?: RequestInit,
		): Promise<Response> => {
			const url = String(input);
			requests.push({
				url,
				userAgent: new Headers(init?.headers).get('User-Agent'),
			});

			return url === fontUrl
				? new Response(fontBytes)
				: new Response(`src: url(${fontUrl}) format('truetype')`);
		};

		return { requests, fetchFunction };
	};

	/** Creates a cache store which keeps the assets in a map */
	const createStore = () => {
		const map = new Map<string, ArrayBuffer>();
		const store: CacheStore = {
			get: (key) => map.get(key),
			set: (key, value) => {
				map.set(key, value);
			},
		};

		return { map, store };
	};

	it('should use the provided fetch for all the requests', async () => {
		const { requests, fetchFunction } = createFetch();

		const buffer = await loadGoogleFont('Test Fetch', {
			fetch: fetchFunction,
			cache: false,
		});

		expect(new Uint8Array(buffer)).toEqual(fontBytes);
		expect(requests.map((request) => request.url)).toEqual([
			'https://fonts.googleapis.com/css2?family=Test+Fetch:wght@400',
			fontUrl,
		]);
		expect(requests[0].userAgent).toBeTypeOf('string');
	});

	it('should put the assets to the provided cache store', async () => {
		const { fetchFunction } = createFetch();
		const { map, store } = createStore();

		await loadGoogleFont('Test Store', { fetch: fetchFunction, cache: store });

		expect([...map.keys()]).toEqual([
			'https://fonts.googleapis.com/css2?family=Test+Store:wght@400',
			fontUrl,
		]);
		expect(new Uint8Array(map.get(fontUrl) as ArrayBuffer)).toEqual(fontBytes);
	});

	it('should get the assets from the provided cache store', async () => {
		const { store } = createStore();

		await loadGoogleFont('Test Cached', {
			fetch: createFetch().fetchFunction,
			cache: store,
		});

		// A different weight has a different css, which points to the same font
		const { requests, fetchFunction } = createFetch();
		const buffer = await loadGoogleFont('Test Cached', {
			weight: 700,
			fetch: fetchFunction,
			cache: store,
		});

		expect(new Uint8Array(buffer)).toEqual(fontBytes);
		// Only the css is requested, the font comes from the cache store
		expect(requests.map((request) => request.url)).toEqual([
			'https://fonts.googleapis.com/css2?family=Test+Cached:wght@700',
		]);
	});

	it('should write to cache using executionCtx if provided', async () => {
		const { fetchFunction } = createFetch();
		const { map, store } = createStore();
		const promises: Promise<unknown>[] = [];

		await loadGoogleFont('Test Context', {
			fetch: fetchFunction,
			cache: store,
			executionCtx: { waitUntil: (promise) => promises.push(promise) },
		});

		expect(promises.length).equals(2);

		await Promise.all(promises);

		expect(map.size).equals(2);
	});

	it('should ignore errors thrown by the cache store', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { requests, fetchFunction } = createFetch();

		const buffer = await loadGoogleFont('Test Broken', {
			fetch: fetchFunction,
			cache: {
				get: () => {
					throw new Error('get failed');
				},
				set: () => {
					throw new Error('set failed');
				},
			},
		});

		expect(new Uint8Array(buffer)).toEqual(fontBytes);
		expect(requests.length).equals(2);
		expect(warn).toHaveBeenCalledTimes(4);

		warn.mockRestore();
	});
});

describe('htmlToReact', () => {
	it('should parse html to react element', () => {
		expect(htmlToReact('Hello World!')).toEqual(<>Hello World!</>);
		expect(htmlToReact('<div>Hello</div>')).toEqual(<div>Hello</div>);
		expect(htmlToReact('<div style="display:flex;">Hello</div>')).toEqual(
			<div style={{ display: 'flex' }}>Hello</div>,
		);
		expect(
			htmlToReact(
				'<div style="display:flex;"><div data-attr="dataset-1" style="color:red">Child 1</div><div data-attr="dataset-2" style="color:blue;">Child 2</div></div>',
			),
		).toEqual(
			<div style={{ display: 'flex' }}>
				<div data-attr="dataset-1" style={{ color: 'red' }}>
					Child 1
				</div>
				<div data-attr="dataset-2" style={{ color: 'blue' }}>
					Child 2
				</div>
			</div>,
		);
	});
});

describe('render', () => {
	const renderer = render(<div>Hello World!</div>);

	it('can convert to svg', async () => {
		const promise1 = renderer.asSvg();
		const promise2 = renderer.asSvg();

		expect(await promise1).equals(await promise2);
		expect(await promise1)
			.property('image')
			.match(/<svg\s[^>]*width="1200".*<\/svg>/i)
			.match(/<svg\s[^>]*height="630".*<\/svg>/i);
		expect(await promise1)
			.property('width')
			.equals(1200);
		expect(await promise1)
			.property('height')
			.equals(630);
		expect(await promise1)
			.property('type')
			.equals('image/svg+xml');
	});

	it('can convert to png', async () => {
		const promise1 = renderer.asPng();
		const promise2 = renderer.asPng();

		expect(await promise1).equals(await promise2);
		expect(await promise1).not.property('pixels');
		expect(await promise1)
			.property('image')
			.instanceOf(Uint8Array);
		expect(await promise1)
			.property('width')
			.equals(1200);
		expect(await promise1)
			.property('height')
			.equals(630);
		expect(await promise1)
			.property('type')
			.equals('image/png');
	});

	it('can include pixels in png', async () => {
		const result = await render(<div>Hello World!</div>, {
			rasterOptions: { includePixels: true },
		}).asPng();

		expect(result.pixels).instanceOf(Uint8Array);
		expect(result.pixels?.length).equals(1200 * 630 * 4);
		expect(result.image).eql((await renderer.asPng()).image);
	});

	it('can fit png to a different width', async () => {
		const result = await render(<div>Hello World!</div>, {
			rasterOptions: { fitTo: { mode: 'width', value: 600 } },
		}).asPng();

		expect(result.width).equals(600);
		expect(result.height).equals(315);
		expect((await render(<div>Hello World!</div>).asSvg()).width).equals(1200);
	});
});

describe('render with an emoji which could not be fetched', () => {
	it('should render without the emoji', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

		const result = await render(<div>Hello 😀</div>, {
			fetch: async () => new Response('Not found', { status: 404 }),
			cache: false,
		}).asSvg();

		expect(result.image).match(/<svg\s[^>]*width="1200".*<\/svg>/i);
		expect(warn).toHaveBeenCalled();

		warn.mockRestore();
	});
});

describe('ImageResponse', () => {
	describe('should render ReactElement', () => {
		const response = new ImageResponse(<div>Hello World!</div>, {
			width: 300,
			height: 200,
			format: 'svg',
		});

		it('Response should have text in svg format', async () => {
			const text = await response.text();

			expect(text)
				.match(/<svg\s[^>]*width="300".*<\/svg>/i)
				.match(/<svg\s[^>]*height="200".*<\/svg>/i);
		});
	});

	describe('should render node returned from htmlToReact', () => {
		const response = new ImageResponse(htmlToReact('<div>Hello World!</div>'), {
			width: 300,
			height: 200,
			format: 'svg',
		});

		it('Response should have text in svg format', async () => {
			const text = await response.text();

			expect(text)
				.match(/<svg\s[^>]*width="300".*<\/svg>/i)
				.match(/<svg\s[^>]*height="200".*<\/svg>/i);
		});
	});

	describe('should render node returned from satori-html', () => {
		const response = new ImageResponse(html('<div>Hello World!</div>'), {
			width: 300,
			height: 200,
			format: 'svg',
		});

		it('Response should have text in svg format', async () => {
			const text = await response.text();

			expect(text)
				.match(/<svg\s[^>]*width="300".*<\/svg>/i)
				.match(/<svg\s[^>]*height="200".*<\/svg>/i);
		});
	});
});
