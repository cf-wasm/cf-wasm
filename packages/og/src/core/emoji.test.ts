import { beforeEach, describe, expect, it } from 'vitest';
import {
	EMOJI_APIS,
	type EmojiType,
	getIconCode,
	loadEmoji,
	toCodePoint,
} from './emoji';
import { EMOJI_CACHE_MAP } from './maps';
import { createFetch } from './test-utils';

const svg = '<svg xmlns="http://www.w3.org/2000/svg"></svg>';

beforeEach(() => {
	EMOJI_CACHE_MAP.clear();
});

describe('toCodePoint', () => {
	it('should convert characters to code points', () => {
		expect(toCodePoint('a')).equals('61');
		expect(toCodePoint('😀')).equals('1f600');
		expect(toCodePoint('👨‍👩‍👧')).equals('1f468-200d-1f469-200d-1f467');
	});
});

describe('getIconCode', () => {
	it('should remove the variation selector', () => {
		expect(getIconCode('❤️')).equals('2764');
	});

	it('should keep the variation selector in a joined sequence', () => {
		expect(getIconCode('👁️‍🗨️')).equals('1f441-fe0f-200d-1f5e8-fe0f');
	});
});

describe('loadEmoji', () => {
	it('should load the svg from the api of the emoji type', async () => {
		const expected: Record<EmojiType, string> = {
			twemoji:
				'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f600.svg',
			openmoji:
				'https://cdn.jsdelivr.net/npm/@svgmoji/openmoji@2.0.0/svg/1F600.svg',
			blobmoji:
				'https://cdn.jsdelivr.net/npm/@svgmoji/blob@2.0.0/svg/1F600.svg',
			noto: 'https://cdn.jsdelivr.net/gh/svgmoji/svgmoji/packages/svgmoji__noto/svg/1F600.svg',
			fluent:
				'https://cdn.jsdelivr.net/gh/shuding/fluentui-emoji-unicode/assets/1f600_color.svg',
			fluentFlat:
				'https://cdn.jsdelivr.net/gh/shuding/fluentui-emoji-unicode/assets/1f600_flat.svg',
		};

		expect(Object.keys(expected).sort()).toEqual(
			Object.keys(EMOJI_APIS).sort(),
		);

		for (const [type, url] of Object.entries(expected)) {
			const { urls, fetch } = createFetch(() => new Response(svg));

			const result = await loadEmoji('1f600', type as EmojiType, {
				fetch,
				cache: false,
			});

			expect(result).equals(svg);
			expect(urls()).toEqual([url]);
		}
	});

	it('should use twemoji by default', async () => {
		const { urls, fetch } = createFetch(() => new Response(svg));

		await loadEmoji('1f600', undefined, { fetch, cache: false });

		expect(urls()).toEqual([
			'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f600.svg',
		]);
	});

	it('should throw for an unknown emoji type', async () => {
		const { requests, fetch } = createFetch(() => new Response(svg));

		for (const type of ['unknown', 'toString', '']) {
			await expect(
				loadEmoji('1f600', type as EmojiType, { fetch, cache: false }),
			).rejects.toThrow(TypeError);
		}

		expect(requests).toEqual([]);
	});

	it('should keep the loaded svg in memory', async () => {
		const { requests, fetch } = createFetch(() => new Response(svg));

		await loadEmoji('1f600', 'twemoji', { fetch, cache: false });
		await loadEmoji('1f600', 'twemoji', { fetch, cache: false });

		expect(requests.length).equals(1);
	});
});
