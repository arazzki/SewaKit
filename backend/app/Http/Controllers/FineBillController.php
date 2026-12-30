<?php

namespace App\Http\Controllers;

use App\Http\Resources\FineBillResource;
use App\Models\FineBill;
use App\Services\FineBillService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/** Fitur 10: penyewa membayar tagihan dendanya sendiri. */
class FineBillController extends Controller
{
    public function __construct(private readonly FineBillService $bills) {}

    /** Tagihan pengguna ini yang belum lunas. */
    public function index(Request $request): AnonymousResourceCollection
    {
        return FineBillResource::collection(
            FineBill::unpaid()->owedBy($request->user()->id)->with(['rental.owner', 'rental.renter'])->orderBy('id')->get()
        );
    }

    public function invoice(Request $request, FineBill $bill): FineBillResource
    {
        $this->ensureRenter($request, $bill);

        return new FineBillResource($this->bills->invoiceFor($bill));
    }

    /** Dipanggil saat penyewa kembali dari halaman Xendit. */
    public function check(Request $request, FineBill $bill): FineBillResource
    {
        $this->ensureRenter($request, $bill);

        return new FineBillResource($this->bills->check($bill));
    }

    private function ensureRenter(Request $request, FineBill $bill): void
    {
        abort_if($bill->rental->renter_id !== $request->user()->id, 404, 'Tagihan tidak ditemukan.');
    }
}
