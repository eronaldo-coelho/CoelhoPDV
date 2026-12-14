import React from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import ComplementGroupForm, {
    type ComplementGroupFormData,
    type ProductOption,
} from '../../components/ComplementGroupForm';
import { ArrowLeft, Layers } from 'lucide-react';

interface PageProps {
    group: ComplementGroupFormData;
    products: ProductOption[];
}

export default function EditComplementGroup({ group, products }: PageProps) {
    const primary = 'var(--brand-primary)';

    return (
        <AppLayout title={`Editar: ${group.name}`}>
            <Head title={`Editar ${group.name} - CoelhoPDV`} />

            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6">
                <div className="flex items-center gap-3">
                    <Link
                        href="/estoque/complementos"
                        className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </Link>
                </div>

                <ComplementGroupForm
                    initialGroup={group}
                    products={products}
                    primaryColor={primary}
                />
            </div>
        </AppLayout>
    );
}
