// How each case is called and the line that does it. `args` makes the arguments; `see` is what the
// caller can read afterwards, when that isn't just the arguments; `run` calls it some other way.
// `kind`: reassign (the parameter gets a new value), other (something else does), change (the
// caller's object may be altered), copy (a copy is altered), read (nothing is).
"use strict";

const box = () => ({ b: "b", nested: { count: 0 } });
const R = (at, args, extra) => ({ kind: "reassign", at, args, ...extra });
const O = (at, args, extra) => ({ kind: "other", at, args, ...extra });
const C = (at, args, extra) => ({ kind: "change", at, args, ...extra });
const K = (at, args, extra) => ({ kind: "copy", at, args, ...extra });
const N = (at, args, extra) => ({ kind: "read", at, args, ...extra });

module.exports = {
  "cases.ts": {
    plain: R("p = 1", () => [0]),
    compound: R("p += 1", () => [0]),
    increment: R("p++", () => [0]),
    nullish: R('p ??= "x"', () => [undefined]),
    overDefault: R("p = 2", () => [0]),
    trimmed: R("p = p.trim()", () => [" a "]),
    objectPattern: R("({ a: p } = o)", () => [0, { a: 1 }]),
    arrayPattern: R("[p] = o", () => [0, [1]]),
    forOfHead: R("for (p of o)", () => ["", ["a"]]),
    forInHead: R("for (p in o)", () => ["", { a: 1 }]),
    destructured: R("a = 2", () => [{ a: 1 }]),
    nestedPattern: R("count = 2", () => [{ nested: { count: 0 } }]),
    arrayParameter: R("first = 2", () => [[1]]),
    restParameter: R("p = []", () => [1, 2]),
    fromNested: R("p = 3", () => [0]),
    castTarget: R("(p as number) = 1", () => [0]),
    arrow: R("p = 1", () => [0]),
    "Reassigning constructor": R("q = 3", () => [0], {
      run: (m, a) => new m.Reassigning(...a),
    }),
    "Reassigning.method": R("p = 1", () => [0], {
      run: (m, a) => new m.Reassigning(0).method(...a),
    }),
    "Reassigning.value": R("p = 2", () => [0], {
      run: (m, a) => {
        new m.Reassigning(0).value = a[0];
      },
    }),
    generator: R("p = 1", () => [0], { run: (m, a) => [...m.generator(...a)] }),
    redeclared: R("var p = 2", () => [0]),

    letCopy: O("value = value.trim()", () => [" a "]),
    localLet: O("total += n", () => [[1]]),
    loopCounter: O("for (let i = 0; i < p.length; i++)", () => [[1]]),
    catchVariable: O("error = 1", () => [
      () => {
        throw new Error("a");
      },
    ]),
    argumentsStrict: O("arguments[0] = 2", () => [0]),

    property: C("p.a = 1", () => [box()]),
    computed: C('p["a"] = 1', () => [box()]),
    nestedProperty: C("p.nested.count = 1", () => [box()]),
    propertyIncrement: C("p.a++", () => [{ a: 0 }]),
    propertyNullish: C("p.a ??= 1", () => [box()]),
    deleted: C("delete p.a", () => [{ a: 0 }]),
    propertyInPattern: C("({ a: p.a } = o)", () => [box(), { a: 1 }]),
    propertyInArrayPattern: C("[p.a] = [1]", () => [box()]),
    propertyInLoopHead: C("for (p.a of o)", () => [box(), [1]]),
    castObject: C("(p as Box).a = 1", () => [box()]),
    nonNull: C("p!.a = 1", () => [box()]),
    satisfiesObject: C("(p satisfies Box).a = 1", () => [box()]),
    arrayItem: C("p[0] = 1", () => [[0]]),
    arrayLength: C("p.length = 0", () => [[0]]),
    destructuredObject: C("nested.count = 1", () => [box()]),
    restItem: C("p[0].a = 1", () => [box()]),
    propertyOnDefault: C("p.a = 1", () => [box()]),
    propertyLater: C("p.a = 1", () => [box()], {
      run: (m, a) => m.propertyLater(...a)(),
    }),
    throughGetter: C("p.get().a = 1", () => {
      const state = box();
      return [{ get: () => state }];
    }, { see: (a) => [a[0].get()] }),
    reducerIntoArgument: C("acc[key] = 1", () => [["a"], {}]),
    callbackItem: C("item.a = 1", () => [[box()]]),

    pushed: C("p.push(1)", () => [[0]]),
    sorted: C("p.sort(", () => [[2, 1]]),
    reversed: C("p.reverse()", () => [[2, 1]]),
    spliced: C("p.splice(0, 1)", () => [[2, 1]]),
    shifted: C("p.shift()", () => [[2, 1]]),
    filled: C("p.fill(0)", () => [[2, 1]]),
    nestedPush: C("p.items.push(1)", () => [{ items: [0] }]),
    mapSet: C('p.set("a", 1)', () => [new Map()]),
    setAdd: C("p.add(1)", () => [new Set()]),
    dateSet: C("p.setFullYear(2000)", () => [new Date(0)]),
    headersAppend: C('p.append("x-a", "1")', () => [new Headers()]),
    objectAssign: C("Object.assign(p, { a: 1 })", () => [box()]),
    defineProperty: C("Object.defineProperty(p", () => [box()]),
    reflectSet: C("Reflect.set(p", () => [box()]),
    frozen: C("Object.freeze(p)", () => [box()], {
      see: (a) => [Object.isFrozen(a[0])],
    }),
    iteratorUsedUp: C("p.next()", () => [[1, 2].values()], {
      see: (a, after) => (after ? [...a[0]] : [1, 2]),
    }),
    handedOn: C("change(p)", () => [
      box(),
      (x) => {
        x.a = 1;
      },
    ]),

    alias: C("q.a = 1", () => [box()]),
    aliasOfPart: C("nested.count = 1", () => [box()]),
    aliasOfFallback: C("q.a = 1", () => [box()]),
    loopVariable: C("item.a = 1", () => [[box()]]),
    lookedUp: C("item.a = 1", () => [[box()]]),
    shallowCopy: C("q.nested.count = 1", () => [box()]),
    shallowArrayCopy: C("q[0].a = 1", () => [[box()]]),

    copyThenChange: K("q.a = 1", () => [box()]),
    copyOverName: K("p.a = 1", () => [box()]),
    arrayCopyOverName: K("p.push(1)", () => [[0]]),
    deepCopy: K("q.nested.count = 1", () => [box()]),
    copyAndSort: K("p.toSorted(", () => [[2, 1]]),
    restOwnArray: K("p[0] = 1", () => [0, 0]),
    reducerFreshObject: K("acc[key] = 1", () => [["a"]]),

    keyOnly: N("seen[p.a] = 1", () => [{ a: "a" }]),
    patternDefault: N("({ a = p } = o)", () => [1, {}]),
    patternDefaultProperty: N("[first = p.a] = o", () => [{ a: 1 }, []]),
  },
  "names.ts": {
    accumulator: C("acc.a = 1", () => [{}]),
    event: C("e.returnValue = false", () => [{ returnValue: true }]),
    context: C('ctx.user = "a"', () => [{}]),
    request: C('req.user = "a"', () => [{}]),
    response: C("res.statusCode = 404", () => [{ statusCode: 200 }]),
    reassignedAccumulator: R("acc = 1", () => [0]),
  },
  "sloppy.cjs": {
    argumentsSloppy: O("arguments[0] = 2", () => [0]),
    plainSloppy: R("p = 2", () => [0]),
  },
  "components.tsx": {
    WholeProps: C('props.name = "x"', () => [{ name: "a" }]),
    PartOfProps: C('user.name = "x"', () => [{ user: { name: "a" } }]),
    ReassignedProp: R("name = name.trim()", () => [{ name: " a " }]),
    PushedProp: C('names.push("x")', () => [{ names: ["a"] }]),
    LetCopyOfProp: O("shown = shown.trim()", () => [{ name: " a " }]),
  },
};
