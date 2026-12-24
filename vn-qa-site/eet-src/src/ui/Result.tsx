import { useState } from 'preact/hooks';
import type { T } from '../App';
import config from '../config/ateka-config.json';
import { daysUntil } from '../domain/dates';
import { LEGAL, type Answers, type ChecklistId, type Result } from '../domain/eetRules';
import { phoneDigits, whatsappLink, zaloLink } from '../domain/links';
import { buildSummary } from '../domain/summary';
import type { Lang } from '../i18n';
import { copyText } from './clipboard';
import { useStored } from './storage';

interface Props {
  answers: Answers;
  result: Result;
  lang: Lang;
  t: T;
  onRestart: () => void;
}

const czk = (n: number) => `${n.toLocaleString('cs-CZ')}\u00a0Kč`;
const setupFee: number | null = config.setupFeeCzk;

const isIdList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((v) => typeof v === 'string');

function Comparison({ alternative, t }: { alternative: 'MOJE_EET' | 'POS'; t: T }) {
  const month = t('month');
  const rows = [
    {
      label: t('cmp.extra'),
      off: `+${czk(LEGAL.eetOffSurchargeCzk)}`,
      other: t(`cmp.${alternative}.extra`),
    },
    {
      label: t('cmp.total'),
      off: `${czk(LEGAL.band1AdvanceCzk + LEGAL.eetOffSurchargeCzk)}/${month}`,
      other: `${czk(LEGAL.band1AdvanceCzk)}/${month}`,
    },
    { label: t('cmp.sales'), off: t('cmp.no'), other: t('cmp.yes') },
    { label: t('cmp.todo'), off: t('cmp.offTodo'), other: t(`cmp.${alternative}.todo`) },
  ];
  return (
    <section class="card" data-testid="comparison">
      <h2>{t('cmp.title')}</h2>
      <table>
        <thead>
          <tr><th scope="col">{t('cmp.off')}</th><th scope="col">{t(`cmp.${alternative}`)}</th></tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <>
              <tr class="row-label"><th colSpan={2} scope="rowgroup">{row.label}</th></tr>
              <tr><td>{row.off}</td><td>{row.other}</td></tr>
            </>
          ))}
        </tbody>
      </table>
      <p class="quiet">{t('cmp.note')}</p>
    </section>
  );
}

function Checklist({ ids, t }: { ids: readonly ChecklistId[]; t: T }) {
  const [done, setDone] = useStored<string[]>('ateka.done', [], isIdList);
  const toggle = (id: ChecklistId) =>
    setDone(done.includes(id) ? done.filter((d) => d !== id) : [...done, id]);
  return (
    <section class="card" data-testid="checklist">
      <h2>{t('list.title')}</h2>
      <p class="quiet">{t('list.progress', { n: ids.filter((id) => done.includes(id)).length, total: ids.length })}</p>
      <ul class="checks">
        {ids.map((id) => (
          <li key={id}>
            <label>
              <input type="checkbox" checked={done.includes(id)} onChange={() => toggle(id)} />
              <span>{t(`c.${id}`)}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ResultView({ answers, result, lang, t, onRestart }: Props) {
  const { outcome } = result;
  const [copied, setCopied] = useState<'idle' | 'ok' | 'failed'>('idle');
  const url = config.publicUrl || `${location.origin}${location.pathname}`;
  const summary = buildSummary(answers, result, lang, url);
  const zalo = zaloLink(config.zaloUrl);
  const whatsappReady = phoneDigits(config.whatsappPhone) !== null;
  const phone = phoneDigits(config.contactPhone);
  const offPassed = daysUntil(LEGAL.eetOffDeadline, new Date()) < 0;

  const copy = async () => setCopied((await copyText(summary)) ? 'ok' : 'failed');
  const share = async () => {
    try {
      await navigator.share({ text: summary });
    } catch {
      // Dismissing the share sheet rejects; nothing to report.
    }
  };

  return (
    <article class="screen result" data-testid="result" data-path={outcome.path}>
      <p class="kicker">{t('result.kicker')}</p>
      <p class="badge" data-testid="badge">{t(`badge.${outcome.path}`)}</p>
      <h1>{t(`title.${outcome.path}`)}</h1>
      <p class="lead">{t(`lead.${outcome.path}`)}</p>
      <p class="dates" data-testid="dates">{t('sum.deadlines')}</p>

      {result.loginWarning && (
        <div class="alert" data-testid="login-warning" role="alert">
          <h2>{t('warn.title')}</h2>
          <p>{t('warn.body')}</p>
          <p>{t('warn.foreign')}</p>
        </div>
      )}

      {outcome.path === 'EET_OFF' && (
        <>
          <aside class="alert" data-testid="off-deadline">
            <h2>{offPassed ? t('deadline.passed') : t('deadline.title')}</h2>
            {!offPassed && <p>{t('deadline.body')}</p>}
          </aside>
          <Comparison alternative={outcome.alternative} t={t} />
        </>
      )}

      {outcome.path === 'POS' && (
        <section class="card" data-testid="reasons">
          <h2>{t('reason.title')}</h2>
          <ul class="reasons">
            {outcome.reasons.map((reason) => <li key={reason}>{t(`reason.${reason}`)}</li>)}
          </ul>
          {outcome.reasons.length === 1 && outcome.reasons[0] === 'sro' && <p class="quiet">{t('note.sroMoje')}</p>}
        </section>
      )}

      {answers.tax.legalForm === 'osvc' && answers.tax.vat === 'nonpayer' && answers.tax.regime === 'other' && (
        <p class="trust" data-testid="regime-note">{t('note.regime')}</p>
      )}

      <Checklist ids={result.checklist} t={t} />

      <p class="disclaimer" data-testid="result-disclaimer">{t('disclaimer')}</p>

      <section class="card">
        <h2>{t('share.title')}</h2>
        <pre data-testid="summary">{summary}</pre>
        <button type="button" class="secondary" data-testid="copy" onClick={copy}>
          {copied === 'ok' ? t('share.copied') : t('share.copy')}
        </button>
        {'share' in navigator && (
          <button type="button" class="secondary" onClick={share}>{t('share.native')}</button>
        )}
        {copied === 'failed' && <p class="quiet" role="status">{t('share.failed')}</p>}
      </section>

      <section class="card book">
        <h2>{t('book.title')}</h2>
        <p>{t('book.body')}</p>
        <p class="fee">{setupFee === null ? t('book.feeAsk') : t('book.fee', { n: setupFee.toLocaleString('cs-CZ') })}</p>
        <a class="primary" data-testid="whatsapp" target="_blank" rel="noopener noreferrer" href={whatsappLink(config.whatsappPhone, summary)}>
          {t('book.whatsapp')}
        </a>
        {zalo ? (
          <a class="primary" data-testid="zalo" target="_blank" rel="noopener noreferrer" href={zalo} onClick={() => void copy()}>
            {t('book.zalo')}
          </a>
        ) : (
          <button type="button" class="primary" data-testid="zalo" disabled>{t('book.zalo')}</button>
        )}
        {phone ? (
          <a class="secondary" data-testid="call" href={`tel:+${phone}`}>{t('book.call')}</a>
        ) : (
          <button type="button" class="secondary" data-testid="call" disabled>{t('book.call')}</button>
        )}
        <p class="quiet">{t('book.zaloHint')}</p>
        <p class="quiet">{t('trust')}</p>
        {(!zalo || !whatsappReady || !phone) && <p class="config-missing">⚠ {t('book.missing')}</p>}
      </section>

      <section class="bonus">
        <h2>{t('bonus.title')}</h2>
        <p>{t('bonus.body')}</p>
      </section>

      <button type="button" class="back" data-testid="restart" onClick={onRestart}>↺ {t('nav.restart')}</button>
    </article>
  );
}
