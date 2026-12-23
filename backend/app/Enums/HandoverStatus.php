<?php

namespace App\Enums;

/**
 * Tahap serah terima (Fitur 6). Nilainya sama dengan HandoverStatus di
 * frontend/src/data/dummyHandovers.ts.
 */
enum HandoverStatus: string
{
    /** Sewa sudah dibayar, menunggu bertemu di titik COD. */
    case SiapCod = 'SIAP_COD';

    /** Barang sudah diterima penyewa (kode serah terima cocok). */
    case Disewa = 'DISEWA';

    /** Pemilik sudah mengisi checklist pengembalian, menunggu persetujuan penyewa. */
    case MenungguKonfirmasiPengembalian = 'MENUNGGU_KONFIRMASI_PENGEMBALIAN';

    case Selesai = 'SELESAI';

    /** Penyewa tidak setuju dengan checklist pengembalian, diputuskan Admin (Fitur 10). */
    case Sengketa = 'SENGKETA';

    public function label(): string
    {
        return match ($this) {
            self::SiapCod => 'Siap COD',
            self::Disewa => 'Sedang disewa',
            self::MenungguKonfirmasiPengembalian => 'Menunggu konfirmasi pengembalian',
            self::Selesai => 'Selesai',
            self::Sengketa => 'Sengketa',
        };
    }
}
