<?php

namespace App\Http\Controllers\PlatformAdmin;

use App\Http\Controllers\Controller;
use App\Models\LoginLog;
use App\Models\Plan;
use App\Models\PlatformAdminAudit;
use App\Models\Store;
use App\Models\User;
use App\Support\Permissions;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\Process\Process;
use Throwable;

class PlatformAdminController extends Controller
{
    public function showLogin(Request $request): Response|RedirectResponse
    {
        if ((bool) $request->session()->get(config('platform_admin.session_key'))) {
            return redirect()->route('platform-admin.dashboard');
        }

        return Inertia::render('PlatformAdmin/Auth/Login', [
            'routePrefix' => config('platform_admin.route_prefix'),
        ]);
    }

    public function login(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'username' => ['required', 'string', 'max:80'],
            'password' => ['required', 'string', 'max:255'],
        ]);
        $key = 'platform-admin-login:'.hash('sha256', (string) $request->ip());
        $maximumAttempts = max(1, (int) config('platform_admin.login_attempts', 5));

        if (RateLimiter::tooManyAttempts($key, $maximumAttempts)) {
            return back()->withErrors([
                'username' => 'Muitas tentativas. Tente novamente em '.RateLimiter::availableIn($key).' segundos.',
            ])->onlyInput('username');
        }

        $configuredUsername = (string) config('platform_admin.username', '');
        $configuredPassword = (string) config('platform_admin.password', '');
        $usernameMatches = $configuredUsername !== '' && hash_equals($configuredUsername, $data['username']);
        $passwordMatches = $configuredPassword !== '' && hash_equals($configuredPassword, $data['password']);

        if (! $usernameMatches || ! $passwordMatches) {
            RateLimiter::hit($key, 300);
            $this->audit($request, 'login.failed', details: ['username' => $data['username']]);

            return back()->withErrors([
                'username' => 'Acesso administrativo inválido.',
            ])->onlyInput('username');
        }

        RateLimiter::clear($key);
        Auth::logout();
        $request->session()->regenerate();
        $request->session()->put(config('platform_admin.session_key'), true);
        $request->session()->put('platform_admin.username', $configuredUsername);
        $this->audit($request, 'login.succeeded');

        return redirect()->route('platform-admin.dashboard');
    }

    public function logout(Request $request): RedirectResponse
    {
        if (Auth::check()) {
            Auth::logout();
        }

        $this->audit($request, 'logout');
        $request->session()->forget([
            config('platform_admin.session_key'),
            config('platform_admin.impersonation_key'),
            'platform_admin.username',
        ]);
        $request->session()->regenerate();
        $request->session()->regenerateToken();

        return redirect()->route('platform-admin.login');
    }

    public function dashboard(Request $request): Response
    {
        $totalStores = Store::count();
        $activeStores = Store::where('is_active', true)->count();
        $recentStores = Store::with('plan:id,name,price')
            ->withCount('users')
            ->latest('created_at')
            ->limit(6)
            ->get(['id', 'plan_id', 'trade_name', 'legal_name', 'created_at', 'is_active', 'logo_path']);
        $expiringStores = Store::with('plan:id,name,price')
            ->whereNotNull('plan_expires_at')
            ->whereBetween('plan_expires_at', [now(), now()->addDays(14)])
            ->orderBy('plan_expires_at')
            ->limit(8)
            ->get(['id', 'plan_id', 'trade_name', 'legal_name', 'plan_expires_at', 'plan_price_override', 'is_active']);
        $lastAccess = LoginLog::query()->max('logged_in_at');

        return Inertia::render('PlatformAdmin/Dashboard', [
            'stats' => [
                'stores' => $totalStores,
                'activeStores' => $activeStores,
                'suspendedStores' => $totalStores - $activeStores,
                'users' => User::whereNotNull('store_id')->count(),
                'plans' => Plan::count(),
                'expiring' => Store::whereNotNull('plan_expires_at')
                    ->whereBetween('plan_expires_at', [now(), now()->addDays(14)])
                    ->count(),
                'lastAccessAt' => $lastAccess,
            ],
            'recentStores' => $recentStores,
            'expiringStores' => $expiringStores,
            'notifications' => $this->notifications(),
            'admin' => ['username' => $request->session()->get('platform_admin.username')],
        ]);
    }

    public function resources(): JsonResponse
    {
        $memory = $this->memoryMetrics();
        $diskTotal = @disk_total_space(base_path()) ?: 0;
        $diskFree = @disk_free_space(base_path()) ?: 0;
        $load = sys_getloadavg() ?: [0, 0, 0];
        $cpuCount = $this->cpuCount();
        $processMemory = $this->processMemoryMetrics();
        $databaseSize = 0;

        try {
            $databaseSize = (int) (DB::selectOne(
                'SELECT COALESCE(SUM(data_length + index_length), 0) AS size FROM information_schema.tables WHERE table_schema = DATABASE()'
            )->size ?? 0);
        } catch (Throwable) {
            $databaseSize = 0;
        }

        $whatsapp = null;

        try {
            $response = Http::timeout(1)->acceptJson()->get('http://127.0.0.1:3010/health');
            if ($response->successful()) {
                $whatsapp = $response->json();
            }
        } catch (Throwable) {
            $whatsapp = null;
        }

        $cpuUsedPercent = $cpuCount > 0
            ? min(100, round(((float) ($load[0] ?? 0) / $cpuCount) * 100, 1))
            : 0;

        return response()->json([
            'memory' => $memory,
            'disk' => [
                'totalBytes' => $diskTotal,
                'usedBytes' => max(0, $diskTotal - $diskFree),
                'freeBytes' => $diskFree,
                'usedPercent' => $diskTotal > 0 ? round((($diskTotal - $diskFree) / $diskTotal) * 100, 1) : 0,
            ],
            'database' => ['sizeBytes' => $databaseSize],
            'load' => [
                'oneMinute' => round((float) ($load[0] ?? 0), 2),
                'fiveMinutes' => round((float) ($load[1] ?? 0), 2),
                'fifteenMinutes' => round((float) ($load[2] ?? 0), 2),
                'cpuCount' => $cpuCount,
                'usedPercent' => $cpuUsedPercent,
            ],
            'processes' => $processMemory,
            'whatsapp' => $whatsapp ? [
                'online' => true,
                'activeSessions' => (int) ($whatsapp['activeSessions'] ?? 0),
                'memoryUsageMb' => (int) ($whatsapp['memoryUsageMb'] ?? 0),
            ] : ['online' => false, 'activeSessions' => 0, 'memoryUsageMb' => 0],
            'sampledAt' => now()->toIso8601String(),
        ]);
    }

    public function notificationFeed(): JsonResponse
    {
        return response()->json($this->notifications());
    }

    public function stores(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $stores = Store::query()
            ->select([
                'id', 'plan_id', 'trade_name', 'legal_name', 'document_number', 'email', 'is_active',
                'created_at', 'plan_price_override', 'plan_expires_at', 'logo_path',
            ])
            ->with('plan:id,name,price')
            ->withCount('users')
            ->addSelect(['last_access_at' => LoginLog::query()
                ->selectRaw('MAX(logged_in_at)')
                ->whereColumn('login_logs.store_id', 'stores.id')])
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $matches) use ($search): void {
                    $matches->where('trade_name', 'like', "%{$search}%")
                        ->orWhere('legal_name', 'like', "%{$search}%")
                        ->orWhere('document_number', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->orderByDesc('created_at')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('PlatformAdmin/Stores/Index', [
            'stores' => $stores,
            'filters' => ['search' => $search],
            'notifications' => $this->notifications(),
        ]);
    }

    public function showStore(Store $store): Response
    {
        $store->load('plan');
        $users = User::query()
            ->where('store_id', $store->id)
            ->with('roleRelation:id,name,is_admin')
            ->addSelect(['last_access_at' => LoginLog::query()
                ->selectRaw('MAX(logged_in_at)')
                ->whereColumn('login_logs.user_id', 'users.id')])
            ->orderBy('name')
            ->get(['id', 'store_id', 'name', 'login', 'email', 'role', 'role_id', 'is_active', 'created_at']);

        return Inertia::render('PlatformAdmin/Stores/Show', [
            'store' => [
                'id' => $store->id,
                'trade_name' => $store->trade_name,
                'legal_name' => $store->legal_name,
                'document_number' => $store->document_number,
                'email' => $store->email,
                'phone' => $store->phone,
                'logo_url' => $store->logo_url,
                'is_active' => $store->is_active,
                'created_at' => $store->created_at,
                'plan_id' => $store->plan_id,
                'plan_price_override' => $store->plan_price_override,
                'plan_expires_at' => $store->plan_expires_at?->toIso8601String(),
                'plan_features_override' => $store->plan_features_override,
                'plan' => $store->plan ? [
                    'id' => $store->plan->id,
                    'name' => $store->plan->name,
                    'price' => $store->plan->price,
                    'features' => $store->plan->features,
                ] : null,
            ],
            'users' => $users,
            'plans' => Plan::query()->orderBy('price')->get(['id', 'name', 'price', 'is_active', 'features']),
            'permissionGroups' => $this->permissionGroups(),
            'notifications' => $this->notifications(),
        ]);
    }

    public function updateStore(Request $request, Store $store): RedirectResponse
    {
        $permissions = Permissions::keys();
        $data = $request->validate([
            'plan_id' => ['nullable', 'integer', Rule::exists('plans', 'id')],
            'plan_price_override' => ['nullable', 'numeric', 'min:0', 'max:99999999.99'],
            'plan_expires_at' => ['nullable', 'date'],
            'plan_features_override' => ['nullable', 'array'],
            'plan_features_override.*' => ['string', Rule::in($permissions)],
            'is_active' => ['required', 'boolean'],
        ]);
        $before = $store->only(['plan_id', 'plan_price_override', 'plan_expires_at', 'plan_features_override', 'is_active']);
        $store->fill($data)->save();
        $this->audit($request, 'store.updated', $store->id, details: [
            'before' => $before,
            'after' => $store->only(array_keys($before)),
        ]);

        return back()->with('success', 'Configurações da loja atualizadas.');
    }

    public function plans(): Response
    {
        return Inertia::render('PlatformAdmin/Plans/Index', [
            'plans' => Plan::query()->withCount('stores')->orderBy('price')->get(),
            'permissionGroups' => $this->permissionGroups(),
            'notifications' => $this->notifications(),
        ]);
    }

    public function savePlan(Request $request, ?Plan $plan = null): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:255'],
            'price' => ['required', 'numeric', 'min:0', 'max:99999999.99'],
            'max_users' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'is_active' => ['required', 'boolean'],
            'features' => ['required', 'array'],
            'features.*' => ['string', Rule::in(Permissions::keys())],
        ]);
        $slug = Str::slug($data['name']);
        $data['slug'] = $slug !== '' ? $slug : 'plano';
        $data['features'] = array_values(array_unique($data['features']));
        $existing = Plan::query()
            ->where('slug', $data['slug'])
            ->when($plan, fn (Builder $query) => $query->where('id', '!=', $plan->id))
            ->exists();

        if ($existing) {
            $data['slug'] .= '-'.Str::lower(Str::random(5));
        }

        $before = $plan?->only(['name', 'slug', 'description', 'price', 'features', 'max_users', 'is_active']);
        $savedPlan = $plan ?? new Plan;
        $savedPlan->fill($data)->save();
        $this->audit($request, $plan ? 'plan.updated' : 'plan.created', details: [
            'plan_id' => $savedPlan->id,
            'before' => $before,
            'after' => $savedPlan->only(['name', 'slug', 'description', 'price', 'features', 'max_users', 'is_active']),
        ]);

        return back()->with('success', $plan ? 'Plano atualizado.' : 'Plano criado.');
    }

    public function deletePlan(Request $request, Plan $plan): RedirectResponse
    {
        if ($plan->stores()->exists()) {
            return back()->withErrors([
                'plan' => 'Este plano ainda está vinculado a lojas. Mude essas lojas para outro plano antes de excluir.',
            ]);
        }

        $details = $plan->only(['name', 'slug', 'price', 'features']);
        $planId = $plan->id;
        $plan->delete();
        $this->audit($request, 'plan.deleted', details: ['plan_id' => $planId, 'plan' => $details]);

        return back()->with('success', 'Plano excluído.');
    }

    public function users(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $users = User::query()
            ->select(['id', 'store_id', 'name', 'login', 'email', 'role', 'role_id', 'is_active', 'created_at'])
            ->whereNotNull('store_id')
            ->with('store:id,trade_name,legal_name,is_active')
            ->with('roleRelation:id,name,is_admin')
            ->addSelect(['last_access_at' => LoginLog::query()
                ->selectRaw('MAX(logged_in_at)')
                ->whereColumn('login_logs.user_id', 'users.id')])
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $matches) use ($search): void {
                    $matches->where('users.name', 'like', "%{$search}%")
                        ->orWhere('users.login', 'like', "%{$search}%")
                        ->orWhere('users.email', 'like', "%{$search}%")
                        ->orWhereHas('store', fn (Builder $store) => $store->where('trade_name', 'like', "%{$search}%")
                            ->orWhere('legal_name', 'like', "%{$search}%"));
                });
            })
            ->orderBy('users.name')
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('PlatformAdmin/Users/Index', [
            'users' => $users,
            'filters' => ['search' => $search],
            'notifications' => $this->notifications(),
        ]);
    }

    public function toggleUser(Request $request, User $user): RedirectResponse
    {
        abort_unless($user->store_id, 404);
        $wasActive = $user->is_active;
        $user->forceFill(['is_active' => ! $wasActive])->save();
        $this->audit($request, $user->is_active ? 'user.unblocked' : 'user.blocked', $user->store_id, $user->id, [
            'was_active' => $wasActive,
            'is_active' => $user->is_active,
        ]);

        return back()->with('success', $user->is_active ? 'Acesso do usuário liberado.' : 'Acesso do usuário bloqueado.');
    }

    public function impersonate(Request $request, User $user): RedirectResponse
    {
        abort_unless($user->store_id && $user->store, 404);
        abort_if(! $user->is_active, 422, 'Ative o usuário antes de iniciar o acesso assistido.');

        $request->session()->put(config('platform_admin.impersonation_key'), [
            'user_id' => $user->id,
            'started_at' => now()->toIso8601String(),
        ]);
        Auth::login($user, false);
        $request->session()->regenerate();
        LoginLog::create([
            'store_id' => $user->store_id,
            'user_id' => $user->id,
            'login' => $user->login,
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent(),
            'logged_in_at' => now('America/Sao_Paulo'),
        ]);
        $this->audit($request, 'impersonation.started', $user->store_id, $user->id, [
            'target_login' => $user->login,
            'store_name' => $user->store->display_name,
        ]);

        return redirect()->route('dashboard')->with('success', 'Acesso assistido ativo. As ações ficam registradas no histórico administrativo.');
    }

    public function stopImpersonation(Request $request): RedirectResponse
    {
        $impersonation = $request->session()->get(config('platform_admin.impersonation_key'));
        abort_unless(is_array($impersonation), 404);
        $user = User::query()->find($impersonation['user_id'] ?? null);
        $this->audit($request, 'impersonation.ended', $user?->store_id, $user?->id, [
            'target_login' => $user?->login,
            'started_at' => $impersonation['started_at'] ?? null,
        ]);
        Auth::logout();
        $request->session()->forget(config('platform_admin.impersonation_key'));
        $request->session()->regenerate();
        $request->session()->regenerateToken();

        return redirect()->route('platform-admin.dashboard')->with('success', 'Acesso assistido encerrado.');
    }

    public function backup(Request $request): mixed
    {
        abort_unless(config('database.default') === 'mysql', 422, 'O backup por clique está configurado apenas para MySQL.');

        $storageDirectory = storage_path('app/private/platform-admin');
        if (! is_dir($storageDirectory) && ! mkdir($storageDirectory, 0700, true) && ! is_dir($storageDirectory)) {
            abort(500, 'Não foi possível preparar o armazenamento privado para o backup.');
        }
        chmod($storageDirectory, 0700);

        $estimatedBytes = (int) (DB::selectOne(
            'SELECT COALESCE(SUM(data_length + index_length), 0) AS size FROM information_schema.tables WHERE table_schema = DATABASE()'
        )->size ?? 0);
        $freeBytes = @disk_free_space($storageDirectory) ?: 0;
        if ($freeBytes > 0 && $estimatedBytes > max(0, $freeBytes - (64 * 1024 * 1024))) {
            abort(507, 'Espaço livre insuficiente para gerar o backup com segurança.');
        }

        $baseName = 'coelhopdv-backup-'.now()->format('Ymd-His').'-'.Str::lower(Str::random(6));
        $backupPath = $storageDirectory.'/'.$baseName.'.sql';
        $defaultsPath = $storageDirectory.'/'.$baseName.'.cnf';
        $mysql = config('database.connections.mysql');
        $optionFile = "[client]\n".
            'host="'.$this->escapeMysqlOption((string) $mysql['host'])."\"\n".
            'user="'.$this->escapeMysqlOption((string) $mysql['username'])."\"\n".
            'password="'.$this->escapeMysqlOption((string) $mysql['password'])."\"\n".
            'port="'.$this->escapeMysqlOption((string) $mysql['port'])."\"\n".
            "default-character-set=utf8mb4\n";

        try {
            if (file_put_contents($defaultsPath, $optionFile, LOCK_EX) === false) {
                throw new \RuntimeException('Unable to write private database options.');
            }
            chmod($defaultsPath, 0600);

            $process = new Process([
                (string) config('platform_admin.mysqldump_binary', 'mysqldump'),
                '--defaults-extra-file='.$defaultsPath,
                '--single-transaction',
                '--quick',
                '--skip-lock-tables',
                '--routines',
                '--triggers',
                '--result-file='.$backupPath,
                (string) $mysql['database'],
            ]);
            $process->setTimeout(600);
            $process->run();

            if (! $process->isSuccessful() || ! is_file($backupPath)) {
                throw new \RuntimeException('Database backup process failed.');
            }

            chmod($backupPath, 0600);
            $this->audit($request, 'database.backup.created', details: [
                'bytes' => filesize($backupPath),
                'filename' => $baseName.'.sql',
            ]);
        } catch (Throwable $exception) {
            @unlink($backupPath);
            report($exception);
            abort(500, 'Não foi possível gerar o backup. Verifique a configuração do serviço de banco de dados.');
        } finally {
            @unlink($defaultsPath);
        }

        return response()->download($backupPath, $baseName.'.sql', [
            'Content-Type' => 'application/sql',
            'Cache-Control' => 'no-store, private',
        ])->deleteFileAfterSend(true);
    }

    public function audits(): Response
    {
        return Inertia::render('PlatformAdmin/Audits/Index', [
            'audits' => PlatformAdminAudit::query()->latest()->paginate(25)->withQueryString(),
            'notifications' => $this->notifications(),
        ]);
    }

    private function permissionGroups(): array
    {
        $groups = [];
        foreach (Permissions::ALL as $key => $permission) {
            $groups[$permission['group']][] = ['key' => $key, 'label' => $permission['label']];
        }

        return $groups;
    }

    private function notifications(): array
    {
        $newStores = Store::query()
            ->where('created_at', '>=', now()->subDay())
            ->latest('created_at')
            ->limit(5)
            ->get(['id', 'trade_name', 'legal_name', 'created_at']);
        $newStoresCount = Store::query()->where('created_at', '>=', now()->subDay())->count();
        $expiringCount = Store::whereNotNull('plan_expires_at')
            ->whereBetween('plan_expires_at', [now(), now()->addDays(14)])
            ->count();

        return [
            'newStores' => $newStores,
            'expiringCount' => $expiringCount,
            'total' => $newStoresCount + $expiringCount,
        ];
    }

    private function memoryMetrics(): array
    {
        $memory = [
            'totalBytes' => 0,
            'usedBytes' => 0,
            'availableBytes' => 0,
            'usedPercent' => 0,
            'swapTotalBytes' => 0,
            'swapUsedBytes' => 0,
        ];
        $contents = @file_get_contents('/proc/meminfo');

        if (! $contents) {
            return $memory;
        }

        preg_match('/^MemTotal:\s+(\d+)\s+kB$/m', $contents, $totalMatch);
        preg_match('/^MemAvailable:\s+(\d+)\s+kB$/m', $contents, $availableMatch);
        preg_match('/^SwapTotal:\s+(\d+)\s+kB$/m', $contents, $swapTotalMatch);
        preg_match('/^SwapFree:\s+(\d+)\s+kB$/m', $contents, $swapFreeMatch);

        $total = ((int) ($totalMatch[1] ?? 0)) * 1024;
        $available = ((int) ($availableMatch[1] ?? 0)) * 1024;
        $used = max(0, $total - $available);
        $swapTotal = ((int) ($swapTotalMatch[1] ?? 0)) * 1024;
        $swapFree = ((int) ($swapFreeMatch[1] ?? 0)) * 1024;
        $swapUsed = max(0, $swapTotal - $swapFree);

        $cgroupMemoryLimit = $this->cgroupMemoryLimitBytes();
        if ($cgroupMemoryLimit > 0 && ($total === 0 || $cgroupMemoryLimit < $total)) {
            $total = $cgroupMemoryLimit;
            $used = $this->cgroupMemoryUsageBytes();
            $available = max(0, $total - $used);
        }

        return [
            'totalBytes' => $total,
            'usedBytes' => $used,
            'availableBytes' => $available,
            'usedPercent' => $total > 0 ? round(($used / $total) * 100, 1) : 0,
            'swapTotalBytes' => $swapTotal,
            'swapUsedBytes' => $swapUsed,
        ];
    }

    private function cgroupMemoryLimitBytes(): int
    {
        $limit = @file_get_contents('/sys/fs/cgroup/memory.max');

        if ($limit !== false) {
            $limit = trim($limit);
            if ($limit !== 'max') {
                return max(0, (int) $limit);
            }
        }

        $limit = @file_get_contents('/sys/fs/cgroup/memory/memory.limit_in_bytes');

        return $limit === false ? 0 : max(0, (int) trim($limit));
    }

    private function cgroupMemoryUsageBytes(): int
    {
        $usage = @file_get_contents('/sys/fs/cgroup/memory.current');

        if ($usage !== false) {
            return max(0, (int) trim($usage));
        }

        $usage = @file_get_contents('/sys/fs/cgroup/memory/memory.usage_in_bytes');

        return $usage === false ? 0 : max(0, (int) trim($usage));
    }

    private function cpuCount(): int
    {
        $cpuMax = @file_get_contents('/sys/fs/cgroup/cpu.max');

        if ($cpuMax !== false) {
            $parts = preg_split('/\s+/', trim($cpuMax));
            if (count($parts) === 2 && (int) $parts[0] > 0 && (int) $parts[1] > 0) {
                $quota = (int) $parts[0];
                $period = (int) $parts[1];
                $cgroupCount = max(1, (int) ceil($quota / $period));
            }
        }

        $cpuInfo = @file_get_contents('/proc/cpuinfo') ?: '';
        preg_match_all('/^processor\s*:/m', $cpuInfo, $processorMatches);
        $hostCount = max(1, count($processorMatches[0]));

        return isset($cgroupCount) ? min($hostCount, $cgroupCount) : $hostCount;
    }

    private function processMemoryMetrics(): array
    {
        $totals = ['phpBytes' => 0, 'nodeBytes' => 0, 'mysqlBytes' => 0, 'phpProcesses' => 0, 'nodeProcesses' => 0, 'mysqlProcesses' => 0];

        foreach (glob('/proc/[0-9]*') ?: [] as $processDirectory) {
            $status = @file_get_contents($processDirectory.'/status');
            $command = @file_get_contents($processDirectory.'/cmdline');

            if (! $status) {
                continue;
            }

            preg_match('/^Name:\s*(.+)$/m', $status, $nameMatch);
            preg_match('/^VmRSS:\s+(\d+)\s+kB$/m', $status, $rssMatch);
            $name = strtolower(trim($nameMatch[1] ?? ''));
            $commandText = strtolower(str_replace("\0", ' ', (string) $command));
            $rssBytes = ((int) ($rssMatch[1] ?? 0)) * 1024;

            if ($rssBytes === 0) {
                continue;
            }

            if (str_contains($name, 'php') || str_contains($commandText, 'php-fpm')) {
                $totals['phpBytes'] += $rssBytes;
                $totals['phpProcesses']++;
            }

            if ($name === 'node' || str_contains($commandText, 'node ') || str_contains($commandText, 'nodejs')) {
                $totals['nodeBytes'] += $rssBytes;
                $totals['nodeProcesses']++;
            }

            if ($name === 'mysqld' || $name === 'mariadbd') {
                $totals['mysqlBytes'] += $rssBytes;
                $totals['mysqlProcesses']++;
            }
        }

        return $totals;
    }

    private function escapeMysqlOption(string $value): string
    {
        return str_replace(
            ['\\', '"', "\n", "\r"],
            ['\\\\', '\\"', '\\n', '\\r'],
            $value,
        );
    }

    private function audit(
        Request $request,
        string $action,
        ?int $storeId = null,
        ?int $userId = null,
        ?array $details = null,
    ): void {
        PlatformAdminAudit::create([
            'admin_login' => $request->session()->get('platform_admin.username'),
            'action' => $action,
            'store_id' => $storeId,
            'user_id' => $userId,
            'subject_type' => $storeId ? 'store' : ($userId ? 'user' : null),
            'subject_id' => $storeId ?? $userId,
            'details' => $details,
            'ip_address' => $request->ip(),
            'user_agent' => Str::limit((string) $request->userAgent(), 1000),
        ]);
    }
}
