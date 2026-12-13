import type { Resvg, ResvgRenderOptions } from '@cf-wasm/resvg';
import { getRuntime } from './runtime';

export function createResvg(
	svg: string | Uint8Array,
	options?: ResvgRenderOptions,
): Promise<Resvg> {
	return getRuntime().Resvg.async(svg, options);
}

export type {
	Resvg,
	ResvgRenderOptions,
} from '@cf-wasm/resvg';
