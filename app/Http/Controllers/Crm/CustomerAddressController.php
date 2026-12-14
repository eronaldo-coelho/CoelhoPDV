<?php

namespace App\Http\Controllers\Crm;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\CustomerAddress;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CustomerAddressController extends Controller
{
    public function store(Request $request, Customer $customer): RedirectResponse
    {
        $validated = $request->validate($this->addressRules());

        DB::transaction(function () use ($customer, $validated): void {
            $makePrimary = ($validated['is_primary'] ?? false) || ! $customer->addresses()->exists();

            if ($makePrimary) {
                $customer->addresses()->update(['is_primary' => false]);
            }

            unset($validated['is_primary']);
            $address = $customer->addresses()->create([...$validated, 'is_primary' => $makePrimary]);
            if ($makePrimary) {
                $this->syncLegacyAddress($customer, $address);
            }
        });

        return back()->with('success', 'Endereço cadastrado com sucesso!');
    }

    public function update(Request $request, Customer $customer, CustomerAddress $address): RedirectResponse
    {
        $address = $customer->addresses()->findOrFail($address->id);
        $validated = $request->validate($this->addressRules());
        $makePrimary = $validated['is_primary'] ?? false;
        unset($validated['is_primary']);

        DB::transaction(function () use ($customer, $address, $validated, $makePrimary): void {
            if ($makePrimary) {
                $customer->addresses()->where('id', '!=', $address->id)->update(['is_primary' => false]);
            }

            $address->update([...$validated, 'is_primary' => $makePrimary || $address->is_primary]);
            if ($makePrimary) {
                $this->syncLegacyAddress($customer, $address);
            }
        });

        return back()->with('success', 'Endereço atualizado com sucesso!');
    }

    public function destroy(Customer $customer, CustomerAddress $address): RedirectResponse
    {
        $address = $customer->addresses()->findOrFail($address->id);
        $wasPrimary = $address->is_primary;
        DB::transaction(function () use ($customer, $address, $wasPrimary): void {
            $address->delete();

            if ($wasPrimary) {
                $nextPrimary = $customer->addresses()->oldest('id')->first();
                $nextPrimary?->update(['is_primary' => true]);
                if ($nextPrimary) {
                    $this->syncLegacyAddress($customer, $nextPrimary);
                } else {
                    $customer->update(['address' => null, 'neighborhood' => null, 'city' => null]);
                }
            }
        });

        return back()->with('success', 'Endereço removido com sucesso!');
    }

    public function setPrimary(Customer $customer, CustomerAddress $address): RedirectResponse
    {
        $address = $customer->addresses()->findOrFail($address->id);

        DB::transaction(function () use ($customer, $address): void {
            $customer->addresses()->update(['is_primary' => false]);
            $address->update(['is_primary' => true]);
            $this->syncLegacyAddress($customer, $address);
        });

        return back()->with('success', 'Endereço principal atualizado!');
    }

    /** @return array<string, array<int, string>> */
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

    private function syncLegacyAddress(Customer $customer, CustomerAddress $address): void
    {
        $customer->update([
            'address' => trim($address->street.', '.$address->number.($address->complement ? ', '.$address->complement : '')),
            'neighborhood' => $address->neighborhood,
            'city' => $address->city,
        ]);
    }
}
