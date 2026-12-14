import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import type { Rolldown } from 'tsdown';

type InlineType = 'buffer' | 'text';

/** An import kept in the output needs its file there, an inlined one does not */
type CopyMode = 'required' | 'optional';

interface InlineImport {
	request: string;
	type: InlineType;
}

interface AssetImport {
	request: string;
	query: string;
}

const WASM_OR_FILE_IMPORT = /^(.+\.wasm)(\?module)?$|^(.+\.(?:bin|txt))$/;
const BUFFER_OR_TEXT_IMPORT = /^(.+)\?(buffer|text)$/;

const VIRTUAL_DIR = '\0cf-wasm:inline/';
const VIRTUAL_DECODE_ID = `${VIRTUAL_DIR}decode`;
// Inlined files are a level below `decode`, so a file can never take its name
const VIRTUAL_ASSETS_DIR = `${VIRTUAL_DIR}assets/`;

const DECODE_MODULE = `export function base64ToUint8Array(base64) {
	if (typeof Uint8Array.fromBase64 === "function") {
		return Uint8Array.fromBase64(base64);
	}
	if (typeof Buffer === "function") {
		const buffer = Buffer.from(base64, "base64");
		return new Uint8Array(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
	}
	const string = atob(base64);
	const bytes = new Uint8Array(string.length);
	for (let i = 0; i < string.length; i++) {
		bytes[i] = string.charCodeAt(i);
	}
	return bytes;
}
`;

const DECLARATIONS: Record<InlineType, string> = {
	buffer: 'declare const buffer: ArrayBuffer;\nexport default buffer;\n',
	text: 'declare const text: string;\nexport default text;\n',
};

function parseAssetImport(source: string): AssetImport | null {
	const match = WASM_OR_FILE_IMPORT.exec(source);
	if (!match) {
		return null;
	}
	const [, wasmPath, moduleQuery = '', filePath] = match;
	return { request: (wasmPath ?? filePath) as string, query: moduleQuery };
}

function parseInlineImport(source: string): InlineImport | null {
	const match = BUFFER_OR_TEXT_IMPORT.exec(source);
	if (!match) {
		return null;
	}
	const [, request, type] = match;
	return { request: request as string, type: type as InlineType };
}

function toPosixPath(filePath: string): string {
	return filePath.split(path.sep).join('/');
}

function toVirtualId(file: string, type: InlineType): string {
	const fromPackageRoot = toPosixPath(path.relative(process.cwd(), file));
	return `${VIRTUAL_ASSETS_DIR}${fromPackageRoot}?${type}`;
}

function parseVirtualId(id: string): { file: string; type: InlineType } | null {
	if (!id.startsWith(VIRTUAL_ASSETS_DIR)) {
		return null;
	}
	const inlineImport = parseInlineImport(id.slice(VIRTUAL_ASSETS_DIR.length));
	if (!inlineImport) {
		return null;
	}
	return { file: path.resolve(inlineImport.request), type: inlineImport.type };
}

function isBinary(content: Uint8Array): boolean {
	if (content.includes(0)) {
		return true;
	}
	try {
		new TextDecoder('utf-8', { fatal: true }).decode(content);
		return false;
	} catch {
		return true;
	}
}

function createTextModule(content: Buffer, file: string): string {
	if (isBinary(content)) {
		throw new Error(
			`\`${file}\` can not be imported using \`?text\` since it is a binary file, use \`?buffer\` instead`,
		);
	}
	return `export default ${JSON.stringify(content.toString('utf-8'))};\n`;
}

function createBufferModule(content: Buffer): string {
	return `import { base64ToUint8Array } from ${JSON.stringify(VIRTUAL_DECODE_ID)};\nexport default base64ToUint8Array("${content.toString('base64')}").buffer;\n`;
}

async function resolveFile(
	context: Rolldown.PluginContext,
	request: string,
	importer: string | undefined,
): Promise<string | null> {
	const isPath = request.startsWith('.') || path.isAbsolute(request);
	if (isPath) {
		return path.resolve(importer ? path.dirname(importer) : '', request);
	}
	const resolved = await context.resolve(request, importer, { skipSelf: true });
	return resolved && !resolved.external ? resolved.id : null;
}

/**
 * A plugin which handles the imports of assets:
 *
 * - `.wasm`, `.wasm?module`, `.bin` and `.txt`: the import is kept in the output
 * - `?buffer`: the file is inlined as an `ArrayBuffer`
 * - `?text`: the file is inlined as a `string`
 *
 * An imported file is copied to the output, at the same path relative to
 * the module which imports it. The build fails if that path is outside
 * the output and the import is kept.
 */
export function assets(): Rolldown.Plugin {
	const filesByImporter = new Map<string, Map<string, CopyMode>>();

	function copyToOutput(
		file: string,
		importer: string | undefined,
		mode: CopyMode,
	): void {
		if (!importer) {
			return;
		}
		const files = filesByImporter.get(importer) ?? new Map();
		filesByImporter.set(importer, files.set(file, mode));
	}

	function getFilesToCopy(bundle: Rolldown.OutputBundle): Map<string, string> {
		const filesToCopy = new Map<string, string>();
		for (const chunk of Object.values(bundle)) {
			if (chunk.type !== 'chunk') {
				continue;
			}
			for (const importer of chunk.moduleIds) {
				for (const [file, mode] of filesByImporter.get(importer) ?? []) {
					const fromImporter = path.relative(path.dirname(importer), file);
					const outputPath = path.posix.join(
						path.posix.dirname(chunk.fileName),
						toPosixPath(fromImporter),
					);
					const isInsideOutDir = !outputPath.startsWith('..');
					if (isInsideOutDir) {
						filesToCopy.set(outputPath, file);
					} else if (mode === 'required') {
						throw new Error(
							`\`${file}\` imported by \`${importer}\` can not be copied since it would be outside the output directory, move it beside the sources`,
						);
					}
				}
			}
		}
		return filesToCopy;
	}

	return {
		name: 'cf-wasm:assets',
		buildStart() {
			filesByImporter.clear();
		},
		async resolveId(source, importer) {
			if (source === VIRTUAL_DECODE_ID) {
				return source;
			}

			const assetImport = parseAssetImport(source);
			if (assetImport) {
				const file = await resolveFile(this, assetImport.request, importer);
				if (!file) {
					return { id: source, external: true };
				}
				copyToOutput(file, importer, 'required');
				return { id: `${file}${assetImport.query}`, external: true };
			}

			const inlineImport = parseInlineImport(source);
			if (inlineImport) {
				const file = await resolveFile(this, inlineImport.request, importer);
				if (!file) {
					return null;
				}
				// An inlined file can also be an export of the package
				copyToOutput(file, importer, 'optional');
				return toVirtualId(file, inlineImport.type);
			}

			return null;
		},
		async load(id) {
			if (id === VIRTUAL_DECODE_ID) {
				return { code: DECODE_MODULE, moduleType: 'js' };
			}

			const inlined = parseVirtualId(id);
			if (!inlined) {
				return null;
			}
			this.addWatchFile(inlined.file);
			const content = await fs.readFile(inlined.file);

			return {
				code:
					inlined.type === 'text'
						? createTextModule(content, inlined.file)
						: createBufferModule(content),
				moduleType: 'js',
			};
		},
		async generateBundle(_options, bundle) {
			await Promise.all(
				Array.from(getFilesToCopy(bundle), async ([fileName, file]) => {
					this.addWatchFile(file);
					this.emitFile({
						type: 'asset',
						fileName,
						originalFileName: file,
						source: await fs.readFile(file),
					});
				}),
			);

			// Declarations are not generated for virtual modules, but the declarations
			// of a module which exports an inline import refer to them
			for (const chunk of Object.values(bundle)) {
				const inlined =
					chunk.type === 'chunk' && chunk.facadeModuleId
						? parseVirtualId(chunk.facadeModuleId)
						: null;
				const declarationFileName = chunk.fileName.replace(/\.js$/, '.d.ts');
				if (!inlined || declarationFileName in bundle) {
					continue;
				}
				this.emitFile({
					type: 'asset',
					fileName: declarationFileName,
					source: DECLARATIONS[inlined.type],
				});
			}
		},
	};
}
