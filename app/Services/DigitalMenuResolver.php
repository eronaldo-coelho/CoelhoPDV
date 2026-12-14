<?php

namespace App\Services;

use App\Models\Store;
use Illuminate\Http\Request;

class DigitalMenuResolver
{
    public static function baseDomain(): string
    {
        return strtolower(trim((string) env('DIGITAL_MENU_BASE_DOMAIN', 'coelhopdv.coelhovps.com.br')));
    }

    /**
     * Resolve a store from the incoming HTTP Host header (custom domain or platform subdomain).
     */
    public static function resolveFromHost(?string $host): ?Store
    {
        if (! $host) {
            return null;
        }

        $cleanHost = strtolower(preg_replace('/:\d+$/', '', trim($host)) ?? '');
        if ($cleanHost === '' || $cleanHost === 'localhost' || filter_var($cleanHost, FILTER_VALIDATE_IP)) {
            return null;
        }

        $baseDomain = self::baseDomain();

        // Main platform domain should render the platform itself, not a store menu
        if ($cleanHost === $baseDomain || $cleanHost === 'www.'.$baseDomain) {
            return null;
        }

        // 1. Check custom domain match (exact or without www.)
        $hostWithoutWww = str_starts_with($cleanHost, 'www.') ? substr($cleanHost, 4) : $cleanHost;
        $byCustomDomain = Store::query()
            ->where('is_active', true)
            ->whereIn('digital_menu_custom_domain', [$cleanHost, $hostWithoutWww])
            ->first();

        if ($byCustomDomain) {
            return $byCustomDomain;
        }

        // 2. Check platform subdomain match (<subdomain>.<baseDomain>)
        $suffix = '.'.$baseDomain;
        if (str_ends_with($cleanHost, $suffix)) {
            $subdomain = substr($cleanHost, 0, -strlen($suffix));
            if ($subdomain !== '' && ! str_contains($subdomain, '.')) {
                return Store::query()
                    ->where('is_active', true)
                    ->where('digital_menu_subdomain', $subdomain)
                    ->first();
            }
        }

        return null;
    }

    public static function resolveFromRequest(Request $request, ?string $slug = null): ?Store
    {
        if ($slug !== null && $slug !== '') {
            return Store::query()
                ->where('is_active', true)
                ->where('digital_menu_slug', $slug)
                ->first();
        }

        return self::resolveFromHost($request->getHost());
    }
}
