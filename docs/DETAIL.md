# Global Instruction

Letakkan satu instruksi global di puncak system prompt untuk seluruh profil, edit langsung tanpa batas karakter, dan atur kapan saja lewat halaman plugin ini atau tool agent `global_instruction`.

## Ringkasan fitur

- Section prompt paling atas (order `-100`) untuk semua sesi non-Strict.
- Tanpa batas panjang teks; perubahan real-time pada langkah model berikutnya.
- Toggle aktif/nonaktif.
- Dilewati total pada sesi preset **Strict Mode**.
- Indikator status `GLOBAL:` pada pil JARVIS.

## Catatan

Teks kosong atau toggle nonaktif berarti tidak ada yang disisipkan. Instruksi global menang jika bertentangan dengan instruksi lain, kecuali di Strict Mode yang memang tidak menerimanya sama sekali.
