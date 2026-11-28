import { useRef, useState } from 'react';
import type { ParsedFile } from '../types';
import { openChatDb, readChat, toExporterTxt, type ChatDbHandle } from '../lib/chatDb';

interface ChatDbImporterProps {
  onReady: (files: ParsedFile[]) => void;
}

const COPY_COMMAND = 'cp ~/Library/Messages/chat.db ~/Desktop/chat.db';

export function ChatDbImporter({ onReady }: ChatDbImporterProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [handle, setHandle] = useState<ChatDbHandle | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [filter, setFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  async function loadFile(file: File) {
    setBusy(true);
    setError(null);
    try {
      handle?.db.close();
      const next = await openChatDb(file);
      setHandle(next);
      setSelected(new Set());
    } catch (e) {
      setHandle(null);
      setError(e instanceof Error ? e.message : 'Could not read this file.');
    } finally {
      setBusy(false);
    }
  }

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function collect(): ParsedFile[] {
    if (!handle) return [];
    const start = startDate ? new Date(`${startDate}T00:00:00`) : null;
    const end = endDate ? new Date(`${endDate}T00:00:00`) : null;
    return handle.chats.filter((c) => selected.has(c.id)).map((c) => readChat(handle, c, start, end));
  }

  function download() {
    const files = collect().filter((f) => f.messages.length > 0);
    if (files.length === 0) {
      setError('No messages in the selected chats and date range.');
      return;
    }
    files.forEach((f, i) => {
      window.setTimeout(() => {
        const blob = new Blob([toExporterTxt(f.messages)], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${f.fileName.replace(/\.chat\.db$/, '').replace(/[^\w.+@-]+/g, '_')}.txt`;
        a.click();
        URL.revokeObjectURL(url);
      }, i * 300);
    });
  }

  function openInDashboard() {
    const files = collect().filter((f) => f.messages.length > 0);
    if (files.length === 0) {
      setError('No messages in the selected chats and date range.');
      return;
    }
    onReady(files);
  }

  const visible = handle ? handle.chats.filter((c) => c.label.toLowerCase().includes(filter.toLowerCase())) : [];

  return (
    <section style={{ maxWidth: 760, margin: '0 auto', padding: '0 2rem 2rem', textAlign: 'center' }}>
      <button className="btn btn-ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {open ? 'Hide the chat.db reader' : 'Have a Mac? Read chat.db here instead'}
      </button>

      {open && (
        <div className="card" style={{ marginTop: '1rem', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3 style={{ fontSize: '1.05rem' }}>Read your Messages database in this tab</h3>
          <p>
            You have two options for iMessage: upload a txt export above, or skip the export tool and load the Messages database directly.
            Everything below runs in your browser, and nothing is uploaded.
          </p>
          <ol style={{ paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <li>
              Open Terminal (it needs Full Disk Access in System Settings under Privacy &amp; Security) and copy the database:
              <pre style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', background: 'var(--cream)', borderRadius: 8, padding: '0.6rem 0.8rem', margin: '0.4rem 0', overflowX: 'auto' }}>
                {COPY_COMMAND}
              </pre>
            </li>
            <li>Drop the copied file below, or choose it from your Desktop.</li>
            <li>Pick the chats you want, then download a txt or open them straight in the dashboard.</li>
          </ol>

          <div>
            <button className="btn" onClick={() => inputRef.current?.click()} disabled={busy}>
              {busy ? 'Reading database…' : handle ? 'Choose a different file' : 'Choose chat.db'}
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".db,.sqlite,.sqlite3"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) loadFile(f);
                e.target.value = '';
              }}
            />
          </div>

          {error && <div style={{ color: 'var(--red)', fontSize: '0.88rem' }}>{error}</div>}

          {handle && (
            <>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <input type="text" placeholder="Filter chats" aria-label="Filter chats" value={filter} onChange={(e) => setFilter(e.target.value)} />
                <label style={{ fontSize: '0.85rem' }}>
                  From <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                </label>
                <label style={{ fontSize: '0.85rem' }}>
                  To <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                </label>
              </div>

              <div style={{ maxHeight: 280, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                {visible.map((c) => (
                  <label key={c.id} style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', padding: '0.35rem 0.5rem', borderRadius: 8, background: selected.has(c.id) ? 'var(--peach-light)' : 'transparent', cursor: 'pointer' }}>
                    <input type="checkbox" checked={selected.has(c.id)} onChange={() => toggle(c.id)} />
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.label}</span>
                    <span style={{ fontSize: '0.8rem', opacity: 0.7, whiteSpace: 'nowrap' }}>
                      {c.count.toLocaleString()} messages, {c.first.toLocaleDateString()} to {c.last.toLocaleDateString()}
                    </span>
                  </label>
                ))}
                {visible.length === 0 && <div style={{ fontSize: '0.88rem', opacity: 0.7 }}>No chats match.</div>}
              </div>

              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                <button className="btn" disabled={selected.size === 0} onClick={openInDashboard}>
                  Open in dashboard
                </button>
                <button className="btn btn-ghost" disabled={selected.size === 0} onClick={download}>
                  Download txt
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
