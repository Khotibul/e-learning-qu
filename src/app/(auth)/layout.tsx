export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[420px] w-[420px] rounded-full bg-cyan-500/10 blur-[110px]" />
      <div className="pointer-events-none absolute -bottom-48 -right-32 h-[460px] w-[460px] rounded-full bg-purple-600/10 blur-[120px]" />

      <div className="pointer-events-none absolute inset-x-4 top-4 hidden items-center justify-between font-mono text-[9px] uppercase tracking-[0.24em] text-muted-foreground/60 sm:flex">
        <span className="flex items-center gap-2">
          <span className="cyber-status-dot" /> Secure Access
        </span>
        <span>Node 01 // Auth Gateway</span>
      </div>

      <div className="pointer-events-none absolute inset-x-4 bottom-4 hidden items-center justify-between font-mono text-[9px] uppercase tracking-[0.24em] text-muted-foreground/40 sm:flex">
        <span>E-Learning // Terminal</span>
        <span>Encrypted Session</span>
      </div>

      <div className="relative w-full max-w-md">{children}</div>
    </div>
  )
}
