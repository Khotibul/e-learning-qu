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
        <div className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden" onClick={onClose} />
      )}
      <aside
        className={cn(
          "fixed top-0 left-0 z-50 flex h-full w-64 flex-col border-r border-border bg-white transition-transform duration-300 lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            {siteConfig.logoUrl ? (
              <img src={siteConfig.logoUrl} alt={siteConfig.siteName} className="h-9 w-9 shrink-0 rounded-xl object-cover" />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0d7d57] text-white">
                <GraduationCap className="h-5 w-5" />
              </div>
            )}
            <span className="min-w-0">
              <span className="block truncate font-display text-[15px] font-bold leading-tight text-foreground">
                {siteConfig.siteName}
              </span>
              <span className="mt-0.5 block truncate text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                Portal E-Learning
              </span>
            </span>
          </Link>
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
          <p className="px-3 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
            Menu Utama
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
                  "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors",
                  isActive
                    ? "bg-[#eaf2fe] font-semibold text-primary"
                    : "text-slate-600 hover:bg-[#f4f7fa] hover:text-foreground"
                )}
              >
                {Icon && (
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive ? "text-primary" : "text-slate-400 group-hover:text-primary"
                    )}
                  />
                )}
                <span className="truncate">{item.label}</span>
              </Link>
            )
          })}
        </nav>

        <div className="border-t border-border p-3">
          <div className="flex items-center justify-between rounded-lg bg-[#f6f9f7] px-3 py-2.5 text-[11px] font-medium text-muted-foreground">
            <span className="flex items-center gap-2">
              <span className="cyber-status-dot" /> Sistem Online
            </span>
            <span className="text-[#0d7d57]">v1.0</span>
          </div>
        </div>
      </aside>
    </>
  )
}
