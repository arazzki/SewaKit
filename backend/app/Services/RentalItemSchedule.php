<?php

namespace App\Services;

use App\Contracts\ItemSchedule;
use App\Data\ScheduleSlot;
use App\Enums\RentalStatus;
use App\Models\Item;
use App\Models\Rental;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/** Jadwal barang dari tabel sewa. Sebuah tanggal penuh jika semua unitnya terpakai. */
class RentalItemSchedule implements ItemSchedule
{
    /**
     * Rentang tanggal yang penuh, dari $from sampai $to (inklusif, format Y-m-d).
     *
     * @return list<array{start: string, end: string, status: string}>
     */
    public function fullPeriods(Item $item, string $from, string $to): array
    {
        return $this->periods($item->units_available, $this->rentals($from, $to)->where('item_id', $item->id)->get(), $from, $to);
    }

    public function slotsFor(Item $item, CarbonImmutable $from, CarbonImmutable $to): array
    {
        $slots = [];
        foreach ($this->fullPeriods($item, $from->toDateString(), $to->toDateString()) as $period) {
            $end = CarbonImmutable::parse($period['end']);
            for ($date = CarbonImmutable::parse($period['start']); $date <= $end; $date = $date->addDay()) {
                $slots[] = new ScheduleSlot(
                    $date,
                    $period['status'],
                    $period['status'] === ScheduleSlot::HOLD ? 'Ditahan sementara' : 'Sudah disewa',
                );
            }
        }

        return $slots;
    }

    public function busyItemIds(CarbonImmutable $from, CarbonImmutable $to): array
    {
        [$start, $end] = [$from->toDateString(), $to->toDateString()];
        $rentals = $this->rentals($start, $end)->get()->groupBy('item_id');

        return Item::findMany($rentals->keys())
            ->filter(fn (Item $item) => $this->periods($item->units_available, $rentals[$item->id], $start, $end) !== [])
            ->modelKeys();
    }

    /** @return Builder<Rental> */
    private function rentals(string $from, string $to): Builder
    {
        return Rental::blocking()->overlapping($from, $to);
    }

    /**
     * Jumlah unit terpakai hanya berubah saat sebuah sewa mulai atau sehari setelah selesai,
     * jadi cukup dihitung di tanggal-tanggal itu, bukan setiap hari.
     *
     * @param  Collection<int, Rental>  $rentals
     * @return list<array{start: string, end: string, status: string}>
     */
    private function periods(int $units, Collection $rentals, string $from, string $to): array
    {
        $spans = $rentals->map(fn (Rental $rental) => [
            'start' => max($from, $rental->start_date->toDateString()),
            'end' => min($to, $rental->end_date->toDateString()),
            'paid' => ! in_array($rental->status, [RentalStatus::MENUNGGU_PERSETUJUAN, RentalStatus::DISETUJUI_MENUNGGU_BAYAR], true),
        ]);
        $changes = $spans->pluck('start')
            ->merge($spans->where('end', '<', $to)->map(fn (array $span) => $this->shift($span['end'], 1)))
            ->unique()->sort()->values();

        $periods = [];
        foreach ($changes as $i => $start) {
            $taken = $spans->filter(fn (array $span) => $span['start'] <= $start && $span['end'] >= $start);
            if ($taken->count() < max($units, 1)) {
                continue;
            }

            $end = isset($changes[$i + 1]) ? $this->shift($changes[$i + 1], -1) : $to;
            $status = $taken->where('paid', true)->count() >= $units ? ScheduleSlot::BOOKED : ScheduleSlot::HOLD;
            $last = array_key_last($periods);

            if ($last !== null && $periods[$last]['status'] === $status && $this->shift($periods[$last]['end'], 1) === $start) {
                $periods[$last]['end'] = $end;
            } else {
                $periods[] = ['start' => $start, 'end' => $end, 'status' => $status];
            }
        }

        return $periods;
    }

    private function shift(string $date, int $days): string
    {
        return CarbonImmutable::parse($date)->addDays($days)->toDateString();
    }
}
