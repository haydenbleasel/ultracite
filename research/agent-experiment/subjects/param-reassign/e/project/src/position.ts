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
