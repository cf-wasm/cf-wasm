/* tslint:disable */
/* eslint-disable */

export class Rendered {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Moves the png out instead of copying it, so it can be taken only once.
     */
    get_bytes(): Uint8Array;
    get_height(): number;
    /**
     * Moves the raw straight (non-premultiplied) RGBA out instead of copying it, the same pixels as the png.
     * Can be taken only once.
     */
    get_raw_pixels(): Uint8Array;
    get_width(): number;
}

export function render(svg: Uint8Array | number[], fit_mode: number, fit_value: number, background: string | null | undefined, dpi: number, shape_rendering: number, image_rendering: number, crop_left: number, crop_top: number, crop_right: number | null | undefined, crop_bottom: number | null | undefined, compression: number): Rendered;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_rendered_free: (a: number, b: number) => void;
    readonly render: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number) => [number, number, number];
    readonly rendered_get_bytes: (a: number) => [number, number];
    readonly rendered_get_height: (a: number) => number;
    readonly rendered_get_raw_pixels: (a: number) => [number, number];
    readonly rendered_get_width: (a: number) => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
