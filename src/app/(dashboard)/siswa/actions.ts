"use server"

import { ymd, ym } from "@/lib/utils"

import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import bcrypt from "bcryptjs"
import { trackMateriOpened, trackMateriCompleted, trackAssessmentDimulai, trackAssessmentSelesai } from "@/lib/agents/learning-analytics"
import { getKebijakanHarian, ajukanAbsensiManual } from "@/lib/absensi-harian"
import { isAssessmentLocked } from "@/lib/assessment-guard"
import { upsertBiodata, simpanDokumenBiodata, hapusDokumenBiodata, type BiodataInput, type JenisDokumenBiodata } from "@/lib/biodata"
import { bersihkanNomor, cekIdentitasSiswa } from "@/lib/identitas"

export async function getCurrentSiswa() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
    include: {
      kelas: true,
      user: true,
    },
  })
  return siswa
}

export async function getDashboardStats() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
    include: {
      kelas: true,
    },
  })

  if (!siswa) redirect("/login")

  const activeSemester = await prisma.semester.findFirst({
    where: { isAktif: true },
    include: { tahunAjaran: true },
  })

  const avgNilai = await prisma.nilai.aggregate({
    where: { siswaId: siswa.id },
    _avg: { nilai: true },
  })

  const [ujianAktif, tugasAktif] = !siswa.kelasId
    ? [0, 0]
    : await Promise.all([
        prisma.ujian.count({
          where: { kelasId: siswa.kelasId, isLatihan: false, status: "AKTIF", deletedAt: null },
        }),
        prisma.ujian.count({
          where: { kelasId: siswa.kelasId, isLatihan: true, status: "AKTIF", deletedAt: null },
        }),
      ])

  const pengumuman = await prisma.pengumuman.findMany({
    where: {
      OR: [
        { kelasId: siswa.kelasId },
        { tipe: "UMUM" },
      ],
      deletedAt: null,
    },
    orderBy: { createdAt: "desc" },
    take: 3,
    include: { user: { select: { name: true } } },
  })

  return {
    nama: siswa.nama,
    kelas: siswa.kelas?.nama ?? "-",
    semester: activeSemester ? `${activeSemester.nama} (${activeSemester.tahunAjaran.nama})` : "-",
    nilaiRataRata: avgNilai._avg.nilai ?? 0,
    ujianAktif,
    tugasAktif,
    pengumuman: pengumuman.map((p) => ({
      id: p.id,
      judul: p.judul,
      isi: p.isi,
      createdAt: p.createdAt.toISOString(),
      author: p.user.name ?? "-",
    })),
  }
}

export async function getUjianList(status?: string) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
  })

  if (!siswa?.kelasId) throw new Error("Kelas not assigned")

  const where: any = {
    kelasId: siswa.kelasId,
    isLatihan: false,
    deletedAt: null,
  }

  if (status && status !== "SEMUA") {
    where.status = status as any
  }

  const ujians = await prisma.ujian.findMany({
    where,
    select: {
      id: true, nama: true, tanggal: true, durasi: true, status: true, jumlahSoal: true, nilaiMinimum: true,
      mataPelajaran: { select: { nama: true } },
      kelas: { select: { nama: true } },
      semester: { select: { nama: true } },
      _count: { select: { jawabanUjian: { where: { siswaId: siswa.id } } } },
    },
    orderBy: { tanggal: "desc" },
    take: 50,
  })

  return ujians.map((u) => ({
    id: u.id,
    nama: u.nama,
    mapel: u.mataPelajaran.nama,
    kelas: u.kelas.nama,
    semester: u.semester.nama,
    tanggal: u.tanggal.toISOString(),
    durasi: u.durasi,
    status: u.status,
    sudahDikerjakan: u._count.jawabanUjian > 0,
    jumlahSoal: u.jumlahSoal,
    nilaiMinimum: u.nilaiMinimum,
  }))
}

export async function getUjianDetail(ujianId: string) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
  })
  if (!siswa) redirect("/login")

  const ujian = await prisma.ujian.findUnique({
    where: { id: ujianId },
    include: {
      mataPelajaran: { select: { nama: true } },
      ujianSoal: {
        orderBy: { nomor: "asc" },
        include: {
          soal: true,
        },
      },
    },
  })

  if (!ujian) throw new Error("Ujian not found")
  if (ujian.kelasId !== siswa.kelasId) throw new Error("Ujian not found")

  return {
    id: ujian.id,
    nama: ujian.nama,
    mapel: ujian.mataPelajaran.nama,
    durasi: ujian.durasi,
    jumlahSoal: ujian.jumlahSoal,
    fullscreen: ujian.fullscreen,
    disableCopy: ujian.disableCopy,
    disablePaste: ujian.disablePaste,
    randomSoal: ujian.randomSoal,
    randomJawaban: ujian.randomJawaban,
    nilaiMinimum: ujian.nilaiMinimum,
    status: ujian.status,
    soal: ujian.ujianSoal.map((us) => ({
      id: us.soal.id,
      nomor: us.nomor,
      pertanyaan: us.soal.pertanyaan,
      gambar: us.soal.gambar,
      jenisSoal: us.soal.jenisSoal,
      tingkatKesulitan: us.soal.tingkatKesulitan,
      pilihanGanda: us.soal.pilihanGanda as { label: string; value: string }[] | null,
      poin: us.soal.poin,
    })),
  }
}

export async function startUjian(ujianId: string) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
  })

  if (!siswa) redirect("/login")

  const ujian = await prisma.ujian.findUnique({
    where: { id: ujianId },
    include: {
      ujianSoal: {
        orderBy: { nomor: "asc" },
      },
    },
  })

  if (!ujian) throw new Error("Ujian not found")
  if (ujian.kelasId !== siswa.kelasId) throw new Error("Ujian not found")

  if (ujian.status !== "AKTIF") {
    return { error: "Ujian tidak aktif" }
  }

  if (await isAssessmentLocked(ujianId, siswa.id)) {
    return { error: "Ujian ini sudah dinilai" }
  }

  const existing = await prisma.jawabanUjian.findFirst({
    where: { ujianId, siswaId: siswa.id },
  })

  if (existing) {
    return { alreadyStarted: true }
  }

  await prisma.jawabanUjian.createMany({
    data: ujian.ujianSoal.map((us) => ({
      ujianId: ujian.id,
      siswaId: siswa.id,
      soalId: us.soalId,
    })),
    skipDuplicates: true,
  })

  revalidatePath(`/siswa/ujian/${ujianId}`)
  return { alreadyStarted: false }
}

export async function autoSaveJawaban(
  ujianId: string,
  answers: Record<string, string>,
  raguRagu: string[]
) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
  })

  if (!siswa) redirect("/login")

  if (await isAssessmentLocked(ujianId, siswa.id)) {
    return { success: false as const, error: "Ujian ini sudah dinilai" }
  }

  const allowedSoal = await prisma.ujianSoal.findMany({
    where: { ujianId },
    select: { soalId: true },
  })
  const allowedIds = new Set(allowedSoal.map((a) => a.soalId))

  const entries = Object.entries(answers).filter(([key]) => {
    const parentId = key.split("::sub::")[0]
    return allowedIds.has(parentId)
  })
  if (entries.length > 0) {
    await prisma.$transaction(
      entries.map(([soalId, jawaban]) => {
        const parentId = soalId.split("::sub::")[0]
        return prisma.jawabanUjian.upsert({
          where: { ujianId_siswaId_soalId: { ujianId, siswaId: siswa.id, soalId: parentId } },
          update: { jawaban, raguRagu: raguRagu.includes(soalId) },
          create: { ujianId, siswaId: siswa.id, soalId: parentId, jawaban, raguRagu: raguRagu.includes(soalId) },
        })
      })
    )
  }

  return { success: true as const }
}

export async function submitUjian(ujianId: string) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
  })

  if (!siswa) redirect("/login")

  const ujian = await prisma.ujian.findUnique({
    where: { id: ujianId },
    include: {
      ujianSoal: {
        include: { soal: true },
      },
    },
  })

  if (!ujian) throw new Error("Ujian not found")
  if (ujian.kelasId !== siswa.kelasId) throw new Error("Ujian not found")

  if (await isAssessmentLocked(ujianId, siswa.id)) {
    return { error: "Ujian ini sudah dinilai dan tidak dapat dikerjakan ulang" }
  }

  const jawabans = await prisma.jawabanUjian.findMany({
    where: { ujianId, siswaId: siswa.id },
  })

  let totalPoin = 0
  let perolehPoin = 0
  const hasilSoal: { nomor: number; jawaban: string | null; jawabanBenar: string; isCorrect: boolean; poin: number }[] = []
  const pendingUpdates: ReturnType<typeof prisma.jawabanUjian.update>[] = []

  for (const us of ujian.ujianSoal) {
    const jawab = jawabans.find((j) => j.soalId === us.soal.id)
    const jawabanUser = jawab?.jawaban ?? ""
    const jawabanBenar = us.soal.jawaban
    const poin = us.soal.poin
    totalPoin += poin

    let isCorrect = false
    if (us.soal.jenisSoal === "PILIHAN_GANDA" || us.soal.jenisSoal === "TRUE_FALSE") {
      isCorrect = jawabanUser === jawabanBenar
    } else if (us.soal.jenisSoal === "ISIAN_SINGKAT") {
      isCorrect = jawabanUser.toLowerCase().trim() === jawabanBenar.toLowerCase().trim()
    } else {
      isCorrect = jawabanUser.trim() === jawabanBenar.trim()
    }

    if (isCorrect) perolehPoin += poin

    if (jawab) {
      pendingUpdates.push(
        prisma.jawabanUjian.update({
          where: { id: jawab.id },
          data: { isCorrect, poin: isCorrect ? poin : 0 },
        }) as never
      )
    }

    hasilSoal.push({ nomor: us.nomor, jawaban: jawabanUser, jawabanBenar, isCorrect, poin })
  }

  if (pendingUpdates.length > 0) await prisma.$transaction(pendingUpdates)

  const nilaiAkhir = totalPoin > 0 ? Math.round((perolehPoin / totalPoin) * 100) : 0

  await prisma.nilai.upsert({
    where: { siswaId_ujianId: { siswaId: siswa.id, ujianId: ujian.id } },
    update: {
      nilai: nilaiAkhir,
      keterangan: `Nilai ${ujian.nama}`,
    },
    create: {
      siswaId: siswa.id,
      ujianId: ujian.id,
      mataPelajaranId: ujian.mataPelajaranId,
      semesterId: ujian.semesterId,
      nilai: nilaiAkhir,
      jenis: ujian.isLatihan ? "LATIHAN" : "UJIAN",
      keterangan: `Nilai ${ujian.nama}`,
    },
  })

  revalidatePath(`/siswa/ujian/${ujianId}`)
  revalidatePath("/siswa/nilai")

  return {
    nilai: nilaiAkhir,
    totalPoin,
    perolehPoin,
    jumlahSoal: ujian.jumlahSoal,
    jumlahBenar: hasilSoal.filter((h) => h.isCorrect).length,
    hasilSoal,
  }
}

export async function getLatihanList() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
  })

  if (!siswa?.kelasId) throw new Error("Kelas not assigned")

  const latihans = await prisma.ujian.findMany({
    where: {
      kelasId: siswa.kelasId,
      isLatihan: true,
      status: "AKTIF",
      deletedAt: null,
    },
    select: {
      id: true, nama: true, jumlahSoal: true, durasi: true,
      mataPelajaran: { select: { nama: true } },
      _count: { select: { jawabanUjian: { where: { siswaId: siswa.id } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  })

  return latihans.map((l) => ({
    id: l.id,
    nama: l.nama,
    mapel: l.mataPelajaran.nama,
    jumlahSoal: l.jumlahSoal,
    durasi: l.durasi,
    sudahDikerjakan: l._count.jawabanUjian > 0,
  }))
}

export async function getNilaiList(semesterId?: string) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
  })

  if (!siswa) redirect("/login")

  const where: any = { siswaId: siswa.id }
  if (semesterId) where.semesterId = semesterId

  const nilais = await prisma.nilai.findMany({
    where,
    select: {
      id: true, nilai: true, jenis: true, keterangan: true, createdAt: true,
      mataPelajaran: { select: { nama: true } },
      semester: { select: { nama: true } },
      ujian: { select: { nama: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  })

  const semesters = await prisma.semester.findMany({
    where: { deletedAt: null },
    include: { tahunAjaran: { select: { nama: true } } },
    orderBy: { createdAt: "desc" },
  })

  return {
    nilais: nilais.map((n) => ({
      id: n.id,
      mapel: n.mataPelajaran.nama,
      semester: n.semester.nama,
      jenis: n.jenis,
      nilai: n.nilai,
      keterangan: n.keterangan,
      tanggal: n.createdAt.toISOString(),
    })),
    semesters: semesters.map((s) => ({
      id: s.id,
      nama: `${s.nama} (${s.tahunAjaran.nama})`,
    })),
  }
}

export async function getRankingList(kelasId?: string, semesterId?: string) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
    include: { kelas: true },
  })

  if (!siswa) redirect("/login")

  const whereKelas: any = {}
  if (kelasId) {
    whereKelas.kelasId = kelasId
  } else if (siswa.kelasId) {
    whereKelas.kelasId = siswa.kelasId
  }

  const whereNilai: any = {}
  if (semesterId) whereNilai.semesterId = semesterId

  // Optimized: ambil daftar siswa tanpa include nilai (hindari load ribuan row)
  const semuaSiswa = await prisma.siswa.findMany({
    where: { ...whereKelas, deletedAt: null },
    select: { id: true, nama: true, kelas: { select: { nama: true } } },
    orderBy: { nama: "asc" },
    take: 200,
  })
  const siswaIds = semuaSiswa.map((s) => s.id)

  const [nilaiAgg, ujianIdsRaw] = await Promise.all([
    siswaIds.length > 0
      ? prisma.nilai.groupBy({
          by: ["siswaId"],
          where: { siswaId: { in: siswaIds }, deletedAt: null, ...(semesterId ? { semesterId } : {}) },
          _avg: { nilai: true },
          _count: { _all: true },
        })
      : Promise.resolve([] as { siswaId: string; _avg: { nilai: number | null }; _count: { _all: number } }[]),
    siswaIds.length > 0
      ? prisma.nilai.findMany({
          where: { siswaId: { in: siswaIds }, deletedAt: null, ...(semesterId ? { semesterId } : {}), ujianId: { not: null } },
          select: { ujianId: true },
          distinct: ["ujianId"],
          take: 100,
        })
      : Promise.resolve([] as { ujianId: string | null }[]),
  ])
  const completedUjianIds = ujianIdsRaw.map((r) => r.ujianId).filter((id): id is string => !!id)

  let waktuMap: Record<string, number> = {}
  if (completedUjianIds.length > 0 && siswaIds.length > 0) {
    const jawabanTiming = await prisma.jawabanUjian.groupBy({
      by: ["siswaId", "ujianId"],
      _min: { createdAt: true },
      _max: { updatedAt: true },
      where: { siswaId: { in: siswaIds }, ujianId: { in: completedUjianIds } },
    })
    for (const jt of jawabanTiming) {
      if (jt._min.createdAt && jt._max.updatedAt) {
        const diffMs = jt._max.updatedAt.getTime() - jt._min.createdAt.getTime()
        waktuMap[jt.siswaId] = (waktuMap[jt.siswaId] ?? 0) + diffMs
      }
    }
  }

  const nilaiMap = new Map(nilaiAgg.map((n) => [n.siswaId, { avg: n._avg.nilai ?? 0, count: n._count._all }]))

  const kelasData = await prisma.kelas.findMany({
    where: { deletedAt: null },
    select: { id: true, nama: true },
  })

  const rankingData = semuaSiswa
    .map((s) => {
      const agg = nilaiMap.get(s.id)
      return {
        id: s.id,
        nama: s.nama,
        kelas: s.kelas?.nama ?? "-",
        nilaiCount: agg?.count ?? 0,
        rataRata: agg?.avg ?? 0,
        totalWaktu: waktuMap[s.id] ?? 0,
      }
    })
    .sort((a, b) => b.rataRata - a.rataRata || a.totalWaktu - b.totalWaktu)
    .map((item, index) => ({
      ...item,
      peringkat: index + 1,
      isCurrentUser: item.id === siswa.id,
    }))

  const semesters = await prisma.semester.findMany({
    where: { deletedAt: null },
    include: { tahunAjaran: { select: { nama: true } } },
    orderBy: { createdAt: "desc" },
  })

  return {
    ranking: rankingData,
    kelasList: kelasData,
    semesters: semesters.map((s) => ({
      id: s.id,
      nama: `${s.nama} (${s.tahunAjaran.nama})`,
    })),
  }
}

// ─── PENGATURAN (PROFIL) ─────────────────────────────────────

export async function getSiswaProfile() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  return prisma.siswa.findUnique({
    where: { userId: session.user.id },
    include: { user: { select: { id: true, email: true, name: true, image: true } }, kelas: { select: { nama: true } } },
  })
}

export async function updateSiswaProfile(data: {
  nama?: string
  nis?: string
  nisn?: string
  alamat?: string
  noTelp?: string
}) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const sendiri = await prisma.siswa.findUnique({ where: { userId: session.user.id }, select: { id: true } })
  const nis = data.nis === undefined ? undefined : bersihkanNomor(data.nis)
  const nisn = data.nisn === undefined ? undefined : bersihkanNomor(data.nisn)
  await cekIdentitasSiswa({ nis, nisn }, sendiri?.id)

  const result = await prisma.$transaction(async (tx) => {
    const siswa = await tx.siswa.update({
      where: { userId: session.user.id },
      data: {
        ...(data.nama !== undefined && { nama: data.nama }),
        ...(nis !== undefined && { nis }),
        ...(nisn !== undefined && { nisn }),
        ...(data.alamat !== undefined && { alamat: data.alamat || null }),
        ...(data.noTelp !== undefined && { noTelp: data.noTelp || null }),
      },
    })
    if (data.nama) {
      await tx.user.update({
        where: { id: session.user.id },
        data: { name: data.nama },
      })
    }
    return siswa
  })
  revalidatePath("/(dashboard)/siswa/pengaturan")
  return result
}

/** Biodata pribadi/keluarga milik siswa login (diisi sendiri di Pengaturan). */
export async function getSiswaBiodata() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  return prisma.biodataOrang.findUnique({ where: { userId: session.user.id } })
}

export async function updateSiswaBiodata(data: BiodataInput) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const result = await upsertBiodata(session.user.id, data, "self")
  revalidatePath("/(dashboard)/siswa/pengaturan")
  return result
}

/** Unggah ijazah/KK milik siswa login (disimpan sebagai Upload PRIVAT). */
export async function unggahDokumenBiodataSiswa(jenis: JenisDokumenBiodata, formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const file = formData.get("file")
  if (!(file instanceof File)) throw new Error("File belum dipilih")
  const result = await simpanDokumenBiodata(session.user.id, jenis, file)
  revalidatePath("/(dashboard)/siswa/pengaturan")
  return result
}

/** Hapus (lepas) ijazah/KK milik siswa login. */
export async function hapusDokumenBiodataSiswa(jenis: JenisDokumenBiodata) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  await hapusDokumenBiodata(session.user.id, jenis)
  revalidatePath("/(dashboard)/siswa/pengaturan")
  return { success: true }
}

export async function updateSiswaPassword(data: { passwordLama: string; passwordBaru: string }) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { password: true },
  })
  if (!user?.password) throw new Error("Akun ini tidak memiliki password (mungkin menggunakan Google SSO)")

  const isValid = await bcrypt.compare(data.passwordLama, user.password)
  if (!isValid) throw new Error("Password lama tidak sesuai")

  const hashed = await bcrypt.hash(data.passwordBaru, 12)
  await prisma.user.update({
    where: { id: session.user.id },
    data: { password: hashed },
  })
  return { success: true }
}

// ─── MATERI ──────────────────────────────────────────────────

export async function getSiswaMateris() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
    select: { kelasId: true },
  })
  if (!siswa?.kelasId) return []

  const pengajarans = await prisma.pengajaran.findMany({
    where: { kelasId: siswa.kelasId, deletedAt: null, mataPelajaran: { deletedAt: null } },
    include: { mataPelajaran: { select: { id: true, nama: true, kode: true } } },
  })
  const mapels = [...new Map(pengajarans.map((p) => [p.mataPelajaran.id, p.mataPelajaran])).values()]

  const mapelIds = mapels.map((m) => m.id)
  const materis = await prisma.materi.findMany({
    where: { mataPelajaranId: { in: mapelIds }, deletedAt: null },
    include: {
      mataPelajaran: { select: { id: true, nama: true } },
      guru: { select: { nama: true } },
    },
    orderBy: { createdAt: "desc" },
  })

  const grouped: Record<string, { mapel: { id: string; nama: string }; items: typeof materis }> = {}
  for (const m of mapels) {
    grouped[m.id] = { mapel: m, items: [] }
  }
  for (const mat of materis) {
    if (grouped[mat.mataPelajaranId]) {
      grouped[mat.mataPelajaranId].items.push(mat)
    }
  }

  return Object.values(grouped).filter((g) => g.items.length > 0)
}

export async function trackOpenMateri(materiId: string) {
  const session = await auth()
  if (!session?.user?.id) return
  const siswa = await prisma.siswa.findUnique({ where: { userId: session.user.id }, select: { id: true } })
  if (!siswa) return
  const materi = await prisma.materi.findUnique({ where: { id: materiId }, select: { mataPelajaranId: true } })
  trackMateriOpened(siswa.id, materiId, materi?.mataPelajaranId ?? undefined).catch(() => {})
}

export async function trackCompleteMateri(materiId: string, durationMs?: number) {
  const session = await auth()
  if (!session?.user?.id) return
  const siswa = await prisma.siswa.findUnique({ where: { userId: session.user.id }, select: { id: true } })
  if (!siswa) return
  const materi = await prisma.materi.findUnique({ where: { id: materiId }, select: { mataPelajaranId: true } })
  trackMateriCompleted(siswa.id, materiId, materi?.mataPelajaranId ?? undefined, durationMs).catch(() => {})
}

// ─── STRUKTUR KELAS ──────────────────────────────────────────

export async function getStrukturKelas() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
    select: { kelasId: true },
  })
  if (!siswa?.kelasId) return null

  const kelas = await prisma.kelas.findUnique({
    where: { id: siswa.kelasId },
    include: {
      guru: { select: { nama: true } },
      siswas: {
        where: { deletedAt: null },
        select: { id: true, nama: true, jabatan: true },
        orderBy: { nama: "asc" },
      },
    },
  })
  return kelas
}

// ─── JADWAL PIKET ────────────────────────────────────────────

export async function getJadwalPiketSiswa() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
    select: { id: true, kelasId: true },
  })
  if (!siswa?.kelasId) return null

  const kelas = await prisma.kelas.findUnique({
    where: { id: siswa.kelasId },
    select: { nama: true },
  })

  const jadwalPiket = await prisma.jadwalPiket.findMany({
    where: { kelasId: siswa.kelasId },
    include: { siswa: { select: { id: true, nama: true } } },
    orderBy: [{ hari: "asc" }, { siswa: { nama: "asc" } }],
  })

  return { kelas, jadwalPiket }
}

// ─── JADWAL PELAJARAN ────────────────────────────────────────

export async function getJadwalPelajaranSiswa() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
    select: { kelasId: true },
  })
  if (!siswa?.kelasId) return null

  const kelas = await prisma.kelas.findUnique({
    where: { id: siswa.kelasId },
    select: { nama: true },
  })

  const jadwalPelajaran = await prisma.jadwalPelajaran.findMany({
    where: { kelasId: siswa.kelasId, deletedAt: null },
    include: { mataPelajaran: { select: { nama: true } } },
    orderBy: [{ hari: "asc" }, { jamMulai: "asc" }],
  })

  return { kelas, jadwalPelajaran }
}

// ─── IURAN ────────────────────────────────────────────────────

export async function getIuranSiswa() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
    select: { id: true, kelasId: true },
  })
  if (!siswa?.kelasId) return null

  const kelas = await prisma.kelas.findUnique({
    where: { id: siswa.kelasId },
    select: { nama: true },
  })

  const iuran = await prisma.iuran.findMany({
    where: { kelasId: siswa.kelasId, deletedAt: null },
    include: {
      pembayaran: {
        where: { siswaId: siswa.id },
      },
    },
    orderBy: { createdAt: "desc" },
  })

  return {
    kelas,
    siswaId: siswa.id,
    iuran: iuran.map((i) => ({
      ...i,
      pembayaran: i.pembayaran.map((p) => ({
        id: p.id,
        siswaId: p.siswaId,
        status: p.status,
        jumlah: p.jumlah,
        keterangan: p.keterangan,
        dibayarPada: p.tanggalBayar,
      })),
    })),
  }
}

export async function bayarIuran(iuranId: string, data: { nominal?: number; keterangan?: string }) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id },
    select: { id: true, kelasId: true },
  })
  if (!siswa) throw new Error("Siswa tidak ditemukan")

  const iuran = await prisma.iuran.findUnique({
    where: { id: iuranId },
    select: { kelasId: true, nominal: true },
  })
  if (!iuran || iuran.kelasId !== siswa.kelasId) throw new Error("Iuran tidak ditemukan")

  const nominal = data.nominal && data.nominal > 0 ? data.nominal : iuran.nominal

  await prisma.pembayaranIuran.upsert({
    where: { iuranId_siswaId: { iuranId, siswaId: siswa.id } },
    update: {
      jumlah: nominal,
      status: "MENUNGGU",
      keterangan: data.keterangan || null,
    },
    create: {
      iuranId,
      siswaId: siswa.id,
      jumlah: nominal,
      status: "MENUNGGU",
      keterangan: data.keterangan || null,
    },
  })
  revalidatePath("/(dashboard)/siswa/iuran")
  return { success: true }
}

// ─── BENDAHARA HELPER ─────────────────────────────────────────

async function getCurrentBendahara() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id, jabatan: "BENDAHARA" },
  })
  if (!siswa) throw new Error("Hanya bendahara yang dapat mengakses fitur ini")
  return siswa
}

// ─── BENDAHARA: IURAN ─────────────────────────────────────────

export async function getBendaharaIuran() {
  const siswa = await getCurrentBendahara()
  if (!siswa.kelasId) throw new Error("Anda belum memiliki kelas")
  return prisma.iuran.findMany({
    where: { kelasId: siswa.kelasId, deletedAt: null },
    include: {
      _count: { select: { pembayaran: true } },
      pembayaran: {
        include: { siswa: { select: { id: true, nama: true } } },
      },
    },
    orderBy: { createdAt: "desc" },
  })
}

export async function createBendaharaIuran(data: {
  nama: string; nominal: number; tenggat?: string; deskripsi?: string
}) {
  const siswa = await getCurrentBendahara()
  if (!siswa.kelasId) throw new Error("Anda belum memiliki kelas")
  await prisma.iuran.create({
    data: {
      kelasId: siswa.kelasId,
      nama: data.nama,
      nominal: data.nominal,
      tenggat: data.tenggat ? new Date(`${data.tenggat}T23:59:59`) : null,
      deskripsi: data.deskripsi || null,
    },
  })
  revalidatePath("/(dashboard)/siswa/bendahara")
  return { success: true }
}

export async function deleteBendaharaIuran(id: string) {
  const siswa = await getCurrentBendahara()
  const iuran = await prisma.iuran.findUnique({
    where: { id },
    select: { kelasId: true },
  })
  if (!iuran || iuran.kelasId !== siswa.kelasId) throw new Error("Akses ditolak")
  await prisma.iuran.update({ where: { id }, data: { deletedAt: new Date() } })
  revalidatePath("/(dashboard)/siswa/bendahara")
  return { success: true }
}

export async function recordBendaharaPembayaranIuran(iuranId: string, siswaId: string) {
  const siswa = await getCurrentBendahara()
  if (!siswa.kelasId) throw new Error("Anda belum memiliki kelas")
  const iuran = await prisma.iuran.findUnique({
    where: { id: iuranId },
    select: { kelasId: true, nominal: true },
  })
  if (!iuran || iuran.kelasId !== siswa.kelasId) throw new Error("Akses ditolak")
  const target = await prisma.siswa.findFirst({
    where: { id: siswaId, kelasId: siswa.kelasId, deletedAt: null },
    select: { id: true },
  })
  if (!target) throw new Error("Siswa tidak ditemukan di kelas ini")

  await prisma.pembayaranIuran.upsert({
    where: { iuranId_siswaId: { iuranId, siswaId } },
    update: { jumlah: iuran.nominal, status: "LUNAS", tanggalBayar: new Date() },
    create: { iuranId, siswaId, jumlah: iuran.nominal, status: "LUNAS" },
  })
  revalidatePath("/(dashboard)/siswa/bendahara")
  return { success: true }
}

export async function confirmBendaharaPembayaranIuran(iuranId: string, siswaId: string) {
  const siswa = await getCurrentBendahara()
  if (!siswa.kelasId) throw new Error("Anda belum memiliki kelas")
  const iuran = await prisma.iuran.findUnique({
    where: { id: iuranId },
    select: { kelasId: true, nominal: true },
  })
  if (!iuran || iuran.kelasId !== siswa.kelasId) throw new Error("Akses ditolak")
  const target = await prisma.siswa.findFirst({
    where: { id: siswaId, kelasId: siswa.kelasId, deletedAt: null },
    select: { id: true },
  })
  if (!target) throw new Error("Siswa tidak ditemukan di kelas ini")

  const existing = await prisma.pembayaranIuran.findUnique({
    where: { iuranId_siswaId: { iuranId, siswaId } },
  })
  if (!existing) throw new Error("Belum ada pengajuan pembayaran")

  await prisma.pembayaranIuran.update({
    where: { id: existing.id },
    data: { status: "LUNAS", jumlah: iuran.nominal, tanggalBayar: new Date() },
  })
  revalidatePath("/(dashboard)/siswa/bendahara")
  return { success: true }
}

export async function rejectBendaharaPembayaranIuran(iuranId: string, siswaId: string) {
  const siswa = await getCurrentBendahara()
  if (!siswa.kelasId) throw new Error("Anda belum memiliki kelas")
  const iuran = await prisma.iuran.findUnique({
    where: { id: iuranId },
    select: { kelasId: true },
  })
  if (!iuran || iuran.kelasId !== siswa.kelasId) throw new Error("Akses ditolak")

  await prisma.pembayaranIuran.deleteMany({ where: { iuranId, siswaId } })
  revalidatePath("/(dashboard)/siswa/bendahara")
  return { success: true }
}

// ─── BENDAHARA: DENDA ─────────────────────────────────────────

export async function getBendaharaDenda() {
  const siswa = await getCurrentBendahara()
  if (!siswa.kelasId) throw new Error("Anda belum memiliki kelas")
  return prisma.denda.findMany({
    where: { kelasId: siswa.kelasId, deletedAt: null },
    include: {
      _count: { select: { pembayaran: true } },
      pembayaran: {
        include: { siswa: { select: { id: true, nama: true } } },
      },
    },
    orderBy: { createdAt: "desc" },
  })
}

export async function createBendaharaDenda(data: {
  nama: string; nominal: number; deskripsi?: string
}) {
  const siswa = await getCurrentBendahara()
  if (!siswa.kelasId) throw new Error("Anda belum memiliki kelas")
  await prisma.denda.create({
    data: {
      kelasId: siswa.kelasId,
      nama: data.nama,
      nominal: data.nominal,
      deskripsi: data.deskripsi || null,
    },
  })
  revalidatePath("/(dashboard)/siswa/bendahara")
  return { success: true }
}

export async function deleteBendaharaDenda(id: string) {
  const siswa = await getCurrentBendahara()
  const denda = await prisma.denda.findUnique({
    where: { id },
    select: { kelasId: true },
  })
  if (!denda || denda.kelasId !== siswa.kelasId) throw new Error("Akses ditolak")
  await prisma.denda.update({ where: { id }, data: { deletedAt: new Date() } })
  revalidatePath("/(dashboard)/siswa/bendahara")
  return { success: true }
}

export async function recordBendaharaPembayaranDenda(dendaId: string, siswaId: string, jumlah: number) {
  const siswa = await getCurrentBendahara()
  if (!siswa.kelasId) throw new Error("Anda belum memiliki kelas")
  const denda = await prisma.denda.findUnique({
    where: { id: dendaId },
    select: { kelasId: true },
  })
  if (!denda || denda.kelasId !== siswa.kelasId) throw new Error("Akses ditolak")
  await prisma.pembayaranDenda.upsert({
    where: { dendaId_siswaId: { dendaId, siswaId } },
    update: { jumlah, status: "LUNAS", tanggalBayar: new Date() },
    create: { dendaId, siswaId, jumlah, status: "LUNAS" },
  })
  revalidatePath("/(dashboard)/siswa/bendahara")
  return { success: true }
}

// ─── BENDAHARA: PENGELUARAN ───────────────────────────────────

export async function getBendaharaPengeluaran() {
  const siswa = await getCurrentBendahara()
  if (!siswa.kelasId) return []
  return prisma.pengeluaranKelas.findMany({
    where: { kelasId: siswa.kelasId, deletedAt: null },
    orderBy: { tanggal: "desc" },
  })
}

export async function createBendaharaPengeluaran(data: {
  jumlah: number; keterangan: string; tanggal?: string
}) {
  const siswa = await getCurrentBendahara()
  if (!siswa.kelasId) throw new Error("Anda belum memiliki kelas")
  await prisma.pengeluaranKelas.create({
    data: {
      kelasId: siswa.kelasId,
      jumlah: data.jumlah,
      keterangan: data.keterangan,
      tanggal: data.tanggal ? new Date(data.tanggal) : new Date(),
    },
  })
  revalidatePath("/(dashboard)/siswa/bendahara")
  return { success: true }
}

export async function deleteBendaharaPengeluaran(id: string) {
  const siswa = await getCurrentBendahara()
  const item = await prisma.pengeluaranKelas.findUnique({
    where: { id },
    select: { kelasId: true },
  })
  if (!item || item.kelasId !== siswa.kelasId) throw new Error("Akses ditolak")
  await prisma.pengeluaranKelas.update({ where: { id }, data: { deletedAt: new Date() } })
  revalidatePath("/(dashboard)/siswa/bendahara")
  return { success: true }
}

// ─── BENDAHARA: SUMMARY ───────────────────────────────────────

export async function getBendaharaSummary() {
  const siswa = await getCurrentBendahara()
  if (!siswa.kelasId) return null
  const [totalIuran, totalDenda, totalPengeluaran] = await Promise.all([
    prisma.pembayaranIuran.aggregate({
      where: { iuran: { kelasId: siswa.kelasId, deletedAt: null }, status: "LUNAS" },
      _sum: { jumlah: true },
    }),
    prisma.pembayaranDenda.aggregate({
      where: { denda: { kelasId: siswa.kelasId, deletedAt: null } },
      _sum: { jumlah: true },
    }),
    prisma.pengeluaranKelas.aggregate({
      where: { kelasId: siswa.kelasId, deletedAt: null },
      _sum: { jumlah: true },
    }),
  ])
  const pemasukanIuran = totalIuran._sum.jumlah || 0
  const pemasukanDenda = totalDenda._sum.jumlah || 0
  const totalPemasukan = pemasukanIuran + pemasukanDenda
  const totalKeluar = totalPengeluaran._sum.jumlah || 0
  return { pemasukanIuran, pemasukanDenda, totalPemasukan, totalPengeluaran: totalKeluar, sisaKas: totalPemasukan - totalKeluar }
}

export async function getBendaharaSiswa() {
  const siswa = await getCurrentBendahara()
  if (!siswa.kelasId) return []
  return prisma.siswa.findMany({
    where: { kelasId: siswa.kelasId, deletedAt: null },
    select: { id: true, nama: true },
    orderBy: { nama: "asc" },
  })
}

// ─── SEKRETARIS HELPER ─────────────────────────────────────────

async function getCurrentSekretaris() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const siswa = await prisma.siswa.findUnique({
    where: { userId: session.user.id, jabatan: "SEKRETARIS" },
  })
  if (!siswa) throw new Error("Hanya sekretaris yang dapat mengakses fitur ini")
  return siswa
}

// ─── SEKRETARIS: JADWAL PIKET ──────────────────────────────────

export async function getSekretarisPiket() {
  const siswa = await getCurrentSekretaris()
  if (!siswa.kelasId) return []
  return prisma.jadwalPiket.findMany({
    where: { kelasId: siswa.kelasId },
    include: { siswa: { select: { id: true, nama: true } } },
    orderBy: [{ hari: "asc" }, { siswa: { nama: "asc" } }],
  })
}

export async function getSekretarisSiswa() {
  const siswa = await getCurrentSekretaris()
  if (!siswa.kelasId) return []
  return prisma.siswa.findMany({
    where: { kelasId: siswa.kelasId, deletedAt: null },
    select: { id: true, nama: true },
    orderBy: { nama: "asc" },
  })
}

export async function createSekretarisPiket(siswaId: string, hari: string) {
  const siswa = await getCurrentSekretaris()
  if (!siswa.kelasId) throw new Error("Anda belum memiliki kelas")
  await prisma.jadwalPiket.create({
    data: { kelasId: siswa.kelasId, siswaId, hari },
  })
  revalidatePath("/(dashboard)/siswa/sekretaris")
  return { success: true }
}

export async function deleteSekretarisPiket(id: string) {
  const siswa = await getCurrentSekretaris()
  const item = await prisma.jadwalPiket.findUnique({
    where: { id },
    select: { kelasId: true },
  })
  if (!item || item.kelasId !== siswa.kelasId) throw new Error("Akses ditolak")
  await prisma.jadwalPiket.delete({ where: { id } })
  revalidatePath("/(dashboard)/siswa/sekretaris")
  return { success: true }
}

// ─── SEKRETARIS: JADWAL PELAJARAN ─────────────────────────────

export async function getSekretarisJadwalPelajaran() {
  const siswa = await getCurrentSekretaris()
  if (!siswa.kelasId) return []
  return prisma.jadwalPelajaran.findMany({
    where: { kelasId: siswa.kelasId, deletedAt: null },
    include: { mataPelajaran: { select: { id: true, nama: true } } },
    orderBy: [{ hari: "asc" }, { jamMulai: "asc" }],
  })
}

export async function getSekretarisMapel() {
  const siswa = await getCurrentSekretaris()
  if (!siswa.kelasId) return []
  const pengajarans = await prisma.pengajaran.findMany({
    where: { kelasId: siswa.kelasId, deletedAt: null, mataPelajaran: { deletedAt: null } },
    include: { mataPelajaran: { select: { id: true, kode: true, nama: true } } },
  })
  return [...new Map(pengajarans.map((p) => [p.mataPelajaran.id, p.mataPelajaran])).values()]
}

export async function createSekretarisJadwalPelajaran(data: {
  mataPelajaranId: string; hari: string; jamMulai: string; jamSelesai: string
}) {
  const siswa = await getCurrentSekretaris()
  if (!siswa.kelasId) throw new Error("Anda belum memiliki kelas")
  if (data.jamSelesai <= data.jamMulai) throw new Error("Jam selesai harus setelah jam mulai")
  await prisma.jadwalPelajaran.create({
    data: { kelasId: siswa.kelasId, ...data },
  })
  revalidatePath("/(dashboard)/siswa/sekretaris")
  return { success: true }
}

export async function updateSekretarisJadwalPelajaran(
  id: string,
  data: { mataPelajaranId?: string; hari?: string; jamMulai?: string; jamSelesai?: string }
) {
  const siswa = await getCurrentSekretaris()
  if (!siswa.kelasId) throw new Error("Anda belum memiliki kelas")
  const item = await prisma.jadwalPelajaran.findUnique({
    where: { id },
    select: { kelasId: true, jamMulai: true, jamSelesai: true },
  })
  if (!item || item.kelasId !== siswa.kelasId) throw new Error("Akses ditolak")

  const jamMulai = data.jamMulai ?? item.jamMulai
  const jamSelesai = data.jamSelesai ?? item.jamSelesai
  if (jamSelesai <= jamMulai) throw new Error("Jam selesai harus setelah jam mulai")

  await prisma.jadwalPelajaran.update({
    where: { id },
    data: {
      ...(data.mataPelajaranId !== undefined && { mataPelajaranId: data.mataPelajaranId }),
      ...(data.hari !== undefined && { hari: data.hari }),
      ...(data.jamMulai !== undefined && { jamMulai: data.jamMulai }),
      ...(data.jamSelesai !== undefined && { jamSelesai: data.jamSelesai }),
    },
  })
  revalidatePath("/(dashboard)/siswa/sekretaris")
  return { success: true }
}

export async function deleteSekretarisJadwalPelajaran(id: string) {
  const siswa = await getCurrentSekretaris()
  const item = await prisma.jadwalPelajaran.findUnique({
    where: { id },
    select: { kelasId: true },
  })
  if (!item || item.kelasId !== siswa.kelasId) throw new Error("Akses ditolak")
  await prisma.jadwalPelajaran.update({ where: { id }, data: { deletedAt: new Date() } })
  revalidatePath("/(dashboard)/siswa/sekretaris")
  return { success: true }
}

// --- MONITORING KEHADIRAN (fingerprint masuk/pulang) � SISWA -------

export async function getKehadiranHariIni() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const siswa = await prisma.siswa.findUnique({ where: { userId: session.user.id }, select: { id: true, nama: true, kelasId: true } })
  if (!siswa) throw new Error("Siswa tidak ditemukan")

  const tgl = new Date()
  tgl.setHours(0, 0, 0, 0)

  const [kebijakan, hariIni, permintaan, jumlahSiswa] = await Promise.all([
    getKebijakanHarian(),
    prisma.absensiHarianSiswa.findUnique({ where: { siswaId_tanggal: { siswaId: siswa.id, tanggal: tgl } } }),
    prisma.permintaanAbsensiManual.findMany({
      where: { siswaId: siswa.id, status: "MENUNGGU" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, tipe: true, tanggal: true, alasan: true, status: true },
    }),
    prisma.absensiHarianSiswa.count({ where: { siswaId: siswa.id } }),
  ])

  return {
    tanggal: ymd(tgl),
    kebijakan,
    hariIni: hariIni
      ? {
          jamMasuk: hariIni.jamMasuk,
          jamPulang: hariIni.jamPulang,
          statusMasuk: hariIni.statusMasuk,
          statusPulang: hariIni.statusPulang,
          statusHarian: hariIni.statusHarian,
          terlambatMenit: hariIni.terlambatMenit,
          sumberMasuk: hariIni.sumberMasuk,
          sumberPulang: hariIni.sumberPulang,
        }
      : null,
    permintaanMenunggu: permintaan,
    totalHariTercatat: jumlahSiswa,
  }
}

export async function getRiwayatKehadiranSaya(bulan?: string) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const siswa = await prisma.siswa.findUnique({ where: { userId: session.user.id }, select: { id: true } })
  if (!siswa) throw new Error("Siswa tidak ditemukan")

  const b = bulan && /^\d{4}-\d{2}$/.test(bulan) ? bulan : ym()
  const [y, m] = b.split("-").map((v) => parseInt(v, 10))
  const start = new Date(y, m - 1, 1)
  const end = new Date(y, m, 0, 23, 59, 59, 999)

  const [rows, hariLibur] = await Promise.all([
    prisma.absensiHarianSiswa.findMany({
      where: { siswaId: siswa.id, tanggal: { gte: start, lte: end } },
      orderBy: { tanggal: "desc" },
      take: 62,
    }),
    prisma.tanggalLibur.count({ where: { tanggal: { gte: start, lte: end } } }),
  ])

  const hariSekolah = Math.max(1, new Date(y, m, 0).getDate() - hariLibur)
  const hadir = rows.filter((r) => r.statusMasuk === "HADIR" || r.statusHarian === "HADIR").length
  const terlambat = rows.filter((r) => r.statusMasuk === "TERLAMBAT").length

  return {
    bulan: b,
    hariSekolah,
    rekap: {
      hariTercatat: rows.length,
      hadir,
      terlambat,
      izin: rows.filter((r) => r.statusHarian === "IZIN").length,
      sakit: rows.filter((r) => r.statusHarian === "SAKIT").length,
      pulangAwal: rows.filter((r) => r.statusPulang === "AWAL").length,
      persenKehadiran: Math.round((hadir / hariSekolah) * 100),
    },
    rows: rows.map((r) => ({
      tanggal: ymd(r.tanggal),
      jamMasuk: r.jamMasuk,
      jamPulang: r.jamPulang,
      statusMasuk: r.statusMasuk,
      statusPulang: r.statusPulang,
      statusHarian: r.statusHarian,
      terlambatMenit: r.terlambatMenit,
      sumber: [r.sumberMasuk, r.sumberPulang].filter(Boolean).join("/") || null,
    })),
  }
}

/** Absensi per mata pelajaran milik sendiri (terpisah dari absensi harian). */
export async function getAbsensiPelajaranSaya(bulan?: string) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const siswa = await prisma.siswa.findUnique({ where: { userId: session.user.id }, select: { id: true, kelasId: true } })
  if (!siswa) throw new Error("Siswa tidak ditemukan")

  const b = bulan && /^\d{4}-\d{2}$/.test(bulan) ? bulan : ym()
  const [y, m] = b.split("-").map((v) => parseInt(v, 10))
  const start = new Date(y, m - 1, 1)
  const end = new Date(y, m, 0, 23, 59, 59, 999)

  const rows = await prisma.absensi.findMany({
    where: {
      tanggal: { gte: start, lte: end },
      ...(siswa.kelasId ? { kelasId: siswa.kelasId } : {}),
      siswa: { some: { siswaId: siswa.id } },
    },
    include: {
      mataPelajaran: { select: { nama: true } },
      siswa: { where: { siswaId: siswa.id }, select: { status: true, keterangan: true } },
    },
    orderBy: { tanggal: "desc" },
    take: 120,
  })

  return rows
    .filter((r) => r.siswa.length > 0)
    .map((r) => ({
      tanggal: ymd(r.tanggal),
      mataPelajaran: r.mataPelajaran.nama,
      status: r.siswa[0].status,
      keterangan: r.siswa[0].keterangan,
    }))
}

/** Ajukan verifikasi manual bila fingerprint gagal (perlu persetujuan Admin). */
export async function ajukanAbsensiManualSaya(input: { tanggal: string; tipe: string; alasan: string }) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const siswa = await prisma.siswa.findUnique({ where: { userId: session.user.id }, select: { id: true } })
  if (!siswa) throw new Error("Siswa tidak ditemukan")

  await ajukanAbsensiManual({
    siswaId: siswa.id,
    tanggal: input.tanggal,
    tipe: input.tipe as "MASUK" | "PULANG",
    alasan: input.alasan,
  })
  revalidatePath("/siswa/kehadiran")
  return { success: true }
}

export async function getPermintaanManualSaya() {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")
  const siswa = await prisma.siswa.findUnique({ where: { userId: session.user.id }, select: { id: true } })
  if (!siswa) throw new Error("Siswa tidak ditemukan")

  return prisma.permintaanAbsensiManual.findMany({
    where: { siswaId: siswa.id },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, tanggal: true, tipe: true, alasan: true, status: true, catatanAdmin: true, createdAt: true },
  }).then((rows) =>
    rows.map((r) => ({
      ...r,
      tanggal: ymd(r.tanggal),
      createdAt: r.createdAt.toISOString(),
    }))
  )
}
