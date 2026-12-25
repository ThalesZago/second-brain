/* Browser-native speech, used when the server can't do voice itself (no
   ElevenLabs key, or a key without the speech scopes). Chrome and Edge support
   both halves; Safari recognises speech only partially and Firefox not at all,
   which is why `speechInputSupported` is checked before offering the mic. */

const LANG = "pt-BR";

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

function recognitionCtor() {
  if (typeof window === "undefined") return undefined;
  const w = window as SpeechWindow;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export function speechInputSupported(): boolean {
  return !!recognitionCtor();
}

export function speechOutputSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** Listens for one utterance. Returns a stop function. */
export function listenOnce({
  onResult,
  onError,
  onEnd,
}: {
  onResult: (transcript: string) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
}): () => void {
  const Ctor = recognitionCtor();
  if (!Ctor) {
    onError?.("Este navegador não suporta reconhecimento de voz.");
    onEnd?.();
    return () => {};
  }

  const rec = new Ctor();
  rec.lang = LANG;
  rec.continuous = false;
  rec.interimResults = false;

  let done = false;
  rec.onresult = (e) => {
    const transcript = e.results?.[0]?.[0]?.transcript?.trim();
    if (transcript) {
      done = true;
      onResult(transcript);
    }
  };
  rec.onerror = (e) => {
    // "aborted" is what a deliberate stop looks like — not worth reporting
    if (e.error && e.error !== "aborted" && !done) {
      onError?.(e.error === "not-allowed" ? "Permissão de microfone negada." : "Não consegui ouvir.");
    }
  };
  rec.onend = () => onEnd?.();

  try {
    rec.start();
  } catch {
    onError?.("Não foi possível iniciar o microfone.");
    onEnd?.();
  }

  return () => rec.stop();
}

/** Speaks text aloud, resolving when finished (or immediately if unsupported). */
export function speak(text: string): Promise<void> {
  if (!speechOutputSupported() || !text.trim()) return Promise.resolve();
  return new Promise((resolve) => {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = LANG;
    const preferred = window.speechSynthesis.getVoices().find((v) => v.lang?.startsWith("pt"));
    if (preferred) utterance.voice = preferred;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

export function stopSpeaking() {
  if (speechOutputSupported()) window.speechSynthesis.cancel();
}
