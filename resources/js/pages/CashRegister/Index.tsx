import React, { useState } from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import Modal from '../../components/Modal';
import {
    Wallet,
    LockOpen,
    Lock,
    ArrowUpCircle,
    ArrowDownCircle,
    Banknote,
    QrCode,
    CreditCard,
    History,
    CheckCircle2,
    AlertTriangle,
    Clock,
    X,
} from 'lucide-react';

interface CashMovement {
    id: number;
    type: 'opening' | 'sale' | 'supply' | 'withdrawal' | 'closing';
    payment_method: string | null;
    amount: string;
    description: string;
    created_at: string;
    user?: { name: string } | null;
    order?: { code: string } | null;
}

interface CashRegister {
    id: number;
    status: 'open' | 'closed';
    opening_balance: string;
    expected_balance: string | null;
    closing_balance: string | null;
    difference: string | null;
    opened_at: string;
    closed_at: string | null;
    notes: string | null;
    user?: { name: string } | null;
    movements?: CashMovement[];
}

interface Summary {
    opening_balance: number;
    cash_sales: number;
    pix_sales: number;
    credit_sales: number;
    debit_sales: number;
    total_sales: number;
    supplies: number;
    withdrawals: number;
    expected_cash_balance: number;
}

interface Props {
    activeRegister: CashRegister | null;
    summary: Summary | null;
    history: CashRegister[];
}

interface StoreHours {
    is_open_now: boolean;
    enforce_opening_hours: boolean;
    opening_hours: Record<string, any> | null;
}

const formatBRL = (val: number | string) =>
    Number(val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const formatDateTime = (iso: string | null) => {
    if (!iso) return '-';
    return new Date(iso).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

export default function CashRegisterIndex({ activeRegister, summary, history }: Props) {
    const { storeHours }: { storeHours?: StoreHours } = usePage<{
        storeHours?: StoreHours;
    }>().props;

    const enforceHours = Boolean(storeHours?.enforce_opening_hours);
    const isOpenNow = storeHours?.is_open_now ?? true;
    const storeClosed = enforceHours && !isOpenNow;

    const [openModal, setOpenModal] = useState(false);
    const [movementModal, setMovementModal] = useState<'supply' | 'withdrawal' | null>(null);
    const [closeModal, setCloseModal] = useState(false);
    const [closedHoursModal, setClosedHoursModal] = useState(false);

    const openForm = useForm({
        opening_balance: '100.00',
        notes: '',
    });

    const movementForm = useForm({
        type: 'supply' as 'supply' | 'withdrawal',
        amount: '',
        description: '',
    });

    const closeForm = useForm({
        closing_balance: summary ? String(summary.expected_cash_balance) : '0.00',
        notes: '',
    });

    const handleOpen = (e: React.FormEvent) => {
        e.preventDefault();
        if (storeClosed) {
            setClosedHoursModal(true);
            return;
        }
        openForm.post('/caixa/abrir', {
            onSuccess: () => {
                setOpenModal(false);
                openForm.reset();
            },
        });
    };

    const openMovementModal = (type: 'supply' | 'withdrawal') => {
        movementForm.setData({
            type,
            amount: '',
            description: type === 'supply' ? 'Reforço de troco' : 'Retirada de caixa',
        });
        setMovementModal(type);
    };

    const handleMovement = (e: React.FormEvent) => {
        e.preventDefault();
        movementForm.post('/caixa/movimento', {
            onSuccess: () => {
                setMovementModal(null);
                movementForm.reset();
            },
        });
    };

    const handleClose = (e: React.FormEvent) => {
        e.preventDefault();
        closeForm.post('/caixa/fechar', {
            onSuccess: () => {
                setCloseModal(false);
                closeForm.reset();
            },
        });
    };

    const movementBadge = (type: CashMovement['type']) => {
        switch (type) {
            case 'opening':
                return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">Abertura</span>;
            case 'sale':
                return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">Venda</span>;
            case 'supply':
                return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-100 text-teal-700">Suprimento</span>;
            case 'withdrawal':
                return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-700">Sangria</span>;
            case 'closing':
                return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-200 text-slate-700">Fechamento</span>;
        }
    };

    return (
        <AppLayout title="Fluxo de Caixa">
            <Head title="Fluxo de Caixa - CoelhoPDV" />

            <div className="flex min-h-0 flex-1 flex-col gap-6">
                <div className="flex justify-end">
                    {activeRegister ? (
                        <div className="flex flex-wrap items-center gap-2.5">
                            <button
                                onClick={() => openMovementModal('supply')}
                                className="action-confirm inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm shadow-sm cursor-pointer"
                            >
                                <ArrowUpCircle className="w-4 h-4" />
                                Suprimento
                            </button>
                            <button
                                onClick={() => openMovementModal('withdrawal')}
                                className="action-delete inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm shadow-sm cursor-pointer"
                            >
                                <ArrowDownCircle className="w-4 h-4" />
                                Sangria
                            </button>
                            <button
                                onClick={() => {
                                    closeForm.setData('closing_balance', summary ? String(summary.expected_cash_balance) : '0.00');
                                    setCloseModal(true);
                                }}
                                className="action-confirm inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm shadow-sm cursor-pointer"
                            >
                                <Lock className="w-4 h-4" />
                                Fechar Caixa
                            </button>
                        </div>
                    ) : (
                        <button
                            onClick={() => setOpenModal(true)}
                            className="action-confirm inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm shadow-md cursor-pointer"
                        >
                            <LockOpen className="w-4 h-4" />
                            Abrir Caixa
                        </button>
                    )}
                </div>

                {/* Status Banner */}
                {activeRegister && summary ? (
                    <>
                        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                                    <CheckCircle2 className="w-6 h-6" />
                                </div>
                                <div>
                                    <p className="font-bold text-emerald-900">Caixa Aberto</p>
                                    <p className="text-xs text-emerald-700">
                                        Operador: {activeRegister.user?.name || 'Sistema'} • Aberto em {formatDateTime(activeRegister.opened_at)}
                                    </p>
                                </div>
                            </div>
                            <div className="text-left sm:text-right">
                                <p className="text-xs font-semibold text-emerald-700 uppercase">Saldo Esperado em Dinheiro</p>
                                <p className="text-2xl font-extrabold text-emerald-900">
                                    {formatBRL(summary.expected_cash_balance)}
                                </p>
                            </div>
                        </div>

                        {/* Summary Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                                    <span>Fundo de Troco</span>
                                    <Wallet className="w-4 h-4 text-blue-600" />
                                </div>
                                <p className="text-2xl font-bold text-slate-900 mt-2">
                                    {formatBRL(summary.opening_balance)}
                                </p>
                            </div>

                            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                                    <span>Vendas em Dinheiro</span>
                                    <Banknote className="w-4 h-4 text-emerald-600" />
                                </div>
                                <p className="text-2xl font-bold text-emerald-700 mt-2">
                                    {formatBRL(summary.cash_sales)}
                                </p>
                            </div>

                            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                                    <span>PIX + Cartões</span>
                                    <div className="flex gap-1">
                                        <QrCode className="w-4 h-4 text-teal-600" />
                                        <CreditCard className="w-4 h-4 text-indigo-600" />
                                    </div>
                                </div>
                                <p className="text-2xl font-bold text-slate-900 mt-2">
                                    {formatBRL(summary.pix_sales + summary.credit_sales + summary.debit_sales)}
                                </p>
                                <p className="text-xs text-slate-400 mt-1">
                                    PIX: {formatBRL(summary.pix_sales)} • Créd: {formatBRL(summary.credit_sales)} • Déb: {formatBRL(summary.debit_sales)}
                                </p>
                            </div>

                            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                                    <span>Suprimentos / Sangrias</span>
                                    <ArrowUpCircle className="w-4 h-4 text-amber-600" />
                                </div>
                                <p className="text-lg font-bold text-emerald-600 mt-2">
                                    + {formatBRL(summary.supplies)}
                                </p>
                                <p className="text-sm font-bold text-rose-600">
                                    - {formatBRL(summary.withdrawals)}
                                </p>
                            </div>
                        </div>

                        {/* Movements Table */}
                        <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:min-h-0 lg:flex-1">
                            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                                <h2 className="font-bold text-slate-900">Movimentações do Caixa Atual</h2>
                                <span className="text-xs font-semibold text-slate-500">
                                    {activeRegister.movements?.length || 0} registros
                                </span>
                            </div>
                            <div className="overflow-x-auto lg:min-h-0 lg:flex-1 lg:overflow-auto">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                                        <tr>
                                            <th className="px-6 py-3">Horário</th>
                                            <th className="px-6 py-3">Tipo</th>
                                            <th className="px-6 py-3">Descrição</th>
                                            <th className="px-6 py-3">Pagamento</th>
                                            <th className="px-6 py-3 text-right">Valor</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {activeRegister.movements?.map((mov) => (
                                            <tr key={mov.id} className="hover:bg-slate-50/70">
                                                <td className="px-6 py-3.5 text-slate-500 whitespace-nowrap">
                                                    {formatDateTime(mov.created_at)}
                                                </td>
                                                <td className="px-6 py-3.5 whitespace-nowrap">
                                                    {movementBadge(mov.type)}
                                                </td>
                                                <td className="px-6 py-3.5 font-medium text-slate-800">
                                                    {mov.description}
                                                </td>
                                                <td className="px-6 py-3.5 uppercase text-xs font-semibold text-slate-500">
                                                    {mov.payment_method === 'mercadopago_point' ? 'Maquininha Mercado Pago' : mov.payment_method || '-'}
                                                </td>
                                                <td
                                                    className={`px-6 py-3.5 text-right font-bold whitespace-nowrap ${
                                                        mov.type === 'withdrawal' ? 'text-rose-600' : 'text-emerald-700'
                                                    }`}
                                                >
                                                    {mov.type === 'withdrawal' ? '- ' : '+ '}
                                                    {formatBRL(mov.amount)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </>
                ) : (
                    <>
                        {storeClosed && (
                            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-8 text-center">
                                <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
                                <h2 className="text-lg font-bold text-rose-950">Loja Fechada</h2>
                                <p className="text-sm text-rose-800 max-w-md mx-auto mt-1">
                                    Fora do horário de funcionamento configurado. O caixa só pode ser aberto dentro do horário de atendimento da loja.
                                </p>
                                <button
                                    onClick={() => setClosedHoursModal(true)}
                                    className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-rose-200 text-rose-700 font-bold text-sm hover:bg-rose-100 transition cursor-pointer"
                                >
                                    <Clock className="w-4 h-4" />
                                    Ver Horários
                                </button>
                            </div>
                        )}
                        {!storeClosed && (
                            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-8 text-center">
                                <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
                                <h2 className="text-lg font-bold text-amber-950">Nenhum caixa aberto</h2>
                                <p className="text-sm text-amber-800 max-w-md mx-auto mt-1">
                                    Abra o caixa informando o fundo de troco para registrar automaticamente as vendas do PDV, suprimentos e sangrias.
                                </p>
                                <button
                                    onClick={() => setOpenModal(true)}
                                    className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow transition cursor-pointer"
                                >
                                    <LockOpen className="w-4 h-4" />
                                    Abrir Caixa Agora
                                </button>
                            </div>
                        )}
                    </>
                )}

                {/* History */}
                <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:min-h-0 lg:flex-1">
                    <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
                        <History className="w-5 h-5 text-slate-500" />
                        <h2 className="font-bold text-slate-900">Histórico de Caixas Fechados</h2>
                    </div>
                    <div className="overflow-x-auto lg:min-h-0 lg:flex-1 lg:overflow-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                                <tr>
                                    <th className="px-6 py-3">Abertura</th>
                                    <th className="px-6 py-3">Fechamento</th>
                                    <th className="px-6 py-3">Operador</th>
                                    <th className="px-6 py-3 text-right">Esperado</th>
                                    <th className="px-6 py-3 text-right">Conferido</th>
                                    <th className="px-6 py-3 text-right">Diferença</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {history.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                                            Nenhum fechamento de caixa registrado ainda.
                                        </td>
                                    </tr>
                                ) : (
                                    history.map((reg) => {
                                        const diff = Number(reg.difference || 0);
                                        return (
                                            <tr key={reg.id} className="hover:bg-slate-50/70">
                                                <td className="px-6 py-3.5 text-slate-600">{formatDateTime(reg.opened_at)}</td>
                                                <td className="px-6 py-3.5 text-slate-600">{formatDateTime(reg.closed_at)}</td>
                                                <td className="px-6 py-3.5 font-medium text-slate-800">{reg.user?.name || '-'}</td>
                                                <td className="px-6 py-3.5 text-right text-slate-700">{formatBRL(reg.expected_balance || 0)}</td>
                                                <td className="px-6 py-3.5 text-right font-semibold text-slate-900">{formatBRL(reg.closing_balance || 0)}</td>
                                                <td
                                                    className={`px-6 py-3.5 text-right font-bold ${
                                                        diff === 0 ? 'text-emerald-600' : diff > 0 ? 'text-blue-600' : 'text-rose-600'
                                                    }`}
                                                >
                                                    {diff > 0 ? '+' : ''}
                                                    {formatBRL(diff)}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Modal Abrir Caixa */}
            <Modal open={openModal} onClose={() => setOpenModal(false)} title="Abrir Caixa">
                <form onSubmit={handleOpen} className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold text-white mb-1">
                            Fundo de Troco Inicial (R$)
                        </label>
                        <input
                            type="number"
                            step="0.01"
                            min="0"
                            required
                            value={openForm.data.opening_balance}
                            onChange={(e) => openForm.setData('opening_balance', e.target.value)}
                            className="w-full rounded-xl border border-white/15 bg-slate-800 px-3.5 py-2.5 text-white placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-white mb-1">
                            Observações (opcional)
                        </label>
                        <textarea
                            rows={2}
                            value={openForm.data.notes}
                            onChange={(e) => openForm.setData('notes', e.target.value)}
                            className="w-full rounded-xl border border-white/15 bg-slate-800 px-3.5 py-2.5 text-white placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => setOpenModal(false)}
                                className="action-cancel px-4 py-2 rounded-xl text-sm cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={openForm.processing}
                                className="action-confirm px-5 py-2 rounded-xl text-sm cursor-pointer"
                        >
                            <CheckCircle2 className="h-4 w-4" />
                            Confirmar Abertura
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Modal Suprimento / Sangria */}
            <Modal
                open={movementModal !== null}
                onClose={() => setMovementModal(null)}
                title={movementModal === 'supply' ? 'Registrar Suprimento' : 'Registrar Sangria'}
            >
                <form onSubmit={handleMovement} className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold text-white mb-1">Valor (R$)</label>
                        <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            required
                            value={movementForm.data.amount}
                            onChange={(e) => movementForm.setData('amount', e.target.value)}
                            className="w-full rounded-xl border border-white/15 bg-slate-800 px-3.5 py-2.5 text-white placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-white mb-1">Descrição / Motivo</label>
                        <input
                            type="text"
                            required
                            value={movementForm.data.description}
                            onChange={(e) => movementForm.setData('description', e.target.value)}
                            className="w-full rounded-xl border border-white/15 bg-slate-800 px-3.5 py-2.5 text-white placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => setMovementModal(null)}
                            className="action-cancel px-4 py-2 rounded-xl text-sm cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={movementForm.processing}
                                className="action-confirm px-5 py-2 rounded-xl text-sm cursor-pointer"
                        >
                            <CheckCircle2 className="h-4 w-4" />
                            Confirmar
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Modal Fechar Caixa */}
            <Modal open={closeModal} onClose={() => setCloseModal(false)} title="Fechar Caixa">
                <form onSubmit={handleClose} className="space-y-4">
                    {summary && (
                        <div className="bg-slate-800 rounded-xl p-4 border border-white/15 text-sm space-y-1">
                            <div className="flex justify-between">
                                <span className="text-slate-300">Saldo esperado em dinheiro:</span>
                                <span className="font-bold text-white">{formatBRL(summary.expected_cash_balance)}</span>
                            </div>
                        </div>
                    )}
                    <div>
                        <label className="block text-sm font-semibold text-white mb-1">
                            Valor Contado na Gaveta (R$)
                        </label>
                        <input
                            type="number"
                            step="0.01"
                            min="0"
                            required
                            value={closeForm.data.closing_balance}
                            onChange={(e) => closeForm.setData('closing_balance', e.target.value)}
                            className="w-full rounded-xl border border-white/15 bg-slate-800 px-3.5 py-2.5 text-white placeholder-slate-400 focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-white mb-1">
                            Observações de fechamento
                        </label>
                        <textarea
                            rows={2}
                            value={closeForm.data.notes}
                            onChange={(e) => closeForm.setData('notes', e.target.value)}
                            className="w-full rounded-xl border border-white/15 bg-slate-800 px-3.5 py-2.5 text-white placeholder-slate-400 focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => setCloseModal(false)}
                            className="action-cancel px-4 py-2 rounded-xl text-sm cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={closeForm.processing}
                                className="action-confirm px-5 py-2 rounded-xl text-sm cursor-pointer"
                        >
                            <CheckCircle2 className="h-4 w-4" />
                            Confirmar Fechamento
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Modal: Loja fechada fora do horário */ }
            <Modal
                open={closedHoursModal}
                onClose={() => setClosedHoursModal(false)}
                title="Loja Fora do Horário de Funcionamento"
                maxWidth="md"
            >
                <div className="space-y-3 text-sm">
                    <p className="text-slate-700">
                        O caixa não pode ser aberto porque a loja está fora do horário de funcionamento configurado.
                    </p>
                    <p className="text-xs text-slate-500">
                        Ajuste os horários em <strong>Minha Loja</strong> ou aguarde o horário de atendimento abrir.
                    </p>
                </div>
                <div className="flex justify-end pt-3">
                    <button
                        type="button"
                        onClick={() => setClosedHoursModal(false)}
                        className="px-4 py-1.5 rounded-xl text-sm bg-slate-100 hover:bg-slate-200 cursor-pointer"
                    >
                        Entendi
                    </button>
                </div>
            </Modal>
        </AppLayout>
    );
}
