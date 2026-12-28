<?php

namespace App\Enums;

/** Nilainya sama dengan status yang dipakai frontend. */
enum RentalStatus: string
{
    // Fitur 7
    case MENUNGGU_PERSETUJUAN = 'MENUNGGU_PERSETUJUAN';
    case DISETUJUI_MENUNGGU_BAYAR = 'DISETUJUI_MENUNGGU_BAYAR';
    case SIAP_COD = 'SIAP_COD';
    case DITOLAK = 'DITOLAK';

    // Fitur 6 & 10
    case DISEWA = 'DISEWA';
    case MENUNGGU_KONFIRMASI_PENGEMBALIAN = 'MENUNGGU_KONFIRMASI_PENGEMBALIAN';
    case SELESAI = 'SELESAI';
    case SENGKETA = 'SENGKETA';

    // Fitur 8
    case DIBATALKAN_MANUAL = 'DIBATALKAN_MANUAL';
    case BATAL_OTOMATIS_SISTEM = 'BATAL_OTOMATIS_SISTEM';
    case BATAL_NO_SHOW = 'BATAL_NO_SHOW';
    /** Uangnya ditahan sampai batas bantahan lewat atau Admin memutuskan. */
    case LAPORAN_NO_SHOW = 'LAPORAN_NO_SHOW';

    public const CANCELLED = [self::DIBATALKAN_MANUAL, self::BATAL_OTOMATIS_SISTEM, self::BATAL_NO_SHOW];
}
