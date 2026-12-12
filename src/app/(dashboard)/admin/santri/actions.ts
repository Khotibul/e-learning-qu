"use server"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import bcrypt from "bcryptjs"
import type { StatusSantri, HubunganWali, StatusKehadiranSantri, JenisStatusLog } from "@prisma/client"
import { upsertBiodata, simpanDokumenBiodata, hapusDokumenBiodata, type BiodataInput, type JenisDokumenBiodata } from "@/lib/biodata"
import { bersihkanNomor, cekNisNoSantriUnik, pesanDuplikat } from "@/lib/identitas"

async function requireAdmin() {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Unauthorized")
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true } })
  if (user?.role !== "ADMIN") throw new Error("Forbidden")
  return session.user.id
}

// ─── SANTRI ────────────────────────────────────────────────────────────

export async function getSantris(params: { search?: string; page?: number; limit?: number; status?: string }) {
  await requireAdmin()
  const { search, page = 1, limit = 10, status } = params
  const where: Record<string, unknown> = { deletedAt: null }
  if (status) where.status = status
  if (search) {
    where.OR = [
      { nama: { contains: search, mode: "insensitive" } },
      { nisNo: { contains: search, mode: "insensitive" } },
      { user: { email: { contains: search, mode: "insensitive" } } },
      { siswa: { nis: { contains: search, mode: "insensitive" } } },
      { siswa: { nama: { contains: search, mode: "insensitive" } } },
    ]
  }
  const [data, total] = await Promise.all([
    prisma.santri.findMany({
      where: where as any,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { email: true, isActive: true } },
        siswa: { select: { id: true, nis: true, nama: true, kelas: { select: { nama: true } } } },
        walis: { include: { wali: { select: { id: true, nama: true, hubungan: true, noTelp: true } } } },
      },
    }),
    prisma.santri.count({ where: where as any }),
  ])
  return { data, total, page, limit, totalPages: Math.ceil(total / limit) }
}

/** Daftar siswa aktif yang BELUM terdaftar sebagai santri (untuk pendaftaran dari sekolah). */
export async function getSiswaOpts(search?: string) {
  await requireAdmin()
  const where: Record<string, unknown> = { deletedAt: null, santri: null }
  if (search) {
    where.OR = [
      { nama: { contains: search, mode: "insensitive" } },
      { nis: { contains: search, mode: "insensitive" } },
    ]
  }
  return prisma.siswa.findMany({
    where: where as any,
    select: { id: true, nama: true, nis: true, kelas: { select: { nama: true } }, user: { select: { email: true } } },
    orderBy: { nama: "asc" },
    take: 50,
  })
}

export async function createSantriDariSiswa(data: { siswaId: string; nisNo?: string; tanggalMasuk?: string; catatan?: string }) {
  await requireAdmin()
  const siswa = await prisma.siswa.findUnique({ where: { id: data.siswaId }, include: { santri: { select: { id: true } } } })
  if (!siswa || siswa.deletedAt) throw new Error("Siswa tidak ditemukan")
  if (siswa.santri) throw new Error("Siswa ini sudah terdaftar sebagai santri")
  const nisNo = bersihkanNomor(data.nisNo)
  await cekNisNoSantriUnik(nisNo)
  const santri = await prisma.santri.create({
    data: {
      userId: siswa.userId,
      siswaId: siswa.id,
      nisNo,
      nama: siswa.nama,
      tanggalMasuk: data.tanggalMasuk ? new Date(data.tanggalMasuk) : null,
      catatan: data.catatan || null,
    },
  }).catch((e) => { throw pesanDuplikat(e, `Nomor Induk Santri ${nisNo ?? ""} sudah dipakai`) })
  revalidatePath("/admin/santri")
  return santri
}

export async function createSantriNonformal(data: {
  nama: string
  email: string
  password: string
  nisNo?: string
  noTelp?: string
  tanggalMasuk?: string
  catatan?: string
}) {
  await requireAdmin()
  if (!data.nama || !data.email || !data.password) throw new Error("Nama, email, dan password wajib diisi")
  if (data.password.length < 6) throw new Error("Password minimal 6 karakter")
  const existing = await prisma.user.findUnique({ where: { email: data.email } })
  if (existing) throw new Error("Email sudah terdaftar")
  const nisNo = bersihkanNomor(data.nisNo)
  await cekNisNoSantriUnik(nisNo)
  const hash = await bcrypt.hash(data.password, 12)
  const santri = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { email: data.email, name: data.nama, password: hash, role: "SISWA" },
    })
    return tx.santri.create({
      data: {
        userId: user.id,
        nisNo,
        nama: data.nama,
        tanggalMasuk: data.tanggalMasuk ? new Date(data.tanggalMasuk) : null,
        catatan: data.catatan || null,
      },
    })
  }).catch((e) => { throw pesanDuplikat(e, `Nomor Induk Santri ${nisNo ?? ""} sudah dipakai`) })
  revalidatePath("/admin/santri")
  return santri
}

export async function updateSantri(
  id: string,
  data: { nisNo?: string | null; tanggalMasuk?: string | null; catatan?: string | null; status?: StatusSantri; alasan?: string }
) {
  const actorId = await requireAdmin()
  const santri = await prisma.santri.findUnique({ where: { id } })
  if (!santri || santri.deletedAt) throw new Error("Santri tidak ditemukan")
  const nisNo = data.nisNo === undefined ? undefined : bersihkanNomor(data.nisNo)
  if (nisNo) await cekNisNoSantriUnik(nisNo, id)
  const statusBerubah = data.status !== undefined && data.status !== santri.status
  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.santri.update({
      where: { id },
      data: {
        ...(nisNo !== undefined && { nisNo }),
        ...(data.tanggalMasuk !== undefined && { tanggalMasuk: data.tanggalMasuk ? new Date(data.tanggalMasuk) : null }),
        ...(data.catatan !== undefined && { catatan: data.catatan || null }),
        ...(data.status !== undefined && { status: data.status }),
      },
    })
    if (statusBerubah && data.status) {
      await tx.santriStatusLog.create({
        data: { santriId: id, jenis: "ADMINISTRASI", dari: santri.status, ke: data.status, alasan: data.alasan || null, verifiedBy: actorId },
      })
    }
    return u
  }).catch((e) => { throw pesanDuplikat(e, `Nomor Induk Santri ${nisNo ?? ""} sudah dipakai`) })
  revalidatePath("/admin/santri")
  return updated
}

/** Biodata pribadi/keluarga santri (dipakai dialog edit Admin). */
export async function getSantriDetail(santriId: string) {
  await requireAdmin()
  const santri = await prisma.santri.findUnique({
    where: { id: santriId },
    include: {
      user: { select: { email: true, isActive: true } },
      siswa: { select: { nama: true, nis: true, kelas: { select: { nama: true } } } },
      walis: { include: { wali: { select: { nama: true } } } },
    },
  })
  if (!santri) throw new Error("Santri tidak ditemukan")
  const biodata = await prisma.biodataOrang.findUnique({ where: { userId: santri.userId } })
  return { santri, biodata }
}

export async function getSantriBiodata(santriId: string) {
  await requireAdmin()
  const santri = await prisma.santri.findUnique({ where: { id: santriId }, select: { userId: true } })
  if (!santri) throw new Error("Santri tidak ditemukan")
  return prisma.biodataOrang.findUnique({ where: { userId: santri.userId } })
}

/** Admin mengisi/memperbarui biodata santri. */
export async function simpanBiodataSantri(santriId: string, data: BiodataInput) {
  await requireAdmin()
  const santri = await prisma.santri.findUnique({ where: { id: santriId }, select: { userId: true } })
  if (!santri) throw new Error("Santri tidak ditemukan")
  const result = await upsertBiodata(santri.userId, data, "admin")
  revalidatePath("/admin/santri")
  return result
}

/** Admin mengunggah ijazah/KK santri. */
export async function unggahDokumenSantri(santriId: string, jenis: JenisDokumenBiodata, formData: FormData) {
  await requireAdmin()
  const santri = await prisma.santri.findUnique({ where: { id: santriId }, select: { userId: true } })
  if (!santri) throw new Error("Santri tidak ditemukan")
  const file = formData.get("file")
  if (!(file instanceof File)) throw new Error("File belum dipilih")
  const result = await simpanDokumenBiodata(santri.userId, jenis, file)
  revalidatePath("/admin/santri")
  return result
}

/** Admin melepas ijazah/KK santri. */
export async function hapusDokumenSantri(santriId: string, jenis: JenisDokumenBiodata) {
  await requireAdmin()
  const santri = await prisma.santri.findUnique({ where: { id: santriId }, select: { userId: true } })
  if (!santri) throw new Error("Santri tidak ditemukan")
  await hapusDokumenBiodata(santri.userId, jenis)
  revalidatePath("/admin/santri")
  return { success: true }
}

export async function updateKeberadaan(
  id: string,
  keberadaan: StatusKehadiranSantri,
  alasan?: string
) {
  const actorId = await requireAdmin()
  const santri = await prisma.santri.findUnique({ where: { id } })
  if (!santri || santri.deletedAt) throw new Error("Santri tidak ditemukan")
  if (santri.keberadaan === keberadaan) return santri
  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.santri.update({ where: { id }, data: { keberadaan } })
    await tx.santriStatusLog.create({
      data: { santriId: id, jenis: "KEBERADAAN", dari: santri.keberadaan, ke: keberadaan, alasan: alasan || null, verifiedBy: actorId },
    })
    return u
  })
  revalidatePath("/admin/santri")
  return updated
}

export async function getSantriStatusLog(santriId: string, jenis?: JenisStatusLog) {
  await requireAdmin()
  const where: Record<string, unknown> = { santriId }
  if (jenis) where.jenis = jenis
  return prisma.santriStatusLog.findMany({
    where: where as any,
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { santri: { select: { id: true, nama: true } } },
  })
}

/** Soft-delete — akun User & data siswa TIDAK dihapus (identitas utama dipertahankan). */
export async function deleteSantri(id: string) {
  await requireAdmin()
  const santri = await prisma.santri.findUnique({ where: { id } })
  if (!santri || santri.deletedAt) throw new Error("Santri tidak ditemukan")
  await prisma.santri.update({ where: { id }, data: { deletedAt: new Date() } })
  revalidatePath("/admin/santri")
}

// ─── WALI SANTRI ───────────────────────────────────────────────────────

export async function getWaliOpts(search?: string) {
  await requireAdmin()
  const where: Record<string, unknown> = { deletedAt: null }
  if (search) {
    where.OR = [
      { nama: { contains: search, mode: "insensitive" } },
      { noTelp: { contains: search, mode: "insensitive" } },
    ]
  }
  return prisma.waliSantri.findMany({
    where: where as any,
    select: { id: true, nama: true, hubungan: true, noTelp: true, _count: { select: { anak: true } } },
    orderBy: { nama: "asc" },
    take: 50,
  })
}

export async function createWali(data: { nama: string; hubungan: HubunganWali; noTelp?: string; alamat?: string }) {
  await requireAdmin()
  if (!data.nama) throw new Error("Nama wali wajib diisi")
  const wali = await prisma.waliSantri.create({
    data: { nama: data.nama, hubungan: data.hubungan, noTelp: data.noTelp || null, alamat: data.alamat || null },
  })
  revalidatePath("/admin/santri")
  return wali
}

export async function updateWali(id: string, data: { nama?: string; hubungan?: HubunganWali; noTelp?: string | null; alamat?: string | null }) {
  await requireAdmin()
  const wali = await prisma.waliSantri.findUnique({ where: { id } })
  if (!wali || wali.deletedAt) throw new Error("Wali tidak ditemukan")
  const updated = await prisma.waliSantri.update({
    where: { id },
    data: {
      ...(data.nama !== undefined && { nama: data.nama }),
      ...(data.hubungan !== undefined && { hubungan: data.hubungan }),
      ...(data.noTelp !== undefined && { noTelp: data.noTelp || null }),
      ...(data.alamat !== undefined && { alamat: data.alamat || null }),
    },
  })
  revalidatePath("/admin/santri")
  return updated
}

export async function deleteWali(id: string) {
  await requireAdmin()
  const wali = await prisma.waliSantri.findUnique({ where: { id } })
  if (!wali || wali.deletedAt) throw new Error("Wali tidak ditemukan")
  await prisma.waliSantri.update({ where: { id }, data: { deletedAt: new Date() } })
  revalidatePath("/admin/santri")
}

export async function assignWaliToSantri(santriId: string, waliId: string, isPrimary = false) {
  await requireAdmin()
  const [santri, wali] = await Promise.all([
    prisma.santri.findUnique({ where: { id: santriId } }),
    prisma.waliSantri.findUnique({ where: { id: waliId } }),
  ])
  if (!santri || santri.deletedAt) throw new Error("Santri tidak ditemukan")
  if (!wali || wali.deletedAt) throw new Error("Wali tidak ditemukan")
  const existing = await prisma.santriWali.findUnique({ where: { santriId_waliId: { santriId, waliId } } })
  if (existing) throw new Error("Wali ini sudah terhubung ke santri")
  await prisma.$transaction(async (tx) => {
    if (isPrimary) {
      await tx.santriWali.updateMany({ where: { santriId }, data: { isPrimary: false } })
    }
    await tx.santriWali.create({ data: { santriId, waliId, isPrimary } })
  })
  revalidatePath("/admin/santri")
}

export async function unassignWaliFromSantri(santriId: string, waliId: string) {
  await requireAdmin()
  await prisma.santriWali.deleteMany({ where: { santriId, waliId } })
  revalidatePath("/admin/santri")
}
