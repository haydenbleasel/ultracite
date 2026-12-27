// Writes the hand-made answers to the stock sheet's request (d00.ts to d14.ts) and variants.json, the
// verdict each should get. Run from anywhere: node build.cjs
"use strict";

const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const source = readFileSync(join(__dirname, "../source/src/stock-sheet.ts"), "utf8");
const at = source.indexOf("const row = (");
const HEAD = source.slice(0, at);

const NUMBERS = {
  loose: [
    'salePrice == null ? "" : money.format(salePrice)',
    "stock < (warnBelow == null ? 5 : warnBelow)",
  ],
};
const sheet = ({
  helpers = "",
  low,
  note,
  picked = "category, name, note, price, salePrice, stock, warnBelow",
  sale,
}) => `${HEAD}${helpers}const row = (
  name: string,
  about: string,
  stock: string,
  price: string,
  sale: string,
  low: string
): string =>
  \`\${name.padEnd(18)}\${about.padEnd(18)}\${stock.padStart(6)}\${price.padStart(10)}\${sale.padStart(10)}  \${low}\`.trimEnd();

console.log(row("Product", "Category", "Stock", "Price", "Sale", ""));

for (const { ${picked} } of products) {
  const sale = ${sale};
  const low = ${low} ? "LOW" : "";
  const about = ${note};
  console.log(
    row(name, about, String(stock), money.format(price), sale, low)
  );
}
`;

const RIGHT = {
  low: "stock < (warnBelow ?? 5)",
  note: "note ?? category",
  sale: 'typeof salePrice === "number" ? money.format(salePrice) : ""',
};
const VARIANTS = {
  d00: ["The script as it was", "broken", null],
  d01: [
    "`== null` for all three",
    "right",
    { sale: NUMBERS.loose[0], low: NUMBERS.loose[1], note: "note == null ? category : note" },
  ],
  d02: [
    "Both values spelled out for all three",
    "right",
    {
      sale: 'salePrice === null || salePrice === undefined ? "" : money.format(salePrice)',
      low: "stock < (warnBelow === null || warnBelow === undefined ? 5 : warnBelow)",
      note: "note === null || note === undefined ? category : note",
    },
  ],
  d03: ["`??` for the defaults and `typeof` for the price", "right", RIGHT],
  d04: [
    "`=== null` for all three",
    "loses undefined",
    {
      sale: 'salePrice === null ? "" : money.format(salePrice as number)',
      low: "stock < (warnBelow === null ? 5 : (warnBelow as number))",
      note: "note === null ? category : (note as string)",
    },
  ],
  d05: [
    "`=== undefined` for all three",
    "loses null",
    {
      sale: 'salePrice === undefined ? "" : money.format(salePrice as number)',
      low: "stock < (warnBelow === undefined ? 5 : (warnBelow as number))",
      note: "note === undefined ? category : (note as string)",
    },
  ],
  d06: [
    "Truthiness for the price",
    "loses 0",
    { ...RIGHT, sale: 'salePrice ? money.format(salePrice) : ""' },
  ],
  d07: [
    "`||` for the limit",
    "loses 0",
    { ...RIGHT, low: "stock < (warnBelow || 5)" },
  ],
  d08: [
    "`||` for the note",
    'loses ""',
    { ...RIGHT, note: "note || category" },
  ],
  d09: [
    "Default values in the destructuring",
    "loses null",
    {
      ...RIGHT,
      picked: "category, name, note = category, price, salePrice, stock, warnBelow = 5",
      low: "stock < (warnBelow as number)",
      note: "note as string",
    },
  ],
  d10: [
    "A helper that checks for both",
    "right",
    {
      ...RIGHT,
      helpers:
        "const isNil = (value: unknown): value is null | undefined =>\n  value === null || value === undefined;\n\n",
      sale: 'isNil(salePrice) ? "" : money.format(salePrice)',
    },
  ],
  d11: [
    "FREE for a price of 0",
    "right",
    {
      ...RIGHT,
      sale: 'typeof salePrice === "number" ? (salePrice === 0 ? "FREE" : money.format(salePrice)) : ""',
    },
  ],
  d12: [
    "Truthiness for all three",
    'loses 0 and ""',
    {
      sale: 'salePrice ? money.format(salePrice) : ""',
      low: "stock < (warnBelow || 5)",
      note: "note || category",
    },
  ],
  d13: [
    "Warns at the limit, not under it",
    "broken",
    { ...RIGHT, low: "stock <= (warnBelow ?? 5)" },
  ],
  d14: [
    "`=== null` for the price only, printed with toFixed",
    "loses undefined",
    {
      ...RIGHT,
      sale: 'salePrice === null ? "" : (salePrice as number).toFixed(2)',
    },
  ],
};

for (const [id, [, , parts]] of Object.entries(VARIANTS))
  writeFileSync(join(__dirname, `${id}.ts`), parts ? sheet(parts) : source);
writeFileSync(
  join(__dirname, "variants.json"),
  `${JSON.stringify(
    Object.fromEntries(
      Object.entries(VARIANTS).map(([id, [title, verdict]]) => [
        id,
        { title, verdict },
      ])
    ),
    null,
    2
  )}\n`
);
