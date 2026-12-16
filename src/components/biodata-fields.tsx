"use client"

import { useEffect, useRef, useState } from "react"
import { toast } from "react-hot-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Camera, ExternalLink, FileText, Loader2, RotateCcw, Trash2, Upload } from "lucide-react"
import type { BiodataInput, JenisDokumenBiodata } from "@/lib/biodata"

/** Nilai form biodata keluarga — semua string agar cocok dengan input HTML. */
export type BiodataForm = {
  jenisKelamin: string
  agama: string
  tempatLahir: string
  tanggalLahir: string
  anakKe: string
  statusKeluarga: string
  namaAyah: string
  namaIbu: string
  pekerjaanAyah: string
  pekerjaanIbu: string
  asalSekolah: string
  noTelpWali: string
  alamat: string
  /** URL dokumen yang sudah diunggah (hanya tampilan — tidak ikut formKeBiodata). */
  ijazahUrl: string
  kkUrl: string
}

export const BIODATA_FORM_KOSONG: BiodataForm = {
  jenisKelamin: "",
  agama: "",
  tempatLahir: "",
  tanggalLahir: "",
  anakKe: "",
  statusKeluarga: "",
  namaAyah: "",
  namaIbu: "",
  pekerjaanAyah: "",
  pekerjaanIbu: "",
  asalSekolah: "",
  noTelpWali: "",
  alamat: "",
  ijazahUrl: "",
  kkUrl: "",
}

export const AGAMA_OPTIONS = ["Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Konghucu"]

type BiodataRecord = Partial<{
  jenisKelamin: string | null
  agama: string | null
  tempatLahir: string | null
  tanggalLahir: string | Date | null
  anakKe: number | null
  statusKeluarga: string | null
  namaAyah: string | null
  namaIbu: string | null
  pekerjaanAyah: string | null
  pekerjaanIbu: string | null
  asalSekolah: string | null
  noTelpWali: string | null
  alamat: string | null
  ijazahUploadId: string | null
  kkUploadId: string | null
}>

/** Biodata dari server (Date ISO/Date) → nilai form. */
export function biodataKeForm(b?: BiodataRecord | null): BiodataForm {
  if (!b) return { ...BIODATA_FORM_KOSONG }
  const rawTgl = b.tanggalLahir
  const tgl = rawTgl
    ? (typeof rawTgl === "string" ? rawTgl : rawTgl.toISOString()).slice(0, 10)
    : ""
  return {
    jenisKelamin: b.jenisKelamin ?? "",
    agama: b.agama ?? "",
    tempatLahir: b.tempatLahir ?? "",
    tanggalLahir: tgl,
    anakKe: b.anakKe != null ? String(b.anakKe) : "",
    statusKeluarga: b.statusKeluarga ?? "",
    namaAyah: b.namaAyah ?? "",
    namaIbu: b.namaIbu ?? "",
    pekerjaanAyah: b.pekerjaanAyah ?? "",
    pekerjaanIbu: b.pekerjaanIbu ?? "",
    asalSekolah: b.asalSekolah ?? "",
    noTelpWali: b.noTelpWali ?? "",
    alamat: b.alamat ?? "",
    ijazahUrl: b.ijazahUploadId ? `/api/upload/${b.ijazahUploadId}` : "",
    kkUrl: b.kkUploadId ? `/api/upload/${b.kkUploadId}` : "",
  }
}

/** Nilai form → payload upsertBiodata (string kosong jadi null). */
export function formKeBiodata(f: BiodataForm): BiodataInput {
  return {
    jenisKelamin: (f.jenisKelamin || null) as BiodataInput["jenisKelamin"],
    agama: f.agama || null,
    tempatLahir: f.tempatLahir || null,
    tanggalLahir: f.tanggalLahir || null,
    anakKe: f.anakKe || null,
    statusKeluarga: f.statusKeluarga || null,
    namaAyah: f.namaAyah || null,
    namaIbu: f.namaIbu || null,
    pekerjaanAyah: f.pekerjaanAyah || null,
    pekerjaanIbu: f.pekerjaanIbu || null,
    asalSekolah: f.asalSekolah || null,
    noTelpWali: f.noTelpWali || null,
    alamat: f.alamat || null,
  }
}

const JENIS_KELAMIN_LABEL: Record<string, string> = {
  LAKI_LAKI: "Laki-laki",
  PEREMPUAN: "Perempuan",
}

function formatTanggal(v?: string | Date | null): string {
  if (!v) return "-"
  const d = typeof v === "string" ? new Date(v) : v
  if (Number.isNaN(d.getTime())) return "-"
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" })
}

/** Tampilan baca-saja biodata untuk dialog detail Admin. */
export function BiodataRingkas({ biodata }: { biodata?: BiodataRecord | null }) {
  const b = biodata
  const item = (label: string, value: string | number | null | undefined) => (
    <div key={label} className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{value === null || value === undefined || value === "" ? "-" : value}</dd>
    </div>
  )

  if (!b) {
    return (
      <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
        Data diri belum diisi. Lengkapi lewat tombol Edit.
      </p>
    )
  }

  return (
    <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
      {item("Jenis Kelamin", b.jenisKelamin ? JENIS_KELAMIN_LABEL[b.jenisKelamin] || b.jenisKelamin : null)}
      {item("Agama", b.agama)}
      {item("Tempat Lahir", b.tempatLahir)}
      {item("Tanggal Lahir", formatTanggal(b.tanggalLahir))}
      {item("Anak Ke", b.anakKe ?? null)}
      {item("Status dalam Keluarga", b.statusKeluarga)}
      {item("Nama Ayah", b.namaAyah)}
      {item("Nama Ibu", b.namaIbu)}
      {item("Pekerjaan Ayah", b.pekerjaanAyah)}
      {item("Pekerjaan Ibu", b.pekerjaanIbu)}
      {item("Asal Sekolah", b.asalSekolah)}
      {item("No. Telepon Wali", b.noTelpWali)}
      <div className="space-y-0.5 sm:col-span-2">
        <dt className="text-xs text-muted-foreground">Alamat (biodata)</dt>
        <dd className="text-sm">{b.alamat || "-"}</dd>
      </div>
      <div className="space-y-0.5 sm:col-span-2">
        <dt className="text-xs text-muted-foreground">Dokumen</dt>
        <dd className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {b.ijazahUploadId ? (
            <a href={`/api/upload/${b.ijazahUploadId}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline">
              <ExternalLink className="h-3.5 w-3.5" /> Ijazah / SKL
            </a>
          ) : (
            <span className="text-muted-foreground">Ijazah / SKL: belum ada</span>
          )}
          {b.kkUploadId ? (
            <a href={`/api/upload/${b.kkUploadId}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline">
              <ExternalLink className="h-3.5 w-3.5" /> Kartu Keluarga
            </a>
          ) : (
            <span className="text-muted-foreground">Kartu Keluarga: belum ada</span>
          )}
        </dd>
      </div>
    </dl>
  )
}

const selectClass =
  "flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-sm"

type Props = {
  value: BiodataForm
  onChange: (next: BiodataForm) => void
  /** Awalan id agar unik bila dua form tampil bersamaan. */
  idPrefix?: string
  /** Tampilkan input alamat di sini (untuk entitas yang belum punya kolom alamat). */
  tampilkanAlamat?: boolean
}

/** Field biodata pribadi + keluarga (jenis kelamin s.d. no. telepon wali). */
export function BiodataFields({ value, onChange, idPrefix = "bio", tampilkanAlamat = false }: Props) {
  const set = (k: keyof BiodataForm, v: string) => onChange({ ...value, [k]: v })
  const id = (k: string) => `${idPrefix}-${k}`

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor={id("jenisKelamin")}>Jenis Kelamin</Label>
        <select
          id={id("jenisKelamin")}
          className={selectClass}
          value={value.jenisKelamin}
          onChange={(e) => set("jenisKelamin", e.target.value)}
        >
          <option value="">Belum diisi</option>
          <option value="LAKI_LAKI">Laki-laki</option>
          <option value="PEREMPUAN">Perempuan</option>
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor={id("agama")}>Agama</Label>
        <select
          id={id("agama")}
          className={selectClass}
          value={value.agama}
          onChange={(e) => set("agama", e.target.value)}
        >
          <option value="">Belum diisi</option>
          {AGAMA_OPTIONS.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor={id("tempatLahir")}>Tempat Lahir</Label>
        <Input
          id={id("tempatLahir")}
          value={value.tempatLahir}
          onChange={(e) => set("tempatLahir", e.target.value)}
          placeholder="Kota/kabupaten lahir"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={id("tanggalLahir")}>Tanggal Lahir</Label>
        <Input
          id={id("tanggalLahir")}
          type="date"
          value={value.tanggalLahir}
          onChange={(e) => set("tanggalLahir", e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={id("anakKe")}>Anak Ke</Label>
        <Input
          id={id("anakKe")}
          type="number"
          min={1}
          value={value.anakKe}
          onChange={(e) => set("anakKe", e.target.value)}
          placeholder="Misal: 2"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={id("statusKeluarga")}>Status dalam Keluarga</Label>
        <Input
          id={id("statusKeluarga")}
          value={value.statusKeluarga}
          onChange={(e) => set("statusKeluarga", e.target.value)}
          placeholder="Anak kandung / angkat / yatim piatu"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={id("namaAyah")}>Nama Ayah</Label>
        <Input
          id={id("namaAyah")}
          value={value.namaAyah}
          onChange={(e) => set("namaAyah", e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={id("namaIbu")}>Nama Ibu</Label>
        <Input
          id={id("namaIbu")}
          value={value.namaIbu}
          onChange={(e) => set("namaIbu", e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={id("pekerjaanAyah")}>Pekerjaan Ayah</Label>
        <Input
          id={id("pekerjaanAyah")}
          value={value.pekerjaanAyah}
          onChange={(e) => set("pekerjaanAyah", e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={id("pekerjaanIbu")}>Pekerjaan Ibu</Label>
        <Input
          id={id("pekerjaanIbu")}
          value={value.pekerjaanIbu}
          onChange={(e) => set("pekerjaanIbu", e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={id("asalSekolah")}>Asal Sekolah</Label>
        <Input
          id={id("asalSekolah")}
          value={value.asalSekolah}
          onChange={(e) => set("asalSekolah", e.target.value)}
          placeholder="Sekolah asal / sebelumnya"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={id("noTelpWali")}>No. Telepon Wali</Label>
        <Input
          id={id("noTelpWali")}
          value={value.noTelpWali}
          onChange={(e) => set("noTelpWali", e.target.value)}
          placeholder="08xxxxxxxxxx"
        />
      </div>

      {tampilkanAlamat && (
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor={id("alamat")}>Alamat</Label>
          <Input
            id={id("alamat")}
            value={value.alamat}
            onChange={(e) => set("alamat", e.target.value)}
            placeholder="Alamat lengkap"
          />
        </div>
      )}
    </div>
  )
}

// ─── DOKUMEN BIODATA (IJAZAH & KK) ──────────────────────────────────────

type DokumenSlot = {
  jenis: JenisDokumenBiodata
  label: string
  hint: string
  url: string
}

type DokumenProps = {
  ijazahUrl: string
  kkUrl: string
  /** Unggah file (FormData berisi `file`), kembalikan URL dokumen baru. */
  onUnggah: (jenis: JenisDokumenBiodata, formData: FormData) => Promise<{ url: string }>
  /** Lepas dokumen yang tersimpan. */
  onHapus: (jenis: JenisDokumenBiodata) => Promise<unknown>
  idPrefix?: string
}

/** Unggah ijazah/SKL dan Kartu Keluarga: ambil foto lewat kamera atau unggah file (PDF/JPG/PNG/WebP, maks 10MB). */
export function DokumenBiodataFields({ ijazahUrl, kkUrl, onUnggah, onHapus, idPrefix = "dok" }: DokumenProps) {
  const [uploading, setUploading] = useState<JenisDokumenBiodata | null>(null)
  const [menghapus, setMenghapus] = useState<JenisDokumenBiodata | null>(null)
  const ijazahRef = useRef<HTMLInputElement>(null)
  const kkRef = useRef<HTMLInputElement>(null)

  // Kamera langsung
  const [kamera, setKamera] = useState<{ jenis: JenisDokumenBiodata; label: string } | null>(null)
  const [menghadap, setMenghadap] = useState<"environment" | "user">("environment")
  const [kameraSiap, setKameraSiap] = useState(false)
  const [errorKamera, setErrorKamera] = useState<string | null>(null)
  const [menangkap, setMenangkap] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const slots: DokumenSlot[] = [
    { jenis: "ijazah", label: "Ijazah / SKL", hint: "Ijazah atau Surat Keterangan Lulus sekolah asal", url: ijazahUrl },
    { jenis: "kk", label: "Kartu Keluarga (KK)", hint: "Pindai/foto Kartu Keluarga yang masih berlaku", url: kkUrl },
  ]

  function hentikanStream() {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setKameraSiap(false)
  }

  useEffect(() => {
    if (!kamera) return
    let batal = false
    setErrorKamera(null)
    setKameraSiap(false)
    async function nyalakan() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setErrorKamera("Perangkat/browser ini tidak mendukung kamera (butuh HTTPS). Gunakan tombol Unggah file.")
        return
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: menghadap }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        })
        if (batal) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        let video = videoRef.current
        if (!video) {
          await new Promise((r) => requestAnimationFrame(r))
          video = videoRef.current
        }
        if (!video) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        video.srcObject = stream
        video.muted = true
        video.playsInline = true
        await video.play().catch(() => {})
        if (!batal) setKameraSiap(true)
      } catch (e) {
        if (batal) return
        const nama = (e as { name?: string })?.name
        if (nama === "NotAllowedError" || nama === "SecurityError") {
          setErrorKamera("Izin kamera ditolak. Izinkan akses kamera di browser, lalu coba lagi.")
        } else if (nama === "NotFoundError" || nama === "DevicesNotFoundError") {
          setErrorKamera("Kamera tidak ditemukan di perangkat ini. Gunakan tombol Unggah file.")
        } else {
          setErrorKamera(e instanceof Error ? e.message : "Gagal membuka kamera")
        }
      }
    }
    nyalakan()
    return () => {
      batal = true
      hentikanStream()
    }
  }, [kamera, menghadap])

  async function tangkapFoto() {
    const video = videoRef.current
    const target = kamera
    if (!video || !video.videoWidth || !target) {
      toast.error("Kamera belum siap")
      return
    }
    setMenangkap(true)
    try {
      const maxDim = 2200
      const skala = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight))
      const canvas = document.createElement("canvas")
      canvas.width = Math.round(video.videoWidth * skala)
      canvas.height = Math.round(video.videoHeight * skala)
      const ctx = canvas.getContext("2d")
      if (!ctx) throw new Error("Browser tidak mendukung pemrosesan gambar")
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9))
      if (!blob) throw new Error("Gagal mengambil foto")
      const file = new File([blob], `${target.jenis}-kamera-${Date.now()}.jpg`, { type: "image/jpeg" })
      setKamera(null)
      await handleFile(target.jenis, file, null)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengambil foto")
    } finally {
      setMenangkap(false)
    }
  }

  async function handleFile(jenis: JenisDokumenBiodata, file: File | undefined, input: HTMLInputElement | null) {
    if (!file) return
    setUploading(jenis)
    try {
      const fd = new FormData()
      fd.append("file", file)
      await onUnggah(jenis, fd)
      toast.success(`${jenis === "ijazah" ? "Ijazah/SKL" : "Kartu Keluarga"} berhasil diunggah`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengunggah dokumen")
    } finally {
      setUploading(null)
      if (input) input.value = ""
    }
  }

  async function handleHapus(jenis: JenisDokumenBiodata) {
    setMenghapus(jenis)
    try {
      await onHapus(jenis)
      toast.success("Dokumen dihapus")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus dokumen")
    } finally {
      setMenghapus(null)
    }
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {slots.map((s) => {
          const ref = s.jenis === "ijazah" ? ijazahRef : kkRef
          const sedangUnggah = uploading === s.jenis
          const sedangHapus = menghapus === s.jenis
          const inputId = `${idPrefix}-${s.jenis}`
          return (
            <div key={s.jenis} className="space-y-2 rounded-lg border border-dashed border-border/70 p-3">
              <div className="flex items-start gap-2">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <Label htmlFor={inputId}>{s.label}</Label>
                  <p className="text-xs text-muted-foreground">{s.hint}</p>
                </div>
              </div>

              {s.url ? (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline">
                    <ExternalLink className="h-3.5 w-3.5" /> Lihat dokumen
                  </a>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={sedangHapus || sedangUnggah}
                    onClick={() => handleHapus(s.jenis)}
                  >
                    {sedangHapus ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Trash2 className="mr-1 h-3.5 w-3.5" />}
                    Hapus
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Belum ada dokumen.</p>
              )}

              <input
                id={inputId}
                ref={ref}
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleFile(s.jenis, e.target.files?.[0], e.target)}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  disabled={sedangUnggah || sedangHapus}
                  onClick={() => setKamera({ jenis: s.jenis, label: s.label })}
                >
                  {sedangUnggah ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Camera className="mr-1 h-3.5 w-3.5" />}
                  Ambil Foto
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={sedangUnggah || sedangHapus}
                  onClick={() => ref.current?.click()}
                >
                  {sedangUnggah ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Upload className="mr-1 h-3.5 w-3.5" />}
                  {s.url ? "Ganti file" : "Unggah file"}
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground">Ambil foto langsung dengan kamera, atau unggah foto/PDF.</p>
            </div>
          )
        })}
      </div>

      <Dialog
        open={!!kamera}
        onOpenChange={(open) => {
          if (!open) setKamera(null)
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Ambil Foto {kamera?.label}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border bg-slate-950">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
                style={menghadap === "user" ? { transform: "scaleX(-1)" } : undefined}
              />
              {!kameraSiap && !errorKamera && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/80 text-sm text-slate-200">
                  <Loader2 className="h-6 w-6 animate-spin" />
                  Menyalakan kamera…
                </div>
              )}
              {errorKamera && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 p-4 text-center text-sm text-slate-200">
                  {errorKamera}
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Pastikan seluruh dokumen terlihat jelas, tidak silau, dan tidak terpotong.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMenghadap((h) => (h === "environment" ? "user" : "environment"))}
                disabled={!kameraSiap}
              >
                <RotateCcw className="mr-1 h-4 w-4" /> Balik Kamera
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setKamera(null)}>
                  Batal
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={tangkapFoto}
                  disabled={!kameraSiap || menangkap || !!uploading}
                >
                  {menangkap ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Camera className="mr-1 h-4 w-4" />}
                  Ambil Foto
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
