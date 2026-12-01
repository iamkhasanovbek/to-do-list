"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// В стандартных типах TypeScript нет Web Speech API — описываем минимум сами
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ERROR_TEXT: Record<string, string> = {
  "not-allowed": "Нет доступа к микрофону. Разрешите его в настройках браузера.",
  "service-not-allowed": "Браузер запретил распознавание речи.",
  "audio-capture": "Микрофон не найден.",
  network: "Нет связи с сервисом распознавания речи.",
};

/**
 * Голосовой ввод на русском.
 * onFinalText вызывается с каждым окончательно распознанным фрагментом.
 */
export function useSpeechRecognition(onFinalText: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const wantListenRef = useRef(false); // пользователь хочет, чтобы запись шла
  const onFinalRef = useRef(onFinalText);
  onFinalRef.current = onFinalText;

  // Проверяем поддержку только в браузере (на сервере window нет)
  useEffect(() => {
    setSupported(getCtor() !== null);
    return () => {
      wantListenRef.current = false;
      recRef.current?.stop();
    };
  }, []);

  const start = useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor) return;
    setError(null);

    const rec = new Ctor();
    rec.lang = "ru-RU";
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (e) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const text = r[0].transcript;
        if (r.isFinal) onFinalRef.current(text.trim());
        else live += text;
      }
      setInterim(live);
    };

    rec.onerror = (e) => {
      // "no-speech" и "aborted" — обычные паузы, не пугаем пользователя
      if (e.error === "no-speech" || e.error === "aborted") return;
      setError(ERROR_TEXT[e.error] ?? "Ошибка распознавания речи.");
      wantListenRef.current = false;
    };

    // Chrome сам останавливает запись после паузы — перезапускаем, если пользователь не нажимал «стоп»
    rec.onend = () => {
      setInterim("");
      if (wantListenRef.current) {
        try {
          rec.start();
          return;
        } catch {
          /* не получилось перезапустить — просто выключаемся */
        }
      }
      setListening(false);
    };

    recRef.current = rec;
    wantListenRef.current = true;
    rec.start();
    setListening(true);
  }, []);

  const stop = useCallback(() => {
    wantListenRef.current = false;
    recRef.current?.stop();
    setListening(false);
  }, []);

  const toggle = useCallback(() => (listening ? stop() : start()), [listening, start, stop]);

  return { supported, listening, interim, error, start, stop, toggle };
}
