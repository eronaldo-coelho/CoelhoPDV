import React, { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import { ArrowLeft, Phone, MapPin, X } from 'lucide-react';
import { maskCPF, maskPhone } from '../../lib/masks';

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

const inputClass = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20';

function Field({ label, error, required = false, className = '', children }: { label: string; error?: string; required?: boolean; className?: string; children: React.ReactNode }) {
    return (
        <div className={className}>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
                {label} {required && <span className="text-rose-500">*</span>}
            </label>
            {children}
            {error && <p className="mt-1 text-[11px] font-medium text-rose-600">{error}</p>}
        </div>
    );
}

export default function CrmCreate() {
    const primary = 'var(--brand-primary)';

    const form = useForm<CustomerForm>({
        first_name: '',
        last_name: '',
        phone: '',
        secondary_phone: '',
        email: '',
        document: '',
        birth_date: '',
        gender: '',
        postal_code: '',
        state: '',
        city: '',
        neighborhood: '',
        street: '',
        number: '',
        complement: '',
        personal_notes: '',
        is_active: true,
    });

    const [cepLoading, setCepLoading] = useState(false);

    const fillAddressFromPostalCode = async () => {
        const postalCode = form.data.postal_code.replace(/\D/g, '');
        if (postalCode.length !== 8) return;
        setCepLoading(true);
        try {
            const response = await fetch(`https://viacep.com.br/ws/${postalCode}/json/`);
            const data = await response.json();
            if (!response.ok || data.erro) return;
            form.setData((current) => ({
                ...current,
                state: data.uf || current.state,
                city: data.localidade || current.city,
                neighborhood: data.bairro || current.neighborhood,
                street: data.logradouro || current.street,
            }));
        } catch {
            // CEP lookup is optional; the address can still be entered manually.
        } finally {
            setCepLoading(false);
        }
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/crm/customers', {
            onSuccess: () => router.reload(),
        });
    };

    return (
        <AppLayout title="Novo Cliente - CRM">
            <Head title="Novo Cliente - CoelhoPDV" />

            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6">
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => router.back()}
                        className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer flex items-center justify-center"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={submit} className="space-y-5">
                    <section className="space-y-4">
                        <h2 className="text-sm font-bold text-slate-700">Dados pessoais</h2>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <Field label="Nome" required>
                                <input required value={form.data.first_name} onChange={(e) => form.setData('first_name', e.target.value)} className={inputClass} />
                            </Field>
                            <Field label="Sobrenome" required>
                                <input required value={form.data.last_name} onChange={(e) => form.setData('last_name', e.target.value)} className={inputClass} />
                            </Field>
                            <Field label="WhatsApp / telefone principal" required error={form.errors.phone}>
                                <input required type="tel" value={form.data.phone} onChange={(e) => form.setData('phone', maskPhone(e.target.value))} className={inputClass} placeholder="(11) 99999-9999" />
                            </Field>
                            <Field label="Telefone secundário">
                                <input type="tel" value={form.data.secondary_phone} onChange={(e) => form.setData('secondary_phone', maskPhone(e.target.value))} className={inputClass} />
                            </Field>
                            <Field label="E-mail">
                                <input type="email" value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} className={inputClass} />
                            </Field>
                            <Field label="CPF">
                                <input value={form.data.document} onChange={(e) => form.setData('document', maskCPF(e.target.value))} className={inputClass} />
                            </Field>
                            <Field label="Data de nascimento">
                                <input type="date" value={form.data.birth_date} onChange={(e) => form.setData('birth_date', e.target.value)} className={inputClass} />
                            </Field>
                            <Field label="Gênero">
                                <select value={form.data.gender} onChange={(e) => form.setData('gender', e.target.value)} className={inputClass}>
                                    <option value="">Não informado</option>
                                    <option value="feminino">Feminino</option>
                                    <option value="masculino">Masculino</option>
                                    <option value="nao_binario">Não binário</option>
                                    <option value="outro">Outro</option>
                                    <option value="nao_informado">Prefere não informar</option>
                                </select>
                            </Field>
                            <Field label="Observações pessoais" className="sm:col-span-2 lg:col-span-3">
                                <textarea value={form.data.personal_notes} onChange={(e) => form.setData('personal_notes', e.target.value)} className={inputClass} rows={3} />
                            </Field>
                        </div>

                        <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-3">
                            <input type="checkbox" checked={form.data.is_active} onChange={(e) => form.setData('is_active', e.target.checked)} />
                            <label className="text-sm text-slate-600 cursor-select-none">Cadastro ativo</label>
                        </div>
                    </section>

                    <section className="space-y-4 border-t border-slate-200 pt-6">
                        <h2 className="text-sm font-bold text-slate-700 flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-slate-400" /> Endereço
                        </h2>
                        <p className="text-xs text-slate-500">Endereço é obrigatório para entregas e cadastro.</p>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <Field label="CEP" required error={form.errors.postal_code}>
                                <div className="relative">
                                    <input
                                        required
                                        value={form.data.postal_code}
                                        onChange={(e) => form.setData('postal_code', e.target.value)}
                                        onBlur={fillAddressFromPostalCode}
                                        className={inputClass}
                                        placeholder="00000-000"
                                    />
                                    {cepLoading && <span className="absolute right-3 top-10 text-[10px] text-slate-400">Buscando CEP...</span>}
                                </div>
                            </Field>
                            <Field label="Estado (UF)" required error={form.errors.state}>
                                <input required maxLength={2} value={form.data.state} onChange={(e) => form.setData('state', e.target.value.toUpperCase())} className={inputClass} placeholder="SP" />
                            </Field>
                            <Field label="Cidade" required error={form.errors.city}>
                                <input required value={form.data.city} onChange={(e) => form.setData('city', e.target.value)} className={inputClass} />
                            </Field>
                            <Field label="Bairro" required error={form.errors.neighborhood}>
                                <input required value={form.data.neighborhood} onChange={(e) => form.setData('neighborhood', e.target.value)} className={inputClass} />
                            </Field>
                            <Field label="Rua / avenida" required error={form.errors.street}>
                                <input required value={form.data.street} onChange={(e) => form.setData('street', e.target.value)} className={inputClass} />
                            </Field>
                            <Field label="Número" required error={form.errors.number}>
                                <input required value={form.data.number} onChange={(e) => form.setData('number', e.target.value)} className={inputClass} />
                            </Field>
                            <Field label="Complemento" className="sm:col-span-2 lg:col-span-3">
                                <input value={form.data.complement} onChange={(e) => form.setData('complement', e.target.value)} className={inputClass} placeholder="Apartamento, casa, bloco..." />
                            </Field>
                        </div>
                    </section>

                    <div className="flex w-full flex-col-reverse gap-3 pt-6 border-t border-slate-200">
                        <button type="button" onClick={() => router.back()} className="action-cancel w-full justify-center px-6 py-2.5 rounded-xl text-sm">
                            <X className="h-4 w-4" /> Cancelar
                        </button>
                        <button type="submit" disabled={form.processing} style={{ backgroundColor: primary }} className="inline-flex w-full items-center justify-center px-8 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50 shadow-md">
                            Salvar
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
