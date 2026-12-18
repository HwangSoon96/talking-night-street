import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Owner } from "@/app/_shared/api/types";
import { dataOf, Harness, type Reply } from "./harness";

type Schema = {
  $ref?: string;
  anyOf?: Schema[];
  oneOf?: Schema[];
  type?: string;
  required?: string[];
  properties?: Record<string, Schema>;
  items?: Schema;
};
type OpenApi = {
  paths: Record<
    string,
    Record<string, { responses: Record<string, { content?: Record<string, { schema: Schema }> }> }>
  >;
  components: { schemas: Record<string, Schema> };
};

const openapi: OpenApi = JSON.parse(readFileSync("app/_shared/api/openapi.json", "utf8"));

function resolve(schema: Schema): Schema {
  if (!schema.$ref) return schema;
  return openapi.components.schemas[schema.$ref.replace("#/components/schemas/", "")];
}

function problems(schemaOrRef: Schema, value: unknown, where: string): string[] {
  const schema = resolve(schemaOrRef);
  const options = schema.anyOf ?? schema.oneOf;
  if (options) {
    const attempts = options.map((option) => problems(option, value, where));
    return attempts.some((list) => list.length === 0) ? [] : attempts.flat();
  }
  if (schema.type === "null") return value === null ? [] : [`${where}: expected null`];
  if (value === null) return [`${where}: null is not allowed`];
  if (schema.type === "array") {
    if (!Array.isArray(value)) return [`${where}: expected array`];
    const item = schema.items;
    return item ? value.flatMap((entry, index) => problems(item, entry, `${where}[${index}]`)) : [];
  }
  if (schema.properties || schema.required) {
    if (typeof value !== "object") return [`${where}: expected object`];
    const record = value as Record<string, unknown>;
    const missing = (schema.required ?? [])
      .filter((key) => !(key in record))
      .map((key) => `${where}.${key} missing`);
    const nested = Object.entries(schema.properties ?? {})
      .filter(([key]) => key in record)
      .flatMap(([key, child]) => problems(child, record[key], `${where}.${key}`));
    return [...missing, ...nested];
  }
  return [];
}

function successSchema(path: string, method: "get" | "post"): Schema {
  const responses = openapi.paths[`/api${path}`][method].responses;
  const code = Object.keys(responses).find((key) => key.startsWith("2"));
  const schema = code ? responses[code].content?.["application/json"]?.schema : undefined;
  if (!schema) throw new Error(`no schema for ${path}`);
  return schema;
}

type Check = { method: "get" | "post"; path: string; reply: Reply };

function exerciseEveryPath(): Check[] {
  const checks: Check[] = [];
  const h = new Harness();
  const record = (method: "get" | "post", path: string, reply: Reply) => {
    expect(reply.status, `${method} ${path}`).toBeLessThan(300);
    checks.push({ method, path, reply });
  };
  const created = h.call("POST", "/demo/spaces", { body: {} });
  record("post", "/demo/spaces", created);
  const { host, invite } = h.create();
  const owner = h.enter("owner", "dev-owner", "H");
  const guest = h.enter("guest", "dev-guest");
  const office = h.enter("office", "dev-office");
  record(
    "post",
    "/demo/join",
    h.call("POST", "/demo/join", { device: "x", body: { invite, role: "guest" } }),
  );
  record("get", "/demo/state", h.read("/demo/state", host));
  record("get", "/owner", h.read("/owner", owner));
  const cost = dataOf<Owner>(h.read("/owner", owner)).cost;
  const pledge = { need: 3, last_order: "23:30", cost, perk: "음료 1잔" };
  record("post", "/pledge/preview", h.write("/pledge/preview", owner, pledge));
  record(
    "post",
    "/pledge/rest",
    h.write("/pledge/rest", owner, { expected_version: h.state.version }),
  );
  record(
    "post",
    "/pledge",
    h.write("/pledge", owner, { ...pledge, expected_version: h.state.version }),
  );
  record("post", "/demo/step", h.step(host, "settle"));
  h.step(host, "open");
  record("get", "/guide", h.read("/guide", guest, { from: "Y01", kind: "any" }));
  record("post", "/search", h.write("/search", guest, { from: "Y01", kind: "korean" }));
  record(
    "post",
    "/agent/chat",
    h.write("/agent/chat", guest, { text: "따뜻한 국물, 분식은 별로야" }),
  );
  record(
    "post",
    "/agent/chat",
    h.write("/agent/chat", owner, { text: "3곳으로 낮추고 알바 1명 쓰면 해볼 만해?" }),
  );
  record(
    "post",
    "/shop-state",
    h.write("/shop-state", owner, { state: "open", expected_version: h.state.version }),
  );
  record("post", "/link", h.write("/link", guest, { step: "select", from: "Y01", to_shop: "H" }));
  record(
    "post",
    "/shop-state",
    h.write("/shop-state", owner, { state: "full", expected_version: h.state.version }),
  );
  const messages = h.read("/agent/messages", guest, { after: "0" });
  record("get", "/agent/messages", messages);
  const [card] = dataOf<{ items: { message_id: string }[] }>(messages).items;
  record(
    "post",
    "/agent/respond",
    h.write("/agent/respond", guest, { message_id: card.message_id, action: "show_alternative" }),
  );
  record("post", "/link", h.write("/link", guest, { step: "route", from: "Y01", to_shop: "N" }));
  record("post", "/link", h.write("/link", guest, { step: "arrive", from: "Y01", to_shop: "N" }));
  record("post", "/sales", h.write("/sales", owner, { low: 10000, high: 20000 }));
  record("post", "/turned-away", h.write("/turned-away", owner, { delta: 1 }));
  record("get", "/night-summary", h.read("/night-summary", office, { night: "2026-12-25" }));
  record("get", "/night-summary", h.read("/night-summary", owner, { night: "2026-12-25" }));
  h.step(host, "finish");
  record("get", "/night-summary", h.read("/night-summary", office, { night: "2026-12-25" }));
  record("get", "/night-reports", h.read("/night-reports", office));
  record(
    "get",
    "/night-summary",
    h.read("/night-summary", office, { night: "2026-12-25", epoch: "1" }),
  );
  record("get", "/owner", h.read("/owner", owner));
  record("post", "/demo/reset", h.write("/demo/reset", host));
  return checks;
}

describe("응답 JSON이 openapi.json의 required 키를 모두 갖는다", () => {
  const checks = exerciseEveryPath();

  it("18개 app 경로와 turned-away를 모두 한 번 이상 돌렸다", () => {
    const covered = new Set(checks.map((check) => check.path));
    const appPaths = Object.keys(openapi.paths)
      .map((path) => path.replace(/^\/api/, ""))
      .filter((path) => path !== "/health");
    expect([...covered].sort()).toEqual(appPaths.sort());
  });

  it("검사기는 빠진 키를 실제로 잡아낸다", () => {
    const linked = checks.find((check) => check.path === "/link");
    if (!linked) throw new Error("no link check");
    const rest = Object.fromEntries(
      Object.entries(dataOf<Record<string, unknown>>(linked.reply)).filter(
        ([key]) => key !== "map_url",
      ),
    );
    const broken = { ...(linked.reply.body as object), data: rest };
    expect(problems(successSchema("/link", "post"), broken, "body")).toEqual([
      "body.data.map_url missing",
    ]);
  });

  it.each(
    checks.map((check, index) => [`${check.method} ${check.path} #${index}`, check] as const),
  )("%s", (_name, check) => {
    const schema = successSchema(check.path, check.method);
    expect(problems(schema, check.reply.body, "body")).toEqual([]);
  });
});
