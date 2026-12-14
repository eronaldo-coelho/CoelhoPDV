<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Support\Permissions;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable(['store_id', 'name', 'login', 'email', 'password', 'role', 'role_id', 'is_active'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
        ];
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function roleRelation(): BelongsTo
    {
        return $this->belongsTo(Role::class, 'role_id');
    }

    public function getEffectivePermissions(): array
    {
        $store = $this->store;
        $planFeatures = $store?->plan_features_override ?? $store?->plan?->features ?? Permissions::keys();

        if ($this->role === 'admin' || $this->roleRelation?->is_admin) {
            return array_values($planFeatures);
        }

        $rolePermissions = $this->roleRelation?->permissions ?? [];

        return array_values(array_intersect($planFeatures, $rolePermissions));
    }

    public function hasPermission(string $permission): bool
    {
        return in_array($permission, $this->getEffectivePermissions(), true);
    }

    public function firstAccessibleRouteName(): ?string
    {
        $effectivePermissions = $this->getEffectivePermissions();

        foreach (Permissions::LANDING_ROUTES as $permission => $routeName) {
            if (in_array($permission, $effectivePermissions, true)) {
                return $routeName;
            }
        }

        return null;
    }

    public function firstAccessibleUrl(): string
    {
        $routeName = $this->firstAccessibleRouteName();

        return $routeName ? route($routeName) : route('home');
    }
}
