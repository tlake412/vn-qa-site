/**
 * EET 2.0 (zákon č. 180/2026 Sb.) decision engine. Pure and deterministic: no DOM, no clock, no config.
 * Checked on 2026-12-21 against eet.gov.cz and app.fs.gov.cz. The 2027 band-I advance was
 * confirmed by the site owner with Finanční správa on 2026-12-03.
 */
export const LEGAL = {
  eetStart: '2027-01-01',
  eetOffDeadline: '2027-01-11',
  eetOffIncomeLimitCzk: 1_000_000,
  band1AdvanceCzk: 9_661,
  eetOffSurchargeCzk: 1_400,
  mojeEetLimits: { units: 2, workers: 4, items: 42 },
} as const;

export const OPTIONS = {
  legalForm: ['osvc', 'sro'],
  vat: ['nonpayer', 'payer'],
  regime: ['pausal1', 'other'],
  size: ['small', 'large'],
  access: ['ready', 'notReady'],
  business: ['grocery', 'nail', 'restaurant', 'other'],
} as const;

export type QuestionId = keyof typeof OPTIONS;
export type Choice<Q extends QuestionId> = (typeof OPTIONS)[Q][number];
export type Draft = { readonly [Q in QuestionId]?: Choice<Q> };

export type VatStatus = Choice<'vat'>;
export type Regime = Choice<'regime'>;
export type ShopSize = Choice<'size'>;
export type Access = Choice<'access'>;
export type BusinessType = Choice<'business'>;

/** Only a non-VAT OSVČ has a tax-regime answer. */
export type TaxProfile =
  | { readonly legalForm: 'sro'; readonly vat: VatStatus }
  | { readonly legalForm: 'osvc'; readonly vat: 'payer' }
  | { readonly legalForm: 'osvc'; readonly vat: 'nonpayer'; readonly regime: Regime };

export interface Answers {
  readonly tax: TaxProfile;
  readonly size: ShopSize;
  readonly access: Access;
  readonly business: BusinessType;
}

export type PosReason = 'vat' | 'sro' | 'large';

export type Outcome =
  /** Optional opt-out. `alternative` is what the owner would use if they do not opt out. */
  | { readonly path: 'EET_OFF'; readonly alternative: 'MOJE_EET' | 'POS' }
  | { readonly path: 'MOJE_EET' }
  | { readonly path: 'POS'; readonly reasons: readonly [PosReason, ...PosReason[]] };

export type ChecklistId =
  | 'checkLogin' | 'getAccess'
  | 'confirmIncome' | 'compare' | 'fileOff' | 'keepProof'
  | 'mojeActivate' | 'mojeCatalogue' | 'mojeStaff'
  | 'posChoose' | 'posCertificate' | 'posCatalogue' | 'posVat' | 'posStaff'
  | 'testSale' | 'goLive';

export interface Result {
  readonly outcome: Outcome;
  readonly loginWarning: boolean;
  readonly checklist: readonly ChecklistId[];
}

export function visibleQuestions(draft: Draft): readonly QuestionId[] {
  const asksRegime = draft.legalForm === 'osvc' && draft.vat === 'nonpayer';
  return asksRegime
    ? ['legalForm', 'vat', 'regime', 'size', 'access', 'business']
    : ['legalForm', 'vat', 'size', 'access', 'business'];
}

/** Records an answer and drops any answer that is no longer asked. */
export function answer<Q extends QuestionId>(draft: Draft, question: Q, choice: Choice<Q>): Draft {
  const next: Draft = { ...draft, [question]: choice };
  if (visibleQuestions(next).includes('regime')) return next;
  const { regime: _dropped, ...rest } = next;
  return rest;
}

function toTaxProfile({ legalForm, vat, regime }: Draft): TaxProfile | null {
  if (!legalForm || !vat) return null;
  if (legalForm === 'sro') return { legalForm, vat };
  if (vat === 'payer') return { legalForm, vat };
  return regime ? { legalForm, vat, regime } : null;
}

export function toAnswers(draft: Draft): Answers | null {
  const tax = toTaxProfile(draft);
  const { size, access, business } = draft;
  if (!tax || !size || !access || !business) return null;
  return { tax, size, access, business };
}

function decideOutcome({ tax, size }: Answers): Outcome {
  if (tax.legalForm === 'osvc' && tax.vat === 'nonpayer' && tax.regime === 'pausal1') {
    return { path: 'EET_OFF', alternative: size === 'small' ? 'MOJE_EET' : 'POS' };
  }
  const reasons: PosReason[] = [];
  if (tax.vat === 'payer') reasons.push('vat');
  if (tax.legalForm === 'sro') reasons.push('sro');
  if (size === 'large') reasons.push('large');
  const [first, ...rest] = reasons;
  return first ? { path: 'POS', reasons: [first, ...rest] } : { path: 'MOJE_EET' };
}

function buildChecklist(outcome: Outcome, { tax, access }: Answers): ChecklistId[] {
  const login: ChecklistId[] = access === 'ready' ? ['checkLogin'] : ['getAccess', 'checkLogin'];
  switch (outcome.path) {
    case 'EET_OFF':
      return [...login, 'confirmIncome', 'compare', 'fileOff', 'keepProof'];
    case 'MOJE_EET':
      return [...login, 'mojeActivate', 'mojeCatalogue', 'mojeStaff', 'testSale', 'goLive'];
    case 'POS': {
      const vat: ChecklistId[] = tax.vat === 'payer' ? ['posVat'] : [];
      return [...login, 'posChoose', 'posCertificate', 'posCatalogue', ...vat, 'posStaff', 'testSale', 'goLive'];
    }
  }
}

export function evaluate(answers: Answers): Result {
  const outcome = decideOutcome(answers);
  return {
    outcome,
    loginWarning: answers.access === 'notReady',
    checklist: buildChecklist(outcome, answers),
  };
}
