<?php

namespace Tests\Feature;

use App\Http\Middleware\LogApiRequests;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class LogApiRequestsTest extends TestCase
{
    private string $logPath;

    protected function setUp(): void
    {
        parent::setUp();

        $this->logPath = tempnam(sys_get_temp_dir(), 'api-log-');
        config(['logging.channels.api.path' => $this->logPath]);
        Log::forgetChannel('api');

        Route::post('/api/log-test', fn () => response()->json([
            'ok' => true,
            'token' => 'response-secret',
        ]))->middleware(LogApiRequests::class);
    }

    protected function tearDown(): void
    {
        Log::forgetChannel('api');

        if (is_file($this->logPath)) {
            unlink($this->logPath);
        }

        parent::tearDown();
    }

    public function test_logs_received_payload_and_returned_json_with_sensitive_values_masked(): void
    {
        $this->postJson('/api/log-test?search=mesa', [
            'name' => 'Maria',
            'senha' => 'senha-secreta',
        ])
            ->assertOk()
            ->assertJsonPath('ok', true);

        $log = file_get_contents($this->logPath);

        $this->assertIsString($log);
        $this->assertStringContainsString('API request', $log);
        $this->assertStringContainsString('"received"', $log);
        $this->assertStringContainsString('"returned"', $log);
        $this->assertStringContainsString('Maria', $log);
        $this->assertStringContainsString('[REDACTED]', $log);
        $this->assertStringNotContainsString('senha-secreta', $log);
        $this->assertStringNotContainsString('response-secret', $log);
    }
}
