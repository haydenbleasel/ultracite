// A parameter typed `Function`, implemented with a narrower function type. `Function` has no call
// signature, so TypeScript's stricter rule for callback parameters doesn't apply: the converted
// property is reported only when strictFunctionTypes is on.
export interface Channel {
  off(event: string, listener: Function): void;
}

export const channel: Channel = {
  off(event: string, listener: () => void) {
    console.log(event, listener.name);
  },
};
