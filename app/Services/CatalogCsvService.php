<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CatalogCsvService
{
    private const DELIMITER = ';';

    /**
     * @param  array<int, string>  $headers
     * @param  iterable<array<int, int|float|string|null>>  $rows
     */
    public function download(string $filename, array $headers, iterable $rows): StreamedResponse
    {
        return response()->streamDownload(function () use ($headers, $rows): void {
            $output = fopen('php://output', 'wb');
            fwrite($output, "\xEF\xBB\xBF");
            fputcsv($output, $headers, self::DELIMITER, '"', '');

            foreach ($rows as $row) {
                fputcsv($output, array_map($this->escapeSpreadsheetValue(...), $row), self::DELIMITER, '"', '');
            }

            fclose($output);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /** @return array<int, array<string, string>> */
    public function read(UploadedFile $file): array
    {
        $input = fopen($file->getRealPath(), 'rb');
        $firstLine = fgets($input);
        rewind($input);

        $delimiter = substr_count((string) $firstLine, ';') >= substr_count((string) $firstLine, ',') ? ';' : ',';
        $headers = fgetcsv($input, 0, $delimiter, '"', '');
        if (! is_array($headers)) {
            fclose($input);

            return [];
        }

        $headers = array_map(fn (mixed $header): string => $this->normalizeHeader((string) $header), $headers);
        $rows = [];

        while (($values = fgetcsv($input, 0, $delimiter, '"', '')) !== false) {
            if ($values === [null] || count(array_filter($values, fn (mixed $value): bool => trim((string) $value) !== '')) === 0) {
                continue;
            }

            $row = [];
            foreach ($headers as $index => $header) {
                if ($header !== '') {
                    $row[$header] = trim((string) ($values[$index] ?? ''));
                }
            }
            $rows[] = $row;
        }

        fclose($input);

        return $rows;
    }

    /** @param array<string, string> $row */
    public function value(array $row, string ...$aliases): string
    {
        foreach ($aliases as $alias) {
            $key = $this->normalizeHeader($alias);
            if (array_key_exists($key, $row)) {
                return $row[$key];
            }
        }

        return '';
    }

    /** @param array<string, string> $row */
    public function has(array $row, string ...$aliases): bool
    {
        foreach ($aliases as $alias) {
            if (array_key_exists($this->normalizeHeader($alias), $row)) {
                return true;
            }
        }

        return false;
    }

    public function isBoolean(string $value): bool
    {
        return in_array(mb_strtolower(trim($value)), [
            '1', 'sim', 's', 'yes', 'y', 'true', 'ativo', 'ativa',
            '0', 'nao', 'não', 'n', 'no', 'false', 'inativo', 'inativa',
        ], true);
    }

    public function number(string $value): ?float
    {
        $value = trim(str_replace(["\xc2\xa0", ' '], '', $value));
        if ($value === '') {
            return null;
        }

        if (str_contains($value, ',')) {
            $value = str_replace('.', '', $value);
            $value = str_replace(',', '.', $value);
        }

        return is_numeric($value) ? (float) $value : null;
    }

    public function boolean(string $value, bool $default = true): bool
    {
        return match (mb_strtolower(trim($value))) {
            '1', 'sim', 's', 'yes', 'y', 'true', 'ativo', 'ativa' => true,
            '0', 'nao', 'não', 'n', 'no', 'false', 'inativo', 'inativa' => false,
            default => $default,
        };
    }

    public function normalizeHeader(string $header): string
    {
        return Str::of($header)
            ->replace("\xef\xbb\xbf", '')
            ->ascii()
            ->lower()
            ->replaceMatches('/[^a-z0-9]+/', '_')
            ->trim('_')
            ->toString();
    }

    private function escapeSpreadsheetValue(int|float|string|null $value): string
    {
        $value = (string) ($value ?? '');

        return preg_match('/^[\t\r ]*[=+\-@]/u', $value) ? "'".$value : $value;
    }
}
