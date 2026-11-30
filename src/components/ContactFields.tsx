import React from 'react';
import type { ContactChecks, ContactField } from '../hooks/useContactChecks';

interface ContactFieldsProps {
  phone: string;
  email: string;
  onPhoneChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  checks: ContactChecks;
  /** Tailwind classes for the two inputs (each form keeps its own look) */
  inputClassName: string;
}

/** Phone + email inputs with inline, friendly validation hints underneath. */
export const ContactFields: React.FC<ContactFieldsProps> = ({
  phone,
  email,
  onPhoneChange,
  onEmailChange,
  checks,
  inputClassName,
}) => {
  const hint = (field: ContactField, onUse: (v: string) => void) => {
    const msg = checks.messages[field];
    if (!msg) return null;
    return (
      <p
        id={`contact-hint-${field}`}
        role="status"
        className={`mt-1.5 px-1 text-[12px] leading-snug ${
          msg.level === 'error' ? 'text-red-300' : 'text-amber-300'
        }`}
      >
        {msg.text}
        {msg.suggestion && (
          <>
            {' '}
            <button
              type="button"
              onClick={() => {
                onUse(msg.suggestion!);
                checks.clear(field);
              }}
              className="underline underline-offset-2 text-[#f8fafc] hover:text-[#38bdf8]"
            >
              Use {msg.suggestion}
            </button>
          </>
        )}
      </p>
    );
  };

  const border = (field: ContactField) =>
    checks.messages[field]?.level === 'error'
      ? ' !border-red-400/70'
      : checks.messages[field]?.level === 'warn'
        ? ' !border-amber-300/60'
        : '';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      <div>
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="Phone / WhatsApp (e.g. +60 12 345 6789)"
          value={phone}
          onChange={(e) => {
            onPhoneChange(e.target.value);
            checks.clear('phone');
          }}
          onBlur={() => {
            const cleaned = checks.onBlur('phone', phone);
            if (cleaned !== null) onPhoneChange(cleaned);
          }}
          aria-invalid={checks.messages.phone?.level === 'error' || undefined}
          aria-describedby={checks.messages.phone ? 'contact-hint-phone' : undefined}
          className={`${inputClassName}${border('phone')}`}
        />
        {hint('phone', onPhoneChange)}
      </div>
      <div>
        <input
          type="text"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Email Address"
          value={email}
          onChange={(e) => {
            onEmailChange(e.target.value);
            checks.clear('email');
          }}
          onBlur={() => {
            const cleaned = checks.onBlur('email', email);
            if (cleaned !== null) onEmailChange(cleaned);
          }}
          aria-invalid={checks.messages.email?.level === 'error' || undefined}
          aria-describedby={checks.messages.email ? 'contact-hint-email' : undefined}
          className={`${inputClassName}${border('email')}`}
        />
        {hint('email', onEmailChange)}
      </div>
    </div>
  );
};