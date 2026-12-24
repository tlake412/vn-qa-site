import { describe, expect, it } from 'vitest';
import {
  answer, evaluate, OPTIONS, toAnswers, visibleQuestions,
  type Answers, type Draft, type TaxProfile,
} from '../src/domain/eetRules';
import { daysUntil } from '../src/domain/dates';
import { phoneDigits, whatsappLink, zaloLink } from '../src/domain/links';
import { buildSummary } from '../src/domain/summary';
import { translate } from '../src/i18n';

const taxProfiles: TaxProfile[] = [
  ...OPTIONS.vat.map((vat) => ({ legalForm: 'sro' as const, vat })),
  { legalForm: 'osvc', vat: 'payer' },
  ...OPTIONS.regime.map((regime) => ({ legalForm: 'osvc' as const, vat: 'nonpayer' as const, regime })),
];

const all: Answers[] = taxProfiles.flatMap((tax) =>
  OPTIONS.size.flatMap((size) =>
    OPTIONS.access.flatMap((access) =>
      OPTIONS.business.map((business) => ({ tax, size, access, business })))));

const eligible: TaxProfile = { legalForm: 'osvc', vat: 'nonpayer', regime: 'pausal1' };
const base: Answers = { tax: eligible, size: 'small', access: 'ready', business: 'nail' };

describe('decision tree over every possible answer set', () => {
  it('covers 5 tax profiles x 2 x 2 x 4', () => expect(all).toHaveLength(80));

  it('never gives an s.r.o. EET OFF', () => {
    for (const a of all.filter((a) => a.tax.legalForm === 'sro')) {
      expect(evaluate(a).outcome.path).toBe('POS');
    }
  });

  it('never gives a VAT payer EET OFF or MOJE eet', () => {
    for (const a of all.filter((a) => a.tax.vat === 'payer')) {
      expect(evaluate(a).outcome.path).toBe('POS');
    }
  });

  it('gives EET OFF exactly to non-VAT OSVČ in paušál band I', () => {
    for (const a of all) {
      const isEligible = a.tax.legalForm === 'osvc' && a.tax.vat === 'nonpayer' && a.tax.regime === 'pausal1';
      expect(evaluate(a).outcome.path === 'EET_OFF').toBe(isEligible);
    }
  });

  it('compares EET OFF with MOJE eet for a small shop, with a POS for a large one', () => {
    expect(evaluate(base).outcome).toEqual({ path: 'EET_OFF', alternative: 'MOJE_EET' });
    expect(evaluate({ ...base, size: 'large' }).outcome).toEqual({ path: 'EET_OFF', alternative: 'POS' });
  });

  it('gives MOJE eet to a small non-VAT OSVČ outside band I', () => {
    const tax: TaxProfile = { legalForm: 'osvc', vat: 'nonpayer', regime: 'other' };
    expect(evaluate({ ...base, tax }).outcome).toEqual({ path: 'MOJE_EET' });
    expect(evaluate({ ...base, tax, size: 'large' }).outcome).toEqual({ path: 'POS', reasons: ['large'] });
  });

  it('lists every reason for a POS', () => {
    const tax: TaxProfile = { legalForm: 'sro', vat: 'payer' };
    expect(evaluate({ ...base, tax, size: 'large' }).outcome).toEqual({ path: 'POS', reasons: ['vat', 'sro', 'large'] });
  });

  it('warns about DIS+ lag only when access is not ready, on every path', () => {
    for (const a of all) {
      const result = evaluate(a);
      expect(result.loginWarning).toBe(a.access === 'notReady');
      expect(result.checklist.includes('getAccess')).toBe(a.access === 'notReady');
    }
  });

  it('matches the checklist to the path', () => {
    for (const a of all) {
      const { outcome, checklist } = evaluate(a);
      expect(checklist.includes('fileOff')).toBe(outcome.path === 'EET_OFF');
      expect(checklist.includes('mojeActivate')).toBe(outcome.path === 'MOJE_EET');
      expect(checklist.includes('posChoose')).toBe(outcome.path === 'POS');
      expect(checklist.includes('posVat')).toBe(a.tax.vat === 'payer');
      expect(new Set(checklist).size).toBe(checklist.length);
    }
  });
});

describe('question flow', () => {
  const nonVat: Draft = { legalForm: 'osvc', vat: 'nonpayer' };

  it('asks the regime only for a non-VAT OSVČ', () => {
    expect(visibleQuestions(nonVat)).toHaveLength(6);
    expect(visibleQuestions({ legalForm: 'osvc', vat: 'payer' })).toHaveLength(5);
    expect(visibleQuestions({ legalForm: 'sro', vat: 'nonpayer' })).toHaveLength(5);
    expect(visibleQuestions({})).toHaveLength(5);
  });

  it('drops a stale regime when an earlier answer changes', () => {
    const withRegime = answer(nonVat, 'regime', 'pausal1');
    expect(answer(withRegime, 'legalForm', 'sro')).not.toHaveProperty('regime');
    expect(answer(withRegime, 'size', 'small').regime).toBe('pausal1');
  });

  it('returns null until complete', () => {
    const rest: Draft = { size: 'small', access: 'ready', business: 'other' };
    expect(toAnswers({})).toBeNull();
    expect(toAnswers({ legalForm: 'osvc' })).toBeNull();
    expect(toAnswers({ ...nonVat, ...rest })).toBeNull();
    expect(toAnswers({ ...nonVat, regime: 'other' })).toBeNull();
    expect(toAnswers({ legalForm: 'sro', vat: 'payer', ...rest })?.tax).toEqual({ legalForm: 'sro', vat: 'payer' });
    expect(toAnswers({ legalForm: 'osvc', vat: 'payer', ...rest })?.tax).toEqual({ legalForm: 'osvc', vat: 'payer' });
    expect(toAnswers({ ...nonVat, regime: 'other', ...rest })?.tax).toEqual({ ...nonVat, regime: 'other' });
  });
});

describe('dates, links and summary', () => {
  it('counts calendar days in Prague', () => {
    expect(daysUntil('2027-01-01', new Date('2026-12-21T12:00:00+01:00'))).toBe(11);
    expect(daysUntil('2027-01-11', new Date('2027-01-11T23:30:00+01:00'))).toBe(0);
    expect(daysUntil('2027-01-11', new Date('2027-01-12T00:30:00+01:00'))).toBe(-1);
  });

  it('refuses placeholder contacts', () => {
    expect(phoneDigits('PASTE_WHATSAPP_NUMBER_HERE')).toBeNull();
    expect(phoneDigits('+420 123 456 789')).toBe('420123456789');
    expect(zaloLink('https://zalo.me/PASTE_ZALO_PHONE_HERE')).toBeNull();
    expect(zaloLink('https://zalo.me/420123456789')).toBe('https://zalo.me/420123456789');
    expect(whatsappLink('PASTE', 'a b')).toBe('https://wa.me/?text=a%20b');
    expect(whatsappLink('+420123456789', 'x')).toBe('https://wa.me/420123456789?text=x');
  });

  it('summarises answers in both languages', () => {
    for (const lang of ['vi', 'cs'] as const) {
      const text = buildSummary(base, evaluate(base), lang, 'https://example.test');
      expect(text).toContain(translate(lang, 'badge.EET_OFF'));
      expect(text).toContain(translate(lang, 'o.business.nail'));
      expect(text).toContain('11.\u00a01.\u00a02027');
      expect(text).toContain('https://example.test');
    }
  });
});
