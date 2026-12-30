// React components, for the presets' React rules.

interface User {
  name: string;
}

export function WholeProps(props: User) {
  props.name = "x";
  return <p>{props.name}</p>;
}

export function PartOfProps({ user }: { user: User }) {
  user.name = "x";
  return <p>{user.name}</p>;
}

export function ReassignedProp({ name }: User) {
  name = name.trim();
  return <p>{name}</p>;
}

export function PushedProp({ names }: { names: string[] }) {
  names.push("x");
  return <p>{names.length}</p>;
}

export function LetCopyOfProp({ name }: User) {
  let shown = name;
  shown = shown.trim();
  return <p>{shown}</p>;
}
