# dsh-global-instruction

Instruksi global untuk seluruh profil DeepSeek Harness: teks disisipkan sebagai section system prompt paling atas, dapat diedit live, dan dilewati total di Strict Mode.

## Fitur Utama

- **Section prompt paling atas** — order `-100`, di atas semua instruksi lain, tanpa wrapper dan tanpa batas karakter.
- **Real-time** — perubahan dibaca dari disk pada setiap perakitan prompt sehingga berlaku di langkah model berikutnya.
- **Toggle aktif/nonaktif** — tersimpan bersama teks di `$DSH_HOME/global-instruction.json` (default aktif, teks kosong).
- **Edit dari UI atau agent** — halaman bundle plugin (textarea, auto-save 400 ms) atau tool `global_instruction` (`get` / `set` / `toggle`).
- **Strict Mode** — dilewati total; sesi preset `strict` tidak pernah menerima teks ini.
- **Indikator status** — pil JARVIS menampilkan `GLOBAL: ON|OFF|EMPTY|SKIP`.
- **Bridge lokal** — `GET/POST /api/dsh-global-instruction/state` dengan guard same-origin lokal.

## Cara Instalasi

1. Letakkan folder ini di workspace, misalnya `~/Dokumen/deepseek-harness/default-workspace/global-instruction-bundle`.
2. Di profil DSH aktif (`~/.dsh/profiles/<profil>/package.json`), tambahkan:
   ```json
   "@local/dsh-global-instruction": "link:/path/ke/global-instruction-bundle"
   ```
3. Tambahkan `"@local/dsh-global-instruction"` ke `dsh.profile.bundles`.
4. Restart DSH dan refresh Web GUI.

## Contoh Penggunaan

Lewat agent:

```json
{ "action": "set", "instruction": "Selalu jawab dalam Bahasa Indonesia.", "enabled": true }
{ "action": "get" }
{ "action": "toggle" }
```

Atau buka halaman plugin di DSH, tulis teks di textarea; perubahan tersimpan otomatis dan langsung dipakai sesi non-Strict berikutnya.

## Batas

Teks tidak memiliki batas karakter. Plugin tidak menghapus atau mengubah tool; ia hanya menambah satu section prompt, satu tool, satu endpoint lokal, dan satu editor halaman plugin.

## Struktur File

- `index.js` — host plugin: state, section prompt, tool, bridge HTTP
- `client.js` — editor halaman plugin
- `cordis.patch.yml` — penyisipan bundle
- `locale/*.json` — teks UI
- `docs/DETAIL.md` — dokumentasi detail
- `icon.svg` — ikon plugin
