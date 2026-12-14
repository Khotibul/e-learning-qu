"use client"

import { useSession, signOut } from "next-auth/react"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import {
  BookOpen, FileText, BarChart3, Users, Target, GraduationCap,
  ArrowRight, Sparkles, Globe, Shield, Zap, Heart, Star, Award, TrendingUp,
  Menu, X, CheckCircle2, ClipboardList, ScanFace, MessageCircle, MapPin, Mail, Phone,
} from "lucide-react"

const iconMap: Record<string, React.ElementType> = {
  FileText, GraduationCap, BarChart3, Users, Target, BookOpen,
  Sparkles, Globe, Shield, Zap, Heart, Star, Award, TrendingUp,
}

const aksesCepat = [
  { label: "Materi Belajar", desc: "Bahan ajar digital", href: "/login", icon: BookOpen },
  { label: "Ujian Online", desc: "Latihan & penilaian", href: "/login", icon: ClipboardList },
  { label: "Nilai & Raport", desc: "Hasil belajar", href: "/login", icon: BarChart3 },
  { label: "Absensi", desc: "Kehadiran harian", href: "/login", icon: ScanFace },
  { label: "Pengumuman", desc: "Informasi sekolah", href: "/login", icon: MessageCircle },
  { label: "Multi Peran", desc: "Guru, siswa, admin", href: "/login", icon: Users },
]

export default function HomePage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const checkedRef = useRef(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [siteConfig, setSiteConfig] = useState<any>({
    siteName: "E-Learning QU",
    tagline: "Platform E-Learning Modern",
    description: "",
    logoUrl: "",
    aboutTitle: "Tentang Kami",
    aboutText: "",
  })
  const [features, setFeatures] = useState<any[]>([])

  useEffect(() => {
    Promise.all([
      fetch("/api/site-config").then((r) => r.json()),
      fetch("/api/features").then((r) => r.json()),
    ])
      .then(([config, feats]) => {
        if (config?.siteName) setSiteConfig(config)
        if (Array.isArray(feats)) setFeatures(feats)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (status === "authenticated" && session?.user && !checkedRef.current) {
      checkedRef.current = true
      fetch("/api/auth/role")
        .then((res) => res.json())
        .then((data) => {
          if (data.profileComplete) {
            const role = data.role
            if (role === "ADMIN") router.push("/admin")
            else if (role === "GURU") router.push("/guru")
            else if (role === "SISWA") router.push("/siswa")
            else router.push("/register")
          } else {
            signOut({ callbackUrl: "/" })
          }
        })
        .catch(() => signOut({ callbackUrl: "/" }))
    }
  }, [session, status, router])

  if (status !== "unauthenticated") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-white">
      {/* Bilah atas */}
      <div className="bg-[#075e41] text-white">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-4 px-4 text-[11px] sm:px-6 lg:px-8">
          <p className="flex items-center gap-2 truncate">
            <Shield className="h-3.5 w-3.5 shrink-0 text-emerald-200" />
            <span className="truncate">Belajar, mengajar, dan mengelola sekolah dalam satu portal.</span>
          </p>
          <div className="flex shrink-0 items-center gap-4">
            <Link href="/login" className="hover:text-emerald-200">Masuk</Link>
            <span className="text-white/30">|</span>
            <Link href="/login" className="hover:text-emerald-200">Bantuan</Link>
          </div>
        </div>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[70px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex min-w-0 items-center gap-3">
            {siteConfig.logoUrl ? (
              <img src={siteConfig.logoUrl} alt="Logo" className="h-10 w-10 rounded-xl object-cover" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0d7d57] text-white">
                <GraduationCap className="h-6 w-6" />
              </div>
            )}
            <span className="min-w-0">
              <span className="block truncate font-display text-lg font-bold leading-tight text-foreground">
                {siteConfig.siteName}
              </span>
              <span className="block truncate text-[11px] font-medium text-muted-foreground">
                {siteConfig.tagline}
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-semibold text-slate-600 lg:flex">
            <Link href="/" className="text-primary">Beranda</Link>
            <Link href="#layanan" className="hover:text-primary">Layanan</Link>
            <Link href="#fitur" className="hover:text-primary">Fitur</Link>
            <Link href="#tentang" className="hover:text-primary">Tentang</Link>
            <Link href="#kontak" className="hover:text-primary">Kontak</Link>
          </nav>

          <div className="hidden items-center gap-2 sm:flex">
            <Link href="/login">
              <Button variant="outline" size="sm" className="font-semibold">Masuk</Button>
            </Link>
            <Link href="/login">
              <Button size="sm">Daftar Sekarang</Button>
            </Link>
          </div>

          <button
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border text-slate-600 sm:hidden"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Buka menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen && (
          <div className="border-t border-border bg-white px-4 py-3 sm:hidden">
            <nav className="flex flex-col gap-1 text-sm font-medium text-slate-600">
              {[
                ["Beranda", "/"],
                ["Layanan", "#layanan"],
                ["Fitur", "#fitur"],
                ["Tentang", "#tentang"],
                ["Kontak", "#kontak"],
              ].map(([label, href]) => (
                <Link key={label} href={href} onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-primary">
                  {label}
                </Link>
              ))}
            </nav>
            <div className="mt-3 flex gap-2">
              <Link href="/login" className="flex-1">
                <Button variant="outline" className="w-full">Masuk</Button>
              </Link>
              <Link href="/login" className="flex-1">
                <Button className="w-full">Daftar</Button>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <img
          src="/images/hero-sekolah.jpg"
          alt="Suasana belajar siswa di kelas"
          className="absolute inset-0 -z-20 h-full w-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#043c2a]/95 via-[#075e41]/85 to-[#075e41]/35" />
        <div className="mx-auto max-w-7xl px-4 pb-36 pt-14 sm:px-6 sm:pb-40 sm:pt-20 lg:px-8">
          <div className="max-w-2xl text-white">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-emerald-200">
              <Sparkles className="h-4 w-4" /> Selamat Datang di
            </p>
            <h1 className="mt-4 font-display text-3xl font-extrabold leading-[1.15] sm:text-5xl">
              {siteConfig.siteName}
              <span className="mt-2 block text-xl font-bold text-white/95 sm:text-3xl">
                Belajar Lebih Mudah, <span className="heading-underline">Berkembang Bersama</span>
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-white/85 sm:text-base">
              {siteConfig.description || "Portal e-learning yang menghubungkan guru, siswa, dan pengelola sekolah dalam satu ruang belajar digital yang rapi, aman, dan menyenangkan."}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/login">
                <Button size="lg" className="w-full gap-2 bg-primary text-white hover:bg-[#185fc4] sm:w-auto">
                  Mulai Belajar <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="#fitur">
                <Button size="lg" variant="outline" className="w-full border-white/40 bg-white/5 text-white hover:border-white hover:bg-white/15 hover:text-white sm:w-auto">
                  Lihat Fitur
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Akses cepat */}
        <div id="layanan" className="mx-auto -mt-24 max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-white p-3 shadow-[0_20px_50px_-30px_rgba(15,23,42,0.35)] sm:grid-cols-3 sm:p-4 lg:grid-cols-6">
            {aksesCepat.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className="group flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-[#f4f9f6]"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e7f5ee] text-[#0d7d57] transition-colors group-hover:bg-[#0d7d57] group-hover:text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[12px] font-bold text-foreground sm:text-[13px]">{item.label}</span>
                    <span className="hidden truncate text-[11px] text-muted-foreground sm:block">{item.desc}</span>
                  </span>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* Tentang */}
      <section id="tentang" className="bg-[#f7faf8] py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <div>
              <div className="section-title">
                <span className="section-title-icon"><GraduationCap className="h-5 w-5" /></span>
                <h2 className="text-2xl font-extrabold sm:text-3xl">{siteConfig.aboutTitle || "Tentang Kami"}</h2>
              </div>
              <p className="mt-5 text-sm leading-7 text-slate-600 sm:text-base">
                {siteConfig.aboutText || `${siteConfig.siteName} adalah portal pembelajaran digital yang memudahkan guru menyusun materi dan ujian, siswa belajar serta melihat hasil, dan pengelola sekolah memantau kegiatan belajar dalam satu tempat.`}
              </p>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {["Materi dan ujian terpusat", "Nilai dan raport transparan", "Absensi digital", "Akses sesuai peran"].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm font-medium text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0d7d57]" /> {item}
                  </li>
                ))}
              </ul>
              <Link href="/login" className="mt-7 inline-block">
                <Button className="gap-2">Masuk ke Portal <ArrowRight className="h-4 w-4" /></Button>
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                { icon: BookOpen, label: "Modul Belajar", value: `${features.length || 6}+` },
                { icon: Users, label: "Peran Pengguna", value: "3+" },
                { icon: Globe, label: "Akses Online", value: "24/7" },
                { icon: Shield, label: "Data Aman", value: "100%" },
              ].map((s) => {
                const Icon = s.icon
                return (
                  <div key={s.label} className="rounded-2xl border border-border bg-white p-5 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                    <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#e7f5ee] text-[#0d7d57]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <p className="mt-3 font-display text-2xl font-extrabold text-foreground">{s.value}</p>
                    <p className="mt-1 text-xs font-medium text-muted-foreground">{s.label}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Fitur */}
      <section id="fitur" className="bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="section-title">
              <span className="section-title-icon"><Sparkles className="h-5 w-5" /></span>
              <div>
                <h2 className="text-2xl font-extrabold sm:text-3xl">Fitur Unggulan</h2>
                <p className="mt-1 text-sm text-muted-foreground">Semua yang dibutuhkan untuk belajar dan mengajar.</p>
              </div>
            </div>
            <Link href="/login">
              <Button variant="outline" size="sm" className="gap-2 rounded-full">Lihat Semua <ArrowRight className="h-3.5 w-3.5" /></Button>
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(features.length > 0 ? features : [
              { id: "materi", title: "Materi Pembelajaran", description: "Guru membagikan bahan ajar, siswa membuka materi kapan saja." },
              { id: "ujian", title: "Ujian & Latihan", description: "Ujian online dengan penilaian otomatis dan hasil langsung." },
              { id: "nilai", title: "Nilai & Raport", description: "Rekap nilai dan raport yang rapi serta mudah diunduh." },
            ]).map((feature, idx) => {
              const Icon = iconMap[feature.icon] || [BookOpen, FileText, BarChart3][idx % 3]
              return (
                <article key={feature.id || idx} className="group rounded-2xl border border-border bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#cfe0d8] hover:shadow-[0_18px_40px_-30px_rgba(13,125,87,0.55)]">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#e7f5ee] text-[#0d7d57] transition-colors group-hover:bg-[#0d7d57] group-hover:text-white">
                    <Icon className="h-6 w-6" />
                  </span>
                  <h3 className="mt-5 text-lg font-bold">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{feature.description}</p>
                  <Link href="/login" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
                    Baca selengkapnya <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#f7faf8] py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 overflow-hidden rounded-2xl bg-gradient-to-r from-[#083b2b] to-[#0d7d57] px-6 py-8 sm:px-10 sm:py-10 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-xl font-extrabold text-white sm:text-2xl">Siap memulai perjalanan belajar?</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-white/80">
                Masuk dengan akun sekolah Anda. Guru, siswa, dan pengelola sekolah punya ruang kerja masing-masing.
              </p>
            </div>
            <Link href="/login" className="shrink-0">
              <Button size="lg" className="gap-2 bg-primary text-white hover:bg-[#185fc4]">
                Masuk Sekarang <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="kontak" className="bg-[#083b2b] text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:px-8">
          <div>
            <div className="flex items-center gap-3">
              {siteConfig.logoUrl ? (
                <img src={siteConfig.logoUrl} alt="Logo" className="h-10 w-10 rounded-xl object-cover" />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-emerald-200">
                  <GraduationCap className="h-6 w-6" />
                </div>
              )}
              <div>
                <p className="font-display text-lg font-bold">{siteConfig.siteName}</p>
                <p className="text-[11px] text-white/60">{siteConfig.tagline}</p>
              </div>
            </div>
            <p className="mt-4 max-w-xs text-sm leading-6 text-white/70">
              Portal pembelajaran digital untuk guru, siswa, dan pengelola sekolah.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold">Tautan Cepat</h3>
            <ul className="mt-4 space-y-2 text-sm text-white/70">
              {[["Beranda", "/"], ["Fitur", "#fitur"], ["Tentang", "#tentang"], ["Masuk", "/login"]].map(([label, href]) => (
                <li key={label}><Link href={href} className="hover:text-white">{label}</Link></li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold">Layanan</h3>
            <ul className="mt-4 space-y-2 text-sm text-white/70">
              {["Materi & Ujian", "Nilai & Raport", "Absensi Digital", "Pengumuman"].map((label) => (
                <li key={label}>{label}</li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold">Kontak</h3>
            <ul className="mt-4 space-y-3 text-sm text-white/70">
              <li className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /> Sekolah Anda</li>
              <li className="flex items-start gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0" /> admin@{siteConfig.siteName?.toLowerCase().replace(/[^a-z0-9]+/g, "") || "sekolah"}.sch.id</li>
              <li className="flex items-start gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0" /> Hubungi admin sekolah</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-4 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p>&copy; {new Date().getFullYear()} {siteConfig.siteName}. Hak cipta dilindungi.</p>
            <p className="text-emerald-200/80">Berilmu, Berakhlak, Berprestasi</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
