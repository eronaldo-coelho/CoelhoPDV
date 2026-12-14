import React, { useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import {
    Store as StoreIcon,
    Upload,
    Trash2,
    Save,
    Clock,
    Plus,
    AlertCircle,
    Volume2,
} from 'lucide-react';
import { maskDocument, maskPhone } from '../../lib/masks';

interface TimeInterval {
    start: string;
    end: string;
}

interface DayHoursConfig {
    open: boolean;
    intervals: TimeInterval[];
}

interface StoreData {
    id: number;
    document_type: 'cpf' | 'cnpj';
    document_number: string;
    legal_name: string;
    trade_name?: string;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    logo_url?: string | null;
    opening_hours?: Record<
        string,
        { open: boolean; intervals?: TimeInterval[]; start?: string; end?: string }
    > | null;
    enforce_opening_hours?: boolean;
    delivery_notification_sound?: string | null;
}

const DAYS = [
    { key: 'mon', label: 'Segunda-feira' },
    { key: 'tue', label: 'Terça-feira' },
    { key: 'wed', label: 'Quarta-feira' },
    { key: 'thu', label: 'Quinta-feira' },
    { key: 'fri', label: 'Sexta-feira' },
    { key: 'sat', label: 'Sábado' },
    { key: 'sun', label: 'Domingo' },
] as const;

const DEFAULT_HOURS: Record<string, DayHoursConfig> = {
    mon: { open: true, intervals: [{ start: '08:00', end: '22:00' }] },
    tue: { open: true, intervals: [{ start: '08:00', end: '22:00' }] },
    wed: { open: true, intervals: [{ start: '08:00', end: '22:00' }] },
    thu: { open: true, intervals: [{ start: '08:00', end: '22:00' }] },
    fri: { open: true, intervals: [{ start: '08:00', end: '22:00' }] },
    sat: { open: true, intervals: [{ start: '08:00', end: '22:00' }] },
    sun: { open: false, intervals: [{ start: '09:00', end: '18:00' }] },
};

function normalizeOpeningHours(
    raw?: Record<
        string,
        { open: boolean; intervals?: TimeInterval[]; start?: string; end?: string }
    > | null
): Record<string, DayHoursConfig> {
    const result: Record<string, DayHoursConfig> = {};
    for (const day of DAYS) {
        const entry = raw?.[day.key];
        if (!entry) {
            result[day.key] = DEFAULT_HOURS[day.key];
            continue;
        }
        const intervals =
            Array.isArray(entry.intervals) && entry.intervals.length > 0
                ? entry.intervals.map((i) => ({
                      start: i.start || '08:00',
                      end: i.end || '22:00',
                  }))
                : [{ start: entry.start || '08:00', end: entry.end || '22:00' }];
        result[day.key] = {
            open: Boolean(entry.open),
            intervals,
        };
    }
    return result;
}

const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all';

export default function StoreSettings({
    store,
}: {
    store: StoreData;
}) {
    const [logoPreview, setLogoPreview] = useState<string | null>(store.logo_url || null);
    const [logoError, setLogoError] = useState<string | null>(null);

    const { data, setData, post, processing, errors } = useForm({
        document_type: store.document_type || 'cnpj',
        document_number: maskDocument(
            store.document_number || '',
            store.document_type || 'cnpj'
        ),
        legal_name: store.legal_name || '',
        trade_name: store.trade_name || '',
        phone: store.phone ? maskPhone(store.phone) : '',
        email: store.email || '',
        address: store.address || '',
        logo: null as File | null,
        remove_logo: false,
        opening_hours: normalizeOpeningHours(store.opening_hours),
        enforce_opening_hours: Boolean(store.enforce_opening_hours),
        delivery_notification_sound: store.delivery_notification_sound ?? '1',
    });

    const errorList = Object.values(errors).filter(Boolean);

    const handleDocTypeChange = (type: 'cpf' | 'cnpj') => {
        setData((prev) => ({
            ...prev,
            document_type: type,
            document_number: maskDocument(prev.document_number, type),
        }));
    };

    const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] || null;
        setLogoError(null);
        if (!file) return;

        if (file.size > 4 * 1024 * 1024) {
            setLogoError('A logo deve ter no máximo 4 MB.');
            return;
        }

        setData((prev) => ({ ...prev, logo: file, remove_logo: false }));
        const reader = new FileReader();
        reader.onload = () => setLogoPreview(reader.result as string);
        reader.readAsDataURL(file);
    };

    const handleRemoveLogo = () => {
        setLogoError(null);
        setData((prev) => ({ ...prev, logo: null, remove_logo: true }));
        setLogoPreview(null);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/configuracoes', {
            forceFormData: true,
            preserveScroll: true,
            onError: () => window.scrollTo({ top: 0, behavior: 'smooth' }),
        });
    };

    return (
        <AppLayout title="Minha Loja & Personalização">
            <Head title="Minha Loja - CoelhoPDV" />

            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6">
                {errorList.length > 0 && (
                    <div
                        role="alert"
                        className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3"
                    >
                        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                        <div className="text-xs sm:text-sm text-rose-800 space-y-1 font-medium">
                            {errorList.map((err, i) => (
                                <p key={i}>{err}</p>
                            ))}
                        </div>
                    </div>
                )}

                <form onSubmit={submit} className="space-y-6">
                    {/* Dados da Loja */}
                    <div className="bg-white rounded-2xl shadow-xs border border-slate-200/90 p-5 sm:p-6 space-y-5">
                        <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-3">
                            <StoreIcon className="w-5 h-5 text-violet-700" />
                            <span>Dados da Loja</span>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                onClick={() => handleDocTypeChange('cnpj')}
                                className={`py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm border-2 transition-all cursor-pointer ${
                                    data.document_type === 'cnpj'
                                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                            >
                                CNPJ (Pessoa Jurídica)
                            </button>
                            <button
                                type="button"
                                onClick={() => handleDocTypeChange('cpf')}
                                className={`py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm border-2 transition-all cursor-pointer ${
                                    data.document_type === 'cpf'
                                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                            >
                                CPF (Pessoa Física)
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label
                                    htmlFor="store-doc"
                                    className="block text-xs font-bold text-slate-700 mb-1"
                                >
                                    {data.document_type === 'cnpj' ? 'CNPJ' : 'CPF'}{' '}
                                    <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    id="store-doc"
                                    type="text"
                                    value={data.document_number}
                                    onChange={(e) =>
                                        setData(
                                            'document_number',
                                            maskDocument(e.target.value, data.document_type)
                                        )
                                    }
                                    className={`${inputClass} font-mono tabular-nums`}
                                    required
                                />
                                {errors.document_number && (
                                    <p className="text-rose-600 text-xs mt-1 font-semibold">
                                        {errors.document_number}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="store-legal-name"
                                    className="block text-xs font-bold text-slate-700 mb-1"
                                >
                                    {data.document_type === 'cnpj'
                                        ? 'Razão Social'
                                        : 'Nome Completo'}{' '}
                                    <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    id="store-legal-name"
                                    type="text"
                                    value={data.legal_name}
                                    onChange={(e) => setData('legal_name', e.target.value)}
                                    className={inputClass}
                                    required
                                />
                                {errors.legal_name && (
                                    <p className="text-rose-600 text-xs mt-1 font-semibold">
                                        {errors.legal_name}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="store-trade-name"
                                    className="block text-xs font-bold text-slate-700 mb-1"
                                >
                                    {data.document_type === 'cnpj'
                                        ? 'Nome Fantasia'
                                        : 'Nome da Loja'}
                                </label>
                                <input
                                    id="store-trade-name"
                                    type="text"
                                    value={data.trade_name}
                                    onChange={(e) => setData('trade_name', e.target.value)}
                                    className={inputClass}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="store-phone"
                                    className="block text-xs font-bold text-slate-700 mb-1"
                                >
                                    Telefone / WhatsApp
                                </label>
                                <input
                                    id="store-phone"
                                    type="text"
                                    value={data.phone}
                                    onChange={(e) => setData('phone', maskPhone(e.target.value))}
                                    className={`${inputClass} tabular-nums`}
                                />
                            </div>

                            <div className="md:col-span-2">
                                <label
                                    htmlFor="store-address"
                                    className="block text-xs font-bold text-slate-700 mb-1"
                                >
                                    Endereço da Loja
                                </label>
                                <input
                                    id="store-address"
                                    type="text"
                                    value={data.address}
                                    onChange={(e) => setData('address', e.target.value)}
                                    placeholder="Rua, número, bairro, cidade"
                                    className={inputClass}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Logo e Personalização */}
                    <div className="bg-white rounded-2xl shadow-xs border border-slate-200/90 p-5 sm:p-6 space-y-5">
                        <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-3">
                            <StoreIcon className="w-5 h-5 text-violet-700" />
                            <span>Logo da Loja</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-4">
                            {logoPreview ? (
                                <img
                                    src={logoPreview}
                                    alt="Logo da Loja"
                                    className="w-20 h-20 rounded-2xl object-cover border border-slate-200 shadow-2xs shrink-0"
                                />
                            ) : (
                                <div className="w-20 h-20 rounded-2xl bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-slate-400 shrink-0">
                                    <StoreIcon className="w-8 h-8" />
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <div className="flex flex-wrap gap-2">
                                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm cursor-pointer border border-slate-200 transition-colors">
                                        <Upload className="w-4 h-4" />
                                        <span>{logoPreview ? 'Trocar Logo' : 'Enviar Logo'}</span>
                                        <input
                                            type="file"
                                            accept="image/png,image/jpeg,image/webp"
                                            onChange={handleLogoChange}
                                            className="hidden"
                                        />
                                    </label>

                                    {logoPreview && (
                                        <button
                                            type="button"
                                            onClick={handleRemoveLogo}
                                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs sm:text-sm cursor-pointer transition-colors"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                            <span>Remover</span>
                                        </button>
                                    )}
                                </div>
                                {(logoError || errors.logo) && (
                                    <p className="text-xs text-rose-600 font-semibold">
                                        {logoError || errors.logo}
                                    </p>
                                )}
                            </div>
                        </div>

                    </div>

                    {/* Horários de Funcionamento */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                            <div className="flex items-center gap-2.5">
                                <Clock className="w-5 h-5 text-blue-600 shrink-0" />
                                <div>
                                    <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                                        Horários de Funcionamento
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Defina os dias e faixas de horário em que a loja atende.
                                    </p>
                                </div>
                            </div>

                            <label className="inline-flex items-center gap-2 cursor-pointer bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                                <input
                                    type="checkbox"
                                    checked={data.enforce_opening_hours}
                                    onChange={(e) => setData('enforce_opening_hours', e.target.checked)}
                                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                />
                                <span className="text-xs font-bold text-slate-700">
                                    Abrir caixa somente nesses horários
                                </span>
                            </label>
                        </div>

                        <div className="divide-y divide-slate-100">
                            {DAYS.map((day) => {
                                const cfg = data.opening_hours[day.key] || {
                                    open: false,
                                    intervals: [{ start: '08:00', end: '22:00' }],
                                };
                                const intervals = cfg.intervals?.length
                                    ? cfg.intervals
                                    : [{ start: '08:00', end: '22:00' }];

                                const updateInterval = (
                                    idx: number,
                                    field: 'start' | 'end',
                                    value: string
                                ) => {
                                    const next = intervals.map((item, i) =>
                                        i === idx ? { ...item, [field]: value } : item
                                    );
                                    setData('opening_hours', {
                                        ...data.opening_hours,
                                        [day.key]: { ...cfg, intervals: next },
                                    });
                                };

                                const addInterval = () => {
                                    const lastEnd = intervals[intervals.length - 1]?.end || '12:00';
                                    const nextStart = lastEnd < '14:00' ? '14:00' : lastEnd;
                                    const nextEnd = nextStart < '22:00' ? '22:00' : '23:59';
                                    setData('opening_hours', {
                                        ...data.opening_hours,
                                        [day.key]: {
                                            ...cfg,
                                            intervals: [...intervals, { start: nextStart, end: nextEnd }],
                                        },
                                    });
                                };

                                const removeInterval = (idx: number) => {
                                    if (intervals.length <= 1) return;
                                    setData('opening_hours', {
                                        ...data.opening_hours,
                                        [day.key]: {
                                            ...cfg,
                                            intervals: intervals.filter((_, i) => i !== idx),
                                        },
                                    });
                                };

                                return (
                                    <div
                                        key={day.key}
                                        className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                                    >
                                        <label className="inline-flex items-center gap-2.5 min-w-[160px] pt-1.5 cursor-pointer select-none">
                                            <input
                                                type="checkbox"
                                                checked={cfg.open}
                                                onChange={(e) =>
                                                    setData('opening_hours', {
                                                        ...data.opening_hours,
                                                        [day.key]: {
                                                            ...cfg,
                                                            open: e.target.checked,
                                                        },
                                                    })
                                                }
                                                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                            />
                                            <span
                                                className={`text-sm font-bold ${
                                                    cfg.open ? 'text-slate-900' : 'text-slate-400'
                                                }`}
                                            >
                                                {day.label}
                                            </span>
                                        </label>

                                        {cfg.open ? (
                                            <div className="flex flex-col items-start sm:items-end gap-2">
                                                {intervals.map((interval, idx) => (
                                                    <div key={idx} className="flex items-center gap-2">
                                                        <input
                                                            type="time"
                                                            value={interval.start}
                                                            onChange={(e) =>
                                                                updateInterval(idx, 'start', e.target.value)
                                                            }
                                                            className="rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white px-2.5 py-1.5 text-sm text-slate-900 tabular-nums"
                                                        />
                                                        <span className="text-xs text-slate-400">
                                                            até
                                                        </span>
                                                        <input
                                                            type="time"
                                                            value={interval.end}
                                                            onChange={(e) =>
                                                                updateInterval(idx, 'end', e.target.value)
                                                            }
                                                            className="rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white px-2.5 py-1.5 text-sm text-slate-900 tabular-nums"
                                                        />
                                                        {intervals.length > 1 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => removeInterval(idx)}
                                                                title="Remover horário"
                                                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        )}
                                                    </div>
                                                ))}
                                                <button
                                                    type="button"
                                                    onClick={addInterval}
                                                    className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 py-1 cursor-pointer"
                                                >
                                                    <Plus className="w-3.5 h-3.5" />
                                                    <span>Adicionar horário</span>
                                                </button>
                                            </div>
                                        ) : (
                                            <span className="text-xs font-medium text-slate-400 italic pt-1.5">
                                                Fechado
                                            </span>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Som de Notificação Delivery */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
                        <div>
                            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                                Som de Notificação (Pedidos Delivery)
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Escolha o alerta sonoro quando um novo pedido Delivery chegar, ou deixe sem som.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                            <select
                                value={data.delivery_notification_sound ?? ''}
                                onChange={(e) =>
                                    setData('delivery_notification_sound', e.target.value || '')
                                }
                                className="rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
                            >
                                <option value="">Sem som (silencioso)</option>
                                <option value="1">Som 1</option>
                                <option value="2">Som 2</option>
                                <option value="3">Som 3</option>
                                <option value="4">Som 4</option>
                                <option value="5">Som 5</option>
                                <option value="6">Som 6</option>
                            </select>
                            {data.delivery_notification_sound && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const audio = new Audio(
                                            `/${data.delivery_notification_sound}.mp3`
                                        );
                                        audio.play().catch(() => {});
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors"
                                >
                                    <Volume2 className="w-4 h-4" />
                                    <span>Testar som</span>
                                </button>
                            )}
                        </div>
                    </div>

                    <div>
                        <button
                            type="submit"
                            disabled={processing}
                            style={{ backgroundColor: 'var(--brand-primary)' }}
                            className="flex w-full items-center justify-center gap-2 rounded-2xl px-7 py-3 text-sm font-bold text-white shadow-sm transition-all hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
                        >
                            <span>Salvar</span>
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}