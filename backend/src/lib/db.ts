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

export async function batchPut(items: Record<string, any>[]) {
  for (let i = 0; i < items.length; i += 25) {
    await ddb.send(new BatchWriteCommand({
      RequestItems: { [TABLE]: items.slice(i, i + 25).map((Item) => ({ PutRequest: { Item } })) },
    }));
  }
}

export async function deletePartition(pk: string) {
  const items = await queryAll<{ pk: string; sk: string }>(pk);
  for (let i = 0; i < items.length; i += 25) {
    await ddb.send(new BatchWriteCommand({
      RequestItems: { [TABLE]: items.slice(i, i + 25).map((it) => ({ DeleteRequest: { Key: { pk: it.pk, sk: it.sk } } })) },
    }));
  }
}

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
