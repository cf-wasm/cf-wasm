import { loadWasm, type WasmSource } from '@cf-wasm/internals/load-wasm';
import * as lib from './lib/index_bg';

const { __wbg_set_wasm, minify: wasmMinify, ...__wbg } = lib;

const imports = { './index_bg.js': __wbg };

export type InitInput = WasmSource;

export type SyncInitInput = WebAssembly.Module;

async function initAsync(input: InitInput | Promise<InitInput>) {
	const { instance } = await loadWasm(await input, imports);
	__wbg_set_wasm(instance.exports);
}

function initSync(input: SyncInitInput) {
	const instance = new WebAssembly.Instance(input, imports);
	__wbg_set_wasm(instance.exports);
}

/** Initializes minify-html asynchronously */
export function initMinifyHTML(
	input: InitInput | Promise<InitInput>,
): Promise<void> {
	if (initMinifyHTML.initialized) {
		throw new Error(
			'(@cf-wasm/minify-html): Function already called. The `initMinifyHTML()` function can be used only once.',
		);
	}
	if (!input) {
		throw new Error('(@cf-wasm/minify-html): Argument `input` is not valid.');
	}
	initMinifyHTML.initialized = true;
	initMinifyHTML.promise = (async () => {
		await initAsync(input);
		initMinifyHTML.ready = true;
	})();
	return initMinifyHTML.promise;
}

/** Initializes minify-html synchronously */
initMinifyHTML.sync = (input: SyncInitInput): void => {
	if (initMinifyHTML.initialized) {
		throw new Error(
			'(@cf-wasm/minify-html): Function already called. The `initMinifyHTML()` function can be used only once.',
		);
	}
	if (!input) {
		throw new Error('(@cf-wasm/minify-html): Argument `input` is not valid.');
	}
	initMinifyHTML.initialized = true;
	initSync(input);
	initMinifyHTML.promise = Promise.resolve(undefined);
	initMinifyHTML.ready = true;
};

initMinifyHTML.promise = null as Promise<void> | null;
/** Indicates whether minify-html is initialized */
initMinifyHTML.initialized = false;
/** Indicates whether minify-html is ready */
initMinifyHTML.ready = false;

/** Ensures minify-html is ready */
initMinifyHTML.ensure = (): Promise<void> => {
	if (!initMinifyHTML.promise) {
		throw new Error(
			'(@cf-wasm/minify-html): Function not called. Call `initMinifyHTML()` function first.',
		);
	}
	return initMinifyHTML.promise;
};

/**
 * Configuration settings that can be adjusted and passed to a minification function to change the
 * minification approach.
 */
export interface MinifyOptions {
	/**
	 * Allow unquoted attribute values in the output to contain characters prohibited by the
	 * [WHATWG specification](https://html.spec.whatwg.org/multipage/syntax.html#attributes-2).
	 * These will still be parsed correctly by almost all browsers.
	 */
	allow_noncompliant_unquoted_attribute_values?: boolean;

	/**
	 * Allow some minifications around entities that may not pass validation,
	 * but will still be parsed correctly by almost all browsers.
	 */
	allow_optimal_entities?: boolean;

	/**
	 * Allow removing_spaces between attributes when possible, which may not be spec compliant.
	 * These will still be parsed correctly by almost all browsers.
	 */
	allow_removing_spaces_between_attributes?: boolean;

	/** Do not omit closing tags when possible. */
	keep_closing_tags?: boolean;

	/** Keep all comments. */
	keep_comments?: boolean;

	/** Do not omit `<html>` and `<head>` opening tags when they don't have attributes. */
	keep_html_and_head_opening_tags?: boolean;

	/** Keep `type=text` attribute name and value on `<input>` elements. */
	keep_input_type_text_attr?: boolean;

	/** Keep SSI comments. */
	keep_ssi_comments?: boolean;

	/** Minify CSS in `<style>` tags and `style` attributes using [https://github.com/parcel-bundler/lightningcss](lightningcss). */
	minify_css?: boolean;

	/** Minify DOCTYPEs. Minified DOCTYPEs may not be spec compliant, but will still be parsed correctly by almost all browsers. */
	minify_doctype?: boolean;

	/** Minify JavaScript in `<script>` tags using [minify-js](https://github.com/wilsonzlin/minify-js). */
	minify_js?: boolean;

	/**
	 * When `{{`, `{#`, or `{%` are seen in content, all source code until the subsequent
	 * matching closing `}}`, `#}`, or `%}` respectively gets piped through untouched.
	 */
	preserve_brace_template_syntax?: boolean;

	/**
	 * When `<%` is seen in content, all source code until the subsequent matching closing `%>`
	 * gets piped through untouched.
	 */
	preserve_chevron_percent_template_syntax?: boolean;

	/** Remove all bangs. */
	remove_bangs?: boolean;

	/** Remove all processing instructions. */
	remove_processing_instructions?: boolean;
}

/** Minifies UTF-8 HTML code, represented as an array of bytes.
 *
 * @param code A slice of bytes representing the source code to minify.
 * @param options Configuration object to adjust minification approach.
 *
 * @example
 * ```ts
 * import { minify, type MinifyOptions } from "@cf-wasm/minify-html/workerd";
 *
 * const encoder = new TextEncoder();
 * const decoder = new TextDecoder();
 *
 * const code = encoder.encode("<p>  Hello, world!  </p>");
 * const options: MinifyOptions = {
 *   keep_comments: true
 * };
 *
 * const minified = decoder.decode(minify(code, options)); // minified === "<p>Hello, world!"
 * ```
 */
export function minify(
	code: Uint8Array,
	options: MinifyOptions = {},
): Uint8Array {
	if (!initMinifyHTML.ready) {
		if (initMinifyHTML.initialized) {
			throw new Error(
				'(@cf-wasm/minify-html): minify-html is not yet ready while `initMinifyHTML()` function was called. Use `minify.async()` async method instead to ensure minify-html is ready.',
			);
		}
		throw new Error(
			'(@cf-wasm/minify-html): minify-html is not yet initialized. Call `initMinifyHTML()` function first.',
		);
	}

	return wasmMinify(code, options);
}

minify.async = async (
	code: Uint8Array,
	options: MinifyOptions = {},
): Promise<Uint8Array> => {
	await initMinifyHTML.ensure();
	return wasmMinify(code, options);
};
