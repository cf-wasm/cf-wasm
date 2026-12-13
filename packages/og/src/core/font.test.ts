import { beforeEach, describe, expect, it } from 'vitest';
import {
	CustomFont,
	constructGoogleFontCssUrl,
	GOOGLE_FONT_CSS_DEFAULT_USER_AGENT,
	GoogleFont,
	loadGoogleFont,
	loadGoogleFontCss,
} from './font';
import { FONT_CACHE_MAP } from './maps';
import { createFetch, createStore } from './test-utils';

const fontUrl = 'https://fonts.test/font.ttf';
const fontBytes = new Uint8Array([1, 2, 3, 4]);
const css = `@font-face {
  font-family: 'Test';
  src: url(${fontUrl}) format('truetype');
}`;

/** Creates a fetch function which serves the css and the font */
const createFontFetch = () =>
	createFetch((url) =>
		url === fontUrl ? new Response(fontBytes) : new Response(css),
	);

beforeEach(() => {
	FONT_CACHE_MAP.clear();
});

describe('constructGoogleFontCssUrl', () => {
	it('should use the defaults', () => {
		expect(constructGoogleFontCssUrl('Noto Sans')).equals(
			'https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400',
		);
	});

	it('should use the weight and style', () => {
		expect(
			constructGoogleFontCssUrl('Noto Sans', {
				weight: 700,
				style: 'italic',
			}),
		).equals(
			'https://fonts.googleapis.com/css2?family=Noto+Sans:ital,wght@1,700',
		);
	});

	it('should use the text instead of the subset', () => {
		expect(constructGoogleFontCssUrl('Noto Sans', { text: 'Hi' })).equals(
			'https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400&text=Hi',
		);
	});

	it('should sort the characters of the text and remove the repeated ones', () => {
		const url =
			'https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400&text=%20Hehirt';

		expect(constructGoogleFontCssUrl('Noto Sans', { text: 'Hi there' })).equals(
			url,
		);
		expect(constructGoogleFontCssUrl('Noto Sans', { text: 'there Hi' })).equals(
			url,
		);
		expect(
			constructGoogleFontCssUrl('Noto Sans', { text: 'Hi there, Hi there' }),
		).not.equals(url);
		expect(
			constructGoogleFontCssUrl('Noto Sans', { text: 'Hi there Hi there' }),
		).equals(url);
	});

	it('should not split a character outside the basic multilingual plane', () => {
		expect(constructGoogleFontCssUrl('Noto Sans', { text: '😀a😀' })).equals(
			`https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400&text=a${encodeURIComponent('😀')}`,
		);
	});

	it('should use the version 1 of the api', () => {
		expect(constructGoogleFontCssUrl('Noto Sans', { api: 'v1' })).equals(
			'https://fonts.googleapis.com/css?family=Noto+Sans:400&subset=latin',
		);
		expect(
			constructGoogleFontCssUrl('Noto Sans', {
				api: 'v1',
				weight: 700,
				style: 'italic',
				subset: 'cyrillic',
			}),
		).equals(
			'https://fonts.googleapis.com/css?family=Noto+Sans:700italic&subset=cyrillic',
		);
		expect(
			constructGoogleFontCssUrl('Noto Sans', { api: 'v1', text: 'iH' }),
		).equals('https://fonts.googleapis.com/css?family=Noto+Sans:400&text=Hi');
	});

	it('should not use the subset with the version 2 of the api', () => {
		expect(
			constructGoogleFontCssUrl('Noto Sans', { subset: 'cyrillic' }),
		).equals('https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400');
	});

	it('should throw for an unknown api', () => {
		expect(() =>
			constructGoogleFontCssUrl('Noto Sans', { api: 'v3' as 'v2' }),
		).toThrow(TypeError);
	});

	it('should throw for an invalid font family', () => {
		expect(() => constructGoogleFontCssUrl('  ')).toThrow();
	});
});

describe('loadGoogleFontCss', () => {
	it('should load the css with the user agent', async () => {
		const { requests, fetch } = createFontFetch();

		const result = await loadGoogleFontCss(
			'https://fonts.googleapis.com/css2?family=Test',
			undefined,
			{ fetch, cache: false },
		);

		expect(result).equals(css);
		expect(new Headers(requests[0].init?.headers).get('User-Agent')).equals(
			GOOGLE_FONT_CSS_DEFAULT_USER_AGENT,
		);
	});
});

describe('loadGoogleFont', () => {
	it('should load the font referenced by the css', async () => {
		const { urls, fetch } = createFontFetch();

		const buffer = await loadGoogleFont('Test', { fetch, cache: false });

		expect(new Uint8Array(buffer)).toEqual(fontBytes);
		expect(urls()).toEqual([
			'https://fonts.googleapis.com/css2?family=Test:wght@400',
			fontUrl,
		]);
	});

	it('should keep the loaded font in memory', async () => {
		const { requests, fetch } = createFontFetch();

		await loadGoogleFont('Test', { fetch, cache: false });
		await loadGoogleFont('Test', { fetch, cache: false });

		expect(requests.length).equals(2);
	});

	it('should cache both the css and the font', async () => {
		const { fetch } = createFontFetch();
		const { map, store } = createStore();

		await loadGoogleFont('Test', { fetch, cache: store });

		expect([...map.keys()]).toEqual([
			'https://fonts.googleapis.com/css2?family=Test:wght@400',
			fontUrl,
		]);
	});

	it('should throw if the css has no truetype source', async () => {
		const { fetch } = createFetch(
			() =>
				new Response("src: url(https://fonts.test/a.woff2) format('woff2');"),
		);

		await expect(
			loadGoogleFont('Test', { fetch, cache: false }),
		).rejects.toThrow();
	});
});

describe('GoogleFont', () => {
	it('should load the font using the options', async () => {
		const { urls, fetch } = createFontFetch();
		const font = new GoogleFont('Test', { weight: 700, text: 'Hi' });

		const buffer = await font.load({ fetch, cache: false });

		expect(new Uint8Array(buffer)).toEqual(fontBytes);
		expect(urls()).toEqual([
			'https://fonts.googleapis.com/css2?family=Test:wght@700&text=Hi',
			fontUrl,
		]);
	});

	it('should load the font using the version 1 of the api', async () => {
		const { urls, fetch } = createFontFetch();
		const font = new GoogleFont('Test V1', { api: 'v1', subset: 'cyrillic' });

		const buffer = await font.load({ fetch, cache: false });

		expect(font.api).equals('v1');
		expect(new Uint8Array(buffer)).toEqual(fontBytes);
		expect(urls()).toEqual([
			'https://fonts.googleapis.com/css?family=Test+V1:400&subset=cyrillic',
			fontUrl,
		]);
	});

	it('should load the font only once', async () => {
		const { requests, fetch } = createFontFetch();
		const font = new GoogleFont('Test Once');

		const first = await font.load({ fetch, cache: false });
		const second = await font.load({ fetch, cache: false });

		expect(first).equals(second);
		expect(requests.length).equals(2);
	});

	it('should not share a pending load between the calls', async () => {
		const font = new GoogleFont('Test Pending');
		// A load which never finishes, like the one of a cancelled request
		const pending = createFetch(() => new Promise<Response>(() => {}));
		const { requests, fetch } = createFontFetch();

		void font.load({ fetch: pending.fetch, cache: false });
		const buffer = await font.load({ fetch, cache: false });

		expect(new Uint8Array(buffer)).toEqual(fontBytes);
		expect(pending.requests.length).equals(1);
		expect(requests.length).equals(2);
	});

	it('should load the font again after a failure', async () => {
		const font = new GoogleFont('Test');
		const failing = createFetch(() => new Response('', { status: 500 }));

		await expect(
			font.load({ fetch: failing.fetch, cache: false }),
		).rejects.toThrow();

		const { fetch } = createFontFetch();
		const buffer = await font.load({ fetch, cache: false });

		expect(new Uint8Array(buffer)).toEqual(fontBytes);
	});
});

describe('CustomFont', () => {
	it('should resolve the font from a buffer or a promise', async () => {
		expect(await new CustomFont('Test', fontBytes.buffer).data).equals(
			fontBytes.buffer,
		);
		expect(
			await new CustomFont('Test', Promise.resolve(fontBytes.buffer)).data,
		).equals(fontBytes.buffer);
	});

	it('should call the loader function only once', async () => {
		let calls = 0;
		const font = new CustomFont('Test', async () => {
			calls += 1;
			return fontBytes.buffer;
		});

		expect(calls).equals(0);
		expect(await font.data).equals(fontBytes.buffer);
		expect(await font.data).equals(fontBytes.buffer);
		expect(calls).equals(1);
	});

	it('should call the loader function again after a failure', async () => {
		let calls = 0;
		const font = new CustomFont('Test', async () => {
			calls += 1;
			if (calls === 1) {
				throw new Error('failed');
			}
			return fontBytes.buffer;
		});

		await expect(font.data).rejects.toThrow('failed');
		expect(await font.data).equals(fontBytes.buffer);
		expect(calls).equals(2);
	});

	it('should not share a pending load between the calls', async () => {
		let calls = 0;
		const font = new CustomFont('Test', () => {
			calls += 1;
			// The first load never finishes, like the one of a cancelled request
			return calls === 1
				? new Promise<ArrayBuffer>(() => {})
				: fontBytes.buffer;
		});

		void font.load();

		expect(await font.load()).equals(fontBytes.buffer);
		expect(calls).equals(2);
	});
});
