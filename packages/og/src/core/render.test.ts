import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomFont, GoogleFont } from './font';
import { render } from './render';
import { type Runtime, setRuntime } from './runtime';
import { createFetch } from './test-utils';

const svg = '<svg xmlns="http://www.w3.org/2000/svg"></svg>';

const raster = vi.hoisted(() => ({
	render: vi.fn(),
}));

vi.mock('../raster', () => ({
	render: raster.render,
}));

/** Sets a runtime with a fake of `satori`, and fakes raster */
function setFakeRuntime() {
	const satori = vi.fn(async (..._args: unknown[]) => svg);

	raster.render
		.mockReset()
		.mockImplementation(
			async (_svg: string, options: { includePixels?: boolean }) => ({
				image: new Uint8Array([5, 6, 7, 8]),
				...(options.includePixels && { pixels: new Uint8Array([1, 2, 3, 4]) }),
				width: 1200,
				height: 630,
			}),
		);

	setRuntime({
		satori,
		defaultFont: new ArrayBuffer(4),
	} as unknown as Runtime);

	return { satori };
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
				// @ts-expect-error raster is not given the fonts
				satoriOptions: { embedFont: false },
			}).asSvg();

			expect(satori.mock.calls[0][1]).toMatchObject({ embedFont: true });
		});

		it('should not accept unused raster options', () => {
			setFakeRuntime();

			render('Hello World!', {
				// @ts-expect-error text reaches raster only as paths
				rasterOptions: { font: { fontBuffers: [] } },
			});
			render('Hello World!', {
				// @ts-expect-error text reaches raster only as paths
				rasterOptions: { textRendering: 1 },
			});
			render('Hello World!', {
				// @ts-expect-error raster does not apply it to svgs nested by satori
				rasterOptions: { languages: ['de'] },
			});
			render('Hello World!', {
				// @ts-expect-error it is set by `rasterOptions.includePixels`
				includePixels: true,
			});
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
		it('should render the svg with raster', async () => {
			setFakeRuntime();

			const result = await render('Hello World!').asPng();

			expect(result).toEqual({
				image: new Uint8Array([5, 6, 7, 8]),
				width: 1200,
				height: 630,
				type: 'image/png',
			});
			expect(raster.render).toHaveBeenCalledOnce();
		});

		it('should reject if raster is not ready', async () => {
			setFakeRuntime();
			raster.render.mockRejectedValue(new Error('not initialized'));

			await expect(render('Hello World!').asPng()).rejects.toThrow(
				'not initialized',
			);
		});

		it('should not include the pixels by default', async () => {
			setFakeRuntime();

			const result = await render('Hello World!').asPng();

			expect(result).not.toHaveProperty('pixels');
			expect(raster.render.mock.calls[0][1]).not.toHaveProperty(
				'includePixels',
			);
		});

		it('should include the pixels if `rasterOptions.includePixels` is `true`', async () => {
			setFakeRuntime();

			const renderer = render('Hello World!', {
				rasterOptions: { includePixels: true },
			});
			const result = await renderer.asPng();

			expect(result.pixels).toEqual(new Uint8Array([1, 2, 3, 4]));
			expect(await renderer.asPng()).toBe(result);
			expect(raster.render).toHaveBeenCalledOnce();
		});

		it('should fit the png to `width` by default', async () => {
			setFakeRuntime();

			await render('Hello World!', { width: 800 }).asPng();

			expect(raster.render).toHaveBeenCalledWith(svg, {
				fitTo: { mode: 'width', value: 800 },
			});
		});

		it('should pass `rasterOptions`', async () => {
			setFakeRuntime();

			await render('Hello World!', {
				rasterOptions: {
					fitTo: { mode: 'width', value: 600 },
					background: 'white',
					compression: 'best',
				},
			}).asPng();

			expect(raster.render).toHaveBeenCalledWith(svg, {
				fitTo: { mode: 'width', value: 600 },
				background: 'white',
				compression: 'best',
			});
		});
	});
});
