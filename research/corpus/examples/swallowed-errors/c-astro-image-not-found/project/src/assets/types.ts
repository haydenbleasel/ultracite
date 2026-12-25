// Stub: the types the copied code imports, cut down.
export type ImageInputFormat = 'jpeg' | 'jpg' | 'png' | 'svg';

export type ImageMetadata = {
	src: string;
	width: number;
	height: number;
	format: ImageInputFormat;
	orientation?: number;
	/** @internal */
	fsPath: string;
};
