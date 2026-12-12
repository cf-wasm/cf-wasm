import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import satoriPackageJson from 'satori/package.json' with { type: 'json' };
import { defineConfig, type UserConfig } from 'tsdown';
import packageJson from './package.json' with { type: 'json' };

// satori's standalone build inlines harfbuzzjs. Patch it so that:
// - Emscripten skips environment detection, which crashes on workerd
//   (`self.location` is undefined); the wasm comes in through `instantiateWasm`
// - harfbuzz is created by `initHarfbuzz()` (src/harfbuzz.ts), not on import
// - the embedded base64 `harfbuzz.wasm` (unused with `instantiateWasm`) is dropped;
//   it's written to `src/lib/harfbuzz.wasm` instead, so the wasm always matches satori's glue
const HB_ENV_DETECTION =
	/(\w+)=typeof window=="object",(\w+)=typeof WorkerGlobalScope<"u",(\w+)=typeof process=="object"&&\(\((\w+)=process\.versions\)==null\?void 0:\4\.node\)&&process\.type!="renderer"/;
const HB_INIT =
	/(\w+)\.exports=new Promise\(function\((\w+),(\w+)\)\{(\w+)\(\)\.then\((\w+)=>\{\2\((\w+)\(\5\)\)\},\3\)\}\)/;
const HB_WASM_BINARY =
	/(\w+)="(AGFzbQ[A-Za-z0-9+/=]+)",(\w+)=typeof Buffer=="function"\?new Uint8Array\(Buffer\.from\(\1,"base64"\)\):Uint8Array\.from\(atob\(\1\),(\w+)=>\4\.charCodeAt\(0\)\)/;

// The vendored `standalone.js` resolves its imports from this package, so each one
// must be in our `dependencies`, with the same range as in satori's
const BARE_IMPORT =
	/\b(?:from|import)\s*"((?:@[\w.-]+\/)?[\w.-]+)(?:\/[^"]*)?"/g;

// Our own dependencies that `standalone.js` doesn't import:
// `satori` for `satori/jsx` and the types
const OWN_DEPS = ['satori', '@cf-wasm/internals'];

/** Throws if our `dependencies` don't match the imports of `standalone.js` */
function checkDeps(code: string): void {
	const ours: Record<string, string> = packageJson.dependencies;
	const satori: Record<string, string> = satoriPackageJson.dependencies;
	const imported = new Set([...code.matchAll(BARE_IMPORT)].map((m) => m[1]));
	const unused = Object.keys(ours).filter(
		(n) => !OWN_DEPS.includes(n) && !imported.has(n),
	);
	const mismatched = [...imported].filter(
		(name) => ours[name] !== satori[name],
	);
	const errors = [
		...mismatched.map(
			(name) =>
				`"${name}": ${JSON.stringify(satori[name])} (ours: ${ours[name]})`,
		),
		...unused.map((name) => `"${name}": not imported, remove it`),
	];
	if (errors.length) {
		throw new Error(
			`satori/standalone: sync \`dependencies\` with satori's:\n${errors.join('\n')}`,
		);
	}
}

/** Patches `satori/standalone` while bundling it (see above) */
const satoriStandalonePlugin = {
	name: 'cf-wasm:satori:standalone',
	transform(code: string, id: string) {
		if (!/[\\/]satori[\\/]dist[\\/]standalone\.js$/.test(id)) {
			return;
		}
		if (
			![HB_ENV_DETECTION, HB_INIT, HB_WASM_BINARY].every((re) => re.test(code))
		) {
			throw new Error('satori/standalone: inlined harfbuzzjs not found');
		}
		checkDeps(code);
		const shim = JSON.stringify(path.resolve('src/harfbuzz.ts'));
		return `import { setHarfbuzz as __setHarfbuzz } from ${shim};\n${code
			.replace(HB_ENV_DETECTION, '$1=!1,$2=!1,$3=!1')
			.replace(HB_INIT, '$1.exports=__setHarfbuzz($4,$6)')
			.replace(HB_WASM_BINARY, '$1="",$3=void 0')}`;
	},
};

export default defineConfig(async () => {
	await fs.mkdir('./src/lib', { recursive: true });

	// Copy satori's layout wasm
	await fs.copyFile(
		path.join(
			fileURLToPath(import.meta.resolve('satori')),
			'../../layout.wasm',
		),
		'./src/lib/layout.wasm',
	);

	// Extract the `harfbuzz.wasm` embedded in `satori/standalone`
	const standalone = await fs.readFile(
		fileURLToPath(import.meta.resolve('satori/standalone')),
		'utf8',
	);
	const harfbuzzWasm = standalone.match(HB_WASM_BINARY)?.[2];
	if (!harfbuzzWasm) {
		throw new Error('satori/standalone: embedded hb.wasm not found');
	}
	await fs.writeFile(
		'./src/lib/harfbuzz.wasm',
		Buffer.from(harfbuzzWasm, 'base64'),
	);

	// Generate inline modules
	await Promise.all(
		await Array.fromAsync(fs.glob('src/**/*.{wasm,bin,txt}'), async (file) => {
			const content = await fs.readFile(file);
			let module: string;
			let declaration: string;
			if (file.endsWith('.txt')) {
				module = `export default ${JSON.stringify(content.toString('utf-8'))}`;
				declaration = 'declare const string: string;\nexport default string;\n';
			} else {
				module = `const base64 = "${content.toString('base64')}";\nconst bytes = typeof Uint8Array.fromBase64 === 'function'\n  ? Uint8Array.fromBase64(base64)\n  : Uint8Array.from(atob(base64), c => c.charCodeAt(0));\nexport default bytes.buffer;\n`;
				declaration =
					'declare const buffer: ArrayBuffer;\nexport default buffer;\n';
			}
			await fs.writeFile(`${file}.inline.js`, module);
			await fs.writeFile(`${file}.inline.d.ts`, declaration);
		}),
	);

	return {
		entry: ['src/**/*.{js,ts}'],
		format: 'esm',
		platform: 'neutral',
		target: 'es2018',
		outDir: 'dist',
		sourcemap: true,
		unbundle: true,
		plugins: [satoriStandalonePlugin],
		outputOptions: {
			entryFileNames: (chunk) => {
				return `${chunk.name.replace(/^.*node_modules[\\/](?:\.pnpm[\\/][^\\/]+[\\/]node_modules[\\/])?/, 'vendor/')}.js`;
			},
		},
		deps: {
			// Bundle satori's standalone build so it can be patched (see above);
			// its own dependencies stay external (see package.json)
			alwaysBundle: ['satori/standalone'],
			neverBundle: [/\.wasm$/, /\.wasm\?module$/, /\.bin$/, /\.txt$/, 'react'],
		},
		dts: true,
		clean: true,
		ignoreWatch: ['.turbo'],
		async onSuccess() {
			// Copy assets
			await Promise.all(
				await Array.fromAsync(
					fs.glob('src/**/*.{wasm,bin,txt}'),
					async (file) => {
						const destination = path.join(
							'dist',
							file.replace(/^src[\\/]/, ''),
						);
						await fs.mkdir(path.dirname(destination), { recursive: true });
						await fs.copyFile(file, destination);
					},
				),
			);
		},
	} satisfies UserConfig;
});
