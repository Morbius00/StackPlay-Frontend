/** The way into Stacky from a workspace: say what you want, and a new project is built for it. */
import { useEffect, useState } from 'react';
import { ChatBox } from './ChatBox';
import { StackyPet } from './StackyPet';
import { useNewFile } from './useNewFile';

const IDEAS = ['A food ordering app', 'A ride booking app', 'A video streaming service', 'A chat app for 10,000 users'];

export function StackyComposer({ folderId, workspaceId }: { folderId: string | null; workspaceId: string | null }) {
  const { start, starting } = useNewFile();
  const [idea, setIdea] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIdea((i) => (i + 1) % IDEAS.length), 3200);
    return () => clearInterval(timer);
  }, []);
  const [typing, setTyping] = useState(false);
  const send = (prompt: string) => void start(prompt, { folderId, workspaceId });

  return (
    <section className="composer" aria-labelledby="composer-title">
      <div className="composer-head mb-3 flex items-center justify-center">
        <h2 id="composer-title" className="text-[20px] font-medium tracking-[-0.02em] text-bone-50">What do you want to build?</h2>
      </div>
      <StackyPet eager={starting ? 'starting' : typing ? 'typing' : null} />
      <div className="glow-ring" onFocus={(e) => setTyping(e.target instanceof HTMLTextAreaElement)} onBlur={() => setTyping(false)}>
        <ChatBox rows={2} busy={starting} onSend={send} placeholder={starting ? 'Opening your new project…' : `Ask Stacky to design ${IDEAS[idea]!.replace(/^A /, 'a ')}…`}>
          {IDEAS.slice(0, 3).map((text) => <button key={text} type="button" className="chat-chip" disabled={starting} onClick={() => send(text)}>{text}</button>)}
        </ChatBox>
      </div>
    </section>
  );
}
