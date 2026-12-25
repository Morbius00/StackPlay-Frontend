/** Speech to text with the browser's own recogniser. Nothing to install, and no key. */
import { useEffect, useRef, useState } from 'react';
import { toast } from '../../lib/toast';

const Recognition: (new () => any) | undefined = (globalThis as any).SpeechRecognition ?? (globalThis as any).webkitSpeechRecognition;

const WHY: Record<string, string> = {
  'not-allowed': 'The microphone is blocked. Allow it for this site in your browser, then try again.',
  'service-not-allowed': 'This browser does not allow voice typing here.',
  'audio-capture': 'No microphone was found.',
  network: 'Voice typing could not reach its speech service. Your network may be blocking it.',
  'language-not-supported': 'Voice typing does not support your browser’s language.',
};

/** `onText` gets everything heard since the mic was switched on, again each time it grows. */
export function useSpeech(onText: (heard: string) => void) {
  const [listening, setListening] = useState(false);
  const current = useRef<any>(null);
  const report = useRef(onText);
  report.current = onText;

  /** Ends at once: nothing heard afterwards is typed. */
  const stop = () => {
    const speech = current.current;
    current.current = null;
    setListening(false);
    if (!speech) return;
    speech.onresult = speech.onerror = speech.onend = null;
    speech.abort();
  };

  const start = () => {
    stop();
    const speech = new Recognition!();
    speech.continuous = true;
    speech.interimResults = true;
    speech.lang = navigator.language || 'en-US';
    speech.onresult = (event: any) => report.current(Array.from(event.results as ArrayLike<any>, (r) => r[0].transcript).join(''));
    speech.onerror = (event: any) => {
      if (WHY[event.error]) toast(WHY[event.error]!, 'error');
    };
    speech.onend = stop;
    try {
      speech.start();
    } catch {
      return void toast('Voice typing could not start. Please try again.', 'error');
    }
    current.current = speech;
    setListening(true);
  };

  useEffect(() => stop, []);
  return { supported: !!Recognition, listening, start, stop };
}
