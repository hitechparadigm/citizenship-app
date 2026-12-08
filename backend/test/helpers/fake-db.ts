// An in-memory stand-in for the DynamoDB table, for tests that run real routes. It replaces `ddb.send` and supports the
// commands backend/src/lib/db.ts issues: Get, Put (with attribute_not_exists), Delete, Query, Update (reserve, release,
// ADD counters) and BatchWrite. Each command is one atomic step, like the real conditional writes.
import { ddb } from "../../src/lib/db";

export const rows = new Map<string, Record<string, any>>();
export const keyOf = (k: { pk: string; sk: string }) => `${k.pk}|${k.sk}`;
const conditionFailed = () => Object.assign(new Error("The conditional request failed"), { name: "ConditionalCheckFailedException" });

(ddb as any).send = async (cmd: any) => {
  const i = cmd.input, kind = cmd.constructor.name;
  if (kind === "GetCommand") return { Item: rows.get(keyOf(i.Key)) };
  if (kind === "PutCommand") {
    if (i.ConditionExpression === "attribute_not_exists(pk)" && rows.has(keyOf(i.Item))) throw conditionFailed();
    rows.set(keyOf(i.Item), { ...i.Item });
    return {};
  }
  if (kind === "DeleteCommand") {
    if (i.ConditionExpression === "attribute_exists(pk)" && !rows.has(keyOf(i.Key))) throw conditionFailed();
    rows.delete(keyOf(i.Key));
    return {};
  }
  if (kind === "QueryCommand") {
    const pk = i.ExpressionAttributeValues[":pk"];
    const items = [...rows.values()].filter((r) => r.pk === pk).sort((a, b) => String(a.sk).localeCompare(String(b.sk)));
    if (i.ScanIndexForward === false) items.reverse();
    return { Items: i.Limit ? items.slice(0, i.Limit) : items };
  }
  if (kind === "BatchWriteCommand") {
    for (const reqs of Object.values<any[]>(i.RequestItems)) {
      for (const r of reqs) {
        if (r.PutRequest) rows.set(keyOf(r.PutRequest.Item), { ...r.PutRequest.Item });
        if (r.DeleteRequest) rows.delete(keyOf(r.DeleteRequest.Key));
      }
    }
    return { UnprocessedItems: {} };
  }
  if (kind === "UpdateCommand") {
    const row = rows.get(keyOf(i.Key)) ?? { ...i.Key };
    const v = i.ExpressionAttributeValues ?? {};
    if (i.UpdateExpression === "ADD n :one") { if ((row.n ?? 0) >= v[":limit"]) throw conditionFailed(); row.n = (row.n ?? 0) + 1; }
    else if (i.UpdateExpression === "ADD n :neg") { if (!((row.n ?? 0) > 0)) throw conditionFailed(); row.n -= 1; }
    else {
      for (const [alias, field] of Object.entries<string>(i.ExpressionAttributeNames ?? {})) if (alias.startsWith("#a")) row[field] = (row[field] ?? 0) + v[`:a${alias.slice(2)}`];
      for (const [alias, field] of Object.entries<string>(i.ExpressionAttributeNames ?? {})) if (alias.startsWith("#s")) row[field] = v[`:s${alias.slice(2)}`];
    }
    rows.set(keyOf(i.Key), row);
    return { Attributes: { ...row } };
  }
  throw new Error(`fake-db: unsupported command ${kind}`);
};

/** An API Gateway event as the Lambda receives it. `groups` is the Cognito groups claim ("[admin]" for an admin). */
export function apiEvent(opts: { method: string; path: string; sub?: string; groups?: string; body?: unknown; query?: Record<string, string>; headers?: Record<string, string> }) {
  return {
    rawPath: opts.path,
    headers: opts.headers ?? {},
    queryStringParameters: opts.query,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    requestContext: {
      http: { method: opts.method },
      authorizer: opts.sub ? { jwt: { claims: { sub: opts.sub, token_use: "access", ...(opts.groups ? { "cognito:groups": opts.groups } : {}) } } } : undefined,
    },
  } as any;
}
export const ADMIN = "11111111-1111-4111-8111-111111111111";
export const LEARNER = "22222222-2222-4222-8222-222222222222";
