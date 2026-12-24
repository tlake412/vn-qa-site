import type { Lang } from '../i18n';
import { translate } from '../i18n';
import type { Answers, Result } from './eetRules';

/** Built only from the tap answers, so it cannot contain personal secrets. */
export function buildSummary(answers: Answers, result: Result, lang: Lang, url: string): string {
  const t = (key: Parameters<typeof translate>[1]) => translate(lang, key);
  const { tax } = answers;
  return [
    `📋 ${t('sum.header')}`,
    `• ${t('sum.business')}: ${t(`o.business.${answers.business}`)}`,
    `• ${t('sum.legal')}: ${t(`o.legalForm.${tax.legalForm}`)}, ${t(`o.vat.${tax.vat}`)}`,
    `• ${t('sum.path')}: ${t(`badge.${result.outcome.path}`)}`,
    `• ${t('sum.login')}: ${t(`o.access.${answers.access}`)}`,
    `⏰ ${t('sum.deadlines')}`,
    `👉 ${t('sum.check')}: ${url}`,
    `(${t('sum.ref')})`,
  ].join('\n');
}
