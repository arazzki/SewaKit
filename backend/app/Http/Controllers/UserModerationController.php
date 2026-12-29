<?php

namespace App\Http\Controllers;

use App\Http\Resources\AdminUserResource;
use App\Models\User;
use App\Services\AccountBlockService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/** Fitur 1: daftar pengguna dan pemblokiran akun. Rute-nya sudah dibatasi untuk admin. */
class UserModerationController extends Controller
{
    private const PER_PAGE = 20;

    public function __construct(private readonly AccountBlockService $blocks) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'blocked' => ['nullable', 'boolean'],
        ]);

        return AdminUserResource::collection(User::where('role', '!=', 'admin')
            ->when($filters['q'] ?? null, $this->search(...))
            ->when($request->boolean('blocked'), fn (Builder $query) => $query->whereNotNull('blocked_at'))
            ->withReputation()
            ->withCount(AdminUserResource::COUNTS)
            ->orderBy('name')
            ->orderBy('id')
            ->paginate(self::PER_PAGE));
    }

    /** Body: { reason } */
    public function block(Request $request, User $user): AdminUserResource
    {
        $validated = $request->validate(
            ['reason' => ['required', 'string', 'min:10', 'max:500']],
            ['reason.required' => 'Tulis alasan pemblokiran.', 'reason.min' => 'Alasan pemblokiran minimal 10 karakter.'],
        );

        return $this->resource($this->blocks->block($user, $request->user(), $validated['reason']));
    }

    public function unblock(User $user): AdminUserResource
    {
        return $this->resource($this->blocks->unblock($user));
    }

    /** @param  Builder<User>  $query */
    private function search(Builder $query, string $keyword): void
    {
        // '!' dipakai sebagai escape supaya sama di PostgreSQL dan SQLite.
        $like = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], mb_strtolower(trim($keyword))).'%';

        $query->where(function (Builder $q) use ($like): void {
            foreach (['name', 'email', 'nim'] as $column) {
                $q->orWhereRaw("LOWER({$column}) LIKE ? ESCAPE '!'", [$like]);
            }
        });
    }

    private function resource(User $user): AdminUserResource
    {
        return new AdminUserResource($user->loadCount(AdminUserResource::COUNTS));
    }
}
