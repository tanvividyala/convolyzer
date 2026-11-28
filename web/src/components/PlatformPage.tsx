import { ArrowLeft } from 'lucide-react';
import type { ParsedFile } from '../types';
import { Dropzone } from './Dropzone';
import { ChatDbImporter } from './ChatDbImporter';
import type { PlatformRoute } from './PlatformPicker';

interface PlatformPageProps {
  route: PlatformRoute;
  onBack: () => void;
  onReady: (files: ParsedFile[]) => void;
}

const code = { fontFamily: 'var(--font-mono)', fontSize: '0.85em' } as const;
const block = {
  fontFamily: 'var(--font-mono)',
  fontSize: '0.82rem',
  background: 'var(--cream)',
  borderRadius: 8,
  padding: '0.6rem 0.8rem',
  margin: '0.4rem 0',
  overflowX: 'auto',
} as const;
const steps = { paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' } as const;

function IMessageGuide({ onReady }: { onReady: (files: ParsedFile[]) => void }) {
  return (
    <>
      <p>
        On a Mac you can read your Messages database right here. If you already use imessage-exporter, you can upload its
        txt files instead.
      </p>
      <div className="platform-options">
        <ChatDbImporter onReady={onReady} />
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3 style={{ fontSize: '1.05rem' }}>Option 2: upload a txt export</h3>
          <ol style={steps}>
            <li>
              Install{' '}
              <a href="https://github.com/reagentx/imessage-exporter" target="_blank" rel="noreferrer">
                imessage-exporter
              </a>{' '}
              using the steps in its README.
            </li>
            <li>
              In Terminal (with Full Disk Access), export every chat as text:
              <pre style={block}>imessage-exporter -f txt -o ~/imessage_export</pre>
            </li>
            <li>
              Open <code style={code}>imessage_export</code> in your home folder and drop in the txt file for each chat you
              want.
            </li>
          </ol>
          <Dropzone onReady={onReady} accept=".txt" title="Drop imessage-exporter txt files" hint="One file per chat. Add as many as you like." />
        </div>
      </div>
    </>
  );
}

function InstagramGuide({ onReady }: { onReady: (files: ParsedFile[]) => void }) {
  return (
    <>
      <ol style={steps}>
        <li>In Instagram, open Settings, then Accounts Center, then Your information and permissions, then Download your information.</li>
        <li>Request a download of your messages in JSON format.</li>
        <li>Wait for Instagram to prepare it. This usually takes a few hours to a day.</li>
        <li>Download and unzip the file.</li>
        <li>
          Find the conversation you want in <code style={code}>your_activity_across_facebook/messages/inbox/</code>.
        </li>
        <li>Drop its JSON file below.</li>
      </ol>
      <Dropzone onReady={onReady} accept=".json" title="Drop Instagram message JSON" hint="Usually named message_1.json. Add every part of a long chat." />
    </>
  );
}

function DiscordGuide({ onReady }: { onReady: (files: ParsedFile[]) => void }) {
  return (
    <>
      <ol style={steps}>
        <li>
          Export a server channel or DM with a third-party tool such as{' '}
          <a href="https://github.com/Tyrrrz/DiscordChatExporter" target="_blank" rel="noreferrer">
            DiscordChatExporter
          </a>
          .
        </li>
        <li>Choose CSV as the export format.</li>
        <li>Drop the CSV below.</li>
      </ol>
      <p style={{ fontSize: '0.88rem' }}>
        Exporting with a tool like this may go against Discord's terms of service, so use it at your own risk.
      </p>
      <Dropzone onReady={onReady} accept=".csv" title="Drop a DiscordChatExporter CSV" hint="Add as many channels or DMs as you like." />
    </>
  );
}

function OtherGuide({ onReady }: { onReady: (files: ParsedFile[]) => void }) {
  return (
    <>
      <p>
        Upload a Google Chat JSON export, or any CSV or JSON with a date, an author and a message for each row. If
        Convolyzer can't tell which column is which, it will ask you.
      </p>
      <Dropzone onReady={onReady} />
    </>
  );
}

const TITLES: Record<PlatformRoute, string> = {
  imessage: 'Import iMessage chats',
  instagram: 'Import Instagram messages',
  discord: 'Import Discord messages',
  other: 'Import Google Chat, CSV or JSON',
};

export function PlatformPage({ route, onBack, onReady }: PlatformPageProps) {
  return (
    <main className="screen">
    <section className="platform-page" style={{ maxWidth: route === 'imessage' ? 1040 : 760, padding: '0 2rem', width: '100%', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <button type="button" className="btn btn-ghost" onClick={onBack} style={{ alignSelf: 'center', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
        <ArrowLeft size={16} aria-hidden="true" />
        All sources
      </button>
      <h2 style={{ marginBottom: 0, textAlign: 'center' }}>{TITLES[route]}</h2>
      {route === 'imessage' && <IMessageGuide onReady={onReady} />}
      {route === 'instagram' && <InstagramGuide onReady={onReady} />}
      {route === 'discord' && <DiscordGuide onReady={onReady} />}
      {route === 'other' && <OtherGuide onReady={onReady} />}
    </section>
    </main>
  );
}
