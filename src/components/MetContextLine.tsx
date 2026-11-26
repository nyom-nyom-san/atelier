import React from 'react';
import { CalendarClock } from 'lucide-react';
import { FounderProfile } from '../types';
import { getMetContext } from '../utils/metContext';

/**
 * Master switch for the "Met 3 days ago" line on the card page.
 * Set to false to hide it everywhere without touching anything else.
 */
export const SHOW_MET_CONTEXT_LINE = true;

interface MetContextLineProps {
  founder: FounderProfile;
}

/**
 * A slim memory cue shown between a card's About block and its Category block,
 * e.g. "Met 3 days ago · SF Tech Week" with the exact date on the right.
 * Built only from data the app already stores, so it works even when nobody types anything.
 */
export const MetContextLine: React.FC<MetContextLineProps> = ({ founder }) => {
  if (!SHOW_MET_CONTEXT_LINE) return null;

  const context = getMetContext(founder);
  if (!context) return null;

  return (
    <div
      title={context.fullDate}
      className="px-5 py-3.5 rounded-2xl bg-[#090a0f] border border-[rgba(248,250,252,0.16)] flex items-center gap-3"
    >
      <CalendarClock className="w-4 h-4 text-[#38bdf8] shrink-0" strokeWidth={1.5} aria-hidden="true" />
      <p className="min-w-0 flex-1 truncate text-[13px] text-[#e2e8f0]">
        <time dateTime={context.iso}>{context.phrase}</time>
        {context.event && <span className="text-[#9aa0b0]"> &middot; {context.event}</span>}
      </p>
      {context.dateLabel && (
        <span className="shrink-0 text-[11px] font-mono-code text-[#8b91a1]">{context.dateLabel}</span>
      )}
    </div>
  );
};
