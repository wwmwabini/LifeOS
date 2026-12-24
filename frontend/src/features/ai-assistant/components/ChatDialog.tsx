import React, { useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { errorText } from '../hooks/useAssistant';
import { assistantService } from '../services/assistantService';
import { Agent, isLive } from '../types';
import { ErrorNote, fieldClass } from './ui';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export const ChatDialog: React.FC<{ agent: Agent; onClose: () => void }> = ({
  agent,
  onClose,
}) => {
  const storageKey = `lifeos_chat_${agent.id}`;
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    } catch {
      return [];
    }
  });
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = useRef(true);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(messages.slice(-40)));
    end.current?.scrollIntoView();
  }, [messages, storageKey]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || busy) return;
    const history = messages;
    setMessages([...history, { role: 'user', content }]);
    setText('');
    setBusy(true);
    setError(null);
    try {
      let run = await assistantService.runAgent(agent.id, content, history);
      while (isLive(run) && open.current) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        run = await assistantService.getRun(run.id);
      }
      if (!open.current) return;
      if (run.status !== 'succeeded') throw new Error(run.error || 'The reply was stopped.');
      setMessages((m) => [...m, { role: 'assistant', content: run.output }]);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Chat with ${agent.name}`}
      footer={
        <div className="space-y-2">
          <ErrorNote message={error} />
          <form onSubmit={send} className="flex gap-2">
            <input
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type a message..."
              aria-label="Message"
              className={fieldClass}
            />
            <Button type="submit" disabled={busy || !text.trim()}>
              Send
            </Button>
          </form>
        </div>
      }
    >
      <div className="space-y-3 min-h-[40vh]">
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => setMessages([])}
            disabled={busy}
            className="text-xs text-slate-500 hover:underline"
          >
            Start a new chat
          </button>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap break-words max-w-[85%] ${
              m.role === 'user'
                ? 'ml-auto bg-indigo-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800'
            }`}
          >
            {m.content}
          </div>
        ))}
        {busy && <p className="text-sm text-slate-500">Working on it...</p>}
        <div ref={end} />
      </div>
    </Modal>
  );
};
