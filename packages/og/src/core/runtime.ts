import type { Resvg } from '@cf-wasm/resvg';
import type { satori } from '@cf-wasm/satori';

/** An interface representing what an entry provides for the runtime it targets */
export interface Runtime {
	/** The `Resvg` class */
	Resvg: typeof Resvg;

	/** The `satori` function */
	satori: typeof satori;

	/** The font bundled with the entry, used when no default font is provided */
	defaultFont?: ArrayBuffer;
}

let runtime: Runtime | undefined;

/** Sets the {@link Runtime}, it is called once by each entry */
export function setRuntime(value: Runtime): void {
	runtime = value;
}

/** Gets the {@link Runtime} */
export function getRuntime(): Runtime {
	if (!runtime) {
		throw new Error(
			'Runtime is not set, import the package from one of its entries.',
		);
	}
	return runtime;
}
