declare const React: { createElement: (...args: unknown[]) => unknown };
declare global {
  namespace JSX {
    type Element = unknown;
    interface IntrinsicElements {
      b: { children?: unknown };
    }
  }
}

export const Badge = ({ value }: { value?: string | null }) =>
  value != null && <b>{value}</b>;
