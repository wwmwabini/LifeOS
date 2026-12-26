import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { errorText } from '../hooks/useAssistant';
import { assistantService } from '../services/assistantService';
import { Agent, isLive } from '../types';
import { ApplicationLayout } from '../../../layouts/ApplicationLayout';
import { ErrorNote, fieldClass } from './ui';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export const ChatDialog: React.FC<{ agent: Agent; onClose: () => void; fullPage?: boolean }> = ({
  agent,
  onClose,
  fullPage = false,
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

  const conversation = (
    <div className={`space-y-3 ${fullPage ? 'min-h-[55vh]' : 'min-h-[40vh]'}`}>
      {messages.length > 0 && <button type="button" onClick={() => setMessages([])} disabled={busy} className="text-xs text-slate-500 hover:underline">Start a new chat</button>}
      {messages.map((m, i) => <div key={i} className={`rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap break-words max-w-[85%] ${m.role === 'user' ? 'ml-auto bg-indigo-700 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{m.content}</div>)}
      {busy && <p className="text-sm text-slate-500">Working on it...</p>}<div ref={end} />
    </div>
  );
  const composer = <div className="space-y-2"><ErrorNote message={error} /><form onSubmit={send} className="flex gap-2"><input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message..." aria-label="Message" className={fieldClass} /><Button type="submit" disabled={busy || !text.trim()}>Send</Button></form></div>;
  if (fullPage) return <ApplicationLayout title={`Chat with ${agent.name}`} subtitle={agent.description} action={<Button variant="ghost" onClick={onClose}>Close chat</Button>}><div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">{conversation}<div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">{composer}</div></div></ApplicationLayout>;
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Chat with ${agent.name}`}
      headerAction={<button type="button" onClick={() => window.open(`/ai-assistant?chat=${encodeURIComponent(agent.id)}`, '_blank', 'noopener,noreferrer')} aria-label="Open chat in a new page" title="Open chat in a new page" className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><ExternalLink className="w-4 h-4" /></button>}
      footer={composer}
    >
      {conversation}
    </Modal>
  );
};
