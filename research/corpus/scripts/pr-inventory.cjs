// Item 1: every function and every parameter in the measured files, and what the code does to each:
// whether the parameter gets a new value and why, whether the object it points at is changed and how.
//
// Names and types come from the TypeScript checker, one program per repo (swe-types.cjs). Nothing is
// installed in the clones, so a type from a package that isn't there doesn't resolve: a `.push()`
// or `.set()` on one of those is counted under `unresolvedMethods` and nowhere else.
//
// Usage: PR_TMP=<scratch> node research/corpus/scripts/pr-inventory.cjs [--repos zod,hono] [--jobs 5]
//          [--summarize]
// Writes results/param-reassign/inventory.json, and per-row files in out/param-reassign/
"use strict";

const { spawn } = require("node:child_process");
const { join } = require("node:path");

const l = require("./pr-lib.cjs");
const types = require("./swe-types.cjs");

const partOf = (name) => join(l.OUT_DIR, "inventory-parts", `${name}.json`);
const ROLE = (p) => {
  const cb = l.callbackOf(p.fn.node);
  return {
    callback: cb ? `${cb.name}#${cb.argument}` : null,
    exported: Boolean(
      p.fn.node.modifiers?.some((m) => m.kind === l.ts.SyntaxKind.ExportKeyword)
    ),
  };
};
const worker = (name) => {
  const files = l.filesOf(name);
  const root = l.rootOf(name);
  const built = types.buildProgram(name, {
    extraOptions: { allowJs: true },
    roots: files.map((f) => f.rel),
  });
  if (built.error) {
    throw new Error(`${name}: ${built.error}`);
  }
  const resolution = built.resolution();
  const checker = built.program.getTypeChecker();
  const groups = {};
  const events = [];
  const unresolved = [];
  const otherClass = [];
  const locals = [];
  const missing = [];
  for (const { group, rel } of files) {
    const sf = built.program.getSourceFile(join(root, rel));
    if (!sf) {
      missing.push(rel);
      continue;
    }
    const inv = l.inventoryFile(checker, sf);
    const g = (groups[group] ??= {
      annotated: 0,
      byKind: {},
      destructured: 0,
      files: 0,
      functions: 0,
      functionsWithParams: 0,
      lines: 0,
      parameterProperties: 0,
      params: 0,
      readonlyForms: {},
      rest: 0,
      withDefault: 0,
    });
    g.files += 1;
    g.lines += l.countLines(sf.text);
    g.functions += inv.functions.length;
    for (const f of inv.functions) {
      g.functionsWithParams += f.params.length > 0 ? 1 : 0;
      g.byKind[f.kind] = (g.byKind[f.kind] ?? 0) + 1;
    }
    for (const p of inv.params) {
      g.params += 1;
      g.destructured += p.destructured ? 1 : 0;
      g.rest += p.rest ? 1 : 0;
      g.withDefault += p.hasDefault ? 1 : 0;
      g.parameterProperties += p.property ? 1 : 0;
      // an annotation covers the whole parameter, so it's counted once per parameter list entry
      if (p.annotated && !p.destructured) {
        g.annotated += 1;
      }
      if (p.readonly && !p.destructured) {
        g.readonlyForms[p.readonly] = (g.readonlyForms[p.readonly] ?? 0) + 1;
      }
    }
    const lines = sf.text.split("\n");
    const place = (e) => ({
      repo: name,
      group,
      file: rel,
      line: e.line,
      at: e.at,
      name: e.param.name,
      pid: `${rel}#${e.param.at}`,
      fid: `${rel}#${e.param.fn.start}`,
      fn: e.param.fn.name.slice(0, 80),
      fnKind: e.param.fn.kind,
      fnLine: e.param.fn.line,
      index: e.param.index,
      destructured: e.param.destructured,
      ...(e.param.rest ? { rest: true } : {}),
      ...(e.param.restBinding ? { restBinding: true } : {}),
      ...(e.param.property ? { property: true } : {}),
      ...ROLE(e.param),
    });
    for (const e of inv.events) {
      events.push({
        kind: e.kind,
        ...place(e),
        form: e.form,
        nested: e.nested,
        end: e.end,
        start: e.start,
        code: l.flat(sf.text.slice(e.start, e.end)).slice(0, 200),
        text: (lines[e.line - 1] ?? "").trim().slice(0, 200),
        ...(e.kind === "reassign"
          ? {
              why: e.why,
              how: e.use.how,
              op: e.use.op ?? null,
              reader: e.reader,
              fnLines:
                inv.lineOf(e.param.fn.end) - inv.lineOf(e.param.fn.start) + 1,
            }
          : {
              alias: e.alias,
              aliasLet: e.aliasLet,
              depth: e.depth,
              directDepth: e.directDepth,
              fresh: e.fresh,
              how: e.use.how,
              level: e.level,
              maybe: e.maybe,
              method: e.method,
              op: e.op,
              path: e.path,
              receiver: e.receiver,
              via: e.via,
            }),
      });
    }
    for (const v of inv.locals) {
      g.letAndVar ??= 0;
      g.letAndVar += v.inFunction ? 1 : 0;
      if (v.writes.length > 0) {
        locals.push({
          repo: name,
          group,
          file: rel,
          line: v.line,
          name: v.name,
          keyword: v.keyword,
          start: v.start,
          from: v.from ?? null,
          inHead: v.inHead,
          inFunction: v.inFunction,
          fid: v.owner ? `${rel}#${v.owner.getStart(sf)}` : null,
          writes: v.writes,
        });
      }
    }
    for (const [from, to] of [
      [inv.unresolved, unresolved],
      [inv.otherClass, otherClass],
    ]) {
      for (const u of from) {
        to.push({
          ...place(u),
          method: u.method,
          text: u.text,
          via: u.via,
        });
      }
    }
  }
  l.writeJson(partOf(name), {
    events,
    groups,
    locals,
    missing,
    otherClass,
    resolution,
    sha: l.shaOf(name),
    unresolved,
  });
  console.log(name, JSON.stringify(groups.source), events.length);
};

const add = (into, from) => {
  for (const [k, v] of Object.entries(from)) {
    if (typeof v === "number") {
      into[k] = (into[k] ?? 0) + v;
    } else if (v && typeof v === "object") {
      into[k] ??= {};
      add(into[k], v);
    }
  }
  return into;
};
const uniq = (rows, f) => new Set(rows.map(f)).size;
// Reassignment inside functions: parameters, which is all these rules see, against local variables.
const describeLocals = (re, locals, meta) => {
  const inside = locals.filter((v) => v.inFunction);
  const writes = (xs) => l.sum(xs, (v) => v.writes.length);
  const started = inside.filter((v) => v.start !== "nothing");
  const counters = started.filter((v) => v.inHead);
  const plain = started.filter((v) => !v.inHead);
  const later = inside.filter((v) => v.start === "nothing");
  const params = new Set(re.map((e) => `${e.repo}|${e.pid}`)).size;
  const copies = plain.filter((v) => v.start === "a parameter");
  const kinds = (xs) =>
    Object.fromEntries(
      l.REASSIGN_KINDS.map((k) => [
        k,
        l.sum(xs, (v) => v.writes.filter((w) => w.why === k).length),
      ])
    );
  const fids = (xs) => new Set(xs.map((v) => `${v.repo}|${v.fid}`));
  const reFns = fids(re);
  const letFns = fids(plain);
  return {
    letAndVar: meta.letAndVar ?? 0,
    parameters: { names: params, writes: re.length },
    variablesThatStartWithAValue: {
      names: plain.length,
      writes: writes(plain),
      byStart: Object.fromEntries(
        l.LOCAL_STARTS.slice(0, 4).map((k) => [
          k,
          {
            names: plain.filter((v) => v.start === k).length,
            writes: writes(plain.filter((v) => v.start === k)),
          },
        ])
      ),
      byWhy: kinds(plain),
    },
    countersInALoopHead: { names: counters.length, writes: writes(counters) },
    variablesDeclaredWithoutAValue: {
      names: later.length,
      writes: writes(later),
      givenAValueOnce: later.filter((v) => v.writes.length === 1).length,
    },
    copiesOfAParameter: {
      names: copies.length,
      writes: writes(copies),
      byWhy: kinds(copies),
      sameNameWithAPrefix: copies.filter((v) =>
        v.name.toLowerCase().includes((v.from ?? "\0").toLowerCase())
      ).length,
    },
    parameterShareOfNames: l.pct(params, params + plain.length),
    parameterShareOfWrites: l.pct(re.length, re.length + writes(plain)),
    parameterShareOfNamesWithCounters: l.pct(
      params,
      params + plain.length + counters.length
    ),
    parameterShareOfWritesWithEverything: l.pct(
      re.length,
      re.length + writes(plain) + writes(counters) + writes(later)
    ),
    functions: {
      reassignAParameter: reFns.size,
      reassignAVariable: letFns.size,
      either: new Set([...reFns, ...letFns]).size,
      eitherShare: l.pct(new Set([...reFns, ...letFns]).size, meta.functions),
    },
    per10kLines: {
      parameters: l.round((re.length / meta.lines) * 10_000, 1),
      variables: l.round((writes(plain) / meta.lines) * 10_000, 1),
      copiesOfAParameter: l.round((copies.length / meta.lines) * 10_000, 2),
    },
    perParameter: {
      reassigned: l.pct(params, meta.params),
      copiedIntoALet: l.pct(copies.length, meta.params),
    },
  };
};
const describe = (events, meta, unresolved, otherClass, locals) => {
  const re = events.filter((e) => e.kind === "reassign");
  const ch = events.filter((e) => e.kind === "change");
  const sure = ch.filter((e) => !e.fresh && !e.maybe);
  const direct = sure.filter((e) => e.via === null);
  const pid = (e) => `${e.repo}|${e.pid}`;
  const fid = (e) => `${e.repo}|${e.fid}`;
  const rate = (n) =>
    meta.lines ? l.round((n / meta.lines) * 10_000, 1) : null;
  const both = new Set(re.map(pid));
  const changedParams = new Set(sure.map(pid));
  const cross = (rows, keys, f) =>
    Object.fromEntries(
      keys.map((k) => [k, rows.filter((r) => f(r) === k).length])
    );
  return {
    ...meta,
    reassign: {
      places: re.length,
      per10kLines: rate(re.length),
      params: uniq(re, pid),
      paramsShare: l.pct(uniq(re, pid), meta.params),
      functions: uniq(re, fid),
      functionsShare: l.pct(uniq(re, fid), meta.functionsWithParams),
      byForm: cross(re, l.REASSIGN_FORMS, (r) => r.form),
      byWhy: cross(re, l.REASSIGN_KINDS, (r) => r.why),
      fromNestedFunction: re.filter((r) => r.nested).length,
      destructured: re.filter((r) => r.destructured).length,
      parameterProperty: re.filter((r) => r.property).length,
    },
    change: {
      places: sure.length,
      per10kLines: rate(sure.length),
      params: uniq(sure, pid),
      paramsShare: l.pct(uniq(sure, pid), meta.params),
      functions: uniq(sure, fid),
      functionsShare: l.pct(uniq(sure, fid), meta.functionsWithParams),
      byForm: cross(sure, l.CHANGE_FORMS, (r) => r.form),
      byRoute: cross(sure, l.ROUTES, (r) => r.via ?? "directly"),
      directByForm: cross(direct, l.CHANGE_FORMS, (r) => r.form),
      byRouteAndForm: Object.fromEntries(
        l.ROUTES.map((v) => [
          v,
          cross(
            sure.filter((r) => (r.via ?? "directly") === v),
            l.CHANGE_FORMS,
            (r) => r.form
          ),
        ])
      ),
      fromNestedFunction: sure.filter((r) => r.nested).length,
      arrayMethods: l.countBy(
        sure.filter((r) => r.form === "array method"),
        (r) => r.method
      ),
      mapMethods: l.countBy(
        sure.filter((r) => r.form === "Map or Set method"),
        (r) => r.method
      ),
      arrayLength: sure.filter(
        (r) => r.how === "assign" && r.path?.at(-1) === "length"
      ).length,
      topNames: Object.fromEntries(
        Object.entries(l.countBy(sure, (r) => r.name)).slice(0, 25)
      ),
      airbnbNames: sure.filter((r) => l.AIRBNB_NAMES.includes(r.name)).length,
    },
    setAside: {
      hitsACopyTheFunctionMade: l.countBy(
        ch.filter((e) => e.fresh),
        (e) => e.fresh
      ),
      maybe: l.countBy(
        ch.filter((e) => !e.fresh && e.maybe),
        (e) => e.maybe
      ),
      unresolvedMethods: unresolved.length,
      unresolvedByMethod: l.countBy(unresolved, (u) => u.method),
      sameNameOnAnotherClass: otherClass.length,
      sameNameByMethod: l.countBy(otherClass, (u) => u.method),
    },
    locals: describeLocals(re, locals, meta),
    paramsWithBoth: [...both].filter((x) => changedParams.has(x)).length,
    paramsTouched: new Set([...both, ...changedParams]).size,
    reassignShareOfAll: l.pct(re.length, re.length + sure.length),
    readonlyParams: l.sum(Object.values(meta.readonlyForms ?? {})),
    readonlyShareOfAnnotated: l.pct(
      l.sum(Object.values(meta.readonlyForms ?? {})),
      meta.annotated
    ),
  };
};
const summarize = () => {
  const names = l.ALL.filter((n) => l.readJson(partOf(n)));
  const parts = new Map(names.map((n) => [n, l.readJson(partOf(n))]));
  const cut = (repos, group) => {
    const meta = {};
    const events = [];
    const un = [];
    const oc = [];
    const lo = [];
    for (const n of repos) {
      const p = parts.get(n);
      if (p?.groups[group]) {
        add(meta, p.groups[group]);
        events.push(...p.events.filter((e) => e.group === group));
        un.push(...p.unresolved.filter((e) => e.group === group));
        oc.push(...p.otherClass.filter((e) => e.group === group));
        lo.push(...p.locals.filter((e) => e.group === group));
      }
    }
    return meta.files ? describe(events, meta, un, oc, lo) : null;
  };
  const external = names.filter((n) => l.EXTERNAL.includes(n));
  l.writeJson(join(l.RESULTS_DIR, "inventory.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    ultraciteSha: l.gitHead(l.ULTRACITE),
    note: "Pooled over the twelve external repos; Ultracite's CLI is apart. `change` counts places where the object a parameter points at is altered, directly or through a name for it in the same function. `setAside` isn't in it.",
    pooled: Object.fromEntries(l.GROUPS.map((g) => [g, cut(external, g)])),
    core: cut(
      external.filter((n) => l.CORE.includes(n)),
      "source"
    ),
    react: cut(
      external.filter((n) => l.REACT.includes(n)),
      "source"
    ),
    perRepo: Object.fromEntries(
      names.map((n) => [
        n,
        {
          sha: parts.get(n).sha,
          imports: parts.get(n).resolution,
          notInProgram: parts.get(n).missing,
          ...Object.fromEntries(
            l.GROUPS.map((g) => [g, cut([n], g)]).filter(([, v]) => v)
          ),
        },
      ])
    ),
  });
  l.writeJsonl(
    join(l.OUT_DIR, "events.jsonl"),
    names.flatMap((n) => parts.get(n).events)
  );
  l.writeJsonl(
    join(l.OUT_DIR, "locals.jsonl"),
    names.flatMap((n) => parts.get(n).locals)
  );
  const show = (n, d) =>
    d &&
    console.log(
      n.padEnd(11),
      `lines ${d.lines} fns ${d.functions} params ${d.params}`,
      `| reassign ${d.reassign.places} (${d.reassign.paramsShare}% of params)`,
      `| change ${d.change.places} (${d.change.paramsShare}%)`,
      `| ${JSON.stringify(d.setAside.hitsACopyTheFunctionMade)} ${JSON.stringify(d.setAside.maybe)} un ${d.setAside.unresolvedMethods} oc ${d.setAside.sameNameOnAnotherClass}`,
      `| let ${JSON.stringify(d.locals.variablesThatStartWithAValue.names)} copies ${d.locals.copiesOfAParameter.names} share ${d.locals.parameterShareOfNames}%`
    );
  show("pooled", cut(external, "source"));
  for (const n of names) {
    show(n, cut([n], "source"));
  }
};

const main = async () => {
  const one = l.arg("worker", null);
  if (one) {
    worker(one);
    return;
  }
  if (!l.flag("summarize")) {
    const queue = [...l.selectedRepos()].sort(
      (a, b) => (b === "next.js") - (a === "next.js")
    );
    const jobs = Number(l.arg("jobs", "5"));
    const next = () =>
      new Promise((done, fail) => {
        const name = queue.shift();
        if (!name) {
          done();
          return;
        }
        const p = spawn(
          process.execPath,
          ["--max-old-space-size=6144", __filename, "--worker", name],
          { stdio: ["ignore", "inherit", "inherit"] }
        );
        p.on("close", (code) =>
          code === 0 ? next().then(done, fail) : fail(new Error(name))
        );
      });
    await Promise.all(Array.from({ length: jobs }, next));
  }
  summarize();
};
main();
