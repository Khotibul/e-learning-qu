"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { cn } from "@/lib/utils"
import { NAV_ITEMS } from "@/constants"
import {
  LayoutDashboard, UserCheck, Users, DoorOpen, BookOpen,
  Calendar, CalendarRange, CalendarClock, Megaphone, Award, BarChart3, Settings,
  Database, FileQuestion, ClipboardList, ClipboardCheck, FileText, FileCheck, Trophy,
  GraduationCap, ShieldCheck, Wallet, Gavel, Bot, X, Target, Shield, Fingerprint, HeartHandshake, Route, ShoppingBag, ScanFace
} from "lucide-react"
import type { Role } from "@/types"
import { Button } from "@/components/ui/button"

const iconMap: Record<string, React.ElementType> = {
  LayoutDashboard, UserCheck, Users, DoorOpen, BookOpen,
  Calendar, CalendarRange, CalendarClock, Megaphone, Award, BarChart3, Settings,
  Database, FileQuestion, ClipboardList, ClipboardCheck, FileText, FileCheck, Trophy, GraduationCap, ShieldCheck, Wallet, Gavel, Bot, Target, Shield, Fingerprint, HeartHandshake, Route, ShoppingBag, ScanFace,
}

interface SidebarProps {
  role: Role
  isOpen: boolean
  onClose: () => void
}

export function Sidebar({ role, isOpen, onClose }: SidebarProps) {
  const pathname = usePathname()
  const { data: session } = useSession()
  const [siteConfig, setSiteConfig] = useState({
    siteName: process.env.NEXT_PUBLIC_SITE_NAME || "E-Learning QU",
    logoUrl: "",
  })
  const [guruJabatan, setGuruJabatan] = useState<string | null>(null)

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SITE_NAME) return
    try {
      const cached = sessionStorage.getItem("site-config")
      if (cached) {
        const d = JSON.parse(cached)
        if (d?.siteName && Date.now() - (d._ts || 0) < 5 * 60 * 1000) {
          setSiteConfig(d)
          return
        }
      }
    } catch {}
    fetch("/api/site-config", { next: { revalidate: 300 } } as never)
      .then((r) => r.json())
      .then((d) => {
        if (d?.siteName) {
          setSiteConfig(d)
          try { sessionStorage.setItem("site-config", JSON.stringify({ ...d, _ts: Date.now() })) } catch {}
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (role !== "GURU") return
    const fromJwt = (session?.user as unknown as { jabatan?: string })?.jabatan
    if (fromJwt !== undefined) {
      setGuruJabatan(fromJwt || null)
      return
    }
    try {
      const cached = sessionStorage.getItem("guru-jabatan")
      if (cached) {
        const { v, ts } = JSON.parse(cached)
        if (Date.now() - ts < 5 * 60 * 1000) { setGuruJabatan(v); return }
      }
    } catch {}
    fetch("/api/guru/jabatan")
      .then((r) => r.json())
      .then((d) => {
        setGuruJabatan(d?.jabatan || null)
        try { sessionStorage.setItem("guru-jabatan", JSON.stringify({ v: d?.jabatan || null, ts: Date.now() })) } catch {}
      })
      .catch(() => {})
  }, [role, session])

  const PONDOK_ROLES = ["KEPALA_PONDOK", "PENGURUS_PONDOK", "USTADZ_PONDOK"]
  const items = (NAV_ITEMS[role as keyof typeof NAV_ITEMS] || []).filter((item) => {
    if (item.href === "/guru/pelanggaran") return guruJabatan === "BK"
    // menu izin musyrif & gerbang hanya untuk jabatan/role terkait (ADMIN & role pondok selalu lihat)
    if (item.href === "/guru/izin-musyrif" || item.href === "/gerbang") {
      return role === "ADMIN" || PONDOK_ROLES.includes(role) || ["MUSYRIF", "GERBANG", "PENGASUH"].includes(guruJabatan ?? "")
    }
    return true
  })

  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={onClose} />
      )}
      <aside
        className={cn(
          "fixed top-0 left-0 z-50 flex h-full w-64 flex-col border-r border-border/70 bg-card/95 backdrop-blur-xl transition-transform duration-300 lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border/60 px-3.5">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            {siteConfig.logoUrl ? (
              <img src={siteConfig.logoUrl} alt={siteConfig.siteName} className="h-9 w-9 shrink-0 rounded-md border border-cyan-400/30 object-cover" />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-cyan-400/30 bg-gradient-to-br from-cyan-400/20 to-blue-600/20 text-cyan-600 shadow-[0_0_16px_-6px_rgba(34,211,238,0.8)] dark:text-cyan-300">
                <GraduationCap className="h-5 w-5" />
              </div>
            )}
            <span className="min-w-0">
              <span className="block truncate font-display text-[15px] font-semibold leading-tight text-foreground">
                {siteConfig.siteName}
              </span>
              <span className="mt-0.5 block font-mono text-[9px] uppercase tracking-[0.2em] text-cyan-600/80 dark:text-cyan-400/80">
                E-Learning System
              </span>
            </span>
          </Link>
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>
        <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2.5">
          <p className="px-3 pb-2 pt-1 font-mono text-[9px] uppercase tracking-[0.24em] text-muted-foreground/60">
            {"// Menu Utama"}
          </p>
          {items.map((item) => {
            const Icon = iconMap[item.icon]
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  "group flex items-center gap-3 rounded-md border px-3 py-2 text-[13px] font-medium transition-all duration-200",
                  isActive
                    ? "border-primary/40 bg-primary/10 text-cyan-700 shadow-[inset_2px_0_0_#22d3ee] dark:text-cyan-300"
                    : "border-transparent text-muted-foreground hover:border-border/60 hover:bg-accent/60 hover:text-foreground"
                )}
              >
                {Icon && (
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      isActive ? "text-cyan-700 dark:text-cyan-300" : "text-muted-foreground/70 group-hover:text-cyan-600 dark:group-hover:text-cyan-300"
                    )}
                  />
                )}
                <span className="truncate">{item.label}</span>
              </Link>
            )
          })}
        </nav>
        <div className="border-t border-border/60 p-2.5">
          <div className="flex items-center justify-between rounded-md border border-border/50 bg-background/50 px-2.5 py-2 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
            <span className="flex items-center gap-2">
              <span className="cyber-status-dot" /> System Online
            </span>
            <span className="text-cyan-400/70">v1.0</span>
          </div>
        </div>
      </aside>
    </>
  )
}
