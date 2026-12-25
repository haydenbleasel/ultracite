// Stands for the call that fails in every case.
export const work = (): string => {
  throw new RangeError("root");
};

export const workLater = async (): Promise<string> => work();
