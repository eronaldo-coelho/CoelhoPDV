<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Store extends Model
{
    protected $fillable = [
        'plan_id',
        'plan_price_override',
        'plan_expires_at',
        'plan_features_override',
        'document_type',
        'document_number',
        'legal_name',
        'trade_name',
        'phone',
        'email',
        'address',
        'logo_path',
        'primary_color',
        'background_color',
        'sidebar_color',
        'accent_color',
        'opening_hours',
        'enforce_opening_hours',
        'delivery_latitude',
        'delivery_longitude',
        'delivery_max_radius_km',
        'delivery_price_per_km',
        'delivery_neighborhood_fees',
        'is_active',
        'whatsapp_bot_enabled',
        'whatsapp_bot_name',
        'whatsapp_bot_instructions',
        'whatsapp_session_hash',
        'delivery_notification_sound',
        'digital_menu_enabled',
        'digital_menu_slug',
        'digital_menu_subdomain',
        'digital_menu_custom_domain',
        'digital_menu_theme',
        'digital_menu_primary_color',
        'digital_menu_secondary_color',
        'digital_menu_background_color',
        'digital_menu_description',
        'digital_menu_banner_path',
        'digital_menu_cash_enabled',
        'digital_menu_show_delivery_time',
        'digital_menu_preparation_minutes',
        'digital_menu_delivery_minutes_per_km',
    ];

    protected $casts = [
        'plan_price_override' => 'decimal:2',
        'plan_expires_at' => 'datetime',
        'plan_features_override' => 'array',
        'is_active' => 'boolean',
        'whatsapp_bot_enabled' => 'boolean',
        'opening_hours' => 'array',
        'enforce_opening_hours' => 'boolean',
        'delivery_latitude' => 'float',
        'delivery_longitude' => 'float',
        'delivery_max_radius_km' => 'float',
        'delivery_price_per_km' => 'float',
        'delivery_neighborhood_fees' => 'array',
        'digital_menu_enabled' => 'boolean',
        'digital_menu_cash_enabled' => 'boolean',
        'digital_menu_show_delivery_time' => 'boolean',
        'digital_menu_preparation_minutes' => 'integer',
        'digital_menu_delivery_minutes_per_km' => 'integer',
    ];

    protected $appends = ['display_name', 'logo_url', 'digital_menu_banner_url'];

    protected static function booted(): void
    {
        static::creating(function (Store $store): void {
            if (empty($store->digital_menu_slug)) {
                $base = Str::slug($store->trade_name ?: $store->legal_name ?: 'loja');
                $base = $base !== '' ? $base : 'loja';
                $slug = $base;
                $suffix = 2;
                while (static::where('digital_menu_slug', $slug)->exists()) {
                    $slug = $base.'-'.$suffix;
                    $suffix++;
                }
                $store->digital_menu_slug = $slug;
            }
        });
    }

    public function getDisplayNameAttribute(): string
    {
        return $this->trade_name ?: $this->legal_name;
    }

    public function isOpenNow(): bool
    {
        if (! $this->enforce_opening_hours) {
            return true;
        }

        return $this->isWithinOpeningHours();
    }

    public function isWithinOpeningHours(): bool
    {
        if (empty($this->opening_hours)) {
            return true;
        }

        $dayMap = [
            0 => 'sun',
            1 => 'mon',
            2 => 'tue',
            3 => 'wed',
            4 => 'thu',
            5 => 'fri',
            6 => 'sat',
        ];

        $now = now('America/Sao_Paulo');
        $dayKey = $dayMap[$now->dayOfWeek] ?? 'mon';
        $dayConfig = $this->opening_hours[$dayKey] ?? null;

        if (! $dayConfig || empty($dayConfig['open'])) {
            return false;
        }

        $intervals = $dayConfig['intervals'] ?? null;
        if (! is_array($intervals) || empty($intervals)) {
            if (isset($dayConfig['start']) || isset($dayConfig['end'])) {
                $intervals = [[
                    'start' => $dayConfig['start'] ?? '00:00',
                    'end' => $dayConfig['end'] ?? '23:59',
                ]];
            } else {
                return false;
            }
        }

        $currentTime = $now->format('H:i');

        foreach ($intervals as $interval) {
            $start = $interval['start'] ?? '00:00';
            $end = $interval['end'] ?? '23:59';

            if ($end < $start) {
                if ($currentTime >= $start || $currentTime <= $end) {
                    return true;
                }
            } elseif ($currentTime >= $start && $currentTime <= $end) {
                return true;
            }
        }

        return false;
    }

    public function getDigitalMenuBannerUrlAttribute(): ?string
    {
        if (! $this->digital_menu_banner_path) {
            return null;
        }

        if (str_starts_with($this->digital_menu_banner_path, 'http')) {
            return $this->digital_menu_banner_path;
        }

        return '/storage/'.ltrim($this->digital_menu_banner_path, '/');
    }

    public function getLogoUrlAttribute(): ?string
    {
        if (! $this->logo_path) {
            return null;
        }

        if (str_starts_with($this->logo_path, 'http')) {
            return $this->logo_path;
        }

        return '/storage/'.ltrim($this->logo_path, '/');
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function categories(): HasMany
    {
        return $this->hasMany(Category::class);
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    public function digitalMenuBanners(): HasMany
    {
        return $this->hasMany(DigitalMenuBanner::class)->orderBy('sort_order')->orderBy('id');
    }

    public function customers(): HasMany
    {
        return $this->hasMany(Customer::class);
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }
}
