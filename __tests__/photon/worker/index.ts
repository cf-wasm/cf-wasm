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
			// The images are freed at the end of the block, even if it throws
			using inputImage = PhotonImage.new_from_byteslice(
				new Uint8Array(await request.arrayBuffer()),
			);

			using outputImage = resize(
				inputImage,
				inputImage.get_width() * 0.5,
				inputImage.get_height() * 0.5,
				SamplingFilter.Nearest,
			);

			return Response.json({
				inputWidth: inputImage.get_width(),
				inputHeight: inputImage.get_height(),
				outputWidth: outputImage.get_width(),
				outputHeight: outputImage.get_height(),
				outputByteLength: outputImage.get_bytes_webp().byteLength,
			});
		}

		return new Response('Not found', { status: 404 });
	},
};
