// Adapted from microsoft/vscode src/vs/editor/common/core/position.ts at commit 959031245ebb1fe077e0d512e1397c0ae82006e4
// (MIT; LICENSE.txt in this folder): https://github.com/microsoft/vscode/blob/959031245ebb1fe077e0d512e1397c0ae82006e4/src/vs/editor/common/core/position.ts#L24

/**
 * A position in the editor.
 */
export class Position {
	/**
	 * line number (starts at 1)
	 */
	public readonly lineNumber: number;
	/**
	 * column (the first character in a line is between column 1 and column 2)
	 */
	public readonly column: number;

	constructor(lineNumber: number, column: number) {
		this.lineNumber = lineNumber;
		this.column = column;
	}
}
