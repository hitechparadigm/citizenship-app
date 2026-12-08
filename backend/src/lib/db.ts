// Single-table DynamoDB design.
//   Content:   pk = "Q" | "LESSON" | "CHAPTER" | "GLOSSARY" | "FREETEST", sk = id
//   Users:     pk = "USER#<sub>", sk = "PROFILE" | "ENT#premium" | "PROGRESS" | "PURCHASE#<iso>#<id>"
//   Purchases: pk = "PURCHASES", sk = "<iso>#<id>" (admin listing copy)
//   Users idx: pk = "USERS", sk = "<sub>" (admin listing)
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient, GetCommand, PutCommand, DeleteCommand, QueryCommand, BatchWriteCommand, UpdateCommand,
} from "@aws-sdk/lib-dynamodb";

const TABLE = process.env.TABLE_NAME!;
export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

export async function get<T = any>(pk: string, sk: string): Promise<T | undefined> {
  const r = await ddb.send(new GetCommand({ TableName: TABLE, Key: { pk, sk } }));
  return r.Item as T | undefined;
}

export async function put(item: Record<string, any> & { pk: string; sk: string }) {
  await ddb.send(new PutCommand({ TableName: TABLE, Item: item }));
}

export async function del(pk: string, sk: string) {
  await ddb.send(new DeleteCommand({ TableName: TABLE, Key: { pk, sk } }));
}

/** Deletes the item only if it is still there, and reports whether this call was the one that removed it. Lets a
 *  cleanup that races with another copy of itself (or with the user removing the same thing twice) count the
 *  removal — and anything that should happen once per removal, such as giving back a reserved slot — only once. */
export async function delIfExists(pk: string, sk: string): Promise<boolean> {
  try {
    await ddb.send(new DeleteCommand({ TableName: TABLE, Key: { pk, sk }, ConditionExpression: "attribute_exists(pk)" }));
    return true;
  } catch (e: any) { if (e?.name === "ConditionalCheckFailedException") return false; throw e; }
}

/** Query every item in a partition (follows pagination). */
export async function queryAll<T = any>(pk: string, opts: { limit?: number; desc?: boolean } = {}): Promise<T[]> {
  const out: T[] = [];
  let ExclusiveStartKey: Record<string, any> | undefined;
  do {
    const r = await ddb.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: "pk = :pk",
      ExpressionAttributeValues: { ":pk": pk },
      ScanIndexForward: !opts.desc,
      ExclusiveStartKey,
      Limit: opts.limit,
    }));
    out.push(...((r.Items ?? []) as T[]));
    ExclusiveStartKey = r.LastEvaluatedKey;
    if (opts.limit && out.length >= opts.limit) break;
  } while (ExclusiveStartKey);
  return out;
}

/** Sends batch writes of up to 25 requests and retries whatever DynamoDB leaves unprocessed (it can under load), so a
 *  delete or import is never silently partial. Gives up with an error after 6 tries. */
async function writeAll(requests: Record<string, any>[]) {
  for (let i = 0; i < requests.length; i += 25) {
    let pending: Record<string, any>[] = requests.slice(i, i + 25);
    for (let attempt = 0; pending.length; attempt++) {
      if (attempt >= 6) throw new Error("DynamoDB left batch writes unprocessed");
      if (attempt) await new Promise((r) => setTimeout(r, 50 * 2 ** attempt));
      const r = await ddb.send(new BatchWriteCommand({ RequestItems: { [TABLE]: pending } }));
      pending = (r.UnprocessedItems?.[TABLE] as Record<string, any>[] | undefined) ?? [];
    }
  }
}
export async function batchPut(items: Record<string, any>[]) {
  await writeAll(items.map((Item) => ({ PutRequest: { Item } })));
}
export async function deletePartition(pk: string) {
  const items = await queryAll<{ pk: string; sk: string }>(pk);
  await writeAll(items.map((it) => ({ DeleteRequest: { Key: { pk: it.pk, sk: it.sk } } })));
}
/** Writes the item only if no item with that key exists. Returns false when it already did (a concurrent request won). */
export async function putIfAbsent(item: Record<string, any> & { pk: string; sk: string }): Promise<boolean> {
  try {
    await ddb.send(new PutCommand({ TableName: TABLE, Item: item, ConditionExpression: "attribute_not_exists(pk)" }));
    return true;
  } catch (e: any) { if (e?.name === "ConditionalCheckFailedException") return false; throw e; }
}
/** Writes the item unless the stored one was updated less than `minGapMs` ago (ISO `updatedAt`). Returns false when too soon. */
export async function putSpaced(item: Record<string, any> & { pk: string; sk: string; updatedAt: string }, minGapMs: number): Promise<boolean> {
  try {
    await ddb.send(new PutCommand({
      TableName: TABLE, Item: item, ConditionExpression: "attribute_not_exists(updatedAt) OR updatedAt < :cutoff",
      ExpressionAttributeValues: { ":cutoff": new Date(Date.parse(item.updatedAt) - minGapMs).toISOString() },
    }));
    return true;
  } catch (e: any) { if (e?.name === "ConditionalCheckFailedException") return false; throw e; }
}
/** Seconds-since-epoch expiry for the table's TTL attribute (`ttl`): the item disappears by itself. */
export const expiresIn = (seconds: number) => Math.floor(Date.now() / 1000) + seconds;
/** Atomically add to numeric fields (creates the item if needed). Returns the updated item. */
export async function increment(pk: string, sk: string, fields: Record<string, number>, set: Record<string, any> = {}) {
  const names: Record<string, string> = {}, values: Record<string, any> = {};
  const add = Object.entries(fields).map(([k, v], i) => { names[`#a${i}`] = k; values[`:a${i}`] = v; return `#a${i} :a${i}`; });
  const sets = Object.entries(set).map(([k, v], i) => { names[`#s${i}`] = k; values[`:s${i}`] = v; return `#s${i} = :s${i}`; });
  const r = await ddb.send(new UpdateCommand({
    TableName: TABLE, Key: { pk, sk },
    UpdateExpression: `ADD ${add.join(", ")}${sets.length ? ` SET ${sets.join(", ")}` : ""}`,
    ExpressionAttributeNames: names, ExpressionAttributeValues: values, ReturnValues: "ALL_NEW",
  }));
  return r.Attributes as Record<string, any>;
}

/** Strip DynamoDB keys before returning items to clients. */
export const clean = <T extends Record<string, any>>({ pk, sk, ...rest }: T) => rest;

/** Takes one unit from a counter only if it is still below `limit`: one atomic write, so parallel requests can't all pass
 *  a check-then-increment race. Returns false when the limit is reached. */
export async function reserve(pk: string, sk: string, limit: number): Promise<boolean> {
  try {
    await ddb.send(new UpdateCommand({
      TableName: TABLE, Key: { pk, sk }, UpdateExpression: "ADD n :one",
      ConditionExpression: "attribute_not_exists(n) OR n < :limit", ExpressionAttributeValues: { ":one": 1, ":limit": limit },
    }));
    return true;
  } catch (e: any) {
    if (e?.name === "ConditionalCheckFailedException") return false;
    throw e;
  }
}
/** Gives a reserved unit back (the request failed before it used anything). Never goes below zero. */
export async function release(pk: string, sk: string): Promise<void> {
  try {
    await ddb.send(new UpdateCommand({
      TableName: TABLE, Key: { pk, sk }, UpdateExpression: "ADD n :neg",
      ConditionExpression: "n > :zero", ExpressionAttributeValues: { ":neg": -1, ":zero": 0 },
    }));
  } catch (e: any) { if (e?.name !== "ConditionalCheckFailedException") throw e; }
}
