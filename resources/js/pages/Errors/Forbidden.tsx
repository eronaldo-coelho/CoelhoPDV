import React from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/components/AppLayout';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';

interface ForbiddenProps {
    requiredPermission?: string;
}

export default function Forbidden({ requiredPermission }: ForbiddenProps) {
    return (
        <AppLayout title="Acesso Negado">
            <Head title="Acesso Negado" />
            <div className="flex min-h-[70vh] items-center justify-center p-6">
                <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                    <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                        <ShieldAlert className="h-8 w-8" />
                    </div>
                    <h1 className="text-xl font-bold text-slate-900">
                        Você não tem permissão para acessar esta área
                    </h1>
                    <p className="mt-2 text-sm text-slate-600">
                        Seu usuário ou o plano atual da loja não possui acesso a este módulo
                        {requiredPermission ? ` (${requiredPermission})` : ''}.
                    </p>
                    <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                        <button
                            type="button"
                            onClick={() => window.history.back()}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            Voltar
                        </button>
                        <Link
                            href="/"
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                        >
                            <Home className="h-4 w-4" />
                            Ir para o Início
                        </Link>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
