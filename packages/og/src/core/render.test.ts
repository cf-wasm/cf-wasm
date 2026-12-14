import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomFont, GoogleFont } from './font';
import { render } from './render';
import { type Runtime, setRuntime } from './runtime';
import { createFetch } from './test-utils';

const svg = '<svg xmlns="http://www.w3.org/2000/svg"></svg>';

/** Sets a runtime with fakes of `satori` and `Resvg` */
function setFakeRuntime({
	render: renderImage,
	asPng,
}: {
	render?: () => void;
	asPng?: () => Uint8Array;
} = {}) {
	const satori = vi.fn(async (..._args: unknown[]) => svg);
	const createResvg = vi.fn((..._args: unknown[]) => undefined);
	const resvgFree = vi.fn();
	const renderedImageFree = vi.fn();

	const readPixels = vi.fn(() => new Uint8Array([1, 2, 3, 4]));

	const renderedImage = {
		get pixels() {
			return readPixels();
		},
		width: 1200,
		height: 630,
		asPng: asPng ?? (() => new Uint8Array([5, 6, 7, 8])),
		free: renderedImageFree,
	};

	setRuntime({
		satori,
		Resvg: {
			async: async (...args: unknown[]) => {
				createResvg(...args);
				return {
					render: () => {
						renderImage?.();
						return renderedImage;
					},
					free: resvgFree,
				};
			},
		},
		defaultFont: new ArrayBuffer(4),
	} as unknown as Runtime);

	return { satori, createResvg, resvgFree, renderedImageFree, readPixels };
}

beforeEach(() => {
	vi.restoreAllMocks();
});

describe('render', () => {
	describe('options', () => {
		it('should use the defaults', async () => {
			const { satori } = setFakeRuntime();

			const result = await render('Hello World!').asSvg();

			expect(result).toMatchObject({ width: 1200, height: 630 });
			expect(satori.mock.calls[0][1]).toMatchObject({
				width: 1200,
				height: 630,
				debug: false,
			});
		});

		it('should always embed fonts', async () => {
			const { satori } = setFakeRuntime();

			await render('Hello World!', {
				// @ts-expect-error resvg is not given the fonts
				satoriOptions: { embedFont: false },
			}).asSvg();

			expect(satori.mock.calls[0][1]).toMatchObject({ embedFont: true });
		});

		it('should not pass unused resvg options', async () => {
			const { createResvg } = setFakeRuntime();

			await render('Hello World!', {
				// @ts-expect-error text reaches resvg only as paths
				resvgOptions: { font: { fontBuffers: [] } },
			}).asPng();
			await render('Hello World!', {
				// @ts-expect-error text reaches resvg only as paths
				resvgOptions: { textRendering: 1 },
			}).asPng();
			await render('Hello World!', {
				// @ts-expect-error resvg does not apply it to svgs nested by satori
				resvgOptions: { languages: ['de'] },
			}).asPng();

			for (const [, options] of createResvg.mock.calls) {
				expect(options).toMatchObject({
					font: undefined,
					textRendering: undefined,
					languages: undefined,
				});
			}
			expect(createResvg).toHaveBeenCalledTimes(3);
		});

		it('should use the defaults for the options which are undefined', async () => {
			const { satori } = setFakeRuntime();

			const result = await render('Hello World!', {
				width: undefined,
				height: undefined,
				debug: undefined,
				fonts: undefined,
			}).asSvg();

			expect(result).toMatchObject({ width: 1200, height: 630 });
			expect(satori.mock.calls[0][1]).toMatchObject({
				width: 1200,
				height: 630,
				debug: false,
			});
		});

		it('should use the provided options', async () => {
			const { satori } = setFakeRuntime();
			const font = { name: 'Test', data: new ArrayBuffer(8) };

			const result = await render('Hello World!', {
				width: 300,
				height: 200,
				debug: true,
				fonts: [font],
			}).asSvg();

			expect(result).toMatchObject({ width: 300, height: 200 });

			const satoriOptions = satori.mock.calls[0][1] as {
				fonts: { name: string }[];
			};

			expect(satoriOptions).toMatchObject({
				width: 300,
				height: 200,
				debug: true,
			});
			// The default font, followed by the provided fonts
			expect(satoriOptions.fonts.map((font) => font.name)).toEqual([
				'sans serif',
				'Test',
			]);
		});
	});

	describe('fonts', () => {
		it('should pass only the fields used by satori', async () => {
			const { satori } = setFakeRuntime();
			const customData = new Uint8Array([1, 2, 3]).buffer;
			const googleData = new Uint8Array([4, 5, 6, 7]).buffer;
			const { fetch } = createFetch((url) =>
				url.startsWith('https://fonts.googleapis.com/')
					? new Response(
							"src: url(https://fonts.test/internals.ttf) format('truetype');",
						)
					: new Response(googleData),
			);

			await render('Hello World!', {
				fetch,
				cache: false,
				defaultFont: new CustomFont('Default', new ArrayBuffer(2)),
				fonts: [
					new CustomFont('Custom', () => customData, {
						weight: 700,
						style: 'italic',
						lang: 'ja-JP',
					}),
					new GoogleFont('Test Internals', { name: 'Google', text: 'Hi' }),
				],
			}).asSvg();

			const { fonts } = satori.mock.calls[0][1] as { fonts: object[] };

			expect(fonts.map((font) => Object.keys(font).sort())).toEqual(
				fonts.map(() => ['data', 'lang', 'name', 'style', 'weight']),
			);
			expect(fonts.slice(1)).toEqual([
				{
					name: 'Custom',
					data: customData,
					weight: 700,
					style: 'italic',
					lang: 'ja-JP',
				},
				{
					name: 'Google',
					data: expect.any(ArrayBuffer),
					weight: 400,
					style: 'normal',
					lang: undefined,
				},
			]);
		});
	});

	describe('asPng', () => {
		it('should free rust memory after rendering', async () => {
			const { resvgFree, renderedImageFree } = setFakeRuntime();

			const result = await render('Hello World!').asPng();

			expect(result).toEqual({
				image: new Uint8Array([5, 6, 7, 8]),
				width: 1200,
				height: 630,
				type: 'image/png',
			});
			expect(resvgFree).toHaveBeenCalledOnce();
			expect(renderedImageFree).toHaveBeenCalledOnce();
		});

		it('should not read the pixels by default', async () => {
			const { readPixels } = setFakeRuntime();

			const result = await render('Hello World!').asPng();

			expect(result).not.toHaveProperty('pixels');
			expect(readPixels).not.toHaveBeenCalled();
		});

		it('should include the pixels if `includePixels` is `true`', async () => {
			const { readPixels } = setFakeRuntime();

			const renderer = render('Hello World!', { includePixels: true });
			const result = await renderer.asPng();

			expect(result.pixels).toEqual(new Uint8Array([1, 2, 3, 4]));
			expect(await renderer.asPng()).toBe(result);
			expect(readPixels).toHaveBeenCalledOnce();
		});

		it('should fit the png to `width` by default', async () => {
			const { createResvg } = setFakeRuntime();

			await render('Hello World!', { width: 800 }).asPng();

			expect(createResvg).toHaveBeenCalledWith(svg, {
				fitTo: { mode: 'width', value: 800 },
			});
		});

		it('should use `resvgOptions.fitTo` if set', async () => {
			const { createResvg } = setFakeRuntime();

			await render('Hello World!', {
				resvgOptions: { fitTo: { mode: 'width', value: 600 } },
			}).asPng();

			expect(createResvg).toHaveBeenCalledWith(svg, {
				fitTo: { mode: 'width', value: 600 },
			});
		});

		it('should free rust memory if rendering fails', async () => {
			const { resvgFree, renderedImageFree } = setFakeRuntime({
				render: () => {
					throw new Error('render failed');
				},
			});

			await expect(render('Hello World!').asPng()).rejects.toThrow(
				'render failed',
			);
			expect(resvgFree).toHaveBeenCalledOnce();
			expect(renderedImageFree).not.toHaveBeenCalled();
		});

		it('should free rust memory if encoding to png fails', async () => {
			const { resvgFree, renderedImageFree } = setFakeRuntime({
				asPng: () => {
					throw new Error('encoding failed');
				},
			});

			await expect(render('Hello World!').asPng()).rejects.toThrow(
				'encoding failed',
			);
			expect(resvgFree).toHaveBeenCalledOnce();
			expect(renderedImageFree).toHaveBeenCalledOnce();
		});
	});
});
