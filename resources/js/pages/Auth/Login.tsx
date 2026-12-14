import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import {
    Lock,
    Mail,
    ArrowRight,
    Eye,
    EyeOff,
    AlertCircle,
    Loader2,
    CheckCircle2,
} from 'lucide-react';
import CoelhoPDVLogo from '../../components/CoelhoPDVLogo';

interface LoginProps {
    status?: string;
    canResetPassword?: boolean;
}

export default function Login({ status, canResetPassword = true }: LoginProps) {
    const [showPassword, setShowPassword] = useState(false);
    const [capsLockOn, setCapsLockOn] = useState(false);

    const { data, setData, post, processing, errors, clearErrors } = useForm({
        login: '',
        password: '',
        remember: true,
    });

    const handleKeyState = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (typeof e.getModifierState === 'function') {
            setCapsLockOn(e.getModifierState('CapsLock'));
        }
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/login');
    };

    return (
        <div className="auth-login min-h-screen bg-violet-50 lg:grid lg:grid-cols-12 antialiased selection:bg-violet-600/15 selection:text-violet-950">
            <Head title="Entrar - CoelhoPDV" />

            {/* Coluna Esquerda: Formulário */}
            <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between min-h-screen px-6 py-8 sm:px-12 lg:px-14 bg-white">
                <div className="flex items-center justify-between">
                    <Link href="/" className="inline-flex items-center gap-3 group">
                        <CoelhoPDVLogo iconClassName="w-10 h-10 rounded-xl shadow-xs group-hover:scale-105 transition-transform" />
                        <span className="font-extrabold text-lg tracking-tight text-slate-900">
                            CoelhoPDV
                        </span>
                    </Link>

                    <Link
                        href="/cadastro"
                        className="text-xs font-semibold text-slate-600 hover:text-violet-700 bg-violet-50 hover:bg-violet-100 px-3 py-1.5 rounded-lg transition-colors"
                    >
                        Cadastrar loja
                    </Link>
                </div>

                <div className="w-full max-w-sm mx-auto my-auto py-10">
                    <div className="mb-8">
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                            Acessar conta
                        </h1>
                        <p className="text-sm text-slate-500 mt-2">
                            Entre com seu e-mail e senha para operar a loja.
                        </p>
                    </div>

                    {status && (
                        <div className="mb-6 flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{status}</span>
                        </div>
                    )}

                    <form onSubmit={submit} className="space-y-5" noValidate>
                        <div>
                            <label
                                htmlFor="login"
                                className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2"
                            >
                                Login
                            </label>
                            <div className="relative">
                                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    id="login"
                                    type="text"
                                    autoFocus
                                    autoComplete="username"
                                    value={data.login}
                                    onChange={(e) => {
                                        setData('login', e.target.value);
                                        if (errors.login) clearErrors('login');
                                    }}
                                    placeholder="Seu login de acesso"
                                    className={`w-full pl-10 pr-4 py-3 rounded-xl border text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50/50 focus:bg-white transition-all outline-none ${
                                        errors.login
                                            ? 'border-rose-400 focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10'
                                            : 'border-slate-200 hover:border-slate-300 focus:border-violet-600 focus:ring-4 focus:ring-violet-600/10'
                                    }`}
                                    required
                                />
                            </div>
                            {errors.login && (
                                <p className="flex items-center gap-1.5 text-rose-600 text-xs mt-1.5 font-medium">
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                    <span>{errors.login}</span>
                                </p>
                            )}
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <label
                                    htmlFor="password"
                                    className="block text-xs font-bold uppercase tracking-wider text-slate-600"
                                >
                                    Senha
                                </label>
                                {canResetPassword && (
                                    <Link
                                        href="/esqueci-senha"
                                        className="text-xs font-semibold text-violet-700 hover:text-violet-800 hover:underline"
                                    >
                                        Esqueci a senha
                                    </Link>
                                )}
                            </div>

                            <div className="relative">
                                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    value={data.password}
                                    onKeyUp={handleKeyState}
                                    onKeyDown={handleKeyState}
                                    onChange={(e) => {
                                        setData('password', e.target.value);
                                        if (errors.password) clearErrors('password');
                                    }}
                                    placeholder="••••••••"
                                    className={`w-full pl-10 pr-11 py-3 rounded-xl border text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50/50 focus:bg-white transition-all outline-none ${
                                        errors.password
                                            ? 'border-rose-400 focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10'
                                            : 'border-slate-200 hover:border-slate-300 focus:border-violet-600 focus:ring-4 focus:ring-violet-600/10'
                                    }`}
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    tabIndex={-1}
                                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                                >
                                    {showPassword ? (
                                        <EyeOff className="w-4 h-4" />
                                    ) : (
                                        <Eye className="w-4 h-4" />
                                    )}
                                </button>
                            </div>

                            {capsLockOn && (
                                <p className="text-amber-600 text-[11px] mt-1.5 font-semibold flex items-center gap-1">
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                    Caps Lock ativado
                                </p>
                            )}

                            {errors.password && (
                                <p className="flex items-center gap-1.5 text-rose-600 text-xs mt-1.5 font-medium">
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                    <span>{errors.password}</span>
                                </p>
                            )}
                        </div>

                        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none group">
                            <input
                                type="checkbox"
                                checked={data.remember}
                                onChange={(e) => setData('remember', e.target.checked)}
                                className="w-4 h-4 rounded border-slate-300 text-violet-700 focus:ring-violet-500/30 cursor-pointer"
                            />
                            <span className="text-xs sm:text-sm text-slate-600 group-hover:text-slate-800 font-medium transition-colors">
                                Manter conectado neste aparelho
                            </span>
                        </label>

                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full py-3.5 px-6 rounded-xl bg-violet-700 hover:bg-violet-800 active:scale-[0.99] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-violet-700/20 transition-all disabled:opacity-60 disabled:pointer-events-none cursor-pointer"
                        >
                            {processing ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Entrando...</span>
                                </>
                            ) : (
                                <>
                                    <span>Entrar</span>
                                    <ArrowRight className="w-4 h-4" />
                                </>
                            )}
                        </button>
                    </form>

                    <div className="mt-8 pt-6 border-t border-slate-100 text-center">
                        <p className="text-sm text-slate-500">
                            Não tem cadastro?{' '}
                            <Link
                                href="/cadastro"
                                className="text-violet-700 font-bold hover:text-violet-800 hover:underline"
                            >
                                Cadastrar loja
                            </Link>
                        </p>
                    </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>CoelhoPDV</span>
                    <span>© {new Date().getFullYear()}</span>
                </div>
            </div>

            {/* Coluna Direita: Resumo objetivo do sistema */}
                <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative bg-[#21123a] text-white p-12 xl:p-16 flex-col justify-between overflow-hidden">
                <div className="relative z-10 text-xs font-semibold text-slate-400">
                    PDV / Delivery / Estoque / Clientes / WhatsApp
                </div>

                <div className="relative z-10 max-w-lg my-auto space-y-6">
                    <h2 className="text-3xl xl:text-4xl font-extrabold tracking-tight leading-tight text-white">
                        Faturamento, pedidos e vendas por canal em uma só tela.
                    </h2>
                    <p className="text-slate-400 text-base leading-relaxed">
                        No dashboard inicial, veja o faturamento do dia, pedidos recebidos, deliveries ativos, vendas do PDV e o resumo dos últimos pedidos.
                    </p>

                    <ul className="space-y-3 pt-2 text-sm text-slate-300">
                        <li className="flex items-center gap-3 border-l-2 border-violet-400 pl-3">
                            <span>Gráfico de faturamento e divisão por canal de venda</span>
                        </li>
                        <li className="flex items-center gap-3 border-l-2 border-amber-400 pl-3">
                            <span>Formas de pagamento e produtos mais vendidos</span>
                        </li>
                        <li className="flex items-center gap-3 border-l-2 border-emerald-400 pl-3">
                            <span>Indicador de estoque baixo e tabela de pedidos recentes</span>
                        </li>
                    </ul>

                    <div className="mt-8 overflow-hidden rounded-2xl border border-white/15 bg-white p-2 shadow-2xl shadow-black/20">
                        <img
                            src="/images/fotos_sistema/tela_dashboard.png"
                            alt="Tela inicial do CoelhoPDV com faturamento, pedidos, canais de venda, pagamentos, produtos mais vendidos e pedidos recentes"
                            loading="lazy"
                            className="mx-auto h-auto max-h-56 w-full rounded-xl object-contain"
                        />
                    </div>
                </div>

                <div className="relative z-10 pt-6 border-t border-white/10 text-xs text-slate-500">
                    Acesso restrito a usuários autorizados da loja.
                </div>
            </div>
        </div>
    );
}