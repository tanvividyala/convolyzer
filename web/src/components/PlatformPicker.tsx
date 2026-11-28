import { Camera, Headphones, MessageCircle, type LucideIcon } from 'lucide-react';

export type PlatformRoute = 'imessage' | 'instagram' | 'discord' | 'other';

const OPTIONS: { id: PlatformRoute; name: string; detail: string; Icon: LucideIcon }[] = [
  { id: 'imessage', name: 'iMessage', detail: 'Mac database or txt export', Icon: MessageCircle },
  { id: 'instagram', name: 'Instagram', detail: 'JSON from your data download', Icon: Camera },
  { id: 'discord', name: 'Discord', detail: 'CSV from DiscordChatExporter', Icon: Headphones },
];

interface PlatformPickerProps {
  onPick: (route: PlatformRoute) => void;
  onSample: () => void;
}

export function PlatformPicker({ onPick, onSample }: PlatformPickerProps) {
  return (
    <section style={{ maxWidth: 860, margin: '0 auto', padding: '0 2rem 3rem' }}>
      <div className="platform-grid">
        {OPTIONS.map(({ id, name, detail, Icon }) => (
          <button key={id} type="button" className="platform-card" onClick={() => onPick(id)}>
            <Icon size={36} strokeWidth={1.6} aria-hidden="true" />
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
