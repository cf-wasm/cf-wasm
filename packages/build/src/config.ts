import type { UserConfig } from 'tsdown';
import { assets } from './assets-plugin';

/** The tsdown config shared by the packages, `plugins` are added after {@link assets} */
export function createConfig(overrides: UserConfig = {}): UserConfig {
	return {
		entry: ['src/**/*.{js,ts}'],
		format: 'esm',
		platform: 'neutral',
		target: 'es2018',
		outDir: 'dist',
		sourcemap: true,
		unbundle: true,
		dts: true,
		clean: true,
		ignoreWatch: ['.turbo'],
		...overrides,
		plugins: [assets(), overrides.plugins],
	};
}
