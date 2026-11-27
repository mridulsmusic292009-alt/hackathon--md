// Modular speech interface so BHASHINI API can be plugged in later without changing UI components.

export interface SpeechAdapter {
  isRecognitionSupported(): boolean;
  isSynthesisSupported(): boolean;
  startListening(opts: {
    lang: 'hi-IN' | 'en-IN';
    onResult: (transcript: string, isFinal: boolean) => void;
    onError: (reason: string) => void;
    onEnd: () => void;
  }): () => void;
  speak(text: string, lang: 'hi-IN' | 'en-IN', onEnd?: () => void): void;
  pauseSpeaking(): void;
  resumeSpeaking(): void;
  isPaused(): boolean;
  stopSpeaking(): void;
}

interface BrowserSpeechRecognitionEvent {
  results: {
    length: number;
    [index: number]:
      | {
          isFinal?: boolean;
          [altIndex: number]: { transcript?: string } | undefined;
        }
      | undefined;
  };
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

let activeSpeechSeq = 0;
let activeWatchdog: ReturnType<typeof setInterval> | null = null;

function clearSpeechWatchdog(): void {
  if (activeWatchdog !== null) {
    window.clearInterval(activeWatchdog);
    activeWatchdog = null;
  }
}

function getSpeechRecognitionCtor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  const ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  return typeof ctor === 'function' ? (ctor as new () => BrowserSpeechRecognition) : null;
}

function getSpeechSynthesis(): SpeechSynthesis | null {
  if (typeof window === 'undefined') return null;
  const synth = window.speechSynthesis;
  return synth && typeof synth.speak === 'function' ? synth : null;
}

export const webSpeechAdapter: SpeechAdapter = {
  isRecognitionSupported() {
    return getSpeechRecognitionCtor() !== null;
  },

  isSynthesisSupported() {
    return getSpeechSynthesis() !== null;
  },

  startListening({ lang, onResult, onError, onEnd }) {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      onError('not_supported');
      return () => {};
    }

    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.continuous = false;
    recognition.interimResults = true;

    let ended = false;
    const emitEnd = () => {
      if (ended) return;
      ended = true;
      onEnd();
    };

    recognition.onresult = (event) => {
      if (ended) return;
      const results = event?.results;
      if (!results) return;
      let full = '';
      let isFinal = false;
      for (let i = 0; i < results.length; i += 1) {
        const item = results[i];
        const transcript = item?.[0]?.transcript ?? '';
        full += transcript;
        if (item?.isFinal) isFinal = true;
      }
      onResult(full.trim(), isFinal);
    };

    recognition.onerror = (event) => {
      if (ended) return;
      onError(event?.error || 'speech_error');
    };

    recognition.onend = () => {
      emitEnd();
    };

    try {
      recognition.start();
    } catch {
      onError('start_failed');
      emitEnd();
    }

    return () => {
      if (ended) return;
      try {
        recognition.stop();
      } catch {
        // ignore stop errors when already stopped
      }
      emitEnd();
    };
  },

  speak(text, lang, onEnd) {
    const synth = getSpeechSynthesis();
    if (!synth) return;
    const seq = ++activeSpeechSeq;
    clearSpeechWatchdog();
    try {
      synth.cancel();
    } catch {
      // ignore cancel errors on engines with strict state guards
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.94;

    let finished = false;
    let sawActive = false;
    const finish = () => {
      if (finished || seq !== activeSpeechSeq) return;
      finished = true;
      clearSpeechWatchdog();
      onEnd?.();
    };

    utterance.onstart = () => {
      if (seq === activeSpeechSeq) {
        sawActive = true;
      }
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    try {
      synth.speak(utterance);
    } catch {
      finish();
      return;
    }

    if (synth.speaking || synth.pending) {
      sawActive = true;
    }

    if (onEnd) {
      activeWatchdog = window.setInterval(() => {
        if (seq !== activeSpeechSeq || finished) {
          clearSpeechWatchdog();
          return;
        }
        const currentSynth = getSpeechSynthesis();
        if (!currentSynth) {
          finish();
          return;
        }
        if (currentSynth.speaking || currentSynth.pending) {
          sawActive = true;
          return;
        }
        if (sawActive && !currentSynth.paused) {
          finish();
        }
      }, 300);
    }
  },

  pauseSpeaking() {
    const synth = getSpeechSynthesis();
    if (synth) {
      try {
        synth.pause();
      } catch {
        // ignore if unsupported by current browser engine
      }
    }
  },

  resumeSpeaking() {
    const synth = getSpeechSynthesis();
    if (synth) {
      try {
        synth.resume();
      } catch {
        // ignore if unsupported by current browser engine
      }
    }
  },

  isPaused() {
    const synth = getSpeechSynthesis();
    if (synth) {
      try {
        return Boolean(synth.paused);
      } catch {
        return false;
      }
    }
    return false;
  },

  stopSpeaking() {
    activeSpeechSeq += 1;
    if (typeof window !== 'undefined') {
      clearSpeechWatchdog();
      const synth = getSpeechSynthesis();
      if (synth) {
        try {
          synth.cancel();
        } catch {
          // ignore cancel errors on engines with strict state guards
        }
      }
    }
  },
};
