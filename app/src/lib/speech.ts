import * as Speech from "expo-speech";
import { useEffect, useState } from "react";
import { localeTag, type Lang } from "../i18n";

/** Read text aloud in the study language (device voices; works offline on most phones). One thing plays at a time. */
export function useSpeech(lang: Lang) {
  const [playing, setPlaying] = useState<string | null>(null);
  useEffect(() => () => { Speech.stop(); }, []);
  function toggle(key: string, text: string) {
    Speech.stop();
    if (playing === key) { setPlaying(null); return; }
    setPlaying(key);
    const done = () => setPlaying((k) => (k === key ? null : k));
    Speech.speak(text.replace(/\*\*/g, "").replace(/^- /gm, ""), { language: localeTag(lang), rate: 0.95, onDone: done, onStopped: done, onError: done });
  }
  return { playing, toggle };
}
