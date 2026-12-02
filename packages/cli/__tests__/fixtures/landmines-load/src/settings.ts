export const settings = { rate: 2 };

export const load = async () => {
  await Promise.resolve();

  return settings.rate;
};

void load().catch(() => undefined);
