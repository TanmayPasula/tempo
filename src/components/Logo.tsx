export function Logo({ to, big }: { to: string; big?: boolean }) {
  return <a className={`logo${big ? ' big' : ''}`} href={to} aria-label="Tempo home"><span aria-hidden="true">{['#1E88FF', '#F57C00', '#00A877', '#FF3B4A'].map((c) => <i key={c} style={{ background: c }} />)}</span>tempo</a>;
}
