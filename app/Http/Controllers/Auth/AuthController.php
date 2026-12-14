<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\LoginLog;
use App\Models\Plan;
use App\Models\Role;
use App\Models\Store;
use App\Models\User;
use App\Support\Permissions;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Inertia\Inertia;

class AuthController extends Controller
{
    public function showLogin()
    {
        return Inertia::render('Auth/Login');
    }

    public function login(Request $request)
    {
        $credentials = $request->validate([
            'login' => ['required', 'string'],
            'password' => ['required'],
        ], [
            'login.required' => 'Informe seu login.',
            'password.required' => 'Informe sua senha.',
        ]);

        $remember = $request->boolean('remember', true);

        if (Auth::attempt(['login' => $credentials['login'], 'password' => $credentials['password'], 'is_active' => true], $remember)) {
            $user = Auth::user();
            if ($user && (! $user->store_id || ! $user->store?->is_active || ($user->store?->plan_expires_at && $user->store->plan_expires_at->isPast()))) {
                Auth::logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();

                return back()->withErrors([
                    'login' => $user->store_id
                        ? 'O acesso desta loja está suspenso ou vencido. Entre em contato com o suporte.'
                        : 'Esta conta não está vinculada a uma loja ativa.',
                ])->onlyInput('login');
            }

            $request->session()->regenerate();

            if ($user) {
                LoginLog::create([
                    'store_id' => $user->store_id,
                    'user_id' => $user->id,
                    'login' => $user->login ?? $credentials['login'],
                    'ip_address' => $request->ip(),
                    'user_agent' => $request->userAgent(),
                    'logged_in_at' => now('America/Sao_Paulo'),
                ]);
            }

            $fallbackUrl = $user?->firstAccessibleUrl() ?? route('dashboard');
            $intended = $request->session()->get('url.intended');

            if ($user && ! $user->hasPermission('dashboard') && $intended && in_array(parse_url($intended, PHP_URL_PATH), ['/', '/dashboard'], true)) {
                $request->session()->forget('url.intended');
            }

            return redirect()->intended($fallbackUrl);
        }

        return back()->withErrors([
            'login' => 'Login ou senha incorretos, ou usuário inativo.',
        ])->onlyInput('login');
    }

    public function showRegister()
    {
        return Inertia::render('Auth/RegisterStore');
    }

    public function registerStore(Request $request)
    {
        $data = $request->validate([
            'document_type' => ['required', 'in:cpf,cnpj'],
            'document_number' => ['required', 'string', 'max:20', 'unique:stores,document_number'],
            'legal_name' => ['required', 'string', 'max:255'],
            'trade_name' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30'],
            'address' => ['nullable', 'string', 'max:255'],
            'logo' => ['nullable', 'image', 'max:4096'],
            'name' => ['required', 'string', 'max:255'],
            'login' => ['required', 'string', 'max:60', 'unique:users,login'],
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string', 'min:6', 'confirmed'],
        ], [
            'document_number.required' => 'Informe o CPF ou CNPJ.',
            'document_number.unique' => 'Este CPF/CNPJ já está cadastrado.',
            'legal_name.required' => 'Informe o Nome Completo ou Razão Social.',
            'name.required' => 'Informe o nome do responsável.',
            'login.required' => 'Informe um login para acesso.',
            'login.unique' => 'Este login já está em uso.',
            'password.required' => 'Crie uma senha de acesso.',
            'password.min' => 'A senha deve ter pelo menos 6 caracteres.',
            'password.confirmed' => 'As senhas não conferem.',
        ]);

        $logoPath = null;
        if ($request->hasFile('logo')) {
            $logoPath = $request->file('logo')->store('logos', 'public');
        }

        $user = DB::transaction(function () use ($data, $logoPath) {
            $defaultPlan = Plan::where('slug', 'profissional')->first() ?? Plan::first();

            $store = Store::create([
                'plan_id' => $defaultPlan?->id,
                'document_type' => $data['document_type'],
                'document_number' => $data['document_number'],
                'legal_name' => $data['legal_name'],
                'trade_name' => $data['trade_name'] ?? null,
                'phone' => $data['phone'] ?? null,
                'email' => $data['email'] ?? null,
                'address' => $data['address'] ?? null,
                'logo_path' => $logoPath,
                'is_active' => true,
            ]);

            $adminRole = Role::create([
                'store_id' => $store->id,
                'name' => 'Administrador',
                'slug' => 'administrador',
                'permissions' => Permissions::keys(),
                'is_admin' => true,
            ]);

            $user = User::create([
                'store_id' => $store->id,
                'name' => $data['name'],
                'login' => $data['login'],
                'email' => $data['email'] ?? null,
                'password' => Hash::make($data['password']),
                'role' => 'admin',
                'role_id' => $adminRole->id,
                'is_active' => true,
            ]);

            // Default starter categories for the new store
            $defaults = [
                ['name' => 'Geral', 'color' => '#3b82f6', 'sort_order' => 1],
                ['name' => 'Bebidas', 'color' => '#06b6d4', 'sort_order' => 2],
                ['name' => 'Lanches', 'color' => '#f59e0b', 'sort_order' => 3],
            ];
            foreach ($defaults as $cat) {
                Category::create([
                    'store_id' => $store->id,
                    'name' => $cat['name'],
                    'slug' => Str::slug($cat['name']).'-'.$store->id,
                    'color' => $cat['color'],
                    'sort_order' => $cat['sort_order'],
                ]);
            }

            return $user;
        });

        Auth::login($user, true);
        $request->session()->regenerate();

        return redirect()->route('dashboard')->with('success', 'Loja cadastrada com sucesso! Bem-vindo ao seu sistema.');
    }

    public function logout(Request $request)
    {
        $isPlatformAdmin = (bool) $request->session()->get(config('platform_admin.session_key'));

        Auth::logout();

        if ($isPlatformAdmin) {
            $request->session()->forget(config('platform_admin.impersonation_key'));
            $request->session()->regenerate();
            $request->session()->regenerateToken();

            return redirect()->route('platform-admin.dashboard');
        }

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('login');
    }
}
