import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, ExternalLink } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { ApplicationLayout } from '../../../layouts/ApplicationLayout';
import { Empty } from '../components/ui';
import { Perform } from '../hooks/useAssistant';
import { assistantService } from '../services/assistantService';
import { PackArticle, PackQuestion, StudyPack } from '../types';

const DoneBox: React.FC<{
  label: string;
  checked: boolean;
  onChange: () => Promise<boolean>;
}> = ({ label, checked, onChange }) => {
  // Tick at once; go back if saving fails.
  const [shown, setShown] = useState(checked);
  useEffect(() => setShown(checked), [checked]);

  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={shown}
      onChange={async () => {
        setShown(!checked);
        if (!(await onChange())) setShown(checked);
      }}
      className="mt-1 w-4 h-4 accent-emerald-600 shrink-0"
    />
  );
};

const PackView: React.FC<{
  pack: StudyPack;
  perform: Perform;
  onBack: () => void;
}> = ({ pack, perform, onBack }) => {
  const unsent = pack.questions.filter((q) => !q.study_question).length;
  const mark = (kind: 'articles' | 'questions', item: PackArticle | PackQuestion) =>
    perform(() =>
      assistantService.markPackItem(pack.id, kind, item.id, !item.is_done)
    );
  const lookup = (reference: string) =>
    `https://wol.jw.org/en/wol/l/r1/lp-e?q=${encodeURIComponent(reference)}`;

  return (
    <ApplicationLayout
      title={pack.topic}
      subtitle={`Prepared ${new Date(pack.created_at).toLocaleDateString()}`}
      action={
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="w-4 h-4" /> All packs
        </Button>
      }
    >
      <p className="text-sm leading-relaxed whitespace-pre-line max-w-3xl">{pack.overview}</p>

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={pack.is_studied ? 'outline' : 'primary'}
          onClick={() =>
            perform(() =>
              assistantService.savePack(pack.id, { is_studied: !pack.is_studied })
            )
          }
        >
          <Check className="w-3.5 h-3.5" />
          {pack.is_studied ? 'Mark as not studied' : 'Mark as studied'}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={unsent === 0}
          onClick={() => perform(() => assistantService.sendQuestions(pack.id))}
        >
          {unsent ? `Add ${unsent} questions to my study log` : 'Questions are in your study log'}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={Boolean(pack.study_topic)}
          onClick={() => perform(() => assistantService.createTopic(pack.id))}
        >
          {pack.study_topic ? 'Saved as a study topic' : 'Save as a study topic'}
        </Button>
        <Button
          size="sm"
          variant="danger"
          onClick={() => {
            if (window.confirm(`Delete the pack on ${pack.topic}?`)) {
              perform(() => assistantService.deletePack(pack.id)).then(
                (ok) => ok && onBack()
              );
            }
          }}
        >
          Delete
        </Button>
      </div>

      {pack.key_scriptures.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold">Key scriptures</h2>
          <ul className="space-y-1.5 text-sm max-w-3xl">
            {pack.key_scriptures.map((item, index) => (
              <li key={index}>
                <a
                  href={lookup(item.reference)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-indigo-700 dark:text-indigo-400 hover:underline"
                >
                  {item.reference}
                </a>
                : {item.reason}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold">
          Articles, in reading order
        </h2>
        {pack.articles.map((article) => (
          <Card key={article.id} className="p-5 flex gap-3">
            <DoneBox
              label={`Read ${article.title}`}
              checked={article.is_done}
              onChange={() => mark('articles', article)}
            />
            <div className={`min-w-0 space-y-2 ${article.is_done ? 'opacity-60' : ''}`}>
              <div>
                <a
                  href={article.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-indigo-700 dark:text-indigo-400 hover:underline inline-flex items-center gap-1.5"
                >
                  {article.title}
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
                <div className="text-xs text-slate-500">{article.publication}</div>
              </div>
              <p className="text-sm">{article.why_read}</p>
              {article.key_points.length > 0 && (
                <ul className="list-disc pl-5 text-sm space-y-1 text-slate-700 dark:text-slate-300">
                  {article.key_points.map((point, index) => (
                    <li key={index}>{point}</li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold">Questions to consider</h2>
        <Card className="divide-y divide-slate-100 dark:divide-slate-800">
          {pack.questions.map((item) => (
            <div key={item.id} className="flex gap-3 px-5 py-3.5">
              <DoneBox
                label={`Considered: ${item.question}`}
                checked={item.is_done}
                onChange={() => mark('questions', item)}
              />
              <div className={`min-w-0 text-sm ${item.is_done ? 'opacity-60' : ''}`}>
                <p>{item.question}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {item.scriptures && `${item.scriptures}. `}
                  {item.origin === 'printed' ? 'From ' : 'Suggested by the agent'}
                  {item.source_url && (
                    <>
                      {item.origin === 'suggested' && ', see '}
                      <a
                        href={item.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:underline text-indigo-700 dark:text-indigo-400"
                      >
                        {item.source_title}
                      </a>
                    </>
                  )}
                </p>
              </div>
            </div>
          ))}
        </Card>
      </section>
    </ApplicationLayout>
  );
};

export const PacksSection: React.FC<{
  packs: StudyPack[];
  perform: Perform;
  openId: string | null;
  onOpen: (id: string | null) => void;
}> = ({ packs, perform, openId, onOpen }) => {
  const open = packs.find((p) => p.id === openId);
  if (open) return <PackView pack={open} perform={perform} onBack={() => onOpen(null)} />;

  return (
    <ApplicationLayout
      title="Study Packs"
      subtitle="Articles and questions gathered for you, ready when you sit down to study."
    >
      {packs.length === 0 ? (
        <Empty title="No study packs yet">
          Give the Bible Research Agent a topic and its material will appear here.
        </Empty>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {packs.map((pack) => {
            const read = pack.articles.filter((a) => a.is_done).length;
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => onOpen(pack.id)}
                className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 p-5 space-y-2"
              >
                <h3 className="font-display text-lg font-semibold">{pack.topic}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                  {pack.overview}
                </p>
                <p className="text-xs text-slate-500">
                  {pack.is_studied
                    ? 'Studied'
                    : `${read} of ${pack.articles.length} articles read`}
                  , {pack.questions.length} questions
                </p>
              </button>
            );
          })}
        </div>
      )}
    </ApplicationLayout>
  );
};
