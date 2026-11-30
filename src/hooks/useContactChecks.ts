import { useMemo, useRef, useState, useCallback } from 'react';
import { checkEmail, checkPhone, guessDefaultCountry } from '../utils/contactValidation';
import type { CheckResult } from '../utils/contactValidation';

export type ContactField = 'phone' | 'email';

export interface FieldMessage {
  level: 'warn' | 'error';
  text: string;
  /** Offered fix the user can tap (e.g. jane@gmail.com) */
  suggestion?: string;
}

/**
 * How many DIFFERENT questionable values (a "warn") a field may receive before the form stops
 * letting them through. Until then a warned value can be kept by submitting it again.
 */
export const MAX_SOFT_WARNINGS = 2;

const LABEL: Record<ContactField, string> = { phone: 'phone number', email: 'email address' };

export function useContactChecks() {
  const country = useMemo(() => guessDefaultCountry(), []);
  const [messages, setMessages] = useState<Partial<Record<ContactField, FieldMessage>>>({});
  const strikes = useRef<Record<ContactField, number>>({ phone: 0, email: 0 });
  const lastWarned = useRef<Partial<Record<ContactField, string>>>({});

  const run = useCallback(
    (field: ContactField, raw: string): CheckResult =>
      field === 'phone' ? checkPhone(raw, country) : checkEmail(raw),
    [country]
  );

  const setMessage = (field: ContactField, message?: FieldMessage) =>
    setMessages((prev) => {
      if (!message && !prev[field]) return prev;
      return { ...prev, [field]: message };
    });

  /** Typing again clears that field's message (strike counts are kept). */
  const clear = useCallback((field: ContactField) => setMessage(field, undefined), []);

  /**
   * On leaving a field: reformat a good value and show an early, friendly hint.
   * Returns the cleaned value to put back in the field, or null to leave it as typed.
   */
  const onBlur = useCallback(
    (field: ContactField, raw: string): string | null => {
      const r = run(field, raw);
      if (r.level === 'ok') {
        setMessage(field, undefined);
        return r.value !== raw.trim() ? r.value : null;
      }
      setMessage(field, { level: r.level, text: r.message || '', suggestion: r.suggestion });
      return null;
    },
    [run]
  );

  /** Decide one field at submit time. */
  const decide = (field: ContactField, raw: string): { ok: boolean; value: string } => {
    const r = run(field, raw);
    if (r.level === 'ok') {
      setMessage(field, undefined);
      return { ok: true, value: r.value };
    }
    if (r.level === 'error') {
      setMessage(field, { level: 'error', text: r.message || '', suggestion: r.suggestion });
      return { ok: false, value: r.value };
    }

    // warn: allow keeping it by submitting the same value again, a limited number of times
    const key = raw.trim().toLowerCase();
    if (lastWarned.current[field] === key && strikes.current[field] <= MAX_SOFT_WARNINGS) {
      setMessage(field, undefined);
      return { ok: true, value: r.value };
    }
    if (lastWarned.current[field] !== key) {
      strikes.current[field] += 1;
      lastWarned.current[field] = key;
    }
    if (strikes.current[field] > MAX_SOFT_WARNINGS) {
      setMessage(field, {
        level: 'error',
        text: `Please enter a real ${LABEL[field]} to continue, or leave it empty.`,
        suggestion: r.suggestion,
      });
      return { ok: false, value: r.value };
    }
    setMessage(field, {
      level: 'warn',
      text: `${r.message || 'This looks unusual.'} Save again to keep it as is.`,
      suggestion: r.suggestion,
    });
    return { ok: false, value: r.value };
  };

  /** Check both fields. ok=false means: show the hints and do not save yet. */
  const validateOnSubmit = (phone: string, email: string) => {
    const p = decide('phone', phone);
    const e = decide('email', email);
    return { ok: p.ok && e.ok, phone: p.value, email: e.value };
  };

  return { messages, clear, onBlur, validateOnSubmit };
}

export type ContactChecks = ReturnType<typeof useContactChecks>;
