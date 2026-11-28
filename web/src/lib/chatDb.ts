import initSqlJs, { type Database } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import type { Message, ParsedFile } from '../types';

export interface ChatSummary {
  id: number;
  label: string;
  count: number;
  first: Date;
  last: Date;
}

export interface ChatDbHandle {
  db: Database;
  chats: ChatSummary[];
}

// Apple stores message dates as nanoseconds (modern macOS) or seconds (old
// databases) since 2001-01-01 UTC.
const APPLE_EPOCH_MS = 978307200000;

function appleDateToDate(raw: number): Date {
  const ms = raw > 1e12 ? raw / 1e6 : raw * 1000;
  return new Date(ms + APPLE_EPOCH_MS);
}

/**
 * Newer macOS versions often leave message.text empty and keep the body in
 * message.attributedBody, an NSAttributedString typedstream. The plain string
 * follows the "NSString" class marker, five header bytes, then a length.
 */
function decodeAttributedBody(blob: Uint8Array | null): string {
  if (!blob) return '';
  const marker = new TextEncoder().encode('NSString');
  let at = -1;
  for (let i = 0; i <= blob.length - marker.length; i++) {
    let hit = true;
    for (let j = 0; j < marker.length; j++) {
      if (blob[i + j] !== marker[j]) {
        hit = false;
        break;
      }
    }
    if (hit) {
      at = i + marker.length;
      break;
    }
  }
  if (at < 0) return '';
  let pos = at + 5;
  if (pos >= blob.length) return '';
  let length: number;
  if (blob[pos] === 0x81) {
    length = blob[pos + 1] | (blob[pos + 2] << 8);
    pos += 3;
  } else if (blob[pos] === 0x82) {
    length = (blob[pos + 1] | (blob[pos + 2] << 8) | (blob[pos + 3] << 16) | (blob[pos + 4] << 24)) >>> 0;
    pos += 5;
  } else {
    length = blob[pos];
    pos += 1;
  }
  return new TextDecoder('utf-8').decode(blob.slice(pos, pos + length));
}

export async function openChatDb(file: File): Promise<ChatDbHandle> {
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const db = new SQL.Database(bytes);

  let rows;
  try {
    rows = db.exec(`
      SELECT c.ROWID, COALESCE(NULLIF(c.display_name, ''), c.chat_identifier), COUNT(*), MIN(m.date), MAX(m.date)
      FROM chat c
      JOIN chat_message_join j ON j.chat_id = c.ROWID
      JOIN message m ON m.ROWID = j.message_id
      GROUP BY c.ROWID
      ORDER BY MAX(m.date) DESC
    `);
  } catch {
    db.close();
    throw new Error("This doesn't look like an iMessage chat.db (no chat or message tables found).");
  }

  const chats: ChatSummary[] = (rows[0]?.values ?? []).map((r) => ({
    id: Number(r[0]),
    label: String(r[1] ?? 'Unknown chat'),
    count: Number(r[2]),
    first: appleDateToDate(Number(r[3])),
    last: appleDateToDate(Number(r[4])),
  }));
  return { db, chats };
}

export function readChat(handle: ChatDbHandle, chat: ChatSummary, start: Date | null, end: Date | null): ParsedFile {
  const stmt = handle.db.prepare(`
    SELECT m.text, m.attributedBody, m.date, m.is_from_me, h.id
    FROM message m
    JOIN chat_message_join j ON j.message_id = m.ROWID
    LEFT JOIN handle h ON h.ROWID = m.handle_id
    WHERE j.chat_id = ?
      AND m.item_type = 0
      AND (m.associated_message_type IS NULL OR m.associated_message_type NOT BETWEEN 2000 AND 3999)
    ORDER BY m.date
  `);
  stmt.bind([chat.id]);

  const fileName = `${chat.label}.chat.db`;
  const messages: Message[] = [];
  while (stmt.step()) {
    const [text, body, rawDate, fromMe, handleId] = stmt.get() as [string | null, Uint8Array | null, number, number, string | null];
    const content = (text && text.length > 0 ? text : decodeAttributedBody(body)).replace(/￼/g, '').trim();
    if (!content) continue;
    const timestamp = appleDateToDate(Number(rawDate));
    if (start && timestamp < start) continue;
    if (end && timestamp >= end) continue;
    messages.push({
      timestamp,
      author: fromMe ? 'Me' : handleId ?? 'Unknown',
      content,
      platform: 'iMessage',
      sourceFile: fileName,
    });
  }
  stmt.free();
  return { fileName, platform: 'iMessage', messages };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatStamp(d: Date): string {
  const hour12 = d.getHours() % 12 === 0 ? 12 : d.getHours() % 12;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${MONTHS[d.getMonth()]} ${pad(d.getDate())}, ${d.getFullYear()} ${hour12}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${d.getHours() >= 12 ? 'PM' : 'AM'}`;
}

/** Writes the same txt layout imessage-exporter produces, which parseIMessageTxt reads back. */
export function toExporterTxt(messages: Message[]): string {
  return messages.map((m) => `${formatStamp(m.timestamp)}\n${m.author}\n${m.content}\n`).join('\n');
}
