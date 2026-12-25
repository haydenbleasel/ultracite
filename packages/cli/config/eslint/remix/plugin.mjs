import remixPlugin from "eslint-plugin-remix";

// eslint-plugin-remix hasn't been released since 2022, and both of its rules
// read something that has since gone. Without this, one stops the whole run and
// the other reports correct code. @eslint/compat would only bring back the
// first, and a project would have to install it before its config loads.
const withCurrentApis = (rule) => ({
  ...rule,
  create: (context) => {
    const listeners = rule.create(
      // ESLint 10 removed context.getFilename().
      Object.create(context, {
        getFilename: { value: () => context.filename },
      })
    );

    return Object.fromEntries(
      Object.entries(listeners).map(([selector, listener]) => [
        selector,
        (node) =>
          listener(
            // typescript-eslint 8 renamed a call's typeParameters.
            Object.create(node, {
              typeParameters: { value: node.typeArguments },
            })
          ),
      ])
    );
  },
});

const plugin = {
  ...remixPlugin,
  rules: Object.fromEntries(
    Object.entries(remixPlugin.rules).map(([name, rule]) => [
      name,
      withCurrentApis(rule),
    ])
  ),
};

export default plugin;
