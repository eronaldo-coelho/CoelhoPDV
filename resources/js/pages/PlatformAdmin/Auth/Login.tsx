import React, { useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { ArrowRight, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import CoelhoPDVLogo from '@/components/CoelhoPDVLogo';

type LoginForm = { username: string; password: string };

export default function PlatformAdminLogin({ routePrefix }: { routePrefix: string }) {
    const [showPassword, setShowPassword] = useState(false);
    const form = useForm<LoginForm>({ username: '', password: '' });

    function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.post(`/${routePrefix}/entrar`);
    }

    return (
        <div className="relative grid min-h-screen place-items-center overflow-hidden bg-[#101324] px-4 py-10 text-slate-900">
            <Head title="Acesso administrativo" />
            <div className="pointer-events-none absolute -left-36 -top-32 h-[440px] w-[440px] rounded-full bg-violet-600/20 blur-[100px]" />
            <div className="pointer-events-none absolute -bottom-48 -right-32 h-[520px] w-[520px] rounded-full bg-indigo-500/15 blur-[120px]" />
            <div className="relative z-10 w-full max-w-[420px]">
                <div className="mb-7 flex justify-center"><CoelhoPDVLogo showText textClassName="font-bold text-[19px] tracking-tight text-white" subtitle="CENTRAL DO SISTEMA" /></div>
                <div className="rounded-[26px] border border-white/10 bg-white p-7 shadow-2xl shadow-black/30 sm:p-9">
                    <div className="mb-7 grid h-12 w-12 place-items-center rounded-2xl bg-violet-100 text-violet-700"><ShieldCheck aria-hidden="true" className="h-6 w-6" /></div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-violet-700">Área restrita</p>
                    <h1 className="mt-2 text-[26px] font-extrabold tracking-tight text-slate-900">Entrar no painel</h1>
                    <p className="mt-2 text-sm leading-relaxed text-slate-500">Use as credenciais administrativas configuradas no ambiente do servidor.</p>
                    <form onSubmit={submit} className="mt-7 space-y-4">
                        <div>
                            <label htmlFor="username" className="mb-1.5 block text-xs font-bold text-slate-700">Usuário administrador</label>
                            <div className="relative">
                                <KeyRound aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input id="username" autoComplete="username" autoFocus value={form.data.username} onChange={(event) => form.setData('username', event.target.value)} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm outline-none transition focus:border-violet-400 focus:bg-white focus:ring-4 focus:ring-violet-100" placeholder="Seu usuário" />
                            </div>
                            {form.errors.username && <p className="mt-1.5 text-xs font-medium text-rose-600">{form.errors.username}</p>}
                        </div>
                        <div>
                            <label htmlFor="password" className="mb-1.5 block text-xs font-bold text-slate-700">Senha</label>
                            <div className="relative">
                                <input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={form.data.password} onChange={(event) => form.setData('password', event.target.value)} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-3.5 pr-11 text-sm outline-none transition focus:border-violet-400 focus:bg-white focus:ring-4 focus:ring-violet-100" placeholder="Sua senha" />
                                <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                                    {showPassword ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
                                </button>
                            </div>
                            {form.errors.password && <p className="mt-1.5 text-xs font-medium text-rose-600">{form.errors.password}</p>}
                        </div>
                        <button disabled={form.processing} className="group mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-violet-700 text-sm font-bold text-white shadow-lg shadow-violet-700/20 transition hover:bg-violet-800 disabled:cursor-wait disabled:opacity-70">
                            {form.processing ? 'Validando acesso…' : 'Acessar administração'}
                            {!form.processing && <ArrowRight aria-hidden="true" className="h-4 w-4 transition group-hover:translate-x-0.5" />}
                        </button>
                    </form>
                    <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-[11px] leading-relaxed text-amber-900">
                        <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" /> Acesso monitorado. Operações privilegiadas e acessos assistidos são registrados.
                    </div>
                </div>
                <p className="mt-5 text-center text-[10px] font-medium text-slate-500">CoelhoPDV · Console de administração da plataforma</p>
            </div>
        </div>
    );
}
