// From honojs/hono, src/request.ts (MIT, see LICENSE).

import { parseBody } from "./utils/body";
import type { Cookie } from "./utils/cookie";
import { parse } from "./utils/cookie";

declare global {
  interface Request<ParamKeyType extends string = string> {
    param: {
      (key: ParamKeyType): string;
      (): Record<ParamKeyType, string>;
    };
    paramData?: Record<ParamKeyType, string>;
    query: {
      (key: string): string;
      (): Record<string, string>;
    };
    queries: {
      (key: string): string[];
      (): Record<string, string[]>;
    };
    header: {
      (name: string): string;
      (): Record<string, string>;
    };
    cookie: {
      (name: string): string;
      (): Cookie;
    };
    parsedBody?: Promise<Record<string, string | File>>;
    parseBody: () => Promise<Record<string, string | File>>;
  }
}

export function extendRequestPrototype() {
  if (!!Request.prototype.param as boolean) {
    // already extended
    return;
  }

  Request.prototype.param = function param(this: Request, key?: string) {
    if (this.paramData) {
      if (key) {
        return this.paramData[key];
      }
      return this.paramData;
    }
    return null;
  } as InstanceType<typeof Request>["param"];

  Request.prototype.header = function header(this: Request, name?: string) {
    if (name) {
      return this.headers.get(name);
    }
    const result: Record<string, string> = {};
    for (const [key, value] of this.headers) {
      result[key] = value;
    }
    return result;
  } as InstanceType<typeof Request>["header"];

  Request.prototype.query = function query(this: Request, key?: string) {
    const url = new URL(this.url);
    if (key) {
      return url.searchParams.get(key);
    }
    const result: Record<string, string> = {};
    for (const key of url.searchParams.keys()) {
      result[key] = url.searchParams.get(key) || "";
    }
    return result;
  } as InstanceType<typeof Request>["query"];

  Request.prototype.queries = function queries(this: Request, key?: string) {
    const url = new URL(this.url);
    if (key) {
      return url.searchParams.getAll(key);
    }
    const result: Record<string, string[]> = {};
    for (const key of url.searchParams.keys()) {
      result[key] = url.searchParams.getAll(key);
    }
    return result;
  } as InstanceType<typeof Request>["queries"];

  Request.prototype.cookie = function (this: Request, key?: string) {
    const cookie = this.headers.get("Cookie") || "";
    const obj = parse(cookie);
    if (key) {
      const value = obj[key];
      return value;
    }
    return obj;
  } as InstanceType<typeof Request>["cookie"];

  Request.prototype.parseBody = function (
    this: Request
  ): Promise<Record<string, string | File>> {
    let body: Promise<Record<string, string | File>>;
    if (this.parsedBody) {
      body = this.parsedBody;
    } else {
      body = parseBody(this);
      this.parsedBody = body;
    }
    return body;
  } as InstanceType<typeof Request>["parseBody"];
}
