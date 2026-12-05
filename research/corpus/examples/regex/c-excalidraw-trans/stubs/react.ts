// STUB of react for the regex experiment: createElement builds a plain tree the behaviour oracle can
// compare, and Fragment marks fragments. Only what components/Trans.tsx uses.
// biome-ignore lint/style/noNamespace: the default export has to carry React's type names (ReactNode)
namespace React {
  export type ReactNode =
    | string
    | number
    | boolean
    | null
    | undefined
    | ReactElement
    | ReactNode[];
  export interface ReactElement {
    children: ReactNode[];
    props: Record<string, unknown>;
    type: unknown;
  }
  export const Fragment = "Fragment";
  export const createElement = (
    type: unknown,
    props: Record<string, unknown> | null,
    ...children: ReactNode[]
  ): ReactElement => ({ children, props: props ?? {}, type });
}

export default React;
