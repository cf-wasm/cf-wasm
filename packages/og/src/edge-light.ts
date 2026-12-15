import { satori } from '@cf-wasm/satori/edge-light';
import { setRuntime } from './core/runtime';
import notoSansFontBuffer from './lib/noto-sans-v27-latin-regular.ttf.bin?buffer';
import rasterWasmModule from './lib/raster_bg.wasm?module';
import { initRaster } from './raster';

initRaster.sync(rasterWasmModule);

// Set runtime
setRuntime({ satori, defaultFont: notoSansFontBuffer });

export * from './core';
