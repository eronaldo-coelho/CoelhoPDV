import React, { useState, useEffect } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import {
    Store,
    Upload,
    User,
    ArrowRight,
    ArrowLeft,
    Eye,
    EyeOff,
    AlertCircle,
    Loader2,
    X,
    ShoppingCart,
    LayoutDashboard,
    Truck,
    Package,
    MapPin,
} from 'lucide-react';
import CoelhoPDVLogo from '../../components/CoelhoPDVLogo';
import { maskDocument, maskPhone } from '../../lib/masks';

export default function RegisterStore() {
    const [logoPreview, setLogoPreview] = useState<string | null>(null);
    const [showPassword, setShowPassword] = useState(false);
    const [isDragging, setIsDragging] = useState(false);

    const { data, setData, post, processing, errors, clearErrors } = useForm({
        document_type: 'cnpj' as 'cpf' | 'cnpj',
        document_number: '',
        legal_name: '',
        trade_name: '',
        phone: '',
        address: '',
        logo: null as File | null,
        name: '',
        login: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    // Libera ObjectURL anterior ao trocar ou desmontar
    useEffect(() => {
        return () => {
            if (logoPreview) URL.revokeObjectURL(logoPreview);
        };
    }, [logoPreview]);

    const processLogoFile = (file: File | null) => {
        if (logoPreview) URL.revokeObjectURL(logoPreview);
        setData('logo', file);
        if (file) {
            setLogoPreview(URL.createObjectURL(file));
        } else {
            setLogoPreview(null);
        }
    };

    const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] || null;
        processLogoFile(file);
    };

    const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file && file.type.startsWith('image/')) {
            processLogoFile(file);
        }
    };

    const handleDocumentTypeChange = (type: 'cpf' | 'cnpj') => {
        setData((prev) => ({
            ...prev,
            document_type: type,
            document_number: maskDocument(prev.document_number, type),
        }));
        if (errors.document_number) clearErrors('document_number');
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/cadastro', { forceFormData: true });
    };

    const storeDisplayName = data.trade_name.trim() || data.legal_name.trim() || 'Sua Loja';

    return (
        <div className="auth-register min-h-screen bg-violet-50 antialiased selection:bg-violet-600/15 selection:text-violet-900">
            <Head title="Cadastrar Loja - CoelhoPDV" />

            {/* Barra Superior Simples */}
            <header className="bg-white border-b border-slate-200/80 sticky top-0 z-30">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
                    <Link href="/" className="inline-flex items-center gap-3 group">
                        <CoelhoPDVLogo iconClassName="w-9 h-9 rounded-xl shadow-xs group-hover:scale-105 transition-transform" />
                        <span className="font-extrabold text-lg tracking-tight text-slate-900">
                            CoelhoPDV
                        </span>
                    </Link>

                    <Link
                        href="/login"
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 px-3.5 py-2 rounded-xl transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Já tenho conta</span>
                    </Link>
                </div>
            </header>

            <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 lg:py-10">
                <div className="mb-8">
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                        Configurar nova loja
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Preencha os dados do estabelecimento e crie seu acesso administrativo.
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    {/* Coluna Esquerda: Formulário Estruturado */}
                    <form onSubmit={submit} className="lg:col-span-7 space-y-6" noValidate>
                        {/* Bloco 1: Identificação da Loja */}
                        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-5">
                            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                                <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                                    <Store className="w-4 h-4" />
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-slate-900">
                                        1. Dados do Estabelecimento
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Informações básicas da operação
                                    </p>
                                </div>
                            </div>

                            {/* Seletor Segmented Control CPF / CNPJ */}
                            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100">
                                <button
                                    type="button"
                                    onClick={() => handleDocumentTypeChange('cnpj')}
                                    className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                                        data.document_type === 'cnpj'
                                            ? 'bg-white text-slate-900 shadow-xs'
                                            : 'text-slate-500 hover:text-slate-800'
                                    }`}
                                >
                                    Pessoa Jurídica (CNPJ)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDocumentTypeChange('cpf')}
                                    className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                                        data.document_type === 'cpf'
                                            ? 'bg-white text-slate-900 shadow-xs'
                                            : 'text-slate-500 hover:text-slate-800'
                                    }`}
                                >
                                    Pessoa Física (CPF)
                                </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                        {data.document_type === 'cnpj' ? 'CNPJ *' : 'CPF *'}
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        value={data.document_number}
                                        onChange={(e) => {
                                            setData(
                                                'document_number',
                                                maskDocument(e.target.value, data.document_type)
                                            );
                                            if (errors.document_number) clearErrors('document_number');
                                        }}
                                        placeholder={
                                            data.document_type === 'cnpj'
                                                ? '00.000.000/0001-00'
                                                : '000.000.000-00'
                                        }
                                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-slate-900 bg-slate-50/50 focus:bg-white outline-none transition-all font-mono ${
                                            errors.document_number
                                                ? 'border-rose-400 focus:ring-4 focus:ring-rose-500/10'
                                                : 'border-slate-200 focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10'
                                        }`}
                                        required
                                    />
                                    {errors.document_number && (
                                        <p className="flex items-center gap-1 text-rose-600 text-xs mt-1 font-medium">
                                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                            <span>{errors.document_number}</span>
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                        {data.document_type === 'cnpj' ? 'Razão Social *' : 'Nome Completo *'}
                                    </label>
                                    <input
                                        type="text"
                                        value={data.legal_name}
                                        onChange={(e) => {
                                            setData('legal_name', e.target.value);
                                            if (errors.legal_name) clearErrors('legal_name');
                                        }}
                                        placeholder={
                                            data.document_type === 'cnpj'
                                                ? 'Ex: Coelho Comércio Ltda'
                                                : 'Ex: João da Silva'
                                        }
                                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-slate-900 bg-slate-50/50 focus:bg-white outline-none transition-all ${
                                            errors.legal_name
                                                ? 'border-rose-400 focus:ring-4 focus:ring-rose-500/10'
                                                : 'border-slate-200 focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10'
                                        }`}
                                        required
                                    />
                                    {errors.legal_name && (
                                        <p className="flex items-center gap-1 text-rose-600 text-xs mt-1 font-medium">
                                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                            <span>{errors.legal_name}</span>
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                        {data.document_type === 'cnpj'
                                            ? 'Nome Fantasia'
                                            : 'Nome da Loja (opcional)'}
                                    </label>
                                    <input
                                        type="text"
                                        value={data.trade_name}
                                        onChange={(e) => setData('trade_name', e.target.value)}
                                        placeholder="Ex: Burger & Cia"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/50 focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 outline-none transition-all"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                        Telefone / WhatsApp
                                    </label>
                                    <input
                                        type="tel"
                                        value={data.phone}
                                        onChange={(e) => setData('phone', maskPhone(e.target.value))}
                                        placeholder="(87) 99999-9999"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/50 focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 outline-none transition-all"
                                    />
                                </div>

                                <div className="sm:col-span-2">
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                        Endereço da Loja (opcional)
                                    </label>
                                    <div className="relative">
                                        <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <input
                                            type="text"
                                            value={data.address}
                                            onChange={(e) => setData('address', e.target.value)}
                                            placeholder="Rua, número, bairro e cidade"
                                            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/50 focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 outline-none transition-all"
                                        />
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* Bloco 2: Identidade Visual */}
                        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-5">
                            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                                <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                                    <Store className="w-4 h-4" />
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-slate-900">
                                        2. Logo da Loja
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Envie a imagem que identifica seu estabelecimento.
                                    </p>
                                </div>
                            </div>

                            {/* Upload / Dropzone da Logo */}
                            <div>
                                <span className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                                    Logotipo
                                </span>
                                <div className="flex items-center gap-4">
                                    <label
                                        onDragOver={(e) => {
                                            e.preventDefault();
                                            setIsDragging(true);
                                        }}
                                        onDragLeave={() => setIsDragging(false)}
                                        onDrop={handleDrop}
                                        className={`flex-1 flex items-center justify-center gap-3 px-4 py-4 rounded-xl border-2 border-dashed transition-colors cursor-pointer ${
                                            isDragging
                                                ? 'border-orange-500 bg-orange-50/60'
                                                : 'border-slate-200 hover:border-slate-300 bg-slate-50/60'
                                        }`}
                                    >
                                        <Upload className="w-4 h-4 text-slate-500 shrink-0" />
                                        <div className="text-xs text-slate-600">
                                            <span className="font-bold text-slate-800">
                                                Clique para enviar
                                            </span>{' '}
                                            ou arraste a imagem (PNG, JPG, WebP)
                                        </div>
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={handleLogoChange}
                                            className="hidden"
                                        />
                                    </label>

                                    {logoPreview && (
                                        <div className="relative shrink-0">
                                            <img
                                                src={logoPreview}
                                                alt="Preview da logo"
                                                className="w-14 h-14 rounded-xl object-cover border border-slate-200 bg-white"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => processLogoFile(null)}
                                                title="Remover imagem"
                                                className="absolute -top-2 -right-2 w-5 h-5 rounded-md bg-slate-900 text-white flex items-center justify-center hover:bg-rose-600 transition-colors cursor-pointer"
                                            >
                                                <X className="w-3 h-3" />
                                            </button>
                                        </div>
                                    )}
                                </div>
                                {errors.logo && (
                                    <p className="text-rose-600 text-xs mt-1 font-medium">{errors.logo}</p>
                                )}
                            </div>

                        </section>

                        {/* Bloco 3: Usuário Administrador */}
                        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-5">
                            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                                <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                                    <User className="w-4 h-4" />
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-slate-900">
                                        3. Usuário Administrador
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Credenciais principais para acessar o sistema
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                        Seu Nome *
                                    </label>
                                    <input
                                        type="text"
                                        autoComplete="name"
                                        value={data.name}
                                        onChange={(e) => {
                                            setData('name', e.target.value);
                                            if (errors.name) clearErrors('name');
                                        }}
                                        placeholder="Nome do responsável"
                                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-slate-900 bg-slate-50/50 focus:bg-white outline-none transition-all ${
                                            errors.name
                                                ? 'border-rose-400 focus:ring-4 focus:ring-rose-500/10'
                                                : 'border-slate-200 focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10'
                                        }`}
                                        required
                                    />
                                    {errors.name && (
                                        <p className="flex items-center gap-1 text-rose-600 text-xs mt-1 font-medium">
                                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                            <span>{errors.name}</span>
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                        Usuário de Acesso *
                                    </label>
                                    <input
                                        type="text"
                                        autoComplete="username"
                                        value={data.login}
                                        onChange={(e) => {
                                            setData('login', e.target.value);
                                            if (errors.login) clearErrors('login');
                                        }}
                                        placeholder="Ex: joao.silva"
                                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-slate-900 bg-slate-50/50 focus:bg-white outline-none transition-all ${
                                            errors.login
                                                ? 'border-rose-400 focus:ring-4 focus:ring-rose-500/10'
                                                : 'border-slate-200 focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10'
                                        }`}
                                        required
                                    />
                                    {errors.login && (
                                        <p className="flex items-center gap-1 text-rose-600 text-xs mt-1 font-medium">
                                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                            <span>{errors.login}</span>
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                        E-mail (para recuperação) *
                                    </label>
                                    <input
                                        type="email"
                                        autoComplete="email"
                                        value={data.email}
                                        onChange={(e) => {
                                            setData('email', e.target.value);
                                            if (errors.email) clearErrors('email');
                                        }}
                                        placeholder="seu@email.com"
                                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-slate-900 bg-slate-50/50 focus:bg-white outline-none transition-all ${
                                            errors.email
                                                ? 'border-rose-400 focus:ring-4 focus:ring-rose-500/10'
                                                : 'border-slate-200 focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10'
                                        }`}
                                        required
                                    />
                                    {errors.email && (
                                        <p className="flex items-center gap-1 text-rose-600 text-xs mt-1 font-medium">
                                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                            <span>{errors.email}</span>
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                        Senha * (mín. 6 caracteres)
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            autoComplete="new-password"
                                            value={data.password}
                                            onChange={(e) => {
                                                setData('password', e.target.value);
                                                if (errors.password) clearErrors('password');
                                            }}
                                            placeholder="••••••••"
                                            className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl border text-sm text-slate-900 bg-slate-50/50 focus:bg-white outline-none transition-all ${
                                                errors.password
                                                    ? 'border-rose-400 focus:ring-4 focus:ring-rose-500/10'
                                                    : 'border-slate-200 focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10'
                                            }`}
                                            required
                                        />
                                        <button
                                            type="button"
                                            tabIndex={-1}
                                            onClick={() => setShowPassword((prev) => !prev)}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                                        >
                                            {showPassword ? (
                                                <EyeOff className="w-4 h-4" />
                                            ) : (
                                                <Eye className="w-4 h-4" />
                                            )}
                                        </button>
                                    </div>
                                    {errors.password && (
                                        <p className="flex items-center gap-1 text-rose-600 text-xs mt-1 font-medium">
                                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                            <span>{errors.password}</span>
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                        Confirmar Senha *
                                    </label>
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        autoComplete="new-password"
                                        value={data.password_confirmation}
                                        onChange={(e) => setData('password_confirmation', e.target.value)}
                                        placeholder="••••••••"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/50 focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 outline-none transition-all"
                                        required
                                    />
                                </div>
                            </div>
                        </section>

                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full py-3.5 px-6 rounded-xl bg-violet-700 hover:bg-violet-800 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-violet-700/20 active:scale-[0.99] transition-all disabled:opacity-60 disabled:pointer-events-none cursor-pointer"
                        >
                            {processing ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    <span>Criando loja...</span>
                                </>
                            ) : (
                                <>
                                    <span>Concluir Cadastro e Acessar Painel</span>
                                    <ArrowRight className="w-5 h-5" />
                                </>
                            )}
                        </button>
                    </form>

                    {/* Coluna Direita: Pré-visualização ao vivo do AppLayout */}
                    <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Prévia do seu painel
                            </span>
                            <span className="text-[11px] text-slate-400">Atualiza em tempo real</span>
                        </div>

                        {/* Miniatura funcional do Layout */}
                        <div
                            style={{ backgroundColor: 'var(--app-background)' }}
                            className="rounded-2xl border border-violet-200 shadow-md overflow-hidden flex h-80 transition-colors"
                        >
                            {/* Mini Sidebar */}
                            <div
                                style={{ backgroundColor: 'var(--brand-sidebar)' }}
                                className="w-40 p-3 flex flex-col justify-between text-white shrink-0 transition-colors"
                            >
                                <div className="space-y-4">
                                    <div className="flex items-center gap-2 pb-2.5 border-b border-white/10">
                                        {logoPreview ? (
                                            <img
                                                src={logoPreview}
                                                alt="Logo"
                                                className="w-8 h-8 rounded-lg object-cover bg-white shrink-0"
                                            />
                                        ) : (
                                            <CoelhoPDVLogo iconClassName="w-8 h-8 rounded-lg shrink-0" />
                                        )}
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold truncate leading-tight">
                                                {storeDisplayName}
                                            </p>
                                            <p className="text-[9px] text-white/60 font-mono truncate">
                                                {data.document_number ||
                                                    (data.document_type === 'cnpj'
                                                        ? '00.000.000/0001-00'
                                                        : '000.000.000-00')}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="space-y-1">
                                        <div
                                            style={{ backgroundColor: 'var(--brand-primary)' }}
                                            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-white"
                                        >
                                            <LayoutDashboard className="w-3.5 h-3.5" />
                                            <span>Início</span>
                                        </div>
                                        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] text-white/70">
                                            <ShoppingCart className="w-3.5 h-3.5" />
                                            <span>PDV & Caixa</span>
                                        </div>
                                        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] text-white/70">
                                            <Truck className="w-3.5 h-3.5" />
                                            <span>Delivery</span>
                                        </div>
                                        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] text-white/70">
                                            <Package className="w-3.5 h-3.5" />
                                            <span>Produtos</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="pt-2 border-t border-white/10 text-[10px] text-white/50 truncate">
                                    {data.name || 'Administrador'}
                                </div>
                            </div>

                            {/* Mini Área Principal */}
                            <div className="flex-1 flex flex-col min-w-0">
                                <div className="h-11 bg-white/90 border-b border-slate-200/80 px-3 flex items-center justify-between">
                                    <span className="text-xs font-bold text-slate-800 truncate">
                                        {storeDisplayName}
                                    </span>
                                    <span
                                        style={{ backgroundColor: 'var(--brand-primary)' }}
                                        className="px-2 py-1 rounded-md text-[10px] font-bold text-white shrink-0"
                                    >
                                        Abrir PDV
                                    </span>
                                </div>

                                <div className="p-3 space-y-2.5 flex-1">
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                                            <p className="text-[9px] font-bold uppercase text-slate-400">
                                                Vendas Hoje
                                            </p>
                                            <p className="text-sm font-extrabold text-slate-800 mt-0.5">
                                                R$ 0,00
                                            </p>
                                        </div>
                                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                                            <p className="text-[9px] font-bold uppercase text-slate-400">
                                                Delivery
                                            </p>
                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                <span className="text-sm font-extrabold text-slate-800">
                                                    0
                                                </span>
                                                <span
                                                    style={{ backgroundColor: 'var(--brand-accent)' }}
                                                    className="px-1.5 py-0.2 rounded text-[9px] font-bold text-white"
                                                >
                                                    Ativo
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-white p-2.5 rounded-xl border border-slate-200/80 space-y-1.5">
                                        <div className="h-2 w-24 bg-slate-200 rounded-md" />
                                        <div className="h-2 w-full bg-slate-100 rounded" />
                                        <div className="h-2 w-4/5 bg-slate-100 rounded" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 text-xs text-slate-600 space-y-1.5">
                            <p className="font-bold text-slate-800">O que já fica liberado após o cadastro:</p>
                            <p>• Frente de caixa (PDV) e controle de abertura/fechamento</p>
                            <p>• Cadastro de produtos, categorias e adicionais</p>
                            <p>• Gestão de pedidos delivery e base de clientes</p>
                        </div>
                    </aside>
                </div>
            </main>
        </div>
    );
}