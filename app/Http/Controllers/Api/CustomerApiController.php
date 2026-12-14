<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\CustomerAddress;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CustomerApiController extends Controller
{
    public function index(Request $request)
    {
        $perPage = min(max((int) $request->query('per_page', 20), 1), 100);
        $customers = Customer::where('store_id', $request->user()->store_id)
            ->with('addresses')
            ->when($request->query('q'), fn ($query, $term) => $query->where(fn ($q) => $q->where('name', 'like', "%{$term}%")->orWhere('phone', 'like', "%{$term}%")->orWhere('email', 'like', "%{$term}%")))
            ->when($request->query('is_active') !== null, fn ($query) => $query->where('is_active', $request->boolean('is_active')))
            ->orderBy('name')->paginate($perPage);

        return response()->json($customers);
    }

    public function show(Request $request, int $id)
    {
        $customer = Customer::where('store_id', $request->user()->store_id)->with(['addresses', 'orders.items'])->find($id);
        abort_unless($customer, 404);

        return response()->json(['cliente' => $customer]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate($this->rules());
        $validated['created_by'] = $request->user()->id;
        $validated['segment'] = 'novo';
        $validated['is_active'] = $validated['is_active'] ?? true;
        $validated['name'] = trim(($validated['first_name'] ?? '').' '.($validated['last_name'] ?? '')) ?: $validated['name'];

        $customer = DB::transaction(function () use ($validated): Customer {
            $addressData = $validated['address_data'] ?? null;
            unset($validated['address_data']);
            $customer = Customer::create($validated);
            if ($addressData) {
                $customer->addresses()->create([...$addressData, 'is_primary' => true]);
            }

            return $customer->load('addresses');
        });

        return response()->json(['message' => 'Cliente cadastrado.', 'cliente' => $customer], 201);
    }

    public function update(Request $request, int $id)
    {
        $customer = Customer::where('store_id', $request->user()->store_id)->find($id);
        abort_unless($customer, 404);
        $validated = $request->validate($this->rules($customer->id));
        unset($validated['address_data']);
        if (isset($validated['first_name']) || isset($validated['last_name'])) {
            $validated['name'] = trim(($validated['first_name'] ?? $customer->first_name ?? '').' '.($validated['last_name'] ?? $customer->last_name ?? ''));
        }
        $customer->update($validated);

        return response()->json(['message' => 'Cliente atualizado.', 'cliente' => $customer->fresh('addresses')]);
    }

    public function destroy(Request $request, int $id)
    {
        $customer = Customer::where('store_id', $request->user()->store_id)->find($id);
        abort_unless($customer, 404);
        $customer->delete();

        return response()->json(['message' => 'Cliente removido.']);
    }

    public function storeAddress(Request $request, int $customerId)
    {
        $customer = Customer::where('store_id', $request->user()->store_id)->find($customerId);
        abort_unless($customer, 404);
        $validated = $request->validate($this->addressRules());
        $address = DB::transaction(function () use ($customer, $validated): CustomerAddress {
            $primary = ($validated['is_primary'] ?? false) || ! $customer->addresses()->exists();
            if ($primary) {
                $customer->addresses()->update(['is_primary' => false]);
            }

            return $customer->addresses()->create([...$validated, 'is_primary' => $primary]);
        });

        return response()->json(['message' => 'Endereço cadastrado.', 'endereco' => $address], 201);
    }

    public function updateAddress(Request $request, int $customerId, int $addressId)
    {
        $customer = Customer::where('store_id', $request->user()->store_id)->find($customerId);
        abort_unless($customer, 404);
        $address = $customer->addresses()->find($addressId);
        abort_unless($address, 404);
        $validated = $request->validate($this->addressRules());
        DB::transaction(function () use ($customer, $address, $validated): void {
            if ($validated['is_primary'] ?? false) {
                $customer->addresses()->whereKeyNot($address->id)->update(['is_primary' => false]);
            }
            $address->update([...$validated, 'is_primary' => ($validated['is_primary'] ?? false) || $address->is_primary]);
        });

        return response()->json(['message' => 'Endereço atualizado.', 'endereco' => $address->fresh()]);
    }

    public function destroyAddress(Request $request, int $customerId, int $addressId)
    {
        $customer = Customer::where('store_id', $request->user()->store_id)->find($customerId);
        abort_unless($customer, 404);
        $address = $customer->addresses()->find($addressId);
        abort_unless($address, 404);
        DB::transaction(function () use ($customer, $address): void {
            $wasPrimary = $address->is_primary;
            $address->delete();
            if ($wasPrimary && ($next = $customer->addresses()->oldest('id')->first())) {
                $next->update(['is_primary' => true]);
            }
        });

        return response()->json(['message' => 'Endereço removido.']);
    }

    /** @return array<string, array<int, mixed>> */
    private function rules(?int $ignoreId = null): array
    {
        return [
            'name' => ['required_without_all:first_name,last_name', 'nullable', 'string', 'max:255'],
            'first_name' => ['sometimes', 'required', 'string', 'max:100'],
            'last_name' => ['sometimes', 'required', 'string', 'max:100'],
            'phone' => ['required', 'string', 'max:30'],
            'secondary_phone' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:150', Rule::unique('customers', 'email')->where('store_id', request()->user()->store_id)->ignore($ignoreId)],
            'document' => ['nullable', 'string', 'max:20'],
            'birth_date' => ['nullable', 'date', 'before_or_equal:today'],
            'gender' => ['nullable', 'string', 'max:30'],
            'address' => ['nullable', 'string', 'max:255'],
            'neighborhood' => ['nullable', 'string', 'max:120'],
            'city' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'personal_notes' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['sometimes', 'boolean'],
            'address_data' => ['nullable', 'array'],
            'address_data.label' => ['required_with:address_data', 'string', 'max:60'],
            'address_data.postal_code' => ['required_with:address_data', 'regex:/^\d{5}-?\d{3}$/'],
            'address_data.state' => ['required_with:address_data', 'string', 'size:2'],
            'address_data.city' => ['required_with:address_data', 'string', 'max:120'],
            'address_data.neighborhood' => ['required_with:address_data', 'string', 'max:120'],
            'address_data.street' => ['required_with:address_data', 'string', 'max:180'],
            'address_data.number' => ['required_with:address_data', 'string', 'max:30'],
        ];
    }

    /** @return array<string, array<int, mixed>> */
    private function addressRules(): array
    {
        return [
            'label' => ['required', 'string', 'max:60'],
            'postal_code' => ['required', 'regex:/^\d{5}-?\d{3}$/'],
            'state' => ['required', 'string', 'size:2'],
            'city' => ['required', 'string', 'max:120'],
            'neighborhood' => ['required', 'string', 'max:120'],
            'street' => ['required', 'string', 'max:180'],
            'number' => ['required', 'string', 'max:30'],
            'complement' => ['nullable', 'string', 'max:150'],
            'reference' => ['nullable', 'string', 'max:150'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'delivery_instructions' => ['nullable', 'string', 'max:500'],
            'recipient_name' => ['nullable', 'string', 'max:150'],
            'is_primary' => ['nullable', 'boolean'],
        ];
    }
}
