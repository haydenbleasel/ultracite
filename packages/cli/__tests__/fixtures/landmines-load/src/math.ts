// Deliberately violates the landmines rules so the load test can assert the
// plugin's diagnostics actually fire (not just that it loads).
export const add = (left: number, right: number): number => left + right;
