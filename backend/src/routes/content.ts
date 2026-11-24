import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { get, queryAll, clean } from "../lib/db";
import { premiumHere } from "../lib/devices";
import { Event, HttpError, json, userId } from "../lib/http";

const s3 = new S3Client({});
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

/** Free tier: every lesson marked free, plus the first lesson of each chapter, so people can sample the whole guide. */
function freeLessons(ls: any[]) {
  const first = new Map<string, any>();
  for (const l of ls) if (!first.has(l.chapter) || l.order < first.get(l.chapter).order) first.set(l.chapter, l);
  return ls.map((l: any) => ({ ...l, free: !!l.free || first.get(l.chapter) === l }));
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
  const officials = officialsItem ? clean(officialsItem) : undefined;
  const pub = questions.filter((q: any) => q.status === "published").map(clean);
  const ch = chapters.map(clean).sort((a: any, b: any) => a.order - b.order);
  const ls = freeLessons(lessons.filter((l: any) => l.status !== "draft").map(clean).sort((a: any, b: any) => a.order - b.order));
  const ft = freeTests.map(clean);
  const version = new Date().toISOString();
  const freeIds = new Set(ft.flatMap((t: any) => t.questionIds));

  const byChapter = Object.fromEntries(ch.map((c: any) => [c.id, pub.filter((q: any) => q.chapter === c.id).length]));
  const counts = { questions: pub.length, lessons: ls.length, glossary: glossary.length, byChapter };
  const full = { version, chapters: ch, lessons: ls, glossary: glossary.map(clean), questions: pub, freeTests: ft, officials, counts };
  const free = {
    version, chapters: ch,
    lessons: ls.map((l: any) => (l.free ? l : { id: l.id, chapter: l.chapter, order: l.order, title: l.title, free: false, locked: true, preview: preview(l.body) })),
    glossary: glossary.slice(0, 5).map(clean),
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
