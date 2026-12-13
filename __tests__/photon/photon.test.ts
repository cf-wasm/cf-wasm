import { readFile } from 'node:fs/promises';
import {
	PhotonImage,
	photonWasmModule,
	resize,
	SamplingFilter,
} from '@cf-wasm/photon';
import { describe, expect, it } from 'vitest';

describe('photonWasmModule', () => {
	it('should be an instance of WebAssembly.Module', () => {
		expect(photonWasmModule).instanceOf(WebAssembly.Module);
	});
});

describe('resize', async () => {
	it('can resize images', async () => {
		const imageBytes = new Uint8Array(
			await readFile(new URL('./input-image.jpeg', import.meta.url)),
		);
		// The images are freed at the end of the test, even if it fails
		using inputImage = PhotonImage.new_from_byteslice(imageBytes);

		using outputImage = resize(
			inputImage,
			inputImage.get_width() * 0.5,
			inputImage.get_height() * 0.5,
			SamplingFilter.Nearest,
		);

		const outputBytes = outputImage.get_bytes_webp();

		expect(outputBytes.byteLength).equals(11150);
	});
});
