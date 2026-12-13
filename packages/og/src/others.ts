import { Resvg } from '@cf-wasm/resvg/others';
import { satori } from '@cf-wasm/satori/others';
import { setRuntime } from './core/runtime';

// Set runtime
setRuntime({ Resvg, satori });

export * from './core';
