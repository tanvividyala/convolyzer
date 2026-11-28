export function Header() {
  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.65rem',
        height: 'var(--header-h)',
        boxSizing: 'border-box',
        padding: '0 2rem',
        borderBottom: '1px solid var(--sage-light)',
        background: 'var(--bg)',
        backdropFilter: 'blur(8px)',
        position: 'sticky',
        top: 0,
        zIndex: 100,
      }}
    >
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="3" y="3" width="18" height="14" rx="6" fill="var(--sage)" />
        <polygon points="7,17 14,17 8,22" fill="var(--sage)" />
        <rect x="12" y="13" width="18" height="14" rx="6" fill="var(--green-dark)" />
        <polygon points="19,27 26,27 24,31" fill="var(--green-dark)" />
      </svg>
      <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem' }}>convolyzer.</span>
    </header>
  );
}
