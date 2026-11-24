// Home dashboard pieces: readiness ring with numbers, test countdown with a daily plan, study-next,
// exam simulator, chapter progress and milestones. Used by app/(tabs)/index.tsx in one column on phones
// and in a grid on wide screens.
import { router } from "expo-router";
import { Share, Text, View, ViewStyle } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";
import { L, type Key } from "../i18n";
import { answeredCount, chapterMastery, readiness, weakChapters } from "../lib/quiz";
import { useApp } from "../store";
import { gradientStyle, useColors, radius, space } from "../theme";
import { Button, Card, H2, P, Row } from "./ui";
import { config, TEST } from "../config";
import type { Progress } from "../types";
import { PROVINCES } from "../data/provinces";
import { provinceQuestions } from "../lib/province";

type SeenRight = { seen: number; right: number };
const statsOf = (p: Progress): SeenRight[] => Object.values(p.stats) as SeenRight[];

const fill = (s: string, n: number | string) => s.replace("{n}", String(n));

/** Per-chapter stats from the user's answers. */
export function chapterStats(content: ReturnType<typeof useApp>["content"], progress: ReturnType<typeof useApp>["progress"]) {
  return [...content.chapters].sort((a, b) => a.order - b.order).map((ch) => {
    const qs = content.questions.filter((q) => q.chapter === ch.id);
    let seen = 0, right = 0, qSeen = 0;
    for (const q of qs) { const s = progress.stats[q.id]; if (s?.seen) { qSeen++; seen += s.seen; right += s.right; } }
    return { ch, total: content.counts?.byChapter?.[ch.id] ?? qs.length, qSeen, pct: seen ? Math.round((right / seen) * 100) : null };
  });
}

export function Ring({ value, size = 140 }: { value: number; size?: number }) {
  const c = useColors();
  const r = 60, len = 2 * Math.PI * r;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: value }} style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} viewBox="0 0 148 148" style={{ position: "absolute" }}>
        <Circle cx={74} cy={74} r={r} fill="none" stroke={c.border} strokeWidth={14} />
        {value > 0 && <Circle cx={74} cy={74} r={r} fill="none" stroke={c.brand} strokeWidth={14} strokeLinecap="round"
          strokeDasharray={`${(len * Math.min(100, value)) / 100} ${len}`} transform="rotate(-90 74 74)" />}
        {/* the 75% pass mark: a notch across the track at 9 o'clock */}
        <Line x1={6} y1={74} x2={22} y2={74} stroke={c.text} strokeWidth={3} strokeLinecap="round" />
      </Svg>
      <Text style={{ fontSize: size * 0.23, fontWeight: "900", color: c.text }}>{value}%</Text>
    </View>
  );
}

function Stat({ big, of, label }: { big: string | number; of?: string | number; label: string }) {
  const c = useColors();
  return (
    <View style={{ flexGrow: 1, flexBasis: 110 }}>
      <Text style={{ fontSize: 22, fontWeight: "800", color: c.text }}>{big}{of !== undefined && <Text style={{ fontSize: 14, color: c.sub, fontWeight: "600" }}> / {of}</Text>}</Text>
      <Text style={{ fontSize: 14, color: c.sub }}>{label}</Text>
    </View>
  );
}

export function ReadinessCard({ style }: { style?: ViewStyle }) {
  const { t, content, progress, lang } = useApp();
  const c = useColors();
  const value = readiness(content, progress);
  const total = content.counts?.questions ?? content.questions.length;
  const seenQ = statsOf(progress).filter((s) => s.seen).length;
  const answers = answeredCount(progress);
  const right = statsOf(progress).reduce((n, s) => n + s.right, 0);
  const exams = progress.attempts.filter((a) => a.mode === "mock").length;
  const weakest = answers ? content.chapters.find((ch) => ch.id === weakChapters(content, progress)[0]) : undefined;
  return (
    <Card style={{ gap: space(4), ...style }}>
      <Row style={{ gap: space(5), flexWrap: "wrap" }}>
        <Ring value={value} />
        <View style={{ flex: 1, minWidth: 200, gap: space(1) }}>
          <H2>{t("readiness")}</H2>
          <P sub>{t("readyNeed")}{weakest ? ` ${t("weakestIs")} ${L(weakest.title, lang)}.` : ""}</P>
        </View>
      </Row>
      <Row style={{ flexWrap: "wrap", gap: space(3) }}>
        <Stat big={seenQ} of={total} label={t("statAnswered")} />
        <Stat big={progress.lessonsDone.length} of={content.counts?.lessons ?? content.lessons.length} label={t("statLessons")} />
        <Stat big={exams} label={t("statExams")} />
        <Stat big={answers ? `${Math.round((right / answers) * 100)}%` : "—"} label={t("statAccuracy")} />
      </Row>
    </Card>
  );
}

export function CountdownCard({ style }: { style?: ViewStyle }) {
  const { t, content, progress, settings, lang } = useApp();
  const c = useColors();
  const days = settings.testDate ? Math.ceil((new Date(settings.testDate + "T12:00:00").getTime() - Date.now()) / 86_400_000) : null;
  const total = content.counts?.questions ?? content.questions.length;
  const unseen = Math.max(0, total - statsOf(progress).filter((s) => s.seen).length);
  const plan = days === null || days < 0 ? t("noDatePlan") : unseen === 0 ? t("allSeen") : fill(t("perDay"), Math.max(1, Math.ceil(unseen / Math.max(1, days))));
  return (
    <View style={{ backgroundColor: c.brand, ...gradientStyle(), borderRadius: radius.md, padding: space(5), gap: space(2), ...style }}>
      <Text style={{ color: c.onBrand, opacity: 0.9, fontWeight: "700" }}>{t("yourTest")}</Text>
      {days !== null && days >= 0 && (
        <Row style={{ alignItems: "baseline", gap: space(2) }}>
          <Text style={{ color: c.onBrand, fontSize: 52, fontWeight: "900", lineHeight: 56 }}>{days}</Text>
          <Text style={{ color: c.onBrand, fontSize: 17, fontWeight: "700" }}>{t("daysLeftShort")}</Text>
        </Row>
      )}
      <Text style={{ color: c.onBrand, fontSize: 15, lineHeight: 21 }}>{plan}</Text>
      <Text accessibilityRole="link" onPress={() => router.push("/settings")} style={{ color: c.onBrand, fontWeight: "700", textDecorationLine: "underline", marginTop: "auto" }}>
        {days !== null && days >= 0 ? t("changeDate") : t("setDateBtn")}
      </Text>
    </View>
  );
}

export function StudyNextCard({ style }: { style?: ViewStyle }) {
  const { t, content, progress, lang } = useApp();
  const c = useColors();
  const id = weakChapters(content, progress)[0];
  const ch = content.chapters.find((x) => x.id === id);
  if (!ch) return null;
  const st = chapterStats(content, progress).find((x) => x.ch.id === id)!;
  const lesson = content.lessons.find((l) => l.chapter === id && !progress.lessonsDone.includes(l.id)) ?? content.lessons.find((l) => l.chapter === id);
  return (
    <Card style={{ gap: space(2), ...style }}>
      <Text style={{ color: c.gold, fontWeight: "700", fontSize: 14 }}>{t("studyNext")}</Text>
      <H2 style={{ fontSize: 22 }}>{ch.icon} {L(ch.title, lang)}</H2>
      <P sub>{st.pct !== null ? `${st.pct}% · ${st.qSeen}/${st.total}` : t("notStarted")} · {fill(t("minutesEst"), 12)}</P>
      <Row style={{ flexWrap: "wrap", marginTop: space(1) }}>
        <Button style={{ flexGrow: 1 }} title={t("practise10")} onPress={() => router.push({ pathname: "/quiz", params: { mode: "chapter", chapter: id } })} />
        {lesson && <Button kind="secondary" style={{ flexGrow: 1 }} title={t("readLesson")} onPress={() => router.push(`/lesson/${lesson.id}`)} />}
      </Row>
    </Card>
  );
}

export function ExamCard({ style }: { style?: ViewStyle }) {
  const { t, progress } = useApp();
  const c = useColors();
  const last = progress.attempts.find((a) => a.mode === "mock");
  const ok = last ? last.score >= TEST.passMark : false;
  return (
    <Card style={{ gap: space(2), ...style }}>
      {last && <Text style={{ color: ok ? c.good : c.bad, fontWeight: "700", fontSize: 14 }}>{t("lastExam")}: {last.score} / {last.total} · {ok ? t("passedW") : t("notPassedW")}</Text>}
      <H2 style={{ fontSize: 22 }}>⏱️ {t("mockTest")}</H2>
      <P sub>{t("examPitch")}</P>
      <Row style={{ flexWrap: "wrap", marginTop: space(1) }}>
        <Button style={{ flexGrow: 1 }} title={t("startExam")} onPress={() => router.push({ pathname: "/quiz", params: { mode: "mock" } })} />
        {answeredCount(progress) >= 10 && <Button kind="secondary" style={{ flexGrow: 1 }} title={t("smartTest")} onPress={() => router.push({ pathname: "/quiz", params: { mode: "smart" } })} />}
      </Row>
    </Card>
  );
}

export function ChaptersCard({ limit, style }: { limit?: number; style?: ViewStyle }) {
  const { t, content, progress, lang } = useApp();
  const c = useColors();
  let rows = chapterStats(content, progress);
  if (limit) rows = [...rows].sort((a, b) => (a.pct ?? 40) - (b.pct ?? 40)).slice(0, limit);
  return (
    <Card style={{ gap: space(3), ...style }}>
      <H2>{t("chaptersTitle")}</H2>
      {rows.map(({ ch, pct, qSeen, total }) => {
        const color = pct === null ? c.border : pct >= 80 ? c.good : pct >= 65 ? c.gold : c.brand;
        return (
          <View key={ch.id} accessible accessibilityLabel={`${L(ch.title, lang)}: ${pct === null ? t("notStarted") : `${pct}%`}`} style={{ gap: 6 }}>
            <Row style={{ justifyContent: "space-between" }}>
              <Text style={{ color: c.text, fontWeight: "600", flex: 1 }} numberOfLines={1}>{ch.icon} {L(ch.title, lang)}</Text>
              <Text style={{ color: c.sub, fontSize: 13 }}>{pct === null ? t("notStarted") : `${pct}% · ${qSeen}/${total}`}</Text>
            </Row>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: c.border, overflow: "hidden" }}>
              <View style={{ width: `${pct ?? 0}%`, height: "100%", backgroundColor: color, borderRadius: 4 }} />
            </View>
          </View>
        );
      })}
      {limit && <Text accessibilityRole="link" onPress={() => router.push("/progress")} style={{ color: c.brand, fontWeight: "700" }}>{t("allChapters")}</Text>}
    </Card>
  );
}

export function MilestonesCard({ style }: { style?: ViewStyle }) {
  const { t, content, progress, settings, lang } = useApp();
  const c = useColors();
  const value = readiness(content, progress);
  const total = content.counts?.questions ?? content.questions.length;
  const seenQ = statsOf(progress).filter((s) => s.seen).length;
  const passed = [...progress.attempts].reverse().find((a) => a.mode === "mock" && a.score >= TEST.passMark);
  const mastered = chapterStats(content, progress).filter((x) => x.pct !== null && x.pct >= 80 && x.qSeen >= Math.min(20, x.total * 0.6));
  const items: { done: boolean; title: string; sub?: string; share?: string }[] = [
    { done: !!passed, title: t("mFirstExam"), sub: passed ? `${passed.score} / ${passed.total}` : undefined, share: passed ? `${t("mFirstExam")}: ${passed.score}/${passed.total} 🇨🇦` : undefined },
    ...mastered.slice(0, 2).map((m) => ({ done: true, title: `${t("mChapter")}: ${L(m.ch.title, lang)}`, sub: `${m.pct}%` })),
    { done: (settings.streak?.count ?? 0) >= 7, title: t("mStreak") },
    { done: seenQ >= total / 2, title: t("mHalf"), sub: `${seenQ} / ${total}` },
    { done: value >= 75, title: t("mReady"), sub: value >= 75 ? `${value}%` : t("mReadyHint"), share: value >= 75 ? `${t("mReady")} — ${value}% 🇨🇦` : undefined },
  ];
  items.sort((a, b) => Number(b.done) - Number(a.done));
  const share = (msg: string) => Share.share({ message: `${msg}\n${config.webUrl || "https://truenorthpass.ca"}` }).catch(() => {});
  return (
    <Card style={{ gap: space(3), ...style }}>
      <H2>{t("milestones")}</H2>
      {items.slice(0, 4).map((m) => (
        <Row key={m.title} style={{ alignItems: "center" }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: m.done ? c.goodSoft : "transparent", borderWidth: m.done ? 0 : 2, borderStyle: "dashed", borderColor: c.border }}>
            <Text style={{ color: m.done ? c.good : c.sub, fontWeight: "900" }}>{m.done ? "✓" : "·"}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: "700" }}>{m.title}</Text>
            {!!m.sub && <Text style={{ color: c.sub, fontSize: 13 }}>{m.sub}</Text>}
          </View>
          {m.done && m.share && <Text accessibilityRole="button" onPress={() => share(m.share!)} style={{ color: c.brand, fontWeight: "700" }}>{t("shareW")}</Text>}
        </Row>
      ))}
    </Card>
  );
}

export function greetingKey(): Key {
  const h = new Date().getHours();
  return h < 12 ? "goodMorning" : h < 18 ? "goodAfternoon" : "goodEvening";
}

/** "Your province" practice set (free for everyone). Without a province, it opens Who's who to choose one. */
export function ProvinceCard() {
  const { t, content, settings, lang } = useApp();
  const c = useColors();
  const p = PROVINCES.find((x) => x.code === settings.province);
  const n = p ? provinceQuestions(content, p.code).length : 0;
  return (
    <Card onPress={() => (p ? router.push({ pathname: "/quiz", params: { mode: "province", id: p.code } }) : router.push("/whoswho"))} accessibilityLabel={p ? t("provTitle").replace("{p}", L(p.name, lang)) : t("provTitleNone")}>
      <Row>
        <Text style={{ fontSize: 26 }}>📍</Text>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 17, fontWeight: "700", color: c.text }}>{p ? t("provTitle").replace("{p}", L(p.name, lang)) : t("provTitleNone")}</Text>
          <P sub style={{ fontSize: 14 }}>{p ? t(p.territory ? "provSubTerr" : "provSub").replace("{n}", String(n)) : t("provPick")}</P>
        </View>
        <Text style={{ color: c.brand, fontSize: 22 }}>›</Text>
      </Row>
    </Card>
  );
}
