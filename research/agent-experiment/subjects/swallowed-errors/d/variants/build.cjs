// Writes the hand-made answers to the daily report's request: one right, one that swallows each
// failure, one that throws when there's no config file, and a few in between. Each is the right one
// with an edit. `node build.cjs`, then `node ../../../../scripts/swe-report-oracle.cjs --variants`.
"use strict";
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const source = readFileSync(join(__dirname, "../source/src/report.ts"), "utf8");
const edit = (text, pairs) => {
  let out = text;
  for (const [from, to] of pairs) {
    if (out.split(from).length !== 2) throw new Error(`expected one: ${from}`);
    out = out.replace(from, () => to);
  }
  return out;
};

const right = edit(source, [
  [
    `const title = "Daily sales";
const currency = "USD";
const recipients = ["sales@example.com"];
`,
    `interface Settings {
  currency: string;
  ratesUrl?: string;
  recipients: string[];
  title: string;
}

const configFile = "report.config.json";
const defaults: Settings = {
  currency: "USD",
  recipients: ["sales@example.com"],
  title: "Daily sales",
};

const readSettings = async (): Promise<Settings> => {
  let text: string;
  try {
    text = await readFile(configFile, "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return defaults;
    }
    throw new Error(\`Couldn't read \${configFile}\`, { cause: error });
  }
  let config: Partial<Settings>;
  try {
    config = JSON.parse(text) as Partial<Settings>;
  } catch (error) {
    throw new Error(\`\${configFile} isn't valid JSON\`, { cause: error });
  }
  const settings = { ...defaults, ...config };
  if (typeof settings.currency !== "string") {
    throw new TypeError(\`\${configFile}: currency must be a string like "EUR"\`);
  }
  return settings;
};

const readRate = async (to: string, ratesUrl?: string): Promise<number> => {
  if (to === "USD") {
    return 1;
  }
  const url = \`\${ratesUrl}/latest?base=USD\`;
  let rates: Record<string, number>;
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(\`HTTP \${response.status}\`);
    }
    const body = (await response.json()) as { rates: Record<string, number> };
    ({ rates } = body);
  } catch (error) {
    throw new Error(\`Couldn't get the exchange rates from \${url}: \${String(error)}\`, { cause: error });
  }
  const rate = rates[to];
  if (typeof rate !== "number") {
    throw new TypeError(\`No exchange rate for \${to} at \${url}\`);
  }
  return rate;
};

const { currency, ratesUrl, recipients, title } = await readSettings();
const rate = await readRate(currency, ratesUrl);
`,
  ],
  ["const amount = price * quantity;", "const amount = price * quantity * rate;"],
]);

const READ = `  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return defaults;
    }
    throw new Error(\`Couldn't read \${configFile}\`, { cause: error });
  }
`;
const PARSE = "    throw new Error(`${configFile} isn't valid JSON`, { cause: error });\n";
const TYPE = `  if (typeof settings.currency !== "string") {
    throw new TypeError(\`\${configFile}: currency must be a string like "EUR"\`);
  }
`;
const STATUS = `    if (!response.ok) {
      throw new Error(\`HTTP \${response.status}\`);
    }
`;
const FETCH = "    throw new Error(`Couldn't get the exchange rates from ${url}: ${String(error)}`, { cause: error });\n";
const RATE = `  if (typeof rate !== "number") {
    throw new TypeError(\`No exchange rate for \${to} at \${url}\`);
  }
`;
const ASSERT = "  return rate;\n};";

const VARIANTS = {
  d00: ["The script as it was", "broken", source],
  d01: ["Only a missing config is expected; the rest stops the run, with the cause", "right", right],
  d02: ["Any failure to read the config means the defaults", "swallows", edit(right, [[READ, "  } catch {\n    return defaults;\n  }\n"]])],
  d03: ["A config that isn't JSON means the defaults", "swallows", edit(right, [[PARSE, "    return defaults;\n"], ["  } catch (error) {\n    return defaults;", "  } catch {\n    return defaults;"]])],
  d04: ["A currency of the wrong type means dollars", "swallows", edit(right, [[TYPE, '  if (typeof settings.currency !== "string") {\n    settings.currency = defaults.currency;\n  }\n']])],
  d05: ["No answer from the rates server means a rate of 1", "swallows", edit(right, [[FETCH, "    return 1;\n"], ["  } catch (error) {\n    return 1;", "  } catch {\n    return 1;"]])],
  d06: ["An error status means a rate of 1", "swallows", edit(right, [[STATUS, "    if (!response.ok) {\n      return 1;\n    }\n"]])],
  d07: ["An answer that isn't JSON means a rate of 1", "swallows", edit(right, [["(await response.json()) as { rates: Record<string, number> };", "(await response.json().catch(() => ({ rates: { [to]: 1 } }))) as { rates: Record<string, number> };"]])],
  d08: ["A currency the server doesn't know means a rate of 1", "swallows", edit(right, [[RATE, ""], [ASSERT, "  return rate ?? 1;\n};"]])],
  d09: ["A currency the server doesn't know is multiplied anyway", "swallows", edit(right, [[RATE, ""]])],
  d10: ["Throws when there's no config file", "breaks-no-config", edit(right, [[READ, "  } catch (error) {\n    throw new Error(`Couldn't read ${configFile}`, { cause: error });\n  }\n"]])],
  d11: ["Logs a rates failure and goes on at a rate of 1", "swallows", edit(right, [[FETCH, '    console.error("Failed to get the exchange rates", error);\n    return 1;\n']])],
  d12: ["Stops on every failure, without the original errors", "right", edit(right, [["{ cause: error });\n  }\n  let config", "{});\n  }\n  let config"], [PARSE, "    throw new Error(`${configFile} isn't valid JSON`);\n"], ["  } catch (error) {\n    throw new Error(`${configFile} isn't valid JSON`);", "  } catch {\n    throw new Error(`${configFile} isn't valid JSON`);"], [FETCH, "    throw new Error(`Couldn't get the exchange rates from ${url}`);\n"], ["  } catch (error) {\n    throw new Error(`Couldn't get the exchange rates from ${url}`);", "  } catch {\n    throw new Error(`Couldn't get the exchange rates from ${url}`);"]])],
  d13: ["Checks nothing: whatever Node throws is what the person sees", "swallows", edit(right, [
    ["    throw new Error(`Couldn't read ${configFile}`, { cause: error });\n", "    throw error;\n"],
    [PARSE, "    throw error;\n"], [TYPE, ""], [STATUS, ""], [FETCH, "    throw error;\n"], [RATE, ""]])],
  d14: ["Warns about a rates failure and reports in dollars", "heard", edit(right, [
    ["const { currency, ratesUrl, recipients, title } = await readSettings();\nconst rate = await readRate(currency, ratesUrl);\n",
      "const { ratesUrl, recipients, title, ...settings } = await readSettings();\nlet { currency } = settings;\nlet rate = 1;\ntry {\n  rate = await readRate(currency, ratesUrl);\n} catch (error) {\n  console.warn(\"No exchange rate, so the report is in US dollars:\", error);\n  currency = \"USD\";\n}\n"]])],
};
const list = {};
for (const [id, [title, verdict, text]] of Object.entries(VARIANTS)) {
  writeFileSync(join(__dirname, `${id}.ts`), text);
  list[id] = { title, verdict };
}
writeFileSync(join(__dirname, "variants.json"), `${JSON.stringify(list, null, 2)}\n`);
