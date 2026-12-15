import initAsync, {
	type InitInput,
	initSync,
	render as renderWasm,
	type SyncInitInput,
} from './lib/raster';

/** Initializes raster asynchronously, i.e. with the module or the url of `raster.wasm` */
export function initRaster(
	input: InitInput | Promise<InitInput>,
): Promise<void> {
	if (initRaster.initialized) {
		throw new Error(
			'(@cf-wasm/og): Function already called. The `initRaster()` function can be used only once.',
		);
	}
	if (!input) {
		throw new Error('(@cf-wasm/og): Argument `input` is not valid.');
	}
	initRaster.initialized = true;
	initRaster.promise = (async () => {
		await initAsync({ module_or_path: await input });
		initRaster.ready = true;
	})();
	return initRaster.promise;
}

/** Initializes raster synchronously */
initRaster.sync = (module: SyncInitInput): void => {
	if (initRaster.initialized) {
		throw new Error(
			'(@cf-wasm/og): Function already called. The `initRaster()` function can be used only once.',
		);
	}
	if (!module) {
		throw new Error('(@cf-wasm/og): Argument `module` is not valid.');
	}
	initRaster.initialized = true;
	initSync({ module });
	initRaster.promise = Promise.resolve();
	initRaster.ready = true;
};

initRaster.promise = null as Promise<void> | null;
/** Indicates whether raster is initialized */
initRaster.initialized = false;
/** Indicates whether raster is ready */
initRaster.ready = false;

/** Ensures raster is ready */
initRaster.ensure = (): Promise<void> => {
	if (!initRaster.promise) {
		throw new Error(
			'(@cf-wasm/og): Function not called. Call `initRaster()` function first.',
		);
	}
	return initRaster.promise;
};

export interface RenderOptions {
	fitTo?:
		| { mode: 'original' }
		| { mode: 'width'; value: number }
		| { mode: 'height'; value: number }
		| { mode: 'zoom'; value: number };
	/** CSS color, e.g. `rgba(255, 255, 255, .8)` */
	background?: string;
	dpi?: number;
	/** 0 optimizeSpeed, 1 crispEdges, 2 geometricPrecision (default) */
	shapeRendering?: 0 | 1 | 2;
	/** 0 optimizeQuality (default), 1 optimizeSpeed */
	imageRendering?: 0 | 1;
	crop?: { left: number; top: number; right?: number; bottom?: number };
	/**
	 * Also return the raw straight (non-premultiplied) RGBA pixels, the same as decoding the PNG
	 *
	 * @default false
	 */
	includePixels?: boolean;
	/** PNG compression: "fast" is quickest but makes larger files, "default", "best" is slowest but makes the smallest files */
	compression?: 'fast' | 'default' | 'best';
}

export interface RenderResult {
	image: Uint8Array;
	pixels?: Uint8Array;
	width: number;
	height: number;
}

const FIT_MODES = { original: 0, width: 1, height: 2, zoom: 3 } as const;
const COMPRESSION = { fast: 0, default: 1, best: 2 } as const;
const encoder = new TextEncoder();

/**
 * Renders an SVG to PNG with resvg. Text options are left out,
 * since `<text>` is not rendered (Satori outlines text).
 *
 * Waits for {@link initRaster} and rejects if it was not called.
 */
export async function render(
	svg: string | Uint8Array,
	options: RenderOptions = {},
): Promise<RenderResult> {
	await initRaster.ensure();

	const fitTo = options.fitTo ?? { mode: 'original' };
	const fitMode: number | undefined = FIT_MODES[fitTo.mode];
	if (fitMode === undefined) {
		throw new Error(`Invalid fitTo mode: ${fitTo.mode}`);
	}
	const compression: number | undefined =
		COMPRESSION[options.compression ?? 'default'];
	if (compression === undefined) {
		throw new Error(`Invalid compression: ${options.compression}`);
	}
	const crop = options.crop;

	const result = renderWasm(
		typeof svg === 'string' ? encoder.encode(svg) : svg,
		fitMode,
		'value' in fitTo ? fitTo.value : 0,
		options.background,
		options.dpi ?? 96,
		options.shapeRendering ?? 2,
		options.imageRendering ?? 0,
		crop?.left ?? 0,
		crop?.top ?? 0,
		crop?.right,
		crop?.bottom,
		compression,
	);

	try {
		return {
			image: result.get_bytes(),
			// Reading the pixels copies them into JS, so they are read only if needed
			...(options.includePixels && { pixels: result.get_raw_pixels() }),
			width: result.get_width(),
			height: result.get_height(),
		};
	} finally {
		result.free();
	}
}
