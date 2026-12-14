<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use App\Models\Store;
use App\Support\Permissions;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PlanController extends Controller
{
    public function index(Request $request): Response
    {
        $store = $request->user()->store;
        $plans = Plan::where('is_active', true)->orderBy('price')->get();

        return Inertia::render('Settings/Plans', [
            'plans' => $plans,
            'currentPlanId' => $store?->plan_id,
            'currentUserCount' => $store?->users()->count() ?? 0,
            'permissionLabels' => collect(Permissions::ALL)->map(fn ($v) => $v['label']),
        ]);
    }

    public function selectPlan(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'plan_id' => ['required', Rule::exists('plans', 'id')->where('is_active', true)],
        ]);

        $store = $request->user()->store;
        $plan = Plan::where('is_active', true)->findOrFail($data['plan_id']);
        $result = DB::transaction(function () use ($store, $plan): array {
            $lockedStore = Store::query()->lockForUpdate()->findOrFail($store->id);
            $userCount = $lockedStore->users()->count();

            if ($plan->max_users !== null && $userCount > $plan->max_users) {
                return ['updated' => false, 'user_count' => $userCount];
            }

            $lockedStore->update(['plan_id' => $plan->id]);

            return ['updated' => true, 'user_count' => $userCount];
        });

        if (! $result['updated']) {
            $userLabel = $plan->max_users === 1 ? 'usuário' : 'usuários';

            return back()->with('error', "Este plano permite até {$plan->max_users} {$userLabel}, mas sua loja já possui {$result['user_count']}. Remova usuários antes de selecionar este plano.");
        }

        return back()->with('success', 'Plano da loja atualizado com sucesso.');
    }
}
