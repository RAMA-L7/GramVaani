import Link from 'next/link';

export default function WorkerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="wrap topbar-inner">
          <Link href="/" className="brand" aria-label="GramVaani home">
            <span className="brand-mark" aria-hidden="true">GV</span>
            <span>గ్రామవాణి <small>GramVaani</small></span>
          </Link>
          <nav style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Link href="/history" className="subtle-link">చరిత్ర</Link>
          </nav>
        </div>
      </header>
      <main className="main">
        <div className="wrap stack-lg">
          {children}
        </div>
      </main>
      <footer style={{ padding: '18px 0 28px', color: 'var(--muted)', fontSize: '0.85rem' }}>
        <div className="wrap" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span>GramVaani • Voice-first reporting</span>
          <span>Sample reports are not official and not submitted.</span>
        </div>
      </footer>
    </div>
  );
}
