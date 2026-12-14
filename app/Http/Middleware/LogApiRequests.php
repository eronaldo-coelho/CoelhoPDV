<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class LogApiRequests
{
    private const MAX_BODY_SIZE = 16384;

    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $startedAt = microtime(true);

        try {
            $response = $next($request);
        } catch (Throwable $exception) {
            $this->writeLog($request, 500, $startedAt, null, $exception);

            throw $exception;
        }

        $this->writeLog($request, $response->getStatusCode(), $startedAt, $response);

        return $response;
    }

    private function writeLog(Request $request, int $statusCode, float $startedAt, ?Response $response, ?Throwable $exception = null): void
    {
        $context = [
            'method' => $request->method(),
            'path' => '/'.ltrim($request->path(), '/'),
            'route' => $request->route()?->getName(),
            'status' => $statusCode,
            'duration_ms' => round((microtime(true) - $startedAt) * 1000, 2),
            'ip' => $request->ip(),
            'user_id' => $request->user()?->getAuthIdentifier(),
            'received' => [
                'query' => $this->sanitizePayload($request->query()),
                'body' => $this->sanitizePayload($request->all()),
            ],
            'returned' => $response === null ? null : $this->getResponsePayload($response),
        ];

        if ($exception !== null) {
            $context['exception'] = [
                'class' => $exception::class,
                'message' => $exception->getMessage(),
            ];
        }

        $logger = Log::channel('api');

        if ($statusCode >= 500) {
            $logger->error('API request', $context);
        } elseif ($statusCode >= 400) {
            $logger->warning('API request', $context);
        } else {
            $logger->info('API request', $context);
        }
    }

    private function sanitizePayload(mixed $payload): mixed
    {
        if ($payload instanceof UploadedFile) {
            return [
                'file_name' => $payload->getClientOriginalName(),
                'mime_type' => $payload->getClientMimeType(),
                'size' => $payload->getSize(),
            ];
        }

        if (! is_array($payload)) {
            return $payload;
        }

        $sanitized = [];

        foreach ($payload as $key => $value) {
            $sanitizedKey = (string) $key;

            if (preg_match('/(password|passwd|senha|secret|token|authorization|api[_-]?key|access[_-]?key|private[_-]?key|credential|card_number|card[_-]?number|cvv|cvc)/i', $sanitizedKey) === 1) {
                $sanitized[$sanitizedKey] = '[REDACTED]';
            } else {
                $sanitized[$sanitizedKey] = $this->sanitizePayload($value);
            }
        }

        return $sanitized;
    }

    private function getResponsePayload(Response $response): array
    {
        $contentType = (string) $response->headers->get('Content-Type', 'application/octet-stream');
        $baseContentType = strtolower(trim(explode(';', $contentType)[0]));

        if (! str_contains($baseContentType, 'json') && ! str_starts_with($baseContentType, 'text/')) {
            return [
                'content_type' => $baseContentType,
                'body' => '[BINARY_OR_NON_TEXT_RESPONSE]',
            ];
        }

        $content = $response->getContent();

        if (! is_string($content)) {
            return [
                'content_type' => $baseContentType,
                'body' => '[EMPTY_RESPONSE]',
            ];
        }

        $truncated = strlen($content) > self::MAX_BODY_SIZE;
        $content = $truncated ? substr($content, 0, self::MAX_BODY_SIZE) : $content;

        if (str_contains($baseContentType, 'json')) {
            $decoded = json_decode($content, true);

            if (json_last_error() === JSON_ERROR_NONE) {
                return [
                    'content_type' => $baseContentType,
                    'body' => $this->sanitizePayload($decoded),
                    'truncated' => $truncated,
                ];
            }
        }

        return [
            'content_type' => $baseContentType,
            'body' => $this->truncateText($content),
            'truncated' => $truncated,
        ];
    }

    private function truncateText(string $text): string
    {
        if (function_exists('mb_substr')) {
            return mb_substr($text, 0, self::MAX_BODY_SIZE);
        }

        return substr($text, 0, self::MAX_BODY_SIZE);
    }
}
