// A recursive alias.
export type TreeNode = { value: number; children: TreeNode[] };

export const tree: TreeNode = { children: [{ children: [], value: 2 }], value: 1 };
