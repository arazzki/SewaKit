<?php

namespace App\Services;

use App\Contracts\ItemSchedule;
use App\Data\ScheduleSlot;
use App\Models\Item;
use Carbon\CarbonImmutable;

/**
 * SEMENTARA (local): jadwal contoh dari database/data/catalog.json.
 *
 * Data contoh menyimpan nomor tanggal saja (bookedSlots.day), jadi tanggal itu
 * diterapkan ke bulan berjalan dan bulan berikutnya agar demo selalu terisi.
 */
class DummyItemSchedule implements ItemSchedule
{
    /** @var array<string, list<array{day: int, status: string, note?: string}>>|null */
    private ?array $slotsBySlug = null;

    public function slotsFor(Item $item, CarbonImmutable $from, CarbonImmutable $to): array
    {
        $slots = [];

        foreach ($this->monthsBetween($from, $to) as $monthStart) {
            foreach ($this->rawSlots()[$item->slug] ?? [] as $raw) {
                if ($raw['day'] > $monthStart->daysInMonth) {
                    continue;
                }

                $date = $monthStart->day($raw['day']);
                if ($date->betweenIncluded($from->startOfDay(), $to->startOfDay())) {
                    $slots[] = new ScheduleSlot($date, $raw['status'], $raw['note'] ?? null);
                }
            }
        }

        usort($slots, fn (ScheduleSlot $a, ScheduleSlot $b) => $a->date <=> $b->date);

        return $slots;
    }

    public function busyItemIds(CarbonImmutable $from, CarbonImmutable $to): array
    {
        $slugs = array_keys(array_filter($this->rawSlots()));

        return Item::query()
            ->whereIn('slug', $slugs)
            ->get()
            ->filter(fn (Item $item) => $this->slotsFor($item, $from, $to) !== [])
            ->map(fn (Item $item) => $item->id)
            ->values()
            ->all();
    }

    /** @return list<CarbonImmutable> */
    private function monthsBetween(CarbonImmutable $from, CarbonImmutable $to): array
    {
        $months = [];
        $cursor = $from->startOfMonth();
        $end = $to->startOfMonth();

        while ($cursor <= $end) {
            // Hanya bulan berjalan dan bulan depan yang punya data contoh.
            if ($cursor->betweenIncluded(now()->toImmutable()->startOfMonth(), now()->toImmutable()->startOfMonth()->addMonth())) {
                $months[] = $cursor;
            }
            $cursor = $cursor->addMonth();
        }

        return $months;
    }

    /** @return array<string, list<array{day: int, status: string, note?: string}>> */
    private function rawSlots(): array
    {
        if ($this->slotsBySlug === null) {
            $data = json_decode((string) file_get_contents(database_path('data/catalog.json')), true);
            $this->slotsBySlug = [];
            foreach ($data['items'] ?? [] as $item) {
                $this->slotsBySlug[$item['id']] = $item['bookedSlots'] ?? [];
            }
        }

        return $this->slotsBySlug;
    }
}
