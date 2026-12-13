import { describe, expect, it } from 'vitest';
import { checkSegmentInRange, convert, FontDetector } from './language';
import { createFetch } from './test-utils';

const css = `
/* [0] */
@font-face {
  font-family: 'Noto Sans JP';
  font-style: normal;
  src: url(https://fonts.test/jp.woff2) format('woff2');
  unicode-range: U+3042, U+3044-3048;
}
@font-face {
  font-family: 'Noto Sans KR';
  font-style: normal;
  src: url(https://fonts.test/kr.woff2) format('woff2');
  unicode-range: U+ac00-d7a3;
}
`;

describe('convert', () => {
	it('should convert unicode ranges', () => {
		expect(convert('U+3042, U+3044-3048, U+1f600')).toEqual([
			0x3042,
			[0x3044, 0x3048],
			0x1f600,
		]);
	});
});

describe('checkSegmentInRange', () => {
	it('should check whether the segment is in the range', () => {
		const range = convert('U+3042, U+3044-3048');

		expect(checkSegmentInRange('あ', range)).equals(true);
		expect(checkSegmentInRange('う', range)).equals(true);
		expect(checkSegmentInRange('ぃ', range)).equals(false);
		expect(checkSegmentInRange('a', range)).equals(false);
		expect(checkSegmentInRange('', range)).equals(false);
	});
});

describe('FontDetector', () => {
	it('should detect the font for each character of the text', async () => {
		const { fetch } = createFetch(() => new Response(css));
		const detector = new FontDetector();

		const result = await detector.detect(
			'あ한うa글',
			['Noto+Sans+JP', 'Noto+Sans+KR'],
			{ fetch, cache: false },
		);

		expect(result).toEqual({
			'Noto+Sans+JP': 'あう',
			'Noto+Sans+KR': '한글',
		});
	});

	it('should request the css of all the fonts at once', async () => {
		const { requests, fetch } = createFetch(() => new Response(css));
		const detector = new FontDetector();

		await detector.detect('あ', ['Noto+Sans+JP', 'Noto+Sans+KR'], {
			fetch,
			cache: false,
		});

		expect(requests.length).equals(1);
		expect(requests[0].url).equals(
			'https://fonts.googleapis.com/css2?family=Noto+Sans+JP&family=Noto+Sans+KR&display=swap',
		);
		expect(new Headers(requests[0].init?.headers).get('User-Agent')).toBeTypeOf(
			'string',
		);
	});

	it('should not request the css of a font again', async () => {
		const { requests, fetch } = createFetch(() => new Response(css));
		const detector = new FontDetector();
		const options = { fetch, cache: false as const };

		await detector.detect('あ', ['Noto+Sans+JP', 'Noto+Sans+KR'], options);
		await detector.detect('한', ['Noto+Sans+KR'], options);

		expect(requests.length).equals(1);
	});
});
