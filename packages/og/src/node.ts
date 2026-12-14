import { Resvg } from '@cf-wasm/resvg/node';
import { satori } from '@cf-wasm/satori/node';
import { setRuntime } from './core/runtime';
import notoSansFontBuffer from './lib/noto-sans-v27-latin-regular.ttf.bin?buffer';

// Set runtime
setRuntime({ Resvg, satori, defaultFont: notoSansFontBuffer });

export * from './core';
