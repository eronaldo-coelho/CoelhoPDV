import React, { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import { ArrowLeft, MapPin, User, Loader2, X } from 'lucide-react';
import { maskCPF, maskPhone } from '../../lib/masks';

interface Customer {
    id: number;
    first_name?: string | null;
    last_name?: string | null;
    phone?: string | null;
    secondary_phone?: string | null;
    email?: string | null;
    document?: string | null;
    birth_date?: string | null;
    gender?: string | null;
    address?: string | null;
    neighborhood?: string | null;
    city?: string | null;
    postal_code?: string | null;
    state?: string | null;
    street?: string | null;
    number?: string | null;
    complement?: string | null;
    personal_notes?: string | null;
    is_active: boolean;
}

interface CustomerForm {
    first_name: string;
    last_name: string;
    phone: string;
    secondary_phone: string;
    email: string;
    document: string;
    birth_date: string;
    gender: string;
    postal_code: string;
    state: string;
    city: string;
    neighborhood: string;
    street: string;
    number: string;
    complement: string;
    personal_notes: string;
    is_active: boolean;
}

const maskCEP = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 8);
    if (digits.length <= 5) return digits;
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
};

const parseLegacyAddress = (customer: Customer) => {
    if (customer.street || customer.number) {
        return {
            street: customer.street || '',
            number: customer.number || '',
            complement: customer.complement || '',
        };
    }
    if (!customer.address) {
        return { street: '', number: '', complement: '' };
    }
    const parts = customer.address.split(',');
    const street = parts[0]?.trim() || '';
    const rest = parts.slice(1).join(',').trim();
    const numberMatch = rest.match(/\d+\S*/);
    return {
        street,
        number: numberMatch ? numberMatch[0] : '',
        complement: customer.complement || '',
    };
};

const inputClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all';

function Field({
    id,
    label,
    error,
    required = false,
    className = '',
    children,
}: {
    id: string;
    label: string;
    error?: string;
    required?: boolean;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <div className={className}>
            <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-slate-700">
                {label} {required && <span className="text-rose-500">*</span>}
            </label>
            {children}
            {error && <p className="mt-1 text-[11px] font-semibold text-rose-600">{error}</p>}
        </div>
    );
}

export default function CrmEdit({ customer }: { customer: Customer }) {
    const primary = 'var(--brand-primary)';

    const parsedAddress = parseLegacyAddress(customer);

    const form = useForm<CustomerForm>({
        first_name: customer.first_name || '',
        last_name: customer.last_name || '',
        phone: customer.phone || '',
        secondary_phone: customer.secondary_phone || '',
        email: customer.email || '',
        document: customer.document || '',
        birth_date: customer.birth_date ? String(customer.birth_date).slice(0, 10) : '',
        gender: customer.gender || '',
        postal_code: customer.postal_code ? maskCEP(customer.postal_code) : '',
        state: (customer.state || '').toUpperCase(),
        city: customer.city || '',
        neighborhood: customer.neighborhood || '',
        street: parsedAddress.street,
        number: parsedAddress.number,
        complement: parsedAddress.complement,
        personal_notes: customer.personal_notes || '',
        is_active: Boolean(customer.is_active),
    });

    const [cepLoading, setCepLoading] = useState(false);
    const [cepMessage, setCepMessage] = useState<string | null>(null);

    const fillAddressFromPostalCode = async (rawCep?: string) => {
        const postalCode = (rawCep ?? form.data.postal_code).replace(/\D/g, '');
        if (postalCode.length !== 8 || cepLoading) return;

        setCepLoading(true);
        setCepMessage(null);
        try {
            const response = await fetch(`https://viacep.com.br/ws/${postalCode}/json/`);
            const data = await response.json();
            if (!response.ok || data.erro) {
                setCepMessage('CEP não encontrado. Preencha o endereço manualmente.');
                return;
            }
            form.setData((current) => ({
                ...current,
                state: (data.uf || current.state).toUpperCase(),
                city: data.localidade || current.city,
                neighborhood: data.bairro || current.neighborhood,
                street: data.logradouro || current.street,
            }));
        } catch {
            setCepMessage('Não foi possível consultar o CEP agora.');
        } finally {
            setCepLoading(false);
        }
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.transform((data) => ({ ...data, _method: 'put' }));
        form.post(`/crm/customers/${customer.id}`, {
            preserveScroll: true,
            onSuccess: () => router.reload({ only: ['customer'] }),
            onFinish: () => form.transform((data) => data),
        });
    };

    const fullName = [form.data.first_name, form.data.last_name].filter(Boolean).join(' ') || 'Cliente';

    return (
        <AppLayout title="Editar Cliente - CRM">
            <Head title={`Editar ${fullName} - CoelhoPDV`} />

            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6">
                {/* Cabeçalho */}
                <div className="flex items-center gap-3 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
                    <button
                        type="button"
                        onClick={() => router.back()}
                        aria-label="Voltar"
                        className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer transition-colors"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={submit} className="space-y-5">
                    {/* Dados Pessoais */}
                    <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
                        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                            <User className="w-4 h-4" style={{ color: primary }} />
                            <span>Dados pessoais</span>
                        </h2>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <Field id="first_name" label="Nome" required error={form.errors.first_name}>
                                <input
                                    id="first_name"
                                    required
                                    value={form.data.first_name}
                                    onChange={(e) => form.setData('first_name', e.target.value)}
                                    className={inputClass}
                                />
                            </Field>

                            <Field id="last_name" label="Sobrenome" required error={form.errors.last_name}>
                                <input
                                    id="last_name"
                                    required
                                    value={form.data.last_name}
                                    onChange={(e) => form.setData('last_name', e.target.value)}
                                    className={inputClass}
                                />
                            </Field>

                            <Field
                                id="phone"
                                label="WhatsApp / telefone principal"
                                required
                                error={form.errors.phone}
                            >
                                <input
                                    id="phone"
                                    required
                                    type="tel"
                                    value={form.data.phone}
                                    onChange={(e) => form.setData('phone', maskPhone(e.target.value))}
                                    className={inputClass}
                                    placeholder="(87) 99999-9999"
                                />
                            </Field>

                            <Field
                                id="secondary_phone"
                                label="Telefone secundário"
                                error={form.errors.secondary_phone}
                            >
                                <input
                                    id="secondary_phone"
                                    type="tel"
                                    value={form.data.secondary_phone}
                                    onChange={(e) =>
                                        form.setData('secondary_phone', maskPhone(e.target.value))
                                    }
                                    className={inputClass}
                                    placeholder="(87) 98888-8888"
                                />
                            </Field>

                            <Field id="email" label="E-mail" error={form.errors.email}>
                                <input
                                    id="email"
                                    type="email"
                                    value={form.data.email}
                                    onChange={(e) => form.setData('email', e.target.value)}
                                    className={inputClass}
                                    placeholder="cliente@exemplo.com"
                                />
                            </Field>

                            <Field id="document" label="CPF" error={form.errors.document}>
                                <input
                                    id="document"
                                    value={form.data.document}
                                    onChange={(e) => form.setData('document', maskCPF(e.target.value))}
                                    className={inputClass}
                                    placeholder="000.000.000-00"
                                />
                            </Field>

                            <Field id="birth_date" label="Data de nascimento" error={form.errors.birth_date}>
                                <input
                                    id="birth_date"
                                    type="date"
                                    value={form.data.birth_date}
                                    onChange={(e) => form.setData('birth_date', e.target.value)}
                                    className={inputClass}
                                />
                            </Field>

                            <Field id="gender" label="Gênero" error={form.errors.gender}>
                                <select
                                    id="gender"
                                    value={form.data.gender}
                                    onChange={(e) => form.setData('gender', e.target.value)}
                                    className={inputClass}
                                >
                                    <option value="">Não informado</option>
                                    <option value="feminino">Feminino</option>
                                    <option value="masculino">Masculino</option>
                                    <option value="nao_binario">Não binário</option>
                                    <option value="outro">Outro</option>
                                    <option value="nao_informado">Prefere não informar</option>
                                </select>
                            </Field>

                            <Field
                                id="personal_notes"
                                label="Observações pessoais"
                                error={form.errors.personal_notes}
                                className="sm:col-span-2 lg:col-span-3"
                            >
                                <textarea
                                    id="personal_notes"
                                    value={form.data.personal_notes}
                                    onChange={(e) => form.setData('personal_notes', e.target.value)}
                                    className={`${inputClass} resize-none`}
                                    rows={3}
                                    placeholder="Preferências, alergias, horário ideal de entrega..."
                                />
                            </Field>
                        </div>

                        <div className="flex items-center gap-2.5 pt-1">
                            <input
                                id="is_active"
                                type="checkbox"
                                checked={form.data.is_active}
                                onChange={(e) => form.setData('is_active', e.target.checked)}
                                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                            />
                            <label
                                htmlFor="is_active"
                                className="text-sm font-medium text-slate-700 select-none cursor-pointer"
                            >
                                Cadastro ativo
                            </label>
                        </div>
                    </section>

                    {/* Endereço */}
                    <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
                        <div>
                            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                                <MapPin className="w-4 h-4" style={{ color: primary }} />
                                <span>Endereço</span>
                            </h2>
                            <p className="text-xs text-slate-500 mt-1">
                                Utilizado para entregas e preenchimento rápido no delivery.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <Field id="postal_code" label="CEP" required error={form.errors.postal_code}>
                                <div className="relative">
                                    <input
                                        id="postal_code"
                                        required
                                        value={form.data.postal_code}
                                        onChange={(e) => {
                                            const masked = maskCEP(e.target.value);
                                            form.setData('postal_code', masked);
                                            if (cepMessage) setCepMessage(null);
                                            if (masked.replace(/\D/g, '').length === 8) {
                                                fillAddressFromPostalCode(masked);
                                            }
                                        }}
                                        onBlur={() => fillAddressFromPostalCode()}
                                        className={`${inputClass} pr-9 tabular-nums`}
                                        placeholder="00000-000"
                                    />
                                    {cepLoading && (
                                        <Loader2 className="w-4 h-4 text-slate-400 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
                                    )}
                                </div>
                                {cepMessage && (
                                    <p className="mt-1 text-[11px] font-medium text-amber-700">
                                        {cepMessage}
                                    </p>
                                )}
                            </Field>

                            <Field id="state" label="Estado (UF)" required error={form.errors.state}>
                                <input
                                    id="state"
                                    required
                                    maxLength={2}
                                    value={form.data.state}
                                    onChange={(e) =>
                                        form.setData('state', e.target.value.toUpperCase())
                                    }
                                    className={`${inputClass} uppercase`}
                                    placeholder="PE"
                                />
                            </Field>

                            <Field id="city" label="Cidade" required error={form.errors.city}>
                                <input
                                    id="city"
                                    required
                                    value={form.data.city}
                                    onChange={(e) => form.setData('city', e.target.value)}
                                    className={inputClass}
                                />
                            </Field>

                            <Field
                                id="neighborhood"
                                label="Bairro"
                                required
                                error={form.errors.neighborhood}
                            >
                                <input
                                    id="neighborhood"
                                    required
                                    value={form.data.neighborhood}
                                    onChange={(e) => form.setData('neighborhood', e.target.value)}
                                    className={inputClass}
                                />
                            </Field>

                            <Field
                                id="street"
                                label="Rua / avenida"
                                required
                                error={form.errors.street}
                            >
                                <input
                                    id="street"
                                    required
                                    value={form.data.street}
                                    onChange={(e) => form.setData('street', e.target.value)}
                                    className={inputClass}
                                />
                            </Field>

                            <Field id="number" label="Número" required error={form.errors.number}>
                                <input
                                    id="number"
                                    required
                                    value={form.data.number}
                                    onChange={(e) => form.setData('number', e.target.value)}
                                    className={inputClass}
                                    placeholder="Ex: 120 ou S/N"
                                />
                            </Field>

                            <Field
                                id="complement"
                                label="Complemento"
                                error={form.errors.complement}
                                className="sm:col-span-2 lg:col-span-3"
                            >
                                <input
                                    id="complement"
                                    value={form.data.complement}
                                    onChange={(e) => form.setData('complement', e.target.value)}
                                    className={inputClass}
                                    placeholder="Apartamento, casa, ponto de referência..."
                                />
                            </Field>
                        </div>
                    </section>

                    {/* Rodapé de Ações */}
                    <div className="flex w-full flex-col-reverse gap-3 pt-2">
                        <button
                            type="button"
                            onClick={() => router.back()}
                            className="action-cancel w-full justify-center px-6 py-2.5 rounded-xl text-sm cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={form.processing}
                            style={{ backgroundColor: primary }}
                            className="w-full px-8 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50 shadow-sm hover:opacity-95 flex items-center justify-center cursor-pointer transition-opacity"
                        >
                            <span>Salvar</span>
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}