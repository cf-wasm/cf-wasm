import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadDynamicAsset, loadSatoriAsset } from './asset';
import type { CacheStore } from './cache';
import type { EmojiType } from './emoji';
import type { FetchInit } from './load';
import { ASSET_CACHE_MAP, EMOJI_CACHE_MAP, FONT_CACHE_MAP } from './maps';
import type { Font } from './satori';
import { createFetch } from './test-utils';

const svg = '<svg xmlns="http://www.w3.org/2000/svg"></svg>';
const fontUrl = 'https://fonts.test/font.ttf';
const fontBytes = new Uint8Array([1, 2, 3, 4]);

/** The unicode ranges of the fonts, used for detecting the font of a character */
const unicodeRanges: Record<string, string> = {
	'Noto Sans': 'U+0061',
	'Noto Sans Thai': 'U+0e01-0e5b',
	'Noto Sans JP': 'U+3042',
	'Noto Sans SC': 'U+4f60',
	'Noto Sans Symbols': 'U+2600',
	'Noto Sans Symbols 2': 'U+2b50',
};

/** Creates the css used for detecting the font of a character */
const createDetectorCss = (url: string) =>
	new URL(url).searchParams
		.getAll('family')
		.map(
			(family) => `@font-face {
  font-family: '${family}';
  src: url(https://fonts.test/font.woff2) format('woff2');
  unicode-range: ${unicodeRanges[family] ?? 'U+10ffff'};
}`,
		)
		.join('\n');

/** Creates a fetch function which serves emojis, css and fonts */
const createAssetFetch = () =>
	createFetch((url) => {
		if (url.startsWith('https://cdn.jsdelivr.net/')) {
			return new Response(svg);
		}
		if (url === fontUrl) {
			return new Response(fontBytes);
		}
		return url.includes('display=swap')
			? new Response(createDetectorCss(url))
			: new Response(`src: url(${fontUrl}) format('truetype');`);
	});

beforeEach(() => {
	ASSET_CACHE_MAP.clear();
	EMOJI_CACHE_MAP.clear();
	FONT_CACHE_MAP.clear();
});

describe('loadSatoriAsset', () => {
	it('should load an emoji as a data uri', async () => {
		const { urls, fetch } = createAssetFetch();

		const asset = await loadSatoriAsset('emoji', '😀', 'twemoji', {
			fetch,
			cache: false,
		});

		expect(asset).equals(`data:image/svg+xml;base64,${btoa(svg)}`);
		expect(urls()).toEqual([
			'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f600.svg',
		]);
	});

	it('should load the font for the text of a language', async () => {
		const { urls, fetch } = createAssetFetch();

		const asset = (await loadSatoriAsset('th-TH', 'สวัสดี', undefined, {
			fetch,
			cache: false,
		})) as Font[];

		expect(asset.length).equals(1);
		expect(asset[0]).toMatchObject({
			name: 'satori_th-TH_Noto+Sans+Thai_fallback_สวัสดี',
			weight: 400,
			style: 'normal',
			lang: 'th-TH',
		});
		expect(new Uint8Array(asset[0].data as ArrayBuffer)).toEqual(fontBytes);
		// The characters of the text are sorted, and the repeated ones are removed
		expect(urls()).toEqual([
			'https://fonts.googleapis.com/css2?family=Noto+Sans+Thai&display=swap',
			`https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400&text=${encodeURIComponent('\u0e14\u0e27\u0e2a\u0e31\u0e35')}`,
			fontUrl,
		]);
	});

	it('should use the language code of the font which is loaded', async () => {
		const { fetch } = createAssetFetch();

		const asset = (await loadSatoriAsset(
			'ja-JP|zh-CN|zh-TW|zh-HK',
			'你',
			undefined,
			{ fetch, cache: false },
		)) as Font[];

		expect(asset.map(({ name, lang }) => ({ name, lang }))).toEqual([
			{ name: 'satori_zh-CN_Noto+Sans+SC_fallback_你', lang: 'zh-CN' },
		]);
	});

	it('should use the language code for all of its fonts', async () => {
		const { fetch } = createAssetFetch();

		const asset = (await loadSatoriAsset('symbol', '☀⭐', undefined, {
			fetch,
			cache: false,
		})) as Font[];

		expect(asset.map(({ name, lang }) => ({ name, lang }))).toEqual([
			{ name: 'satori_symbol_Noto+Sans+Symbols_fallback_☀⭐', lang: 'symbol' },
			{
				name: 'satori_symbol_Noto+Sans+Symbols+2_fallback_☀⭐',
				lang: 'symbol',
			},
		]);
	});

	it('should ignore a language code which is not supported', async () => {
		const { fetch } = createAssetFetch();

		const asset = (await loadSatoriAsset(
			'xx-XX|toString|ja-JP',
			'あ',
			undefined,
			{
				fetch,
				cache: false,
			},
		)) as Font[];

		expect(asset.map(({ name, lang }) => ({ name, lang }))).toEqual([
			{ name: 'satori_ja-JP_Noto+Sans+JP_fallback_あ', lang: 'ja-JP' },
		]);
	});

	it('should not set the language for an unknown language code', async () => {
		const { fetch } = createAssetFetch();

		const asset = (await loadSatoriAsset('unknown', 'a', undefined, {
			fetch,
			cache: false,
		})) as Font[];

		expect(asset.map(({ name, lang }) => ({ name, lang }))).toEqual([
			{ name: 'satori_unknown_Noto+Sans_fallback_a', lang: undefined },
		]);
	});

	it('should ignore a font which could not be fetched', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { fetch } = createFetch(
			() => new Response('Not found', { status: 404 }),
		);

		const asset = await loadSatoriAsset('th-TH', 'ส', undefined, {
			fetch,
			cache: false,
		});

		expect(asset).toEqual([]);
		expect(warn).toHaveBeenCalledOnce();

		warn.mockRestore();
	});

	it('should ignore a font whose css has no truetype source', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { fetch } = createFetch((url) =>
			url.includes('display=swap')
				? new Response(createDetectorCss(url))
				: new Response('/* no source */'),
		);

		const asset = await loadSatoriAsset('th-TH', 'ห', undefined, {
			fetch,
			cache: false,
		});

		expect(asset).toEqual([]);
		expect(warn).toHaveBeenCalledOnce();

		warn.mockRestore();
	});

	it('should throw an error which is not a fetch error', async () => {
		// The cached css is read from the store, and decoding it fails
		const store: CacheStore = {
			get: () => new ArrayBuffer(0),
			set: () => {},
		};
		const decode = vi
			.spyOn(TextDecoder.prototype, 'decode')
			.mockImplementation(() => {
				throw new TypeError('Not a fetch error');
			});

		try {
			await expect(
				loadSatoriAsset('th-TH', 'ฮ', undefined, { cache: store }),
			).rejects.toThrow('Not a fetch error');
		} finally {
			decode.mockRestore();
		}
	});

	it('should return no fonts for an unsupported language', async () => {
		const { requests, fetch } = createAssetFetch();

		const asset = await loadSatoriAsset('xx-XX', 'text', undefined, {
			fetch,
			cache: false,
		});

		expect(asset).toEqual([]);
		expect(requests).toEqual([]);
	});

	it('should ignore an emoji which could not be fetched', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { fetch } = createFetch(
			() => new Response('Not found', { status: 404 }),
		);

		const asset = await loadSatoriAsset('emoji', '😀', 'twemoji', {
			fetch,
			cache: false,
		});

		expect(asset).toEqual([]);
		expect(warn).toHaveBeenCalledOnce();

		warn.mockRestore();
	});

	it('should throw for an unknown emoji type', async () => {
		const { fetch } = createAssetFetch();

		await expect(
			loadSatoriAsset('emoji', '😀', 'unknown' as EmojiType, {
				fetch,
				cache: false,
			}),
		).rejects.toThrow(TypeError);
	});
});

describe('loadDynamicAsset', () => {
	it('should keep the loaded asset in memory', async () => {
		const { requests, fetch } = createAssetFetch();
		const options = { fetch, cache: false as const };

		const first = await loadDynamicAsset('emoji', '😀', 'twemoji', options);
		const second = await loadDynamicAsset('emoji', '😀', 'twemoji', options);

		expect(first).equals(second);
		expect(requests.length).equals(1);
	});

	it('should load an emoji again for a different emoji type', async () => {
		const { urls, fetch } = createAssetFetch();
		const options = { fetch, cache: false as const };

		await loadDynamicAsset('emoji', '😀', 'twemoji', options);
		await loadDynamicAsset('emoji', '😀', 'openmoji', options);
		// The default emoji type is twemoji
		await loadDynamicAsset('emoji', '😀', undefined, options);

		expect(urls()).toEqual([
			'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f600.svg',
			'https://cdn.jsdelivr.net/npm/@svgmoji/openmoji@2.0.0/svg/1F600.svg',
		]);
	});

	it('should try again if the asset could not be loaded', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const working = createAssetFetch();
		let failing = true;
		const options = {
			fetch: (input: URL, init: FetchInit) =>
				// Fail to load the font the first time
				failing && String(input) === fontUrl
					? new Response('Unavailable', { status: 503 })
					: working.fetch(input, init),
			cache: false as const,
		};

		expect(await loadDynamicAsset('th-TH', 'สวัสดี', undefined, options)).toEqual(
			[],
		);
		expect(warn).toHaveBeenCalledOnce();

		failing = false;
		const asset = (await loadDynamicAsset(
			'th-TH',
			'สวัสดี',
			undefined,
			options,
		)) as Font[];

		expect(asset.length).equals(1);
		expect(new Uint8Array(asset[0].data as ArrayBuffer)).toEqual(fontBytes);

		// The loaded asset is kept in memory
		const requests = working.requests.length;
		await loadDynamicAsset('th-TH', 'สวัสดี', undefined, options);

		expect(working.requests.length).equals(requests);

		warn.mockRestore();
	});
});
