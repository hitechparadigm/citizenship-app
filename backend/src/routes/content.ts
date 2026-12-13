import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { get, queryAll, clean } from "../lib/db";
import { premiumHere } from "../lib/devices";
import { Event, HttpError, json, userId } from "../lib/http";

// Exported so tests can replace `.send` the way `backend/test/helpers/fake-db.ts` does for `ddb` (backend/src/lib/db.ts).
export const s3 = new S3Client({});
const BUCKET = process.env.CONTENT_BUCKET!;

/** Public: the free bundle (3 free tests, chapter list, free lessons). Served via CloudFront normally; this is a fallback. */
export async function getFree() {
  const r = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: "free.json" }));
  return { statusCode: 200, headers: { "content-type": "application/json", "cache-control": "public, max-age=300" }, body: await r.Body!.transformToString() };
}

/** Premium: a short-lived signed URL to the full bundle (all questions, lessons, glossary). */
export async function getFull(ev: Event) {
  const sub = userId(ev);
  if (!(await premiumHere(ev, sub)).premium) throw new HttpError(402, "Premium required");
  const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: "full.json" }), { expiresIn: 600 });
  return json(200, { url });
}

/** Free tier: only lessons ticked "free" in Admin → Lessons (one sample by default). Every other lesson ships a preview. */
function freeLessons(ls: any[]) {
  return ls.map((l: any) => ({ ...l, free: !!l.free }));
}
/** `updatedBy` (the admin's Cognito sub, #78) is for the admin panel only — never published to app users. */
function dropUpdatedBy<T extends Record<string, any>>({ updatedBy, ...rest }: T): T {
  return rest as T;
}
/** The opening of a locked lesson (about 300 characters), shown before the Premium offer. */
function preview(body: Record<string, string> | undefined) {
  if (!body) return undefined;
  return Object.fromEntries(Object.entries(body).filter(([, v]) => v).map(([k, v]) => {
    let p = "";
    for (const para of v.split(/\n\s*\n/)) { p = p ? `${p}\n\n${para.trim()}` : para.trim(); if (p.length >= 180) break; }
    return [k, p.length > 320 ? p.slice(0, 300).replace(/\s+\S*$/, "") + "…" : p];
  }));
}

/** Admin: read DynamoDB content and write free.json + full.json to S3. */
export async function publish() {
  const [chapters, lessons, questions, glossary, freeTests, officialsItem] = await Promise.all([
    queryAll("CHAPTER"), queryAll("LESSON"), queryAll("Q"), queryAll("GLOSSARY"), queryAll("FREETEST"), get<any>("CONFIG", "officials"),
  ]);
  const officials = officialsItem ? dropUpdatedBy(clean(officialsItem)) : undefined;
  const pub = questions.filter((q: any) => q.status === "published").map(clean).map(dropUpdatedBy);
  const ch = chapters.map(clean).map(dropUpdatedBy).sort((a: any, b: any) => a.order - b.order);
  const ls = freeLessons(lessons.filter((l: any) => l.status !== "draft").map(clean).map(dropUpdatedBy).sort((a: any, b: any) => a.order - b.order));
  const ft = freeTests.map(clean).map(dropUpdatedBy);
  const gl = glossary.map(clean).map(dropUpdatedBy);
  const version = new Date().toISOString();
  const freeIds = new Set(ft.flatMap((t: any) => t.questionIds));

  const byChapter = Object.fromEntries(ch.map((c: any) => [c.id, pub.filter((q: any) => q.chapter === c.id).length]));
  const counts = { questions: pub.length, lessons: ls.length, glossary: glossary.length, byChapter };
  const full = { version, chapters: ch, lessons: ls, glossary: gl, questions: pub, freeTests: ft, officials, counts };
  const free = {
    version, chapters: ch,
    lessons: ls.map((l: any) => (l.free ? l : { id: l.id, chapter: l.chapter, order: l.order, title: l.title, free: false, locked: true, preview: preview(l.body) })),
    glossary: gl.slice(0, 5),
    questions: pub.filter((q: any) => freeIds.has(q.id)),
    freeTests: ft,
    officials,
    counts,
  };
  const putJson = (Key: string, data: unknown, cache: string) =>
    s3.send(new PutObjectCommand({ Bucket: BUCKET, Key, Body: JSON.stringify(data), ContentType: "application/json", CacheControl: cache }));
  await Promise.all([putJson("free.json", free, "public, max-age=300"), putJson("full.json", full, "private, max-age=0")]);
  return json(200, { version, questions: pub.length, lessons: ls.length });
}
