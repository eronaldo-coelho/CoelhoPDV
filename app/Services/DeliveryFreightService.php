<?php

namespace App\Services;

use App\Models\Store;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class DeliveryFreightService
{
    /**
     * Calculate delivery fee for a given store and address payload.
     *
     * @return array{
     *   fee: float,
     *   distance_km: ?float,
     *   out_of_range: bool,
     *   address_not_found: bool,
     *   source: string,
     *   source_label: string,
     *   latitude: ?float,
     *   longitude: ?float
     * }
     */
    public function calculate(Store $store, array $address, bool $includeDistanceForNeighborhoodFee = false): array
    {
        $neighborhood = trim((string) ($address['neighborhood'] ?? ''));
        $street = trim((string) ($address['street'] ?? ''));
        $number = trim((string) ($address['number'] ?? ''));
        $city = trim((string) ($address['city'] ?? ''));
        $state = trim((string) ($address['state'] ?? ''));
        $postalCode = preg_replace('/\D/', '', (string) ($address['postal_code'] ?? ''));

        $neighborhoodFees = is_array($store->delivery_neighborhood_fees) ? $store->delivery_neighborhood_fees : [];
        $matchedNeighborhood = $this->findNeighborhoodFee($neighborhood, $neighborhoodFees);

        if ($matchedNeighborhood !== null && ! $includeDistanceForNeighborhoodFee) {
            return $this->neighborhoodFeeResult($matchedNeighborhood);
        }

        if ($store->delivery_latitude === null || $store->delivery_longitude === null) {
            if ($matchedNeighborhood !== null) {
                return $this->neighborhoodFeeResult($matchedNeighborhood);
            }

            return [
                'fee' => 0.0,
                'distance_km' => null,
                'out_of_range' => false,
                'address_not_found' => false,
                'source' => 'free_or_unconfigured',
                'source_label' => 'Entrega grátis',
                'latitude' => null,
                'longitude' => null,
            ];
        }

        $coords = $this->geocodeAddress($street, $number, $neighborhood, $city, $state, $postalCode, $store);

        if (! $coords) {
            if ($matchedNeighborhood !== null) {
                return $this->neighborhoodFeeResult($matchedNeighborhood);
            }

            return [
                'fee' => 0.0,
                'distance_km' => null,
                'out_of_range' => false,
                'address_not_found' => true,
                'source' => 'not_found',
                'source_label' => 'Endereço não localizado no mapa. Verifique CEP, rua e cidade.',
                'latitude' => null,
                'longitude' => null,
            ];
        }

        $km = $this->haversineKm(
            (float) $store->delivery_latitude,
            (float) $store->delivery_longitude,
            $coords['lat'],
            $coords['lon']
        );

        if ($matchedNeighborhood !== null) {
            return $this->neighborhoodFeeResult(
                $matchedNeighborhood,
                round($km, 1),
                $coords['lat'],
                $coords['lon'],
            );
        }

        $maxRadius = (float) ($store->delivery_max_radius_km ?? 10);
        if ($km > $maxRadius) {
            return [
                'fee' => 0.0,
                'distance_km' => round($km, 1),
                'out_of_range' => true,
                'address_not_found' => false,
                'source' => 'out_of_range',
                'source_label' => sprintf('Fora da área máxima de entrega (%.1f km > %.1f km)', $km, $maxRadius),
                'latitude' => $coords['lat'],
                'longitude' => $coords['lon'],
            ];
        }

        $pricePerKm = (float) ($store->delivery_price_per_km ?? 2);
        $fee = round(max(0, $km * $pricePerKm), 2);

        return [
            'fee' => $fee,
            'distance_km' => round($km, 1),
            'out_of_range' => false,
            'address_not_found' => false,
            'source' => 'distance',
            'source_label' => 'Frete: R$ '.number_format($fee, 2, ',', '.'),
            'latitude' => $coords['lat'],
            'longitude' => $coords['lon'],
        ];
    }

    private function findNeighborhoodFee(string $neighborhood, array $fees): ?array
    {
        if ($neighborhood === '') {
            return null;
        }

        $needle = Str::ascii(mb_strtolower($neighborhood));

        foreach ($fees as $entry) {
            if (! is_array($entry) || empty($entry['neighborhood'])) {
                continue;
            }
            $candidate = Str::ascii(mb_strtolower(trim((string) $entry['neighborhood'])));
            if ($candidate === $needle) {
                return $entry;
            }
        }

        return null;
    }

    /**
     * @param  array{fee: int|float|string}  $matchedNeighborhood
     * @return array{
     *   fee: float,
     *   distance_km: ?float,
     *   out_of_range: bool,
     *   address_not_found: bool,
     *   source: string,
     *   source_label: string,
     *   latitude: ?float,
     *   longitude: ?float
     * }
     */
    private function neighborhoodFeeResult(
        array $matchedNeighborhood,
        ?float $distanceKm = null,
        ?float $latitude = null,
        ?float $longitude = null,
    ): array {
        $fee = round((float) $matchedNeighborhood['fee'], 2);

        return [
            'fee' => $fee,
            'distance_km' => $distanceKm,
            'out_of_range' => false,
            'address_not_found' => false,
            'source' => 'neighborhood',
            'source_label' => 'Frete: R$ '.number_format($fee, 2, ',', '.'),
            'latitude' => $latitude,
            'longitude' => $longitude,
        ];
    }

    /**
     * @return array{lat: float, lon: float}|null
     */
    protected function geocodeAddress(
        string $street,
        string $number,
        string $neighborhood,
        string $city,
        string $state,
        string $postalCode,
        Store $store
    ): ?array {
        $queries = array_values(array_filter([
            trim(implode(', ', array_filter([$street.($number !== '' ? ' '.$number : ''), $neighborhood, $city, $state, 'Brasil']))),
            trim(implode(', ', array_filter([$postalCode, $city, $state, 'Brasil']))),
            trim(implode(', ', array_filter([$neighborhood, $city, $state, 'Brasil']))),
        ]));

        $lon = (float) $store->delivery_longitude;
        $lat = (float) $store->delivery_latitude;
        $viewbox = sprintf('%s,%s,%s,%s', $lon - 0.5, $lat + 0.5, $lon + 0.5, $lat - 0.5);

        foreach ($queries as $query) {
            try {
                $response = Http::timeout(5)
                    ->withHeaders(['User-Agent' => 'CoelhoPDV/1.0'])
                    ->get('https://nominatim.openstreetmap.org/search', [
                        'format' => 'json',
                        'limit' => 1,
                        'countrycodes' => 'br',
                        'accept-language' => 'pt-BR',
                        'q' => $query,
                        'viewbox' => $viewbox,
                    ]);

                if ($response->successful()) {
                    $data = $response->json();
                    if (is_array($data) && isset($data[0]['lat'], $data[0]['lon'])) {
                        return [
                            'lat' => (float) $data[0]['lat'],
                            'lon' => (float) $data[0]['lon'],
                        ];
                    }
                }
            } catch (\Throwable) {
                // Continue to fallback query
            }
        }

        return null;
    }

    public function haversineKm(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $earthRadiusKm = 6371;
        $dLat = deg2rad($lat2 - $lat1);
        $dLon = deg2rad($lon2 - $lon1);

        $a = sin($dLat / 2) * sin($dLat / 2)
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2))
            * sin($dLon / 2) * sin($dLon / 2);

        return $earthRadiusKm * 2 * atan2(sqrt($a), sqrt(1 - $a));
    }
}
