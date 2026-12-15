import { Fragment, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { format, isSameDay } from 'date-fns';
import type { Turn } from '../types';

interface ConversationReaderProps {
  turns: Turn[];
  authors: string[];
}

const PAGE = 200;
const AUTHOR_COLORS = ['var(--green-dark)', 'var(--red)', 'var(--blue)', 'var(--peach)', 'var(--sage)'];

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Wrap each occurrence of a search term in <mark>. */
function Highlighted({ text, terms }: { text: string; terms: string[] }) {
  if (terms.length === 0) return <>{text}</>;
  const re = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi');
  const lower = new Set(terms.map((t) => t.toLowerCase()));
  return (
    <>
      {text.split(re).map((part, i) =>
        lower.has(part.toLowerCase()) ? (
          <mark key={i} style={{ background: 'var(--peach-light)', color: 'inherit', borderRadius: 3, padding: '0 2px' }}>
            {part}
          </mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

const labelStyle = { display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.78rem', opacity: 0.75 } as const;

/**
 * A plain conversation reader: scroll the whole chat in order, or narrow it
 * with keyword search, an author filter and a date range, much like searching
 * a Discord channel. Search is a literal, case-insensitive match (every word
 * must appear), so it's instant and needs no model download.
 */
export function ConversationReader({ turns, authors }: ConversationReaderProps) {
  const bounds = useMemo(() => {
    if (turns.length === 0) return null;
    return { min: format(turns[0].timestamp, 'yyyy-MM-dd'), max: format(turns[turns.length - 1].timestamp, 'yyyy-MM-dd') };
  }, [turns]);

  const [query, setQuery] = useState('');
  const [author, setAuthor] = useState('');
  const [start, setStart] = useState(bounds?.min ?? '');
  const [end, setEnd] = useState(bounds?.max ?? '');
  const [newestFirst, setNewestFirst] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [focusTurn, setFocusTurn] = useState<number | null>(null);
  const focusRef = useRef<HTMLDivElement | null>(null);

  const deferredQuery = useDeferredValue(query);
  const terms = useMemo(() => deferredQuery.trim().split(/\s+/).filter(Boolean), [deferredQuery]);
  const searching = terms.length > 0;

  const authorColor = useMemo(() => new Map(authors.map((a, i) => [a, AUTHOR_COLORS[i % AUTHOR_COLORS.length]])), [authors]);

  const matches = useMemo(() => {
    const lo = start ? new Date(`${start}T00:00:00`).getTime() : -Infinity;
    const hi = end ? new Date(`${end}T23:59:59.999`).getTime() : Infinity;
    const lowered = terms.map((t) => t.toLowerCase());
    const out = turns.filter((t) => {
      const ts = t.timestamp.getTime();
      if (ts < lo || ts > hi) return false;
      if (author && t.author !== author) return false;
      if (lowered.length === 0) return true;
      const text = t.content.toLowerCase();
      return lowered.every((w) => text.includes(w));
    });
    return newestFirst ? out.slice().reverse() : out;
  }, [turns, terms, author, start, end, newestFirst]);

  // Any change to the filters starts again from the top of the list.
  useEffect(() => {
    setLimit(PAGE);
  }, [terms, author, start, end, newestFirst]);

  const visible = matches.slice(0, limit);

  // After "Jump to", bring the target message into view.
  useEffect(() => {
    if (focusTurn != null) focusRef.current?.scrollIntoView({ block: 'center' });
  }, [focusTurn, matches]);

  function jumpTo(turn: Turn) {
    const day = format(turn.timestamp, 'yyyy-MM-dd');
    setQuery('');
    setAuthor('');
    setStart(day);
    setEnd(day);
    setNewestFirst(false);
    setFocusTurn(turn.turnIndex);
  }

  function clearFilters() {
    setQuery('');
    setAuthor('');
    setStart(bounds?.min ?? '');
    setEnd(bounds?.max ?? '');
    setFocusTurn(null);
  }

  const filtered = searching || author !== '' || start !== bounds?.min || end !== bounds?.max;

  return (
    <div>
      <h2>Conversation</h2>
      <p style={{ marginBottom: '1.25rem' }}>
        Read the whole chat in order, or search it by keyword and narrow it by date or sender. Everything stays in your browser.
      </p>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search messages (every word must match)"
          aria-label="Search messages"
          style={{ width: '100%' }}
        />

        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label style={labelStyle}>
            From
            <input type="date" value={start} min={bounds?.min} max={end || bounds?.max} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label style={labelStyle}>
            To
            <input type="date" value={end} min={start || bounds?.min} max={bounds?.max} onChange={(e) => setEnd(e.target.value)} />
          </label>
          <label style={labelStyle}>
            Sent by
            <select value={author} onChange={(e) => setAuthor(e.target.value)}>
              <option value="">Everyone</option>
              {authors.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn-ghost" onClick={() => setNewestFirst((v) => !v)}>
            {newestFirst ? 'Newest first' : 'Oldest first'}
          </button>
          {filtered && (
            <button className="btn btn-ghost" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>

        <div style={{ fontSize: '0.8rem', opacity: 0.65 }}>
          {matches.length.toLocaleString()} {searching ? (matches.length === 1 ? 'result' : 'results') : matches.length === 1 ? 'message' : 'messages'}
        </div>

        {matches.length === 0 ? (
          <div style={{ fontSize: '0.9rem', opacity: 0.7, padding: '1rem 0' }}>Nothing matches those filters.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', background: 'var(--cream)', borderRadius: 10, padding: '0.5rem 0.25rem' }}>
            {visible.map((t, i) => {
              const prev = visible[i - 1];
              const newDay = !prev || !isSameDay(prev.timestamp, t.timestamp);
              const focused = t.turnIndex === focusTurn;
              return (
                <Fragment key={t.turnIndex}>
                  {newDay && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        margin: '0.9rem 0.75rem 0.4rem',
                        fontSize: '0.74rem',
                        fontWeight: 500,
                        opacity: 0.6,
                      }}
                    >
                      <span style={{ flex: 1, height: 1, background: 'var(--sage-light)' }} />
                      {format(t.timestamp, 'EEEE, MMMM d, yyyy')}
                      <span style={{ flex: 1, height: 1, background: 'var(--sage-light)' }} />
                    </div>
                  )}
                  <div
                    ref={focused ? focusRef : undefined}
                    className="reader-msg"
                    style={{
                      display: 'flex',
                      gap: '0.75rem',
                      padding: '0.35rem 0.75rem',
                      borderRadius: 8,
                      background: focused ? 'var(--peach-light)' : undefined,
                    }}
                  >
                    <span style={{ flex: 'none', width: '3.6rem', fontSize: '0.7rem', opacity: 0.55, fontFamily: 'var(--font-mono)', paddingTop: '0.2rem' }}>
                      {format(t.timestamp, 'h:mm a')}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ fontWeight: 600, fontSize: '0.86rem', color: authorColor.get(t.author) ?? 'var(--green-dark)' }}>{t.author}</span>
                      <div style={{ fontSize: '0.9rem', lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        <Highlighted text={t.content} terms={terms} />
                      </div>
                    </div>
                    {filtered && (
                      <button className="btn btn-ghost" style={{ flex: 'none', alignSelf: 'center', padding: '0.2rem 0.6rem', fontSize: '0.72rem' }} onClick={() => jumpTo(t)}>
                        Jump to
                      </button>
                    )}
                  </div>
                </Fragment>
              );
            })}
          </div>
        )}

        {matches.length > visible.length && (
          <button className="btn btn-ghost" onClick={() => setLimit((l) => l + PAGE)}>
            Show {Math.min(PAGE, matches.length - visible.length).toLocaleString()} more ({(matches.length - visible.length).toLocaleString()} left)
          </button>
        )}
      </div>
    </div>
  );
}
