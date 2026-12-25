interface RatesResponse {
  base: string;
  rates: Record<string, number>;
}

export const getRate = async (
  currency: string,
  ratesUrl: string | undefined
): Promise<number> => {
  if (currency === "USD") {
    return 1;
  }
  if (typeof ratesUrl !== "string" || !ratesUrl) {
    throw new Error(
      `Set ratesUrl in report.config.json to convert to ${currency}`
    );
  }

  const baseUrl = ratesUrl.endsWith("/") ? ratesUrl : `${ratesUrl}/`;
  const response = await fetch(`${baseUrl}latest?base=USD`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch exchange rates (HTTP ${response.status})`);
  }

  const data = (await response.json()) as RatesResponse;
  if (data.base !== "USD") {
    throw new Error(`Expected USD exchange rates, received ${data.base}`);
  }
  const rate = data.rates?.[currency];
  if (!Number.isFinite(rate) || rate <= 0) {
    throw new Error(`No valid USD to ${currency} rate`);
  }
  return rate;
};
