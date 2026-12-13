import {
	DEFAULT_EMOJI_TYPE,
	type EmojiType,
	getIconCode,
	loadEmoji,
} from './emoji';
import { FetchError } from './errors';
import { loadGoogleFont } from './font';
import { FontDetector, LANGUAGE_FONT_MAP } from './language';
import type { LoadOptions } from './load';
import { ASSET_CACHE_MAP } from './maps';
import type { Font } from './satori';
import type { StringWithSuggestions } from './types';

/** Font detector */
export const DETECTOR = new FontDetector();

/** Loads dynamic asset requested by satori without caching */
// `languageCode` will be the detected language code separated using `|` (i.e: `ja-JP|zh-CN|zh-TW|zh-HK`, `devanagari`), `emoji` if it's an Emoji, or `unknown` if not able to tell.
// `segment` will be the content to render.
export async function loadSatoriAsset(
	languageCode: StringWithSuggestions<'emoji' | 'unknown'>,
	segment: string,
	emoji?: EmojiType,
	options?: LoadOptions,
): Promise<string | Font[]> {
	if (languageCode === 'emoji') {
		try {
			const svg = await loadEmoji(getIconCode(segment), emoji, options);

			return `data:image/svg+xml;base64,${btoa(svg)}`;
		} catch (e) {
			// Only an emoji which could not be fetched is ignored
			if (!(e instanceof FetchError)) {
				throw e;
			}

			console.warn(
				`(@cf-wasm/og) [ WARN ] Failed to load emoji \`${segment}\`.\n`,
				e,
			);

			return [];
		}
	}

	// The language code of each font, a font is loaded for the first code it is listed in
	const codeByFont = new Map<string, string>();

	for (const code of languageCode.split('|')) {
		if (Object.hasOwn(LANGUAGE_FONT_MAP, code)) {
			const fonts = LANGUAGE_FONT_MAP[code as keyof typeof LANGUAGE_FONT_MAP];

			for (const font of [fonts].flat()) {
				if (!codeByFont.has(font)) {
					codeByFont.set(font, code);
				}
			}
		}
	}

	const names = [...codeByFont.keys()];

	if (names.length !== 0) {
		try {
			const textByFont = await DETECTOR.detect(segment, names, options);
			const fonts = Object.keys(textByFont);
			const fontData = await Promise.all(
				fonts.map((font) =>
					loadGoogleFont(font, {
						text: textByFont[font],
						weight: 400,
						fetch: options?.fetch,
						cache: options?.cache,
						executionCtx: options?.executionCtx,
					}),
				),
			);

			return fontData.map((data, index) => {
				const font = fonts[index];
				const code = codeByFont.get(font);

				return {
					name: `satori_${code}_${font}_fallback_${segment}`,
					data,
					weight: 400,
					style: 'normal',
					lang: code === 'unknown' ? undefined : code,
				};
			});
		} catch (e) {
			// Only a font which could not be fetched is ignored
			if (!(e instanceof FetchError)) {
				throw e;
			}

			console.warn(
				`(@cf-wasm/og) [ WARN ] Failed to load dynamic font for segment \`${segment}\`.\n`,
				e,
			);
		}
	}

	return [];
}

/**
 * Loads dynamic assets requested by satori
 *
 * @param languageCode The language code
 * @param segment The text
 * @param emoji The {@link EmojiType}
 * @param options The {@link LoadOptions}
 *
 * @returns On success, the asset as either string or {@link Font}
 */
export async function loadDynamicAsset(
	languageCode: StringWithSuggestions<'emoji' | 'unknown'>,
	segment: string,
	emoji?: EmojiType,
	options?: LoadOptions,
): Promise<string | Font[]> {
	/** Get a key from input, the asset of an emoji depends on its type */
	const key = JSON.stringify(
		languageCode === 'emoji'
			? [languageCode, segment, emoji ?? DEFAULT_EMOJI_TYPE]
			: [languageCode, segment],
	);
	if (ASSET_CACHE_MAP.has(key)) {
		const cache = ASSET_CACHE_MAP.get(key);
		return cache ?? [];
	}
	const asset = await loadSatoriAsset(languageCode, segment, emoji, options);
	// An empty result means nothing could be loaded, so the next render tries again
	if (asset.length !== 0) {
		ASSET_CACHE_MAP.set(key, asset);
	}
	return asset;
}
