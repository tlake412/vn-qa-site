import { useEffect, useState } from 'preact/hooks';
import config from './config/ateka-config.json';
import { daysUntil } from './domain/dates';
import {
  answer, evaluate, LEGAL, OPTIONS, toAnswers, visibleQuestions,
  type Choice, type Draft, type QuestionId,
} from './domain/eetRules';
import { translate, type Key, type Lang } from './i18n';
import { ResultView } from './ui/Result';
import { useStored } from './ui/storage';

export type T = (key: Key, vars?: Record<string, string | number>) => string;

/** -1 is the start screen, one step per visible question, then the result. */
const START = -1;

const readStep = (state: unknown): number =>
  typeof state === 'object' && state !== null && 'step' in state && typeof state.step === 'number'
    ? state.step
    : START;

function Countdown({ t }: { t: T }) {
  const pills = [
    { id: 'start', date: LEGAL.eetStart, label: t('count.start'), shown: '1. 1. 2027', past: t('count.started') },
    { id: 'off', date: LEGAL.eetOffDeadline, label: t('count.off'), shown: '11. 1. 2027', past: t('count.expired') },
  ];
  return (
    <ul class="pills">
      {pills.map((p) => {
        const days = daysUntil(p.date, new Date());
        return (
          <li class="pill" data-testid={`pill-${p.id}`} key={p.id}>
            <span>{p.label} <strong>{p.shown}</strong></span>
            <span class="pill-days">{days > 0 ? t('count.days', { n: days }) : days === 0 ? t('count.today') : p.past}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function App() {
  const [lang, setLang] = useStored<Lang>('ateka.lang', 'vi', (v): v is Lang => v === 'vi' || v === 'cs');
  const [draft, setDraft] = useState<Draft>({});
  const [step, setStep] = useState(START);
  const t: T = (key, vars) => translate(lang, key, vars);

  const questions = visibleQuestions(draft);
  const answers = toAnswers(draft);
  const question = questions[step];
  const showResult = step >= questions.length && answers !== null;

  useEffect(() => {
    history.replaceState({ step: START }, '');
    const onPop = (event: PopStateEvent) => setStep(readStep(event.state));
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = translate(lang, 'doc.title');
  }, [lang]);

  useEffect(() => { scrollTo(0, 0); }, [step]);

  const go = (next: number) => {
    history.pushState({ step: next }, '');
    setStep(next);
  };

  const choose = <Q extends QuestionId>(q: Q, choice: Choice<Q>) => {
    setDraft(answer(draft, q, choice));
    go(step + 1);
  };

  const restart = () => {
    setDraft({});
    go(START);
  };

  const renderQuestion = <Q extends QuestionId>(q: Q) => (
    <section class="screen question" data-testid={`q-${q}`} key={q}>
      <h1 id="question-title">{t(`q.${q}`)}</h1>
      <div class="options" role="group" aria-labelledby="question-title">
        {(OPTIONS[q] as readonly Choice<Q>[]).map((choice) => (
          <button
            type="button" class="option" data-choice={choice} key={choice}
            aria-pressed={draft[q] === choice}
            onClick={() => choose(q, choice)}
          >
            {t(`o.${q}.${choice}` as Key)}
          </button>
        ))}
      </div>
      <p class="quiet">{t('trust.never')}</p>
    </section>
  );

  return (
    <div class="page">
      <header class="top">
        <div class="brand">
          <strong>{config.brandName}</strong>
          <span>{config.brandTagline}</span>
        </div>
        <button type="button" class="lang" data-testid="lang" onClick={() => setLang(lang === 'vi' ? 'cs' : 'vi')}>
          <span class={lang === 'vi' ? 'on' : ''}>VI</span> / <span class={lang === 'cs' ? 'on' : ''}>CZ</span>
        </button>
      </header>

      <main>
        {question && (
          <nav class="progress">
            <button type="button" class="back" data-testid="back" onClick={() => history.back()}>← {t('nav.back')}</button>
            <span>{t('nav.step', { n: step + 1, total: questions.length })}</span>
            <progress max={questions.length} value={step + 1} />
          </nav>
        )}

        {showResult ? (
          <ResultView answers={answers} result={evaluate(answers)} lang={lang} t={t} onRestart={restart} />
        ) : question ? (
          renderQuestion(question)
        ) : (
          <section class="screen start" data-testid="start">
            <p class="kicker">{t('badge.tool')}</p>
            <h1>{t('start.title')}</h1>
            <p class="lead">{t('start.lead')}</p>
            <Countdown t={t} />
            <button type="button" class="primary" data-testid="start-cta" onClick={() => go(0)}>{t('start.cta')} →</button>
            <ul class="points">
              <li>{t('start.point1')}</li>
              <li>{t('start.point2')}</li>
              <li>{t('start.point3')}</li>
            </ul>
            <p class="quiet">{t('start.for')}</p>
            <p class="trust">{t('trust')}</p>
          </section>
        )}
      </main>

      <footer>
        <p data-testid="footer-disclaimer">{t('disclaimer')}</p>
        <p>{t('notGov')}</p>
      </footer>
    </div>
  );
}
