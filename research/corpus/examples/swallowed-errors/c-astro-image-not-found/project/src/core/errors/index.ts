// Stub: Astro's error class and the two entries the copied code uses, cut down. The names, titles,
// messages and hints are Astro's own.
interface ErrorProperties {
	title?: string;
	name: string;
	message?: string;
	hint?: string;
}

export class AstroError extends Error {
	public title: string | undefined;
	public hint: string | undefined;

	constructor(props: ErrorProperties, options?: ErrorOptions) {
		const { name, title, message, hint } = props;
		super(message, options);
		this.title = title;
		this.name = name;
		this.hint = hint;
	}
}

export const AstroErrorData = {
	ImageNotFound: {
		name: 'ImageNotFound',
		title: 'Image not found.',
		message: (imagePath: string) => `Could not find requested image \`${imagePath}\`. Does it exist?`,
		hint: 'This is often caused by a typo in the image path. Please make sure the file exists, and is spelled correctly.',
	},
	NoImageMetadata: {
		name: 'NoImageMetadata',
		title: 'Could not process image metadata.',
		message: (imagePath: string | undefined) =>
			`Could not process image metadata${imagePath ? ` for \`${imagePath}\`` : ''}.`,
		hint: 'This is often caused by a corrupted or malformed image. Re-exporting the image from your image editor may fix this issue.',
	},
};
