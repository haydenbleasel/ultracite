// Calibration for the param-reassign topic. Each function does one thing to a parameter, to the
// object it points at, or to something that only looks like either. calls.cjs says how each is
// called and which line does it; pr-calibration.cjs runs every one, compares the caller's arguments
// with a copy taken before the call, and lints this file in each linter.

interface Box {
  a?: number;
  b?: string;
  items?: number[];
  nested?: { count: number };
}
type Setter = (box: Box) => void;

// ── The parameter gets a new value ──────────────────────────────────────

export function plain(p: number) {
  p = 1;
  return p;
}

export function compound(p: number) {
  p += 1;
  return p;
}

export function increment(p: number) {
  p++;
  return p;
}

export function nullish(p?: string) {
  p ??= "x";
  return p;
}

export function overDefault(p = 1) {
  p = 2;
  return p;
}

export function trimmed(p: string) {
  p = p.trim();
  return p;
}

export function objectPattern(p: number, o: { a: number }) {
  ({ a: p } = o);
  return p;
}

export function arrayPattern(p: number, o: number[]) {
  [p] = o;
  return p;
}

export function forOfHead(p: string, o: string[]) {
  for (p of o) {
    console.log(p);
  }
  return p;
}

export function forInHead(p: string, o: object) {
  for (p in o) {
    console.log(p);
  }
  return p;
}

export function destructured({ a }: { a: number }) {
  a = 2;
  return a;
}

export function nestedPattern({ nested: { count } }: { nested: { count: number } }) {
  count = 2;
  return count;
}

export function arrayParameter([first]: number[]) {
  first = 2;
  return first;
}

export function restParameter(...p: number[]) {
  p = [];
  return p;
}

export function fromNested(p: number) {
  const set = () => {
    p = 3;
  };
  set();
  return p;
}

export function castTarget(p: number) {
  (p as number) = 1;
  return p;
}

export const arrow = (p: number) => {
  p = 1;
  return p;
};

export class Reassigning {
  seen = 0;
  constructor(private readonly q: number) {
    q = 3;
    this.seen = q;
  }
  method(p: number) {
    p = 1;
    return p;
  }
  set value(p: number) {
    p = 2;
    this.seen = p;
  }
}

export function* generator(p: number) {
  p = 1;
  yield p;
}

export function redeclared(p: number) {
  var p = 2;
  return p;
}

// ── Something that isn't a parameter gets a new value ───────────────────

export function letCopy(p: string) {
  let value = p;
  value = value.trim();
  return value;
}

export function localLet(p: number[]) {
  let total = 0;
  for (const n of p) {
    total += n;
  }
  return total;
}

export function loopCounter(p: number[]) {
  for (let i = 0; i < p.length; i++) {
    console.log(p[i]);
  }
}

export function catchVariable(p: () => void) {
  try {
    p();
  } catch (error) {
    error = 1;
    console.log(error);
  }
}

export function argumentsStrict(p: number) {
  arguments[0] = 2;
  return p;
}

// ── The object the parameter points at is changed, by name ──────────────

export function property(p: Box) {
  p.a = 1;
}

export function computed(p: Box) {
  p["a"] = 1;
}

export function nestedProperty(p: { nested: { count: number } }) {
  p.nested.count = 1;
}

export function propertyIncrement(p: { a: number }) {
  p.a++;
}

export function propertyNullish(p: Box) {
  p.a ??= 1;
}

export function deleted(p: Box) {
  delete p.a;
}

export function propertyInPattern(p: Box, o: { a: number }) {
  ({ a: p.a } = o);
}

export function propertyInArrayPattern(p: Box) {
  [p.a] = [1];
}

export function propertyInLoopHead(p: Box, o: number[]) {
  for (p.a of o) {
    console.log(p.a);
  }
}

export function castObject(p: unknown) {
  (p as Box).a = 1;
}

export function nonNull(p: Box | null) {
  p!.a = 1;
}

export function satisfiesObject(p: Box) {
  (p satisfies Box).a = 1;
}

export function arrayItem(p: number[]) {
  p[0] = 1;
}

export function arrayLength(p: number[]) {
  p.length = 0;
}

export function destructuredObject({ nested }: { nested: { count: number } }) {
  nested.count = 1;
}

export function restItem(...p: Box[]) {
  p[0].a = 1;
}

export function propertyOnDefault(p: Box = {}) {
  p.a = 1;
}

export function propertyLater(p: Box) {
  return () => {
    p.a = 1;
  };
}

export function throughGetter(p: { get: () => Box }) {
  p.get().a = 1;
}

export function reducerIntoArgument(p: string[], seed: Record<string, number>) {
  return p.reduce((acc, key) => {
    acc[key] = 1;
    return acc;
  }, seed);
}

export function callbackItem(p: Box[]) {
  p.forEach((item) => {
    item.a = 1;
  });
}

// ── … through a method or a built-in ────────────────────────────────────

export function pushed(p: number[]) {
  p.push(1);
}

export function sorted(p: number[]) {
  return p.sort((x, y) => x - y);
}

export function reversed(p: number[]) {
  return p.reverse();
}

export function spliced(p: number[]) {
  return p.splice(0, 1);
}

export function shifted(p: number[]) {
  return p.shift();
}

export function filled(p: number[]) {
  return p.fill(0);
}

export function nestedPush(p: { items: number[] }) {
  p.items.push(1);
}

export function mapSet(p: Map<string, number>) {
  p.set("a", 1);
}

export function setAdd(p: Set<number>) {
  p.add(1);
}

export function dateSet(p: Date) {
  p.setFullYear(2000);
}

export function headersAppend(p: Headers) {
  p.append("x-a", "1");
}

export function objectAssign(p: Box) {
  Object.assign(p, { a: 1 });
}

export function defineProperty(p: Box) {
  Object.defineProperty(p, "a", { enumerable: true, value: 1 });
}

export function reflectSet(p: Box) {
  Reflect.set(p, "a", 1);
}

export function frozen(p: Box) {
  Object.freeze(p);
}

export function iteratorUsedUp(p: Iterator<number>) {
  return p.next().value;
}

export function handedOn(p: Box, change: Setter) {
  change(p);
}

// ── … through another name ──────────────────────────────────────────────

export function alias(p: Box) {
  const q = p;
  q.a = 1;
}

export function aliasOfPart(p: { nested: { count: number } }) {
  const { nested } = p;
  nested.count = 1;
}

export function aliasOfFallback(p?: Box) {
  const q = p ?? {};
  q.a = 1;
  return q;
}

export function loopVariable(p: Box[]) {
  for (const item of p) {
    item.a = 1;
  }
}

export function lookedUp(p: Box[]) {
  const item = p.find((x) => x.a === undefined);
  if (item) {
    item.a = 1;
  }
}

export function shallowCopy(p: { nested: { count: number } }) {
  const q = { ...p };
  q.nested.count = 1;
  return q;
}

export function shallowArrayCopy(p: Box[]) {
  const q = [...p];
  q[0].a = 1;
  return q;
}

// ── A copy is changed, and the caller's object isn't ────────────────────

export function copyThenChange(p: Box) {
  const q = { ...p };
  q.a = 1;
  return q;
}

export function copyOverName(p: Box) {
  p = { ...p };
  p.a = 1;
  return p;
}

export function arrayCopyOverName(p: number[]) {
  p = [...p];
  p.push(1);
  return p;
}

export function deepCopy(p: { nested: { count: number } }) {
  const q = structuredClone(p);
  q.nested.count = 1;
  return q;
}

export function copyAndSort(p: number[]) {
  return p.toSorted((x, y) => x - y);
}

export function restOwnArray(...p: number[]) {
  p[0] = 1;
  return p;
}

export function reducerFreshObject(p: string[]) {
  return p.reduce<Record<string, number>>((acc, key) => {
    acc[key] = 1;
    return acc;
  }, {});
}

// ── The parameter is only read ──────────────────────────────────────────

export function keyOnly(p: { a: string }) {
  const seen: Record<string, number> = {};
  seen[p.a] = 1;
  return seen;
}

export function patternDefault(p: number, o: { a?: number }) {
  let a: number | undefined;
  ({ a = p } = o);
  return a;
}

export function patternDefaultProperty(p: { a: number }, o: number[]) {
  let first: number | undefined;
  [first = p.a] = o;
  return first;
}
