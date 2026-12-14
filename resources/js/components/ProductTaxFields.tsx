export interface ProductTaxData {
    ncm: string;
    cfop: string;
    origem: string;
    cst_icms: string;
    csosn_icms: string;
    aliquota_icms: string;
    cst_pis: string;
    aliquota_pis: string;
    cst_cofins: string;
    aliquota_cofins: string;
    aliquota_iss: string;
}

interface ProductTaxFieldsProps {
    value: ProductTaxData;
    onChange: (field: keyof ProductTaxData, value: string) => void;
    errors: Record<string, string>;
}

const INPUT_CLASS = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20';
const TAX_CODES = [
    '01', '02', '03', '04', '05', '06', '07', '08', '09', '49',
    '50', '51', '52', '53', '54', '55', '56', '60', '61', '62',
    '63', '64', '65', '66', '67', '70', '71', '72', '73', '74',
    '75', '98', '99',
];

export default function ProductTaxFields({ value, onChange, errors }: ProductTaxFieldsProps) {
    const showError = (field: keyof ProductTaxData) => {
        const message = errors[`tax.${field}`];
        return message ? <p className="mt-1 text-xs text-red-600">{message}</p> : null;
    };

    const textField = (
        field: 'ncm' | 'cfop',
        label: string,
        digits: number,
        placeholder: string,
    ) => (
        <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</label>
            <input
                inputMode="numeric"
                maxLength={digits}
                value={value[field]}
                onChange={(event) => onChange(field, event.target.value.replace(/\D/g, '').slice(0, digits))}
                placeholder={placeholder}
                className={INPUT_CLASS}
            />
            {showError(field)}
        </div>
    );

    const rateField = (
        field: 'aliquota_icms' | 'aliquota_pis' | 'aliquota_cofins' | 'aliquota_iss',
        label: string,
    ) => (
        <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</label>
            <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={value[field]}
                onChange={(event) => onChange(field, event.target.value)}
                placeholder="0,00"
                className={INPUT_CLASS}
            />
            {showError(field)}
        </div>
    );

    return (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">Tributação do produto</h2>
                <p className="mt-1 text-xs text-slate-500">
                    Informe os códigos e alíquotas conforme o enquadramento fiscal deste produto. Confirme os valores com sua contabilidade.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {textField('ncm', 'NCM', 8, '00000000')}
                {textField('cfop', 'CFOP', 4, '5102')}

                <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">Origem da mercadoria</label>
                    <select
                        value={value.origem}
                        onChange={(event) => onChange('origem', event.target.value)}
                        className={INPUT_CLASS}
                    >
                        <option value="0">0 — Nacional</option>
                        <option value="1">1 — Importação direta</option>
                        <option value="2">2 — Importada, adquirida no mercado interno</option>
                        <option value="3">3 — Nacional com conteúdo de importação acima de 40%</option>
                        <option value="4">4 — Nacional conforme processo produtivo básico</option>
                        <option value="5">5 — Nacional com conteúdo de importação até 40%</option>
                        <option value="6">6 — Importação direta sem similar nacional</option>
                        <option value="7">7 — Importada sem similar nacional, adquirida no mercado interno</option>
                        <option value="8">8 — Nacional com conteúdo de importação acima de 70%</option>
                    </select>
                    {showError('origem')}
                </div>

                <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">CST ICMS (Regime Normal)</label>
                    <select value={value.cst_icms} onChange={(event) => onChange('cst_icms', event.target.value)} className={INPUT_CLASS}>
                        <option value="">Selecione</option>
                        {['00', '10', '20', '30', '40', '41', '50', '51', '60', '70', '90'].map((code) => (
                            <option key={code} value={code}>{code}</option>
                        ))}
                    </select>
                    {showError('cst_icms')}
                </div>

                <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">CSOSN (Simples Nacional)</label>
                    <select value={value.csosn_icms} onChange={(event) => onChange('csosn_icms', event.target.value)} className={INPUT_CLASS}>
                        <option value="">Selecione</option>
                        {['101', '102', '103', '201', '202', '203', '300', '400', '500', '900'].map((code) => (
                            <option key={code} value={code}>{code}</option>
                        ))}
                    </select>
                    {showError('csosn_icms')}
                </div>

                {rateField('aliquota_icms', 'Alíquota ICMS (%)')}

                <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">CST PIS</label>
                    <select value={value.cst_pis} onChange={(event) => onChange('cst_pis', event.target.value)} className={INPUT_CLASS}>
                        <option value="">Selecione</option>
                        {TAX_CODES.map((code) => <option key={code} value={code}>{code}</option>)}
                    </select>
                    {showError('cst_pis')}
                </div>
                {rateField('aliquota_pis', 'Alíquota PIS (%)')}

                <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">CST COFINS</label>
                    <select value={value.cst_cofins} onChange={(event) => onChange('cst_cofins', event.target.value)} className={INPUT_CLASS}>
                        <option value="">Selecione</option>
                        {TAX_CODES.map((code) => <option key={code} value={code}>{code}</option>)}
                    </select>
                    {showError('cst_cofins')}
                </div>
                {rateField('aliquota_cofins', 'Alíquota COFINS (%)')}
                {rateField('aliquota_iss', 'Alíquota ISS (%)')}
            </div>
        </section>
    );
}