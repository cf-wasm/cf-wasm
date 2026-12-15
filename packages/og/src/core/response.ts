import type { ReactNode } from 'react';
import { type RenderOptions, type RenderRasterOptions, render } from './render';
import type { VNode } from './satori';
import type { MayBePromise, OnlyProps } from './types';

export interface RenderAsResponseOptions
	extends OnlyProps<ResponseInit, 'headers' | 'status' | 'statusText' | 'cf'> {
	/**
	 * The format of the image, can be one of `svg` or `png`
	 *
	 * @default 'png'
	 */
	format?: 'svg' | 'png';
}

export function renderAsResponse(
	input: () => MayBePromise<
		[ReactNode | VNode, ImageResponseRenderOptions | undefined]
	>,
	options?: RenderAsResponseOptions,
	onError?: (error: unknown) => void,
) {
	const isSvg = options?.format === 'svg';

	const headers = new Headers(options?.headers);
	if (!headers.has('Cache-Control')) {
		if (
			typeof process === 'object' &&
			process !== null &&
			typeof process.env === 'object' &&
			process.env !== null &&
			process.env.NODE_ENV === 'development'
		) {
			headers.set('Cache-Control', 'no-cache, no-store');
		} else {
			headers.set(
				'Cache-Control',
				'public, immutable, no-transform, max-age=31536000',
			);
		}
	}
	headers.set('Content-Type', isSvg ? 'image/svg+xml' : 'image/png');
	const init: ResponseInit = {
		headers,
		status: options?.status,
		statusText: options?.statusText,
	};
	// Add `cf` options if provided
	if (options && typeof options === 'object' && 'cf' in options) {
		Object.assign(init, { cf: options.cf });
	}

	const body = async (): Promise<string | Uint8Array<ArrayBuffer>> => {
		const [element, renderOptions] = await input();
		// The pixels are not needed for a response
		const renderer = render(element, {
			...renderOptions,
			rasterOptions: { ...renderOptions?.rasterOptions, includePixels: false },
		});
		const { image } = isSvg ? await renderer.asSvg() : await renderer.asPng();
		return image;
	};

	const stream = (): ReadableStream => {
		return new ReadableStream({
			start(controller) {
				body()
					.then((body) => {
						const bytes =
							typeof body === 'string' ? new TextEncoder().encode(body) : body;
						controller.enqueue(bytes);
						controller.close();
					})
					.catch((e) => {
						try {
							if (onError) {
								onError(e);
							} else {
								console.error(
									'(@cf-wasm/og) [ ERROR ] Failed to render the image for a streamed response.\n',
									e,
								);
							}
						} catch (handlerError) {
							// An error thrown by `onError` must not result in an unhandled rejection
							console.error(
								'(@cf-wasm/og) [ ERROR ] `onError` threw an error.\n',
								handlerError,
							);
						}

						controller.error(e);
					});
			},
		});
	};

	return {
		body,
		stream,
		init,
	};
}

/** The {@link RenderOptions} for a response, which never includes the pixels */
interface ImageResponseRenderOptions
	extends Omit<RenderOptions, 'rasterOptions'> {
	rasterOptions?: Omit<RenderRasterOptions, 'includePixels'>;
}

/** An interface representing options for `ImageResponse.async` */
export interface ImageResponseAsyncOptions
	extends ImageResponseRenderOptions,
		RenderAsResponseOptions {}

/** An interface representing options for ImageResponse */
export interface ImageResponseOptions extends ImageResponseAsyncOptions {
	/**
	 * A function which is called when the image could not be rendered.
	 *
	 * The status and the headers of a streamed response are already sent when it happens,
	 * so the response can not be changed, use `ImageResponse.async()` if that is needed.
	 *
	 * By default, the error is logged using `console.error`.
	 */
	onError?: (error: unknown) => void;
}

/** A class for rendering {@link ReactNode} to image as {@link Response} */
export class ImageResponse extends Response {
	/**
	 * Creates an instance of {@link ImageResponse}
	 *
	 * The response is streamed, so its status and headers are sent before the image is rendered.
	 * If rendering fails, the body is errored and `onError` option is called,
	 * use {@link ImageResponse.async} to get the error thrown instead.
	 *
	 * @param element The {@link ReactNode}
	 * @param options The {@link ImageResponseOptions}
	 */
	constructor(element: ReactNode | VNode, options?: ImageResponseOptions) {
		const { stream, init } = renderAsResponse(
			() => [element, options],
			options,
			options?.onError,
		);

		super(stream(), init);
	}

	/**
	 * Renders the image and then creates a {@link Response}
	 *
	 * Unlike the constructor, it throws if the image could not be rendered.
	 *
	 * @param element The {@link ReactNode}
	 * @param options The {@link ImageResponseAsyncOptions}
	 *
	 * @returns A promise which resolves to a {@link Response}
	 */
	static async async(
		element: ReactNode | VNode,
		options?: ImageResponseAsyncOptions,
	): Promise<Response> {
		const { body, init } = renderAsResponse(() => [element, options], options);

		return new Response(await body(), init);
	}
}
