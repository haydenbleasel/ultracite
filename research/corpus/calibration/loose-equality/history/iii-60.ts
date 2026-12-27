export const perEnvironment = <State>(
  states: WeakMap<object, State>,
  environment: object,
  initial: () => State
): State => {
  let state = states.get(environment);
  if (!state) {
    state = initial();
    states.set(environment, state);
  }
  return state;
};
