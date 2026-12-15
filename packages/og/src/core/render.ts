import type { ReactNode } from 'react';
import {
	type RenderOptions as RasterRenderOptions,
	render as rasterize,
} from '../raster';
import { loadDynamicAsset } from './asset';
import type { CacheStore, ExecutionContext } from './cache';
import type { EmojiType } from './emoji';
import { CustomFont, type FontBuffer, GoogleFont } from './font';
import type { FetchFunction, LoadOptions } from './load';
import { SATORI_FONT_CACHE_MAP } from './maps';
import { getRuntime } from './runtime';
import {
	type Font as SatoriFont,
	type SatoriOptions,
	satori,
	type VNode,
} from './satori';
import type { MayBePromise, StringWithSuggestions } from './types';

/** Represents a png result of rendered image */
export interface PngResult {
	/** The raw RGBA pixels, only if `rasterOptions.includePixels` is `true` */
	pixels?: Uint8Array<ArrayBuffer>;

	/* Output image bytes */
	image: Uint8Array<ArrayBuffer>;

	/** The width of the image */
	width: number;

	/** The height of the image */
	height: number;

	/** The mime type of the image */
	type: string;
}

/** Represents a svg result of rendered image */
export interface SvgResult {
	/** The svg image as string */
	image: string;

	/** The width of the image */
	width: number;

	/** The height of the image */
	height: number;

	/** The mime type of the image */
	type: string;
}

export interface RenderSatoriOptions
	extends Omit<
		SatoriOptions,
		'width' | 'height' | 'fonts' | 'loadAdditionalAsset' | 'debug' | 'embedFont'
	> {}

export interface RenderRasterOptions extends RasterRenderOptions {}

export type Font = Omit<SatoriFont, 'data'> & FontBuffer;

/** An interface representing options for {@link render} function */
export interface RenderOptions {
	/**
	 * The width of the image.
	 *
	 * @default 1200
	 */
	width?: number;

	/**
	 * The height of the image.
	 *
	 * @default 630
	 */
	height?: number;

	/**
	 * Display debug information on the image.
	 *
	 * @default false
	 */
	debug?: boolean;

	/** The default font to use */
	defaultFont?: FontBuffer;

	/**
	 * A list of fonts to use.
	 *
	 * @default Noto Sans Latin Regular.
	 */
	fonts?: Font[];

	/**
	 * A callback function for loading dynamic assets requested by satori
	 *
	 * @param languageCode
	 * The detected language codes separated using `|` (i.e: `ja-JP|zh-CN|zh-TW|zh-HK`, `devanagari`, etc.)
	 *
	 * `emoji` if it's an Emoji
	 *
	 * `unknown` if not able to tell.
	 *
	 * @param segment Content to render.
	 * @param next A function which when called returns a Promise resolves to the next result
	 */
	loadAdditionalAsset?: (
		languageCode: StringWithSuggestions<'emoji' | 'unknown'>,
		segment: string,
		next: () => Promise<string | Font[]>,
	) => MayBePromise<undefined | string | Font[]>;

	/**
	 * Using a specific Emoji style. Defaults to `twemoji`.
	 *
	 * @default 'twemoji'
	 */
	emoji?: EmojiType;

	/**
	 * A function to be used instead of `fetch` for all the requests
	 * made during rendering (i.e. for loading fonts and emojis)
	 */
	fetch?: FetchFunction;

	/**
	 * The {@link CacheStore} for caching the fonts and emojis downloaded
	 * during rendering, or `false` to disable caching.
	 *
	 * Uses the `Cache` api by default if it is supported.
	 */
	cache?: CacheStore | false;

	/**
	 * The execution context of the current request.
	 *
	 * If provided, the fonts and emojis downloaded during rendering
	 * are written to cache after the response has been returned.
	 */
	executionCtx?: ExecutionContext;

	/**
	 * Passes {@link RenderSatoriOptions} to satori
	 */
	satoriOptions?: RenderSatoriOptions;

	/**
	 * Passes {@link RenderRasterOptions} to raster
	 *
	 * The png is scaled to `width` unless `fitTo` is set,
	 * e.g. `{ mode: 'width', value: 600 }` renders a 600px wide png
	 * while satori still lays out the element at `width` x `height`.
	 */
	rasterOptions?: RenderRasterOptions;
}

export interface RenderResult {
	asSvg(): Promise<SvgResult>;
	asPng(): Promise<PngResult>;
}

/** Default render options */
export const RENDER_DEFAULT_OPTIONS = {
	width: 1200,
	height: 630,
	debug: false,
	fonts: [] as Font[],
};

/**
 * Renders {@link ReactNode} to image
 *
 * @param element The {@link ReactNode}
 * @param options The {@link RenderOptions}
 *
 * @returns An object containing methods for rendering the input element to image
 */
export function render(
	element: ReactNode | VNode,
	options: RenderOptions = {},
): RenderResult {
	const promises: {
		svg?: Promise<SvgResult>;
		png?: Promise<PngResult>;
		fonts?: Promise<SatoriOptions['fonts']>;
	} = {};

	// An option which is `undefined` falls back to its default
	const renderOptions = {
		...options,
		width: options.width ?? RENDER_DEFAULT_OPTIONS.width,
		height: options.height ?? RENDER_DEFAULT_OPTIONS.height,
		debug: options.debug ?? RENDER_DEFAULT_OPTIONS.debug,
		fonts: options.fonts ?? RENDER_DEFAULT_OPTIONS.fonts,
	} satisfies RenderOptions;

	const loadOptions = {
		fetch: renderOptions.fetch,
		cache: renderOptions.cache,
		executionCtx: renderOptions.executionCtx,
	} satisfies LoadOptions;

	const loadAdditionalAsset = async (languageCode: string, segment: string) => {
		const next = () =>
			loadDynamicAsset(
				languageCode,
				segment,
				renderOptions?.emoji,
				loadOptions,
			);

		let result: string | Font[] | undefined;
		if (options.loadAdditionalAsset) {
			result = await options.loadAdditionalAsset(languageCode, segment, next);
		}

		result ??= await next();

		if (Array.isArray(result)) {
			return await Promise.all(
				result.map(async (asset) => ({
					...asset,
					data: await asset.data,
				})),
			);
		}

		return result;
	};

	const getFonts = async () => {
		const fallback = async (): Promise<SatoriOptions['fonts']> => {
			const defaultFonts: Font[] = [];

			const fallbackFont = renderOptions.defaultFont
				? await (renderOptions.defaultFont instanceof GoogleFont
						? renderOptions.defaultFont.load(loadOptions)
						: renderOptions.defaultFont.data)
				: getRuntime().defaultFont;

			if (fallbackFont) {
				defaultFonts.push(
					new CustomFont('sans serif', fallbackFont, {
						weight: 400,
						style: 'normal',
					}),
				);
			} else {
				// The entry does not bundle a font, load it from Google Fonts
				defaultFonts.push(
					new GoogleFont('Noto Sans', {
						name: 'sans serif',
						weight: 400,
						style: 'normal',
					}),
				);
			}

			return Promise.all(
				[...defaultFonts, ...renderOptions.fonts].map(async (font) => ({
					// Only the fields used by satori, and not the internals of a font class
					name: font.name,
					data: await (font instanceof GoogleFont
						? font.load(loadOptions)
						: font.data),
					weight: font.weight,
					style: font.style,
					lang: font.lang,
				})),
			).then((fonts) =>
				/**
				 * An attempt to improve performance by passing cached satori font object
				 *
				 * @see https://github.com/vercel/satori/issues/590
				 */
				fonts.map((font) => {
					const key = JSON.stringify([
						font.name,
						font.style || '',
						font.weight || '',
						font.lang || '',
						font.data.byteLength,
					]);
					const fromMap = SATORI_FONT_CACHE_MAP.get(key);
					if (fromMap) {
						return fromMap;
					}
					SATORI_FONT_CACHE_MAP.set(key, font);
					return font;
				}),
			);
		};

		promises.fonts = promises.fonts?.then(null, fallback) ?? fallback();
		return promises.fonts;
	};

	/**
	 * Method to render the element as svg image
	 *
	 * @returns A promise which resolves to rendered svg image as {@link SvgResult}
	 */
	const asSvg = async () => {
		const fallback = async (): Promise<SvgResult> => {
			const satoriFonts = await getFonts();

			const satoriOptions = {
				...renderOptions.satoriOptions,
				width: renderOptions.width,
				height: renderOptions.height,
				debug: renderOptions.debug,
				// raster is not given the fonts, so text must be drawn as paths
				embedFont: true,
				fonts: satoriFonts,
				loadAdditionalAsset,
			} satisfies SatoriOptions;
			const svg = await satori(element, satoriOptions);

			return {
				image: svg,
				height: satoriOptions.height,
				width: satoriOptions.width,
				type: 'image/svg+xml',
			};
		};

		promises.svg = promises.svg?.then(null, fallback) ?? fallback();
		return promises.svg;
	};

	/**
	 * Method to render the element as png image
	 *
	 * @returns A promise which resolves to rendered png image as {@link PngResult}
	 */
	const asPng = async () => {
		const fallback = async (): Promise<PngResult> => {
			const svg = await asSvg();

			const result = await rasterize(svg.image, {
				...renderOptions.rasterOptions,
				fitTo: renderOptions.rasterOptions?.fitTo ?? {
					mode: 'width',
					value: renderOptions.width,
				},
			});

			return {
				...(result.pixels && {
					pixels: result.pixels as Uint8Array<ArrayBuffer>,
				}),
				image: result.image as Uint8Array<ArrayBuffer>,
				width: result.width,
				height: result.height,
				type: 'image/png',
			};
		};

		promises.png = promises.png?.then(null, fallback) ?? fallback();
		return promises.png;
	};

	return { asSvg, asPng };
}
