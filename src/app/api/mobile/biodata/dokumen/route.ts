import { getMobileUser } from "@/lib/mobile-auth"
import { simpanDokumenBiodata, hapusDokumenBiodata, type JenisDokumenBiodata } from "@/lib/biodata"
import { createAuditLog } from "@/lib/audit"
import { rateLimit, getClientIp } from "@/lib/rate-limit"
import { options, ok, fail } from "../../admin/_lib"

export async function OPTIONS() {
  return options()
}

// ── Dokumen biodata milik sendiri (ijazah/SKL & Kartu Keluarga) ──
// POST   multipart/form-data: field `file` + `jenis` (ijazah|kk)
// DELETE ?jenis=ijazah|kk (atau body JSON { jenis })
// Berkas disimpan sebagai Upload PRIVAT: hanya pemilik & Admin.

function jenisValid(v: unknown): v is JenisDokumenBiodata {
  return v === "ijazah" || v === "kk"
}

function pesanValidasi(msg: string) {
  return msg.startsWith("Ukuran") || msg.startsWith("Format") || msg.startsWith("File") || msg.startsWith("Jenis")
}

export async function POST(req: Request) {
  const user = await getMobileUser(req)
  if (!user) return fail("Unauthorized", 401)
  const rl = rateLimit(`dokumen-biodata:${getClientIp(req)}:${user.id}`, 20, 60000)
  if (!rl.success) return fail("Too many requests", 429)
  try {
    const form = await req.formData()
    const jenis = form.get("jenis") ?? new URL(req.url).searchParams.get("jenis")
    if (!jenisValid(jenis)) return fail("Jenis dokumen harus ijazah atau kk", 400)
    const file = form.get("file")
    if (!(file instanceof File)) return fail("Field file wajib (multipart/form-data)", 400)

    const hasil = await simpanDokumenBiodata(user.id, jenis, file)
    await createAuditLog({
      userId: user.id,
      action: jenis === "ijazah" ? "BIODATA_IJAZAH_UPDATE" : "BIODATA_KK_UPDATE",
      entity: "BiodataOrang",
      entityId: user.id,
      detail: { size: file.size, mime: file.type },
    })
    return ok({ success: true, jenis, url: hasil.url })
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Gagal mengunggah dokumen"
    if (pesanValidasi(msg)) return fail(msg, 400)
    console.error(e)
    return fail("Gagal mengunggah dokumen: " + msg)
  }
}

export async function DELETE(req: Request) {
  const user = await getMobileUser(req)
  if (!user) return fail("Unauthorized", 401)
  try {
    const body = await req.json().catch(() => ({}) as { jenis?: unknown })
    const jenis = new URL(req.url).searchParams.get("jenis") ?? body.jenis
    if (!jenisValid(jenis)) return fail("Jenis dokumen harus ijazah atau kk", 400)

    await hapusDokumenBiodata(user.id, jenis)
    await createAuditLog({
      userId: user.id,
      action: jenis === "ijazah" ? "BIODATA_IJAZAH_HAPUS" : "BIODATA_KK_HAPUS",
      entity: "BiodataOrang",
      entityId: user.id,
    })
    return ok({ success: true, jenis })
  } catch (e) {
    console.error(e)
    return fail("Gagal menghapus dokumen")
  }
}
