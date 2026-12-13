import {
	PhotonImage,
	photonWasmModule,
	resize,
	SamplingFilter,
} from '@cf-wasm/photon';

export default {
	async fetch(request: Request): Promise<Response> {
		const { pathname } = new URL(request.url);

		if (pathname === '/module') {
			return Response.json({
				isWasmModule: photonWasmModule instanceof WebAssembly.Module,
				userAgent: navigator.userAgent,
			});
		}

		if (pathname === '/resize' && request.method === 'POST') {
			const inputImage = PhotonImage.new_from_byteslice(
				new Uint8Array(await request.arrayBuffer()),
			);

			const outputImage = resize(
				inputImage,
				inputImage.get_width() * 0.5,
				inputImage.get_height() * 0.5,
				SamplingFilter.Nearest,
			);

			const result = {
				inputWidth: inputImage.get_width(),
				inputHeight: inputImage.get_height(),
				outputWidth: outputImage.get_width(),
				outputHeight: outputImage.get_height(),
				outputByteLength: outputImage.get_bytes_webp().byteLength,
			};

			outputImage.free();
			inputImage.free();

			return Response.json(result);
		}

		return new Response('Not found', { status: 404 });
	},
};
