// Copied from https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/progress/src/progress.tsx (MIT).
// Unchanged. `calls` is ours.

type ProgressState = 'indeterminate' | 'complete' | 'loading';

function getProgressState(value: number | undefined | null, maxValue: number): ProgressState {
  return value == null ? 'indeterminate' : value === maxValue ? 'complete' : 'loading';
}

export const calls = {
  null: () => getProgressState(null, 100),
  undefined: () => getProgressState(undefined, 100),
  '0': () => getProgressState(0, 100),
  '100': () => getProgressState(100, 100),
};
