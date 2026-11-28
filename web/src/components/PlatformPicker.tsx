import { siDiscord, siImessage, siInstagram, type SimpleIcon } from 'simple-icons';

export type PlatformRoute = 'imessage' | 'instagram' | 'discord' | 'other';

const OPTIONS: { id: PlatformRoute; name: string; detail: string; icon: SimpleIcon }[] = [
  { id: 'imessage', name: 'iMessage', detail: 'Mac database or txt export', icon: siImessage },
  { id: 'instagram', name: 'Instagram', detail: 'JSON from your data download', icon: siInstagram },
  { id: 'discord', name: 'Discord', detail: 'CSV from DiscordChatExporter', icon: siDiscord },
];

function BrandIcon({ icon, id }: { icon: SimpleIcon; id: PlatformRoute }) {
  return (
    <svg className={`brand-icon brand-icon--${id}`} viewBox="0 0 24 24" width={40} height={40} aria-hidden="true">
      <path d={icon.path} />
    </svg>
  );
}

interface PlatformPickerProps {
  onPick: (route: PlatformRoute) => void;
  onSample: () => void;
}

export function PlatformPicker({ onPick, onSample }: PlatformPickerProps) {
  return (
    <section style={{ maxWidth: 860, margin: '0 auto', padding: '0 2rem', width: '100%' }}>
      <div className="platform-grid">
        {OPTIONS.map(({ id, name, detail, icon }) => (
          <button key={id} type="button" className="platform-card" onClick={() => onPick(id)}>
            <BrandIcon icon={icon} id={id} />
            <span className="platform-name">{name}</span>
            <span className="platform-detail">{detail}</span>
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap', marginTop: '1.5rem' }}>
        <button type="button" className="btn btn-ghost" onClick={() => onPick('other')}>
          Google Chat, CSV or JSON
        </button>
        <button type="button" className="btn btn-ghost" onClick={onSample}>
          Try it with sample data
        </button>
      </div>
    </section>
  );
}
