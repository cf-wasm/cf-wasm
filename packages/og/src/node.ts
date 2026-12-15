import { satori } from '@cf-wasm/satori/node';
import { setRuntime } from './core/runtime';
import notoSansFontBuffer from './lib/noto-sans-v27-latin-regular.ttf.bin?buffer';
import rasterWasmBuffer from './lib/raster_bg.wasm?buffer';
import { initRaster } from './raster';

initRaster.sync(new WebAssembly.Module(rasterWasmBuffer));

// Set runtime
setRuntime({ satori, defaultFont: notoSansFontBuffer });

export * from './core';
