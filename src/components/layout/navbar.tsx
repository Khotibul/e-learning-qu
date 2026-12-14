"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useSession, signOut } from "next-auth/react"
import { Menu, LogOut, User, Settings } from "lucide-react"
import { Button } from "@/components/ui/button"
import { NotificationCenter } from "@/components/layout/notification-center"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface NavbarProps {
  onMenuClick: () => void
}

const LABELS: Record<string, string> = {
  admin: "Admin", guru: "Guru", siswa: "Siswa", santri: "Santri",
  "wali-santri": "Wali Santri", bendahara: "Bendahara", kantin: "Kantin",
  pengurus: "Pengurus", "kepala-pondok": "Kepala Pondok", ustadz: "Ustadz",
  gerbang: "Gerbang", raport: "Raport", pengaturan: "Pengaturan",
  murid: "Murid", kelas: "Kelas", mapel: "Mapel",
  absensi: "Absensi", ujian: "Ujian", materi: "Materi", nilai: "Nilai",
}

function judulSegmen(segmen: string) {
  return LABELS[segmen] || segmen.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
}

export function Navbar({ onMenuClick }: NavbarProps) {
  const { data: session } = useSession()
  const [tanggal, setTanggal] = useState("")
  const pathname = usePathname()
  const segmen = pathname.split("/").filter(Boolean)
  const breadcrumb = segmen.slice(0, 2).map(judulSegmen).join(" / ") || "Dashboard"

  useEffect(() => {
    setTanggal(new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }))
  }, [])

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-white px-4 lg:px-6">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenuClick}>
        <Menu className="h-5 w-5" />
      </Button>

      <div className="hidden min-w-0 items-center gap-2 text-sm sm:flex">
        <span className="text-muted-foreground">Beranda</span>
        <span className="text-muted-foreground/50">/</span>
        <span className="truncate font-semibold text-foreground">{breadcrumb}</span>
      </div>

      <div className="flex-1" />

      <span className="hidden items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 md:flex">
        <span className="cyber-status-dot" /> Online
      </span>

      <span className="hidden text-xs text-muted-foreground lg:block">{tanggal}</span>

      <NotificationCenter />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-10 gap-2 rounded-full px-1.5 sm:pr-3">
            <Avatar className="h-8 w-8">
              <AvatarImage src={session?.user?.image || ""} alt={session?.user?.name || ""} />
              <AvatarFallback className="bg-[#eaf2fe] text-xs font-bold text-primary">{session?.user?.name?.[0] || "U"}</AvatarFallback>
            </Avatar>
            <span className="hidden max-w-[130px] truncate text-sm font-semibold sm:block">{session?.user?.name}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56" align="end" forceMount>
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-semibold leading-none">{session?.user?.name}</p>
              <p className="truncate text-xs leading-none text-muted-foreground">{session?.user?.email}</p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href={`/${(session?.user as any)?.role?.toLowerCase() || "siswa"}`}>
              <User className="mr-2 h-4 w-4" /> Dashboard
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={`/${(session?.user as any)?.role?.toLowerCase() || "siswa"}/pengaturan`}>
              <Settings className="mr-2 h-4 w-4" /> Pengaturan
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => signOut({ callbackUrl: "/" })}>
            <LogOut className="mr-2 h-4 w-4" /> Logout
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  )
}
