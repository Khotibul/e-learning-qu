export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f4f7f9] p-4 py-10 sm:p-6">
      <div className="pointer-events-none absolute -left-32 -top-32 h-80 w-80 rounded-full bg-emerald-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-blue-200/40 blur-3xl" />

      <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#0d7d57] via-[#1d6fe5] to-[#f4b625]" />

      <div className="relative w-full max-w-md">{children}</div>

      <p className="absolute bottom-4 left-0 right-0 text-center text-[11px] text-muted-foreground">
        Portal E-Learning &middot; Akses aman untuk guru, siswa, dan pengelola sekolah
      </p>
    </div>
  )
}
