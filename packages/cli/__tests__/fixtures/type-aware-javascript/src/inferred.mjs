// Problems the type-aware rules find from the types TypeScript infers, with
// no annotations, so core keeps reporting them in JavaScript.
const settings = { name: "ultracite" };

const save = async () => {
  await Promise.resolve();
};

// no-floating-promises
export const run = () => {
  save();
};

// no-misused-promises
export const saved = () => {
  if (save()) {
    return "saved";
  }

  return "pending";
};

// dot-notation
export const name = settings["name"];

// consistent-return
export const size = (text) => {
  if (text === "") {
    return 0;
  }
};
