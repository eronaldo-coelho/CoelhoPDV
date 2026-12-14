<?php

namespace App\Http\Controllers\Crm;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\CustomerAddress;
use App\Services\CatalogCsvService;
use Carbon\Carbon;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CustomerController extends Controller
{
    public function index(): Response
    {
        $customers = Customer::orderBy('first_name')->orderBy('last_name')->get();

        $customers->each(function (Customer $customer): void {
            $customer->setAttribute('name', trim(($customer->first_name ?: '').' '.($customer->last_name ?: '')) ?: $customer->name);
        });

        return Inertia::render('Crm/Index', [
            'customers' => $customers,
            'summary' => [
                'total' => $customers->count(),
                'active' => $customers->where('is_active', true)->count(),
                'vip' => $customers->where('segment', 'vip')->count(),
                'recorrente' => $customers->where('segment', 'recorrente')->count(),
                'novo' => $customers->where('segment', 'novo')->count(),
                'totalLtv' => round((float) $customers->sum('total_spent'), 2),
                'totalPoints' => (int) $customers->sum('loyalty_points'),
            ],
        ]);
    }

    public function template(CatalogCsvService $csv): StreamedResponse
    {
        return $csv->download('modelo-clientes.csv', $this->customerCsvHeaders(), []);
    }

    public function export(CatalogCsvService $csv): StreamedResponse
    {
        $customers = Customer::with('addresses')
            ->orderBy('first_name')
            ->orderBy('last_name')
            ->orderBy('id')
            ->lazy();

        $rows = $customers->flatMap(function (Customer $customer): array {
            $addresses = $customer->addresses->isEmpty() ? [null] : $customer->addresses;

            return collect($addresses)->map(function (?CustomerAddress $address) use ($customer): array {
                return [
                    trim(($customer->first_name ?: '').' '.($customer->last_name ?: '')) ?: $customer->name,
                    $customer->phone,
                    $customer->secondary_phone,
                    $customer->email,
                    $customer->document,
                    $customer->birth_date?->format('Y-m-d'),
                    $customer->gender,
                    $customer->address,
                    $address?->postal_code,
                    $address?->state,
                    $address?->city ?: $customer->city,
                    $address?->neighborhood ?: $customer->neighborhood,
                    $address?->street,
                    $address?->number,
                    $address?->complement,
                    $address?->reference,
                    $address?->label,
                    $address?->is_primary ? 'sim' : 'não',
                    $customer->preferred_name,
                    $customer->profession,
                    $customer->company,
                    $customer->personal_notes,
                    $customer->customer_source,
                    $customer->referral_name,
                    $customer->preferred_service,
                    $customer->preferred_payment_method,
                    $customer->preferred_order_time,
                    $customer->preferred_channel,
                    $customer->commercial_notes,
                    $customer->is_active ? 'sim' : 'não',
                ];
            })->all();
        });

        return $csv->download('clientes.csv', $this->customerCsvHeaders(), $rows);
    }

    public function import(Request $request, CatalogCsvService $csv): RedirectResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:10240'],
        ]);

        $rows = $csv->read($request->file('file'));
        if ($rows === []) {
            return back()->with('error', 'O arquivo está vazio ou não contém uma linha de cabeçalho válida.');
        }

        $imported = 0;
        $errors = [];
        foreach ($rows as $index => $row) {
            $line = $index + 2;
            $fullName = trim($csv->value($row, 'nome', 'name', 'cliente', 'customer'));
            $nameParts = preg_split('/\s+/', $fullName, 2) ?: [];
            $primaryPhone = $csv->value($row, 'telefone', 'phone', 'celular', 'whatsapp');
            $secondaryPhone = $csv->value($row, 'telefone secundario', 'secondary phone');
            $email = $csv->value($row, 'email', 'e-mail');
            $birthDate = $csv->value($row, 'data de nascimento', 'birth date', 'birthday');
            if (preg_match('/^\d{2}\/\d{2}\/\d{4}$/', $birthDate) === 1) {
                try {
                    $birthDate = Carbon::createFromFormat('!d/m/Y', $birthDate)->format('Y-m-d');
                } catch (\Throwable) {
                    // Validation below reports an invalid spreadsheet date as a row error.
                }
            }
            $addressValues = [
                'postal_code' => $csv->value($row, 'cep', 'postal code', 'zip'),
                'state' => mb_strtoupper($csv->value($row, 'estado', 'state', 'uf')),
                'city' => $csv->value($row, 'cidade', 'city'),
                'neighborhood' => $csv->value($row, 'bairro', 'neighborhood'),
                'street' => $csv->value($row, 'rua', 'logradouro', 'street'),
                'number' => $csv->value($row, 'numero', 'number'),
                'complement' => $csv->value($row, 'complemento', 'complement'),
                'reference' => $csv->value($row, 'referencia', 'reference'),
            ];

            $validated = Validator::make([
                'name' => $fullName,
                'first_name' => $nameParts[0] ?? $fullName,
                'last_name' => $nameParts[1] ?? '',
                'phone' => $primaryPhone ?: null,
                'secondary_phone' => $secondaryPhone ?: null,
                'email' => $email ?: null,
                'document' => $csv->value($row, 'documento', 'cpf/cnpj', 'cpf', 'cnpj') ?: null,
                'birth_date' => $birthDate ?: null,
                'postal_code' => $addressValues['postal_code'] ?: null,
                'state' => $addressValues['state'] ?: null,
                'city' => $addressValues['city'] ?: null,
                'neighborhood' => $addressValues['neighborhood'] ?: null,
                'street' => $addressValues['street'] ?: null,
                'number' => $addressValues['number'] ?: null,
            ], [
                'name' => ['required', 'string', 'max:255'],
                'first_name' => ['required', 'string', 'max:100'],
                'last_name' => ['nullable', 'string', 'max:100'],
                'phone' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+().\s-]+$/'],
                'secondary_phone' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+().\s-]+$/'],
                'email' => ['nullable', 'email', 'max:255'],
                'document' => ['nullable', 'string', 'max:20'],
                'birth_date' => ['nullable', 'date', 'before_or_equal:today'],
                'postal_code' => ['nullable', 'regex:/^\d{5}-?\d{3}$/'],
                'state' => ['nullable', 'string', 'size:2'],
                'city' => ['nullable', 'string', 'max:120'],
                'neighborhood' => ['nullable', 'string', 'max:120'],
                'street' => ['nullable', 'string', 'max:180'],
                'number' => ['nullable', 'string', 'max:30'],
            ]);

            if ($validated->fails()) {
                $errors[] = 'Linha '.$line.': '.$validated->errors()->first();

                continue;
            }

            try {
                DB::transaction(function () use ($row, $csv, $request, $nameParts, $fullName, $primaryPhone, $email, $birthDate, $addressValues, &$imported): void {
                    $customer = $email !== '' ? Customer::where('email', $email)->first() : null;
                    if (! $customer && $primaryPhone !== '') {
                        $phoneDigits = preg_replace('/\D/', '', $primaryPhone);
                        $phoneExpression = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(phone, '(', ''), ')', ''), '-', ''), ' ', ''), '+', ''), '.', '')";
                        $customer = Customer::whereRaw($phoneExpression.' = ?', [$phoneDigits])->first();
                    }

                    $firstName = $nameParts[0] ?? $fullName;
                    $lastName = $nameParts[1] ?? '';
                    $legacyAddress = $csv->value($row, 'endereco', 'address');
                    $street = $addressValues['street'];
                    $number = $addressValues['number'];
                    $complement = $addressValues['complement'];
                    $addressText = $street !== ''
                        ? trim($street.', '.$number.($complement !== '' ? ', '.$complement : ''))
                        : $legacyAddress;

                    $attributes = [
                        'name' => trim($firstName.' '.$lastName),
                        'first_name' => $firstName,
                        'last_name' => $lastName,
                        'phone' => $primaryPhone ?: null,
                        'secondary_phone' => $csv->value($row, 'telefone secundario', 'secondary phone') ?: null,
                        'email' => $email ?: null,
                        'document' => $csv->value($row, 'documento', 'cpf/cnpj', 'cpf', 'cnpj') ?: null,
                        'birth_date' => $birthDate ?: null,
                        'gender' => $csv->value($row, 'genero', 'gender') ?: null,
                        'address' => $addressText ?: null,
                        'neighborhood' => $addressValues['neighborhood'] ?: null,
                        'city' => $addressValues['city'] ?: null,
                        'preferred_name' => $csv->value($row, 'nome preferido', 'preferred name') ?: null,
                        'profession' => $csv->value($row, 'profissao', 'profession') ?: null,
                        'company' => $csv->value($row, 'empresa', 'company') ?: null,
                        'personal_notes' => $csv->value($row, 'observacoes', 'anotacoes', 'personal notes') ?: null,
                        'customer_source' => $csv->value($row, 'origem', 'customer source', 'source') ?: null,
                        'referral_name' => $csv->value($row, 'indicado por', 'referral name') ?: null,
                        'preferred_service' => $csv->value($row, 'servico preferido', 'preferred service') ?: null,
                        'preferred_payment_method' => $csv->value($row, 'forma de pagamento preferida', 'preferred payment method') ?: null,
                        'preferred_order_time' => $csv->value($row, 'horario preferido', 'preferred order time') ?: null,
                        'preferred_channel' => $csv->value($row, 'canal preferido', 'preferred channel') ?: null,
                        'commercial_notes' => $csv->value($row, 'observacoes comerciais', 'commercial notes') ?: null,
                        'is_active' => $csv->boolean($csv->value($row, 'ativo', 'active'), true),
                    ];

                    if ($customer) {
                        $customer->update($attributes);
                    } else {
                        $customer = Customer::create([...$attributes, 'created_by' => $request->user()->id]);
                    }

                    $hasCompleteAddress = collect([
                        $addressValues['postal_code'], $addressValues['state'], $addressValues['city'],
                        $addressValues['neighborhood'], $addressValues['street'], $addressValues['number'],
                    ])->every(fn (string $value): bool => $value !== '');

                    if ($hasCompleteAddress) {
                        $addressIdentity = [
                            'postal_code' => $addressValues['postal_code'],
                            'street' => $addressValues['street'],
                            'number' => $addressValues['number'],
                        ];
                        $existingAddress = $customer->addresses()->where($addressIdentity)->first();
                        $isPrimary = $csv->boolean(
                            $csv->value($row, 'endereco principal', 'primary address'),
                            $existingAddress?->is_primary ?? ! $customer->addresses()->where('is_primary', true)->exists(),
                        );
                        if ($isPrimary) {
                            $customer->addresses()->where('is_primary', true)->update(['is_primary' => false]);
                        }

                        $customer->addresses()->updateOrCreate($addressIdentity, [
                            'label' => $csv->value($row, 'etiqueta do endereco', 'address label') ?: 'Principal',
                            ...$addressValues,
                            'recipient_name' => $fullName,
                            'is_primary' => $isPrimary,
                        ]);
                    }

                    $imported++;
                });
            } catch (\Throwable $exception) {
                report($exception);
                $errors[] = 'Linha '.$line.': não foi possível salvar o cliente.';
            }
        }

        $message = "Importação concluída: {$imported} cliente(s) processado(s).";
        if ($errors !== []) {
            $message .= ' '.count($errors).' linha(s) com erro: '.implode(' | ', array_slice($errors, 0, 10));
        }

        return back()->with($errors === [] ? 'success' : 'error', $message);
    }

    /** @return array<int, string> */
    private function customerCsvHeaders(): array
    {
        return ['Nome', 'Telefone', 'Telefone secundário', 'E-mail', 'Documento', 'Data de nascimento', 'Gênero', 'Endereço', 'CEP', 'Estado', 'Cidade', 'Bairro', 'Rua', 'Número', 'Complemento', 'Referência', 'Etiqueta do endereço', 'Endereço principal', 'Nome preferido', 'Profissão', 'Empresa', 'Observações', 'Origem', 'Indicado por', 'Serviço preferido', 'Forma de pagamento preferida', 'Horário preferido', 'Canal preferido', 'Observações comerciais', 'Ativo'];
    }

    public function create(): Response
    {
        return Inertia::render('Crm/Create');
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate($this->customerRules());
        $this->validateCpf($validated['document'] ?? null);

        unset($validated['photo'], $validated['remove_photo']);
        $validated['name'] = trim($validated['first_name'].' '.$validated['last_name']);
        $validated['created_by'] = $request->user()?->id;
        $validated['segment'] = 'novo';
        $validated['is_active'] = $validated['is_active'] ?? true;

        // Monta o endereço legado a partir dos campos do formulário
        $addressParts = array_filter([
            trim($validated['street'] ?? ''),
            trim($validated['number'] ?? ''),
            ! empty($validated['complement'] ?? '') ? ', '.trim($validated['complement']) : '',
        ]);
        $validated['address'] = implode(' ', $addressParts);
        $validated['neighborhood'] = $validated['neighborhood'] ?? null;
        $validated['city'] = $validated['city'] ?? null;

        // Campos de preferência são preenchidos automaticamente pelo sistema a partir das vendas,
        // portanto são descartados do cadastro manual.
        unset(
            $validated['preferred_payment_method'],
            $validated['preferred_order_time'],
            $validated['preferred_channel'],
            $validated['preferred_service'],
            $validated['customer_source'],
            $validated['referral_name'],
            $validated['preferred_name'],
            $validated['profession'],
            $validated['company'],
            $validated['commercial_notes'],
            $validated['postal_code'],
            $validated['state'],
            $validated['street'],
            $validated['number'],
            $validated['complement'],
        );

        Customer::create($validated);

        return redirect()->route('crm.index')->with('success', 'Cliente cadastrado no CRM!');
    }

    public function show(Customer $customer): Response
    {
        $customer->load([
            'orders.items.product.category',
        ]);

        $orders = $customer->orders;
        $completedOrders = $orders->filter(fn ($order): bool => $order->status === 'completed' || ($order->channel === 'delivery' && $order->status === 'delivered')
        );
        $orderedOrders = $completedOrders->sortBy('created_at')->values();
        $lastOrder = $orderedOrders->last();
        $productCounts = [];
        $categoryCounts = [];

        foreach ($completedOrders as $order) {
            foreach ($order->items as $item) {
                $productCounts[$item->product_name] = ($productCounts[$item->product_name] ?? 0) + $item->quantity;
                $categoryName = $item->product?->category?->name;
                if ($categoryName) {
                    $categoryCounts[$categoryName] = ($categoryCounts[$categoryName] ?? 0) + $item->quantity;
                }
            }
        }

        $frequencyIntervals = $orderedOrders->values()->map(function ($order, int $index) use ($orderedOrders): ?float {
            if ($index === 0) {
                return null;
            }

            return (float) $orderedOrders[$index - 1]->created_at->diffInDays($order->created_at);
        })->filter(fn ($days): bool => $days !== null);
        $weekdayCounts = $completedOrders->countBy(fn ($order): string => $order->created_at->locale('pt_BR')->translatedFormat('l'));
        $hourCounts = $completedOrders->countBy(fn ($order): string => $order->created_at->format('H:00'));
        $history = $orders->sortByDesc('created_at')->take(20)->values();

        $customer->setAttribute('name', trim(($customer->first_name ?: '').' '.($customer->last_name ?: '')) ?: $customer->name);
        $customer->setAttribute('orders_count', $completedOrders->count());
        $customer->setAttribute('total_spent', round((float) $completedOrders->sum('total'), 2));
        $customer->setAttribute('crm_insights', [
            'average_ticket' => $completedOrders->isEmpty() ? 0 : round((float) $completedOrders->avg('total'), 2),
            'first_purchase_at' => $orderedOrders->first()?->created_at,
            'last_purchase_at' => $lastOrder?->created_at,
            'last_purchase_total' => (float) ($lastOrder?->total ?? 0),
            'cancelled_orders' => $orders->where('status', 'cancelled')->count(),
            'completed_orders' => $completedOrders->count(),
            'in_progress_orders' => $orders->whereIn('status', ['pending', 'preparing', 'ready_for_delivery', 'out_for_delivery'])->count(),
            'counter_orders' => $completedOrders->where('channel', 'pdv')->count(),
            'delivery_orders' => $completedOrders->where('channel', 'delivery')->count(),
            'top_products' => $this->topCounts($productCounts),
            'top_categories' => $this->topCounts($categoryCounts),
            'preferred_weekdays' => $this->topCounts($weekdayCounts->all()),
            'preferred_hours' => $this->topCounts($hourCounts->all()),
            'discounts_received' => round((float) $completedOrders->sum('discount'), 2),
            'average_days_between_purchases' => $frequencyIntervals->isEmpty() ? null : round((float) $frequencyIntervals->avg(), 1),
        ]);
        $customer->setRelation('order_history', $history);
        $customer->unsetRelation('orders');

        return Inertia::render('Crm/Show', [
            'customer' => $customer,
        ]);
    }

    public function edit(Customer $customer): Response
    {
        return Inertia::render('Crm/Edit', [
            'customer' => $customer,
        ]);
    }

    public function update(Request $request, Customer $customer): RedirectResponse
    {
        $validated = $request->validate($this->customerRules());
        $this->validateCpf($validated['document'] ?? null);

        unset($validated['photo'], $validated['remove_photo'], $validated['segment']);
        $validated['name'] = trim($validated['first_name'].' '.$validated['last_name']);

        // Monta o endereço legado a partir dos campos do formulário
        $addressParts = array_filter([
            trim($validated['street'] ?? ''),
            trim($validated['number'] ?? ''),
            ! empty($validated['complement'] ?? '') ? ', '.trim($validated['complement']) : '',
        ]);
        $validated['address'] = implode(' ', $addressParts);
        $validated['neighborhood'] = $validated['neighborhood'] ?? null;
        $validated['city'] = $validated['city'] ?? null;

        // Campos de preferência são gerenciados automaticamente pelo sistema.
        unset(
            $validated['preferred_payment_method'],
            $validated['preferred_order_time'],
            $validated['preferred_channel'],
            $validated['preferred_service'],
            $validated['customer_source'],
            $validated['referral_name'],
            $validated['preferred_name'],
            $validated['profession'],
            $validated['company'],
            $validated['commercial_notes'],
            $validated['postal_code'],
            $validated['state'],
            $validated['street'],
            $validated['number'],
            $validated['complement'],
        );

        $customer->update($validated);

        return redirect()->route('crm.customers.show', $customer)->with('success', "Dados de {$customer->name} atualizados!");
    }

    public function destroy(Customer $customer): RedirectResponse
    {
        $name = $customer->name;
        $customer->delete();

        return redirect()->route('crm.index')->with('success', "Cliente {$name} excluído com sucesso!");
    }

    /** @return array<string, array<int, string|ValidationRule|\Closure>> */
    private function customerRules(): array
    {
        return [
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'phone' => ['required', 'string', 'max:30', 'regex:/^[0-9+().\s-]+$/', function (string $attribute, mixed $value, \Closure $fail): void {
                $digits = preg_replace('/\D/', '', (string) $value);
                if (strlen($digits) < 10 || strlen($digits) > 13) {
                    $fail('Informe um telefone com DDD e número válidos.');
                }
            }],
            'secondary_phone' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+().\s-]+$/', function (string $attribute, mixed $value, \Closure $fail): void {
                if ($value !== null && $value !== '' && strlen(preg_replace('/\D/', '', (string) $value)) < 10) {
                    $fail('Informe um telefone secundário válido com DDD.');
                }
            }],
            'email' => ['nullable', 'email', 'max:150'],
            'document' => ['nullable', 'string', 'max:20'],
            'birth_date' => ['nullable', 'date', 'before_or_equal:today'],
            'gender' => ['nullable', 'string', 'max:30'],
            // Endereço é obrigatório (essencial para entrega e cadastro)
            'postal_code' => ['required', 'string', 'max:9', 'regex:/^\d{5}-?\d{3}$/'],
            'state' => ['required', 'string', 'size:2'],
            'city' => ['required', 'string', 'max:120'],
            'neighborhood' => ['required', 'string', 'max:120'],
            'street' => ['required', 'string', 'max:180'],
            'number' => ['required', 'string', 'max:30'],
            'complement' => ['nullable', 'string', 'max:150'],
            'personal_notes' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }

    private function validateCpf(?string $document): void
    {
        if (! $document) {
            return;
        }

        $digits = preg_replace('/\D/', '', $document);
        if (strlen($digits) !== 11 || preg_match('/^(\d)\1{10}$/', $digits)) {
            throw ValidationException::withMessages(['document' => 'Informe um CPF válido.']);
        }

        for ($length = 9; $length < 11; $length++) {
            $sum = 0;
            for ($index = 0; $index < $length; $index++) {
                $sum += (int) $digits[$index] * (($length + 1) - $index);
            }
            $digit = ($sum * 10) % 11;
            $digit = $digit === 10 ? 0 : $digit;
            if ((int) $digits[$length] !== $digit) {
                throw ValidationException::withMessages(['document' => 'Informe um CPF válido.']);
            }
        }
    }

    /** @param  array<string, int>  $counts */
    private function topCounts(array $counts): array
    {
        arsort($counts);

        return collect($counts)->take(5)->map(fn (int $count, string $label): array => [
            'label' => $label,
            'count' => $count,
        ])->values()->all();
    }
}
