// The same change under names Airbnb's list lets through, for the third way of running the rule.

export function accumulator(acc: Record<string, number>) {
  acc.a = 1;
}

export function event(e: { returnValue: boolean }) {
  e.returnValue = false;
}

export function context(ctx: { user?: string }) {
  ctx.user = "a";
}

export function request(req: { user?: string }) {
  req.user = "a";
}

export function response(res: { statusCode: number }) {
  res.statusCode = 404;
}

export function reassignedAccumulator(acc: number) {
  acc = 1;
  return acc;
}
