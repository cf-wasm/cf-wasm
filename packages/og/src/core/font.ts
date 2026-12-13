import { FetchError } from './errors';
import { type LoadOptions, loadAsset } from './load';
import { FONT_CACHE_MAP } from './maps';
import type { FontStyle, FontWeight } from './satori';
import type { MayBePromise } from './types';

export type FontSubset =
	| 'arabic'
	| 'bengali'
	| 'chinese-simplified'
	| 'cyrillic'
	| 'cyrillic-ext'
	| 'devanagari'
	| 'ethiopic'
	| 'greek'
	| 'greek-ext'
	| 'gujarati'
	| 'gurmukhi'
	| 'hebrew'
	| 'japanese'
	| 'kannada'
	| 'khmer'
	| 'korean'
	| 'lao'
	| 'latin'
	| 'latin-ext'
	| 'malayalam'
	| 'menu'
	| 'myanmar'
	| 'oriya'
	| 'sinhala'
	| 'tamil'
	| 'telugu'
	| 'thai'
	| 'tibetan'
	| 'vietnamese';

/** The version of Google Fonts css api */
export type GoogleFontApi = 'v1' | 'v2';

/** Default user agent for loading css */
export const GOOGLE_FONT_CSS_DEFAULT_USER_AGENT =
	'Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1';

/**
 * Loads Google font css
 *
 * @param cssUrl The Google font css url
 * @param userAgent The user agent header to be used
 * @param options The {@link LoadOptions}
 *
 * @returns On success, the css as string
 */
export async function loadGoogleFontCss(
	cssUrl: string,
	userAgent = GOOGLE_FONT_CSS_DEFAULT_USER_AGENT,
	options?: LoadOptions,
): Promise<string> {
	const buffer = await loadAsset(
		cssUrl,
		{ headers: { 'User-Agent': userAgent } },
		options,
	);

	return new TextDecoder().decode(buffer);
}

/** An interface representing options for {@link loadGoogleFont} function */
export interface LoadGoogleFontOptions extends LoadOptions {
	/** The font style to load */
	style?: FontStyle;

	/** The font weight to load */
	weight?: string | number;

	/** The font subset to load, it is respected only when `api` is `v1` */
	subset?: FontSubset;

	text?: string;

	/**
	 * The version of Google Fonts css api to use, `v1` (`/css`) or `v2` (`/css2`)
	 *
	 * Only `v1` respects the `subset` option, so a smaller font is loaded,
	 * and it only supports the standard font weights (`100` to `900`).
	 *
	 * @default 'v2'
	 */
	api?: GoogleFontApi;
}

/** Constructs Google font css url */
export function constructGoogleFontCssUrl(
	family: string,
	{
		style = 'normal',
		weight = 400,
		subset = 'latin',
		text,
		api = 'v2',
	}: LoadGoogleFontOptions = {},
): string {
	if (typeof family !== 'string' || family.trim().length === 0) {
		throw new Error('Not a valid font family name was provided');
	}

	if (api !== 'v1' && api !== 'v2') {
		throw new TypeError(`Unknown api \`${api}\`, it must be one of: v1, v2`);
	}

	const v1 = api === 'v1';
	const familyName = family.replaceAll(' ', '+');
	const params: Record<string, string> = {
		family: v1
			? `${familyName}:${weight}${style === 'italic' ? 'italic' : ''}`
			: `${familyName}:${style === 'italic' ? 'ital,' : ''}wght@${style === 'italic' ? '1,' : ''}${weight}`,
	};

	if (text) {
		// The same characters always result in the same url,
		// irrespective of their order and how many times they are repeated
		params.text = encodeURIComponent([...new Set(text)].sort().join(''));
	} else if (v1) {
		// The subset is respected only by the version 1 of the api
		params.subset = subset;
	}

	// The url is used as cache key, so keep the order of params consistent
	const cssUrl = `https://fonts.googleapis.com/${v1 ? 'css' : 'css2'}?${Object.keys(
		params,
	)
		.sort()
		.map((key) => `${key}=${params[key]}`)
		.join('&')}`;

	return cssUrl;
}

/**
 * A helper function for loading google fonts as {@link ArrayBuffer}
 *
 * @param family The name of the font family
 * @param param1 Options
 *
 * @returns A promise which resolved to {@link ArrayBuffer}
 */
export async function loadGoogleFont(
	family: string,
	options: LoadGoogleFontOptions = {},
): Promise<ArrayBuffer> {
	const cssUrl = constructGoogleFontCssUrl(family, options);

	const fromMap = FONT_CACHE_MAP.get(cssUrl);

	if (fromMap) {
		return fromMap;
	}

	const loadOptions: LoadOptions = {
		fetch: options.fetch,
		cache: options.cache,
		executionCtx: options.executionCtx,
	};

	const css = await loadGoogleFontCss(cssUrl, undefined, loadOptions);

	const fontUrl = css.match(
		/src: url\((.+)\) format\('(opentype|truetype)'\)/,
	)?.[1];

	if (!fontUrl) {
		throw new FetchError(
			`The css fetched from \`${cssUrl}\` does not contain source for truetype font`,
		);
	}

	const buffer = await loadAsset(fontUrl, undefined, loadOptions);

	FONT_CACHE_MAP.set(cssUrl, buffer);

	return buffer;
}

export interface BaseFontOptions {
	weight?: FontWeight;
	style?: FontStyle;
}

export interface BaseFont {
	name: string;
	style: FontStyle;
	weight: FontWeight;
	get data(): Promise<Buffer | ArrayBuffer>;
}

/** An interface representing options for {@link CustomFont} */
export interface CustomFontOptions extends BaseFontOptions {
	lang?: string;
}

/** A helper class to load Custom font */
export class CustomFont implements BaseFont {
	protected input:
		| MayBePromise<Buffer | ArrayBuffer>
		| (() => MayBePromise<Buffer | ArrayBuffer>);

	/**
	 * The loaded font data.
	 *
	 * Only the loaded data is kept and not the promise, since an instance can be shared
	 * between requests and a promise created in a request must not be used in another.
	 */
	private buffer?: Buffer | ArrayBuffer;

	type: 'custom';
	name: string;
	style: FontStyle;
	weight: FontWeight;
	lang: string | undefined;

	/**
	 * Creates an instance of {@link CustomFont}
	 *
	 * @param name The name of the font (can be used for font-family css property)
	 * @param input Font data as `ArrayBuffer` or a promise which resolves to `ArrayBuffer`
	 * @param options
	 */
	constructor(
		name: string,
		input:
			| MayBePromise<Buffer | ArrayBuffer>
			| (() => MayBePromise<Buffer | ArrayBuffer>),
		{ style = 'normal', weight = 400, lang }: CustomFontOptions = {},
	) {
		this.type = 'custom';
		this.name = name;
		this.style = style;
		this.weight = weight;
		this.input = input;
		this.lang = lang;
	}

	/** A promise which resolves to font data as `ArrayBuffer` */
	get data(): Promise<Buffer | ArrayBuffer> {
		return this.load();
	}

	/**
	 * Loads font data, it is loaded again only if it was not loaded successfully before
	 *
	 * @returns A promise which resolves to font data as `ArrayBuffer`
	 */
	async load(): Promise<Buffer | ArrayBuffer> {
		if (this.buffer) {
			return this.buffer;
		}

		const buffer = await (typeof this.input === 'function'
			? this.input()
			: this.input);

		this.buffer = buffer;

		return buffer;
	}
}

/** An interface representing options for {@link GoogleFont} */
export interface GoogleFontOptions extends BaseFontOptions {
	/** The name of the font (can be used for font-family css property) */
	name?: string;

	/** Loads font only for particular text (for better performance) */
	text?: string;

	/** The font subset to load, it is respected only when `api` is `v1` */
	subset?: FontSubset;

	/**
	 * The version of Google Fonts css api to use, `v1` (`/css`) or `v2` (`/css2`)
	 *
	 * Only `v1` respects the `subset` option, so a smaller font is loaded,
	 * and it only supports the standard font weights (`100` to `900`).
	 *
	 * @default 'v2'
	 */
	api?: GoogleFontApi;
}

/** An interface representing options for `load` method of {@link GoogleFont} */
export interface GoogleFontLoadOptions extends LoadOptions {}

/** A helper class to load Google font */
export class GoogleFont implements BaseFont {
	/**
	 * The loaded font data.
	 *
	 * Only the loaded data is kept and not the promise, since an instance can be shared
	 * between requests and a promise created in a request must not be used in another.
	 */
	private buffer?: ArrayBuffer;

	type: 'google';
	name: string;
	style: FontStyle;
	weight: FontWeight;
	subset: FontSubset;

	/** The version of Google Fonts css api which is used */
	api: GoogleFontApi;

	/** The font family name */
	family: string;

	/** Text for which the font is loaded */
	text: string | undefined;

	/**
	 * Creates an instance of {@link GoogleFont}
	 *
	 * @param family The name of font family to load
	 * @param options The {@link GoogleFontOptions}
	 */
	constructor(
		family: string,
		{
			name,
			style = 'normal',
			weight = 400,
			subset = 'latin',
			text,
			api = 'v2',
		}: GoogleFontOptions = {},
	) {
		this.type = 'google';
		this.name = name || family;
		this.style = style;
		this.weight = weight;
		this.subset = subset;
		this.api = api;
		this.family = family;
		this.text = text;
	}

	/** A promise which resolves to font data as `ArrayBuffer` */
	get data(): Promise<ArrayBuffer> {
		return this.load();
	}

	/**
	 * Loads font data, it is loaded again only if it was not loaded successfully before
	 *
	 * @param options Options
	 *
	 * @returns A promise which resolves to font data as `ArrayBuffer`
	 */
	async load(options: GoogleFontLoadOptions = {}): Promise<ArrayBuffer> {
		if (this.buffer) {
			return this.buffer;
		}

		const buffer = await loadGoogleFont(this.family, {
			style: this.style,
			weight: this.weight,
			subset: this.subset,
			text: this.text,
			api: this.api,
			fetch: options.fetch,
			cache: options.cache,
			executionCtx: options.executionCtx,
		});

		this.buffer = buffer;

		return buffer;
	}
}

export interface FontBuffer {
	data: MayBePromise<Buffer | ArrayBuffer>;
}
