import { Resvg } from '@cf-wasm/resvg/workerd';
import { satori } from '@cf-wasm/satori/workerd';
import { setRuntime } from './core/runtime';
import notoSansFontBuffer from './lib/noto-sans-v27-latin-regular.ttf.bin.inline';

// Set runtime
setRuntime({ Resvg, satori, defaultFont: notoSansFontBuffer });

export * from './core';
