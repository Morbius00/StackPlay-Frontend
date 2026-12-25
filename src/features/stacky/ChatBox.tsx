/** Where you tell Stacky what you want: Enter sends, Shift and Enter starts a new line. */
import { useRef, useState } from 'react';
import { useSpeech } from './useSpeech';

export function ChatBox({ placeholder, onSend, busy, autoFocus, rows = 1, children }: {
  placeholder: string;
  onSend: (text: string) => void;
  busy?: boolean;
  autoFocus?: boolean;
  rows?: number;
  /** Shown under the text, beside the send button. */
  children?: React.ReactNode;
}) {
  const [text, setText] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  /** What was already typed when the mic was switched on; speech is added after it. */
  const typed = useRef('');
  const speech = useSpeech((heard) => {
    setText(`${typed.current}${heard.trimStart()}`.slice(0, 600));
    // Keeps the newest words in view.
    requestAnimationFrame(() => field.current?.scrollTo(0, field.current.scrollHeight));
  });
  function talk() {
    if (speech.listening) return speech.stop();
    typed.current = text.trim() ? `${text.trimEnd()} ` : '';
    // The box lights up while it listens.
    field.current?.focus();
    speech.start();
  }
  const send = () => {
    const prompt = text.trim();
    if (!prompt || busy) return;
    speech.stop();
    onSend(prompt);
    setText('');
  };
  return (
    <form className="chat-box" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <textarea
        ref={field} value={text} rows={rows} maxLength={600} autoFocus={autoFocus} placeholder={placeholder} aria-label="Tell Stacky what to build"
        onChange={(e) => {
          // Typing takes over from the mic, so the two do not overwrite each other.
          speech.stop();
          setText(e.target.value);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
      />
      <div className="flex items-end gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">{children}</div>
        {speech.supported && (
          <button type="button" className="chat-mic" data-listening={speech.listening || undefined} aria-pressed={speech.listening} aria-label={speech.listening ? 'Stop voice typing' : 'Speak your idea'} title={speech.listening ? 'Stop' : 'Speak'} disabled={busy} onClick={talk}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="1.8" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
        )}
        <button className="chat-send" disabled={!text.trim() || busy} aria-label="Send to Stacky" title="Send">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
    </form>
  );
}
