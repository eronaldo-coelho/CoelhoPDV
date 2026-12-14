import React from 'react';
import { Head } from '@inertiajs/react';
import { Store, Clock } from 'lucide-react';

interface DisabledStore {
    display_name: string;
    logo_url?: string | null;
    phone?: string | null;
    digital_menu_primary_color?: string | null;
}

export default function DigitalMenuDisabled({ store }: { store: DisabledStore }) {
    const primary = store.digital_menu_primary_color || '#2563eb';

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
            <Head title={`${store.display_name} — Cardápio Indisponível`} />
            <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 text-center shadow-sm">
                <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center bg-slate-100 overflow-hidden">
                    {store.logo_url ? (
                        <img src={store.logo_url} alt={store.display_name} className="w-full h-full object-cover" />
                    ) : (
                        <Store className="w-8 h-8 text-slate-400" />
                    )}
                </div>
                <h1 className="text-xl font-bold text-slate-900">{store.display_name}</h1>
                <div
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold mt-3"
                    style={{ backgroundColor: `${primary}15`, color: primary }}
                >
                    <Clock className="w-3.5 h-3.5" />
                    Cardápio temporariamente pausado
                </div>
                <p className="text-sm text-slate-500 mt-4 leading-relaxed">
                    No momento este cardápio digital está desativado pelo estabelecimento. Tente novamente mais tarde.
                </p>
                {store.phone && (
                    <p className="text-xs text-slate-400 mt-6">Contato: {store.phone}</p>
                )}
            </div>
        </div>
    );
}
