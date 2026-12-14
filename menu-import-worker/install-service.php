<?php

declare(strict_types=1);

use Dotenv\Dotenv;

$projectRoot = dirname(__DIR__);
$dotenvPath = $projectRoot.'/.env';
$environmentPath = '/etc/coelhopdv/menu-import-worker.env';
$unitPath = '/etc/systemd/system/coelhopdv-menu-import-worker.service';

function failInstall(string $message): never
{
    fwrite(STDERR, "[menu-import] {$message}\n");
    exit(1);
}

function runCommand(array $arguments, string $workingDirectory): string
{
    $process = proc_open($arguments, [
        0 => ['pipe', 'r'],
        1 => ['pipe', 'w'],
        2 => ['pipe', 'w'],
    ], $pipes, $workingDirectory);

    if (! is_resource($process)) {
        throw new RuntimeException('Não foi possível iniciar um comando do sistema.');
    }

    fclose($pipes[0]);
    $output = stream_get_contents($pipes[1]);
    $error = stream_get_contents($pipes[2]);
    fclose($pipes[1]);
    fclose($pipes[2]);
    $exitCode = proc_close($process);

    if ($exitCode !== 0) {
        throw new RuntimeException(trim($error ?: $output) ?: 'Um comando do sistema falhou.');
    }

    return trim($output);
}

function writeAtomically(string $path, string $contents, int $permissions): void
{
    $directory = dirname($path);
    $temporaryPath = tempnam($directory, '.menu-import-');

    if ($temporaryPath === false) {
        throw new RuntimeException("Não foi possível criar um arquivo temporário em {$directory}.");
    }

    try {
        if (file_put_contents($temporaryPath, $contents, LOCK_EX) === false || ! chmod($temporaryPath, $permissions)) {
            throw new RuntimeException("Não foi possível gravar {$path}.");
        }

        if (is_file($path)) {
            $owner = fileowner($path);
            $group = filegroup($path);
            if (($owner !== false && ! chown($temporaryPath, $owner)) || ($group !== false && ! chgrp($temporaryPath, $group))) {
                throw new RuntimeException("Não foi possível preservar as permissões de {$path}.");
            }
        }

        if (! rename($temporaryPath, $path)) {
            throw new RuntimeException("Não foi possível instalar {$path}.");
        }
    } finally {
        if (is_file($temporaryPath)) {
            unlink($temporaryPath);
        }
    }
}

function setDotenvValue(string $contents, string $key, string $value): string
{
    $pattern = '/^'.preg_quote($key, '/').'=.*$/m';
    $updated = preg_replace($pattern, $key.'='.$value, $contents, 1, $matches);

    if (! is_string($updated)) {
        throw new RuntimeException("Não foi possível atualizar {$key} no .env.");
    }

    return $matches > 0 ? $updated : rtrim($updated)."\n{$key}={$value}\n";
}

if (PHP_SAPI !== 'cli' || ! function_exists('posix_geteuid') || posix_geteuid() !== 0) {
    failInstall('Execute este instalador como root em um terminal.');
}

if (! is_file($dotenvPath) || ! is_file($projectRoot.'/vendor/autoload.php')) {
    failInstall('O .env ou o autoload do Composer não foi encontrado na raiz do projeto.');
}

require $projectRoot.'/vendor/autoload.php';

try {
    $laravelEnvironment = Dotenv::parse((string) file_get_contents($dotenvPath));
    $appUrl = rtrim(trim((string) (getenv('APP_URL') ?: ($laravelEnvironment['APP_URL'] ?? ''))), '/');
    $apiUrl = rtrim(trim((string) (getenv('MENU_IMPORT_API_URL') ?: ($laravelEnvironment['MENU_IMPORT_API_URL'] ?? ($appUrl.'/api/internal/menu-import')))), '/');
    $groqApiKey = trim((string) ($laravelEnvironment['GROQ_API_KEY'] ?? ''));
    $groqModel = trim((string) ($laravelEnvironment['GROQ_MODEL'] ?? 'llama-3.1-8b-instant'));

    if (! filter_var($appUrl, FILTER_VALIDATE_URL) || ! str_starts_with($appUrl, 'https://')) {
        throw new RuntimeException('APP_URL precisa estar configurada com HTTPS no .env.');
    }
    if (! filter_var($apiUrl, FILTER_VALIDATE_URL) || ! str_starts_with($apiUrl, 'https://') || ! str_ends_with($apiUrl, '/api/internal/menu-import')) {
        throw new RuntimeException('MENU_IMPORT_API_URL deve ser HTTPS e terminar em /api/internal/menu-import.');
    }
    if ($groqApiKey === '') {
        throw new RuntimeException('GROQ_API_KEY não está configurada no .env do Laravel.');
    }
    $hasUnsupportedGroqCharacter = static fn (string $value): bool => str_contains($value, "\r")
        || str_contains($value, "\n")
        || str_contains($value, '"')
        || str_contains($value, '\\');

    if ($hasUnsupportedGroqCharacter($groqApiKey) || $hasUnsupportedGroqCharacter($groqModel)) {
        throw new RuntimeException('As configurações Groq contêm caracteres incompatíveis com o ambiente systemd.');
    }

    $workerToken = trim((string) (getenv('MENU_IMPORT_WORKER_TOKEN') ?: ($laravelEnvironment['MENU_IMPORT_WORKER_TOKEN'] ?? '')));
    if ($workerToken === '') {
        $workerToken = bin2hex(random_bytes(32));
    }
    if (! preg_match('/^[A-Za-z0-9_-]{32,128}$/', $workerToken)) {
        throw new RuntimeException('MENU_IMPORT_WORKER_TOKEN deve ter entre 32 e 128 caracteres seguros.');
    }

    $updatedDotenv = (string) file_get_contents($dotenvPath);
    $updatedDotenv = setDotenvValue($updatedDotenv, 'APP_URL', $appUrl);
    $updatedDotenv = setDotenvValue($updatedDotenv, 'MENU_IMPORT_API_URL', $apiUrl);
    $updatedDotenv = setDotenvValue($updatedDotenv, 'MENU_IMPORT_WORKER_TOKEN', $workerToken);
    $dotenvPermissions = fileperms($dotenvPath);
    writeAtomically($dotenvPath, $updatedDotenv, $dotenvPermissions === false ? 0640 : ($dotenvPermissions & 0777));

    foreach ([
        'APP_URL' => $appUrl,
        'MENU_IMPORT_API_URL' => $apiUrl,
        'GROQ_API_KEY' => $groqApiKey,
        'GROQ_MODEL' => $groqModel,
        'MENU_IMPORT_WORKER_TOKEN' => $workerToken,
    ] as $key => $value) {
        putenv($key.'='.$value);
        $_ENV[$key] = $value;
        $_SERVER[$key] = $value;
    }

    if (! is_dir('/etc/coelhopdv') && ! mkdir('/etc/coelhopdv', 0750, true) && ! is_dir('/etc/coelhopdv')) {
        throw new RuntimeException('Não foi possível criar /etc/coelhopdv.');
    }

    $workerEnvironment = implode("\n", [
        'MENU_IMPORT_API_URL='.$apiUrl,
        'MENU_IMPORT_WORKER_TOKEN='.$workerToken,
        'GROQ_API_KEY='.$groqApiKey,
        'GROQ_MODEL='.$groqModel,
        '',
    ]);
    writeAtomically($environmentPath, $workerEnvironment, 0600);

    $nodePath = runCommand(['sh', '-c', 'command -v node'], $projectRoot);
    if (! is_file($nodePath) || ! is_executable($nodePath)) {
        throw new RuntimeException('O executável Node.js não foi encontrado.');
    }

    $unitContents = (string) file_get_contents($projectRoot.'/menu-import-worker/menu-import-worker.service.example');
    $unitContents = preg_replace(
        '/^ExecStart=.*$/m',
        'ExecStart='.$nodePath.' --max-old-space-size=512 '.$projectRoot.'/menu-import-worker/worker.js',
        $unitContents,
    );
    if (! is_string($unitContents)) {
        throw new RuntimeException('Não foi possível preparar a unidade systemd.');
    }
    writeAtomically($unitPath, $unitContents, 0644);

    runCommand([PHP_BINARY, $projectRoot.'/artisan', 'config:cache'], $projectRoot);
    runCommand(['/usr/bin/systemctl', 'daemon-reload'], $projectRoot);
    runCommand(['/usr/bin/systemctl', 'enable', '--now', 'coelhopdv-menu-import-worker'], $projectRoot);
    runCommand(['/usr/bin/systemctl', 'restart', 'coelhopdv-menu-import-worker'], $projectRoot);

    $serviceState = runCommand(['/usr/bin/systemctl', 'is-active', 'coelhopdv-menu-import-worker'], $projectRoot);
    if ($serviceState !== 'active') {
        throw new RuntimeException('O serviço foi instalado, mas não ficou ativo. Consulte journalctl para o diagnóstico.');
    }

    fwrite(STDOUT, "[menu-import] Serviço instalado, ativo e habilitado para iniciar automaticamente.\n");
} catch (Throwable $exception) {
    failInstall($exception->getMessage());
}
