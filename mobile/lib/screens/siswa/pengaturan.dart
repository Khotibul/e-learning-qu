import "package:flutter/material.dart";
import "package:file_picker/file_picker.dart";
import "package:provider/provider.dart";
import "../../providers/auth_provider.dart";
import "../../services/api_service.dart";

/// Pengaturan siswa — edit profil (nama/nis/nisn/alamat/noTelp) + ganti password
/// + keluar. Mirror web /siswa/pengaturan (updateSiswaProfile/updateSiswaPassword).
class SiswaPengaturanNew extends StatefulWidget {
  const SiswaPengaturanNew({super.key});
  @override
  State<SiswaPengaturanNew> createState() => _SiswaPengaturanNewState();
}

class _SiswaPengaturanNewState extends State<SiswaPengaturanNew> {
  bool loading = true;
  bool savingProfile = false;
  bool savingPassword = false;

  final namaCtrl = TextEditingController();
  final nisCtrl = TextEditingController();
  final nisnCtrl = TextEditingController();
  final alamatCtrl = TextEditingController();
  final noTelpCtrl = TextEditingController();
  // data diri & keluarga
  final tempatLahirCtrl = TextEditingController();
  final tanggalLahirCtrl = TextEditingController();
  final anakKeCtrl = TextEditingController();
  final statusKeluargaCtrl = TextEditingController();
  final namaAyahCtrl = TextEditingController();
  final namaIbuCtrl = TextEditingController();
  final pekerjaanAyahCtrl = TextEditingController();
  final pekerjaanIbuCtrl = TextEditingController();
  final asalSekolahCtrl = TextEditingController();
  final noTelpWaliCtrl = TextEditingController();
  String jenisKelamin = "";
  String agama = "";
  String email = "";
  String kelas = "";
  // dokumen pendukung biodata
  String ijazahUrl = "";
  String kkUrl = "";
  bool uploadingIjazah = false;
  bool uploadingKk = false;

  final lamaCtrl = TextEditingController();
  final baruCtrl = TextEditingController();
  final konfirmCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final v = await ApiService.get("/api/mobile/siswa/pengaturan", useCache: false);
      if (mounted && v is Map) {
        setState(() {
          namaCtrl.text = "${v["nama"] ?? ""}";
          nisCtrl.text = "${v["nis"] ?? ""}";
          nisnCtrl.text = "${v["nisn"] ?? ""}";
          alamatCtrl.text = "${v["alamat"] ?? ""}";
          noTelpCtrl.text = "${v["noTelp"] ?? ""}";
          final bio = v["biodata"];
          if (bio is Map) {
            jenisKelamin = "${bio["jenisKelamin"] ?? ""}";
            agama = "${bio["agama"] ?? ""}";
            tempatLahirCtrl.text = "${bio["tempatLahir"] ?? ""}";
            final tgl = bio["tanggalLahir"];
            tanggalLahirCtrl.text = tgl == null ? "" : ("$tgl".length >= 10 ? "$tgl".substring(0, 10) : "$tgl");
            anakKeCtrl.text = bio["anakKe"] == null ? "" : "${bio["anakKe"]}";
            statusKeluargaCtrl.text = "${bio["statusKeluarga"] ?? ""}";
            namaAyahCtrl.text = "${bio["namaAyah"] ?? ""}";
            namaIbuCtrl.text = "${bio["namaIbu"] ?? ""}";
            pekerjaanAyahCtrl.text = "${bio["pekerjaanAyah"] ?? ""}";
            pekerjaanIbuCtrl.text = "${bio["pekerjaanIbu"] ?? ""}";
            asalSekolahCtrl.text = "${bio["asalSekolah"] ?? ""}";
            noTelpWaliCtrl.text = "${bio["noTelpWali"] ?? ""}";
            ijazahUrl = "${bio["ijazahUrl"] ?? ""}";
            kkUrl = "${bio["kkUrl"] ?? ""}";
          }
          email = "${v["user"]?["email"] ?? ""}";
          kelas = "${v["kelas"]?["nama"] ?? ""}";
          loading = false;
        });
      } else if (mounted) {
        setState(() => loading = false);
      }
    } catch (_) {
      if (mounted) setState(() => loading = false);
    }
  }

  void _snack(String msg, {Color color = const Color(0xFF10B981)}) {
    if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg), backgroundColor: color));
  }

  Future<void> _simpanProfil() async {
    if (namaCtrl.text.trim().isEmpty) { _snack("Nama wajib diisi", color: const Color(0xFFEF4444)); return; }
    setState(() => savingProfile = true);
    try {
      await ApiService.post("/api/mobile/siswa/pengaturan", {
        "op": "updateProfile",
        "nama": namaCtrl.text.trim(),
        "nis": nisCtrl.text.trim(),
        "nisn": nisnCtrl.text.trim(),
        "alamat": alamatCtrl.text.trim(),
        "noTelp": noTelpCtrl.text.trim(),
        "biodata": {
          "jenisKelamin": jenisKelamin,
          "agama": agama,
          "tempatLahir": tempatLahirCtrl.text.trim(),
          "tanggalLahir": tanggalLahirCtrl.text.trim(),
          "anakKe": anakKeCtrl.text.trim(),
          "statusKeluarga": statusKeluargaCtrl.text.trim(),
          "namaAyah": namaAyahCtrl.text.trim(),
          "namaIbu": namaIbuCtrl.text.trim(),
          "pekerjaanAyah": pekerjaanAyahCtrl.text.trim(),
          "pekerjaanIbu": pekerjaanIbuCtrl.text.trim(),
          "asalSekolah": asalSekolahCtrl.text.trim(),
          "noTelpWali": noTelpWaliCtrl.text.trim(),
        },
      });
      if (!mounted) return;
      context.read<AuthProvider>().refreshName(namaCtrl.text.trim());
      _snack("Profil diperbarui");
    } catch (e) {
      _snack("Gagal: $e", color: const Color(0xFFEF4444));
    } finally {
      if (mounted) setState(() => savingProfile = false);
    }
  }

  Future<void> _gantiPassword() async {
    if (lamaCtrl.text.isEmpty || baruCtrl.text.isEmpty || konfirmCtrl.text.isEmpty) {
      _snack("Semua field password harus diisi", color: const Color(0xFFEF4444));
      return;
    }
    if (baruCtrl.text != konfirmCtrl.text) {
      _snack("Password baru tidak cocok", color: const Color(0xFFEF4444));
      return;
    }
    if (baruCtrl.text.length < 6) {
      _snack("Password minimal 6 karakter", color: const Color(0xFFEF4444));
      return;
    }
    setState(() => savingPassword = true);
    try {
      await ApiService.post("/api/mobile/siswa/pengaturan", {"op": "updatePassword", "passwordLama": lamaCtrl.text, "passwordBaru": baruCtrl.text});
      lamaCtrl.clear();
      baruCtrl.clear();
      konfirmCtrl.clear();
      _snack("Password berhasil diganti");
    } catch (e) {
      _snack("Gagal: $e", color: const Color(0xFFEF4444));
    } finally {
      if (mounted) setState(() => savingPassword = false);
    }
  }

  // ── Dokumen pendukung: ijazah/SKL & Kartu Keluarga ──
  Future<void> _unggahDokumen(String jenis) async {
    final label = jenis == "ijazah" ? "Ijazah/SKL" : "Kartu Keluarga";
    try {
      final result = await FilePicker.platform.pickFiles(
        dialogTitle: "Pilih $label",
        type: FileType.custom,
        allowedExtensions: const ["pdf", "jpg", "jpeg", "png", "webp"],
      );
      if (result == null || result.files.isEmpty) return;
      final path = result.files.first.path;
      if (path == null) {
        _snack("Berkas tidak dapat dibaca", color: const Color(0xFFEF4444));
        return;
      }
      setState(() {
        if (jenis == "ijazah") {
          uploadingIjazah = true;
        } else {
          uploadingKk = true;
        }
      });
      final url = await ApiService.uploadFile("/api/mobile/biodata/dokumen?jenis=$jenis", path);
      if (!mounted) return;
      setState(() {
        if (jenis == "ijazah") {
          ijazahUrl = url;
        } else {
          kkUrl = url;
        }
      });
      _snack("$label berhasil diunggah");
    } catch (e) {
      _snack("Gagal: ${e.toString().replaceFirst("Exception: ", "")}", color: const Color(0xFFEF4444));
    } finally {
      if (mounted) {
        setState(() {
          if (jenis == "ijazah") {
            uploadingIjazah = false;
          } else {
            uploadingKk = false;
          }
        });
      }
    }
  }

  Future<void> _hapusDokumen(String jenis) async {
    final label = jenis == "ijazah" ? "Ijazah/SKL" : "Kartu Keluarga";
    try {
      await ApiService.delete("/api/mobile/biodata/dokumen?jenis=$jenis");
      if (!mounted) return;
      setState(() {
        if (jenis == "ijazah") {
          ijazahUrl = "";
        } else {
          kkUrl = "";
        }
      });
      _snack("$label dihapus");
    } catch (e) {
      _snack("Gagal: ${e.toString().replaceFirst("Exception: ", "")}", color: const Color(0xFFEF4444));
    }
  }

  Widget _dokumenRow(String jenis, String label, IconData icon) {
    final ada = (jenis == "ijazah" ? ijazahUrl : kkUrl).isNotEmpty;
    final sibuk = jenis == "ijazah" ? uploadingIjazah : uploadingKk;
    return Row(children: [
      Icon(icon, size: 20, color: const Color(0xFF334155)),
      const SizedBox(width: 10),
      Expanded(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(label, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
          const SizedBox(height: 2),
          Text(
            ada ? "Sudah diunggah" : "Belum ada dokumen",
            style: TextStyle(fontSize: 11, color: ada ? const Color(0xFF059669) : const Color(0xFF64748B)),
          ),
        ]),
      ),
      if (ada)
        IconButton(
          tooltip: "Hapus $label",
          visualDensity: VisualDensity.compact,
          onPressed: sibuk ? null : () => _hapusDokumen(jenis),
          icon: const Icon(Icons.delete_outline, size: 18, color: Color(0xFFEF4444)),
        ),
      OutlinedButton.icon(
        onPressed: sibuk ? null : () => _unggahDokumen(jenis),
        style: OutlinedButton.styleFrom(
          padding: const EdgeInsets.symmetric(horizontal: 10),
          minimumSize: const Size(0, 34),
          visualDensity: VisualDensity.compact,
        ),
        icon: sibuk
            ? const SizedBox(width: 13, height: 13, child: CircularProgressIndicator(strokeWidth: 2))
            : const Icon(Icons.upload_file, size: 15),
        label: Text(ada ? "Ganti" : "Unggah", style: const TextStyle(fontSize: 12)),
      ),
    ]);
  }

  @override
  void dispose() {
    namaCtrl.dispose(); nisCtrl.dispose(); nisnCtrl.dispose(); alamatCtrl.dispose(); noTelpCtrl.dispose();
    tempatLahirCtrl.dispose(); tanggalLahirCtrl.dispose(); anakKeCtrl.dispose(); statusKeluargaCtrl.dispose();
    namaAyahCtrl.dispose(); namaIbuCtrl.dispose(); pekerjaanAyahCtrl.dispose(); pekerjaanIbuCtrl.dispose();
    asalSekolahCtrl.dispose(); noTelpWaliCtrl.dispose();
    lamaCtrl.dispose(); baruCtrl.dispose(); konfirmCtrl.dispose();
    super.dispose();
  }

  Future<void> _pilihTanggal() async {
    final awal = DateTime.tryParse(tanggalLahirCtrl.text) ?? DateTime(2010);
    final hasil = await showDatePicker(
      context: context,
      initialDate: awal,
      firstDate: DateTime(1950),
      lastDate: DateTime.now(),
      helpText: "Tanggal lahir",
    );
    if (hasil != null) {
      setState(() => tanggalLahirCtrl.text = hasil.toIso8601String().substring(0, 10));
    }
  }

  InputDecoration _dec(String label) => InputDecoration(labelText: label, border: const OutlineInputBorder(), isDense: true);

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(title: const Text("Pengaturan"), backgroundColor: Colors.white, elevation: 0),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Card(
                  child: ListTile(
                    leading: const Icon(Icons.person_outline),
                    title: Text(auth.user?.name ?? "-"),
                    subtitle: Text(email.isEmpty ? (auth.user?.email ?? "") : email),
                    trailing: kelas.isEmpty ? null : Chip(label: Text(kelas, style: const TextStyle(fontSize: 11)), visualDensity: VisualDensity.compact),
                  ),
                ),
                const SizedBox(height: 12),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      const Text("Profil", style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                      const SizedBox(height: 12),
                      TextField(controller: namaCtrl, decoration: _dec("Nama"), textCapitalization: TextCapitalization.words),
                      const SizedBox(height: 10),
                      Row(children: [
                        Expanded(child: TextField(controller: nisCtrl, decoration: _dec("NIS"), keyboardType: TextInputType.number)),
                        const SizedBox(width: 8),
                        Expanded(child: TextField(controller: nisnCtrl, decoration: _dec("NISN"), keyboardType: TextInputType.number)),
                      ]),
                      const SizedBox(height: 10),
                      TextField(controller: alamatCtrl, decoration: _dec("Alamat"), maxLines: 2),
                      const SizedBox(height: 10),
                      TextField(controller: noTelpCtrl, decoration: _dec("No. Telepon"), keyboardType: TextInputType.phone),
                      const SizedBox(height: 12),
                      SizedBox(
                        width: double.infinity,
                        child: FilledButton.icon(
                          onPressed: savingProfile ? null : _simpanProfil,
                          icon: savingProfile ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)) : const Icon(Icons.save_outlined, size: 16),
                          label: const Text("Simpan Profil"),
                        ),
                      ),
                    ]),
                  ),
                ),
                const SizedBox(height: 12),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      const Text("Data Diri & Keluarga", style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                      const SizedBox(height: 4),
                      const Text("Lengkapi agar tercatat di administrasi. Data ini juga dapat diisi Admin.", style: TextStyle(fontSize: 11, color: Color(0xFF64748B))),
                      const SizedBox(height: 12),
                      Row(children: [
                        Expanded(child: DropdownButtonFormField<String>(
                          initialValue: jenisKelamin.isEmpty ? null : jenisKelamin,
                          isExpanded: true,
                          isDense: true,
                          decoration: _dec("Jenis Kelamin"),
                          items: const [
                            DropdownMenuItem(value: "LAKI_LAKI", child: Text("Laki-laki", style: TextStyle(fontSize: 13))),
                            DropdownMenuItem(value: "PEREMPUAN", child: Text("Perempuan", style: TextStyle(fontSize: 13))),
                          ],
                          onChanged: (v) => setState(() => jenisKelamin = v ?? ""),
                        )),
                        const SizedBox(width: 8),
                        Expanded(child: DropdownButtonFormField<String>(
                          initialValue: agama.isEmpty ? null : agama,
                          isExpanded: true,
                          isDense: true,
                          decoration: _dec("Agama"),
                          items: const ["Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Konghucu"]
                              .map((a) => DropdownMenuItem(value: a, child: Text(a, style: TextStyle(fontSize: 13))))
                              .toList(),
                          onChanged: (v) => setState(() => agama = v ?? ""),
                        )),
                      ]),
                      const SizedBox(height: 10),
                      Row(children: [
                        Expanded(child: TextField(controller: tempatLahirCtrl, decoration: _dec("Tempat Lahir"), textCapitalization: TextCapitalization.words)),
                        const SizedBox(width: 8),
                        Expanded(child: TextField(
                          controller: tanggalLahirCtrl,
                          readOnly: true,
                          onTap: _pilihTanggal,
                          decoration: _dec("Tanggal Lahir").copyWith(hintText: "YYYY-MM-DD", suffixIcon: const Icon(Icons.calendar_today_outlined, size: 16)),
                        )),
                      ]),
                      const SizedBox(height: 10),
                      Row(children: [
                        Expanded(child: TextField(controller: anakKeCtrl, decoration: _dec("Anak Ke"), keyboardType: TextInputType.number)),
                        const SizedBox(width: 8),
                        Expanded(child: TextField(controller: statusKeluargaCtrl, decoration: _dec("Status dalam Keluarga"), textCapitalization: TextCapitalization.words)),
                      ]),
                      const SizedBox(height: 10),
                      Row(children: [
                        Expanded(child: TextField(controller: namaAyahCtrl, decoration: _dec("Nama Ayah"), textCapitalization: TextCapitalization.words)),
                        const SizedBox(width: 8),
                        Expanded(child: TextField(controller: namaIbuCtrl, decoration: _dec("Nama Ibu"), textCapitalization: TextCapitalization.words)),
                      ]),
                      const SizedBox(height: 10),
                      Row(children: [
                        Expanded(child: TextField(controller: pekerjaanAyahCtrl, decoration: _dec("Pekerjaan Ayah"), textCapitalization: TextCapitalization.words)),
                        const SizedBox(width: 8),
                        Expanded(child: TextField(controller: pekerjaanIbuCtrl, decoration: _dec("Pekerjaan Ibu"), textCapitalization: TextCapitalization.words)),
                      ]),
                      const SizedBox(height: 10),
                      TextField(controller: asalSekolahCtrl, decoration: _dec("Asal Sekolah"), textCapitalization: TextCapitalization.words),
                      const SizedBox(height: 10),
                      TextField(controller: noTelpWaliCtrl, decoration: _dec("No. Telepon Wali"), keyboardType: TextInputType.phone),
                    ]),
                  ),
                ),
                const SizedBox(height: 12),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      const Text("Dokumen Pendukung", style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                      const SizedBox(height: 4),
                      const Text("Unggah ijazah/SKL dan Kartu Keluarga (PDF atau gambar, maks 10MB).", style: TextStyle(fontSize: 11, color: Color(0xFF64748B))),
                      const SizedBox(height: 12),
                      _dokumenRow("ijazah", "Ijazah / SKL", Icons.description_outlined),
                      const Divider(height: 20),
                      _dokumenRow("kk", "Kartu Keluarga (KK)", Icons.family_restroom_outlined),
                    ]),
                  ),
                ),
                const SizedBox(height: 12),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      const Text("Ganti Password", style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                      const SizedBox(height: 12),
                      TextField(controller: lamaCtrl, obscureText: true, decoration: _dec("Password lama")),
                      const SizedBox(height: 10),
                      TextField(controller: baruCtrl, obscureText: true, decoration: _dec("Password baru (min. 6)")),
                      const SizedBox(height: 10),
                      TextField(controller: konfirmCtrl, obscureText: true, decoration: _dec("Konfirmasi password baru")),
                      const SizedBox(height: 12),
                      SizedBox(
                        width: double.infinity,
                        child: FilledButton.icon(
                          onPressed: savingPassword ? null : _gantiPassword,
                          icon: savingPassword ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)) : const Icon(Icons.key_outlined, size: 16),
                          label: const Text("Ganti Password"),
                        ),
                      ),
                    ]),
                  ),
                ),
                const SizedBox(height: 12),
                Card(
                  child: ListTile(
                    leading: const Icon(Icons.logout, color: Colors.red),
                    title: const Text("Keluar"),
                    onTap: () => context.read<AuthProvider>().signOut(),
                  ),
                ),
                const SizedBox(height: 24),
              ],
            ),
    );
  }
}
