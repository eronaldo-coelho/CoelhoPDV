import qz from '@/vendor/qz-tray';

export type ThermalPaperWidth = '80mm' | '58mm';

export interface ThermalReceiptItem {
    name: string;
    quantity: number;
    unitPrice?: number;
    totalPrice?: number;
    complements?: string[];
    notes?: string | null;
}

export interface ThermalReceiptData {
    kind: 'kitchen_ticket' | 'order_kitchen' | 'order_customer';
    storeName?: string;
    title: string;
    subtitle?: string;
    code: string;
    tableName?: string | null;
    sessionId?: number | null;
    sequence?: number | null;
    partySize?: number | null;
    waiterName?: string | null;
    customerName?: string | null;
    customerPhone?: string | null;
    deliveryAddress?: string | null;
    createdAt?: string | null;
    notes?: string | null;
    items: ThermalReceiptItem[];
    subtotal?: number;
    discount?: number;
    deliveryFee?: number;
    tip?: number;
    total?: number;
    paymentMethod?: string | null;
    paidAmount?: number;
    changeAmount?: number;
}

const PAPER_WIDTH_KEY = 'coelhopdv:thermal_paper_width';
const KITCHEN_AUTO_PRINT_KEY_PREFIX = 'coelhopdv:auto_printed_kitchen_ticket:';
const KITCHEN_AUTO_PRINT_TTL_MS = 24 * 60 * 60 * 1000;
let kitchenAudioContext: AudioContext | null = null;

function getKitchenAudioContext(): AudioContext | null {
    try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        kitchenAudioContext ??= new AudioCtx();
        return kitchenAudioContext;
    } catch {
        return null;
    }
}

export async function unlockKitchenAudio(): Promise<void> {
    const context = getKitchenAudioContext();
    if (context?.state === 'suspended') {
        await context.resume();
    }
}

export function getThermalPaperWidth(): ThermalPaperWidth {
    try {
        const val = localStorage.getItem(PAPER_WIDTH_KEY);
        return val === '58mm' ? '58mm' : '80mm';
    } catch {
        return '80mm';
    }
}

export function setThermalPaperWidth(width: ThermalPaperWidth): void {
    try {
        localStorage.setItem(PAPER_WIDTH_KEY, width);
    } catch {
        // ignore storage errors
    }
}

export async function playKitchenBell(): Promise<void> {
    try {
        const ctx = getKitchenAudioContext();
        if (!ctx) return;
        if (ctx.state === 'suspended') {
            await ctx.resume();
        }
        const now = ctx.currentTime;

        const playTone = (freq: number, start: number, duration: number) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + start);
            gain.gain.setValueAtTime(0.001, now + start);
            gain.gain.exponentialRampToValueAtTime(0.18, now + start + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + start);
            osc.stop(now + start + duration);
        };

        playTone(880, 0, 0.18);
        playTone(1174.66, 0.16, 0.28);
    } catch (error) {
        console.warn('Não foi possível reproduzir o alerta sonoro da cozinha.', error);
    }
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatBRL(value: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
}

export async function printThermalReceiptInBrowser(
    data: ThermalReceiptData,
    width: ThermalPaperWidth = getThermalPaperWidth(),
    role: ThermalPrinterRole = data.kind.includes('kitchen') ? 'kitchen' : 'pdv',
): Promise<void> {
    const printer = getConfiguredPrinter(role);
    if (!printer) {
        throw new Error(`Nenhuma impressora foi configurada para ${role === 'kitchen' ? 'cozinha' : role === 'delivery' ? 'delivery' : 'PDV'}.`);
    }

    await printThermalReceiptDirect(data, width, role);
}

export async function printKitchenTicketAutomatically(
    ticketId: number,
    data: ThermalReceiptData,
): Promise<boolean> {
    const storageKey = `${KITCHEN_AUTO_PRINT_KEY_PREFIX}${ticketId}`;

    try {
        const lastPrintedAt = Number(localStorage.getItem(storageKey));
        if (Number.isFinite(lastPrintedAt) && Date.now() - lastPrintedAt < KITCHEN_AUTO_PRINT_TTL_MS) {
            return false;
        }
        localStorage.setItem(storageKey, String(Date.now()));
    } catch {
        // Continue printing when local storage is unavailable.
    }

    try {
        await printThermalReceiptInBrowser(data, getThermalPaperWidth(), 'kitchen');
        return true;
    } catch (error) {
        try {
            localStorage.removeItem(storageKey);
        } catch {
            // Ignore storage errors while allowing a later print retry.
        }
        throw error;
    }
}

/* Legacy browser rendering disabled for production thermal printing.
export function renderBrowserThermalReceiptLegacy() {
*/

export type ThermalPrinterRole = 'pdv' | 'delivery' | 'kitchen';

const QZ_PRINTER_KEYS: Record<ThermalPrinterRole, string> = {
    pdv: 'coelhopdv:printer_pdv',
    delivery: 'coelhopdv:printer_delivery',
    kitchen: 'coelhopdv:printer_kitchen',
};

function getConfiguredPrinter(role: ThermalPrinterRole): string {
    try {
        return localStorage.getItem(QZ_PRINTER_KEYS[role])?.trim() ?? '';
    } catch {
        return '';
    }
}

let qzSecurityConfigured = false;
let qzConnectionPromise: Promise<void> | null = null;

async function configureQzSecurity(): Promise<void> {
    if (qzSecurityConfigured) return;

    qz.security.setCertificatePromise((resolve, reject) => {
        fetch('/api/qz/certificate', { credentials: 'same-origin', cache: 'no-store' })
            .then((response) => response.ok ? response.text() : Promise.reject(new Error('Certificado indisponível')))
            .then((certificate) => {
                const normalized = certificate.trim();
                normalized.includes('BEGIN CERTIFICATE')
                    ? resolve(normalized)
                    : reject(new Error('Certificado inválido'));
            })
            .catch(reject);
    }, { rejectOnFailure: true });

    qz.security.setSignatureAlgorithm('SHA512');
    qz.security.setSignaturePromise((request) => (resolve, reject) => {
        const csrfToken = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content;
        fetch('/api/qz/sign', {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'text/plain',
                ...(csrfToken ? { 'X-CSRF-TOKEN': csrfToken } : {}),
            },
            body: JSON.stringify({ request }),
        })
            .then((response) => response.ok ? response.text() : Promise.reject(new Error('Falha ao assinar')))
            .then((signature) => resolve(signature.trim()))
            .catch(reject);
    });

    qzSecurityConfigured = true;
}

async function connectQz(): Promise<void> {
    if (qz.websocket.isActive()) return;
    if (!qzConnectionPromise) {
        qzConnectionPromise = (async () => {
            try {
                await waitWithTimeout(
                    qz.websocket.connect({ host: 'localhost', usingSecure: true, port: { secure: [8181], insecure: [] }, retries: 1, delay: 1 }),
                    12000,
                    'O serviço de impressão local não respondeu na conexão segura. Confirme se ele está aberto e tente novamente.',
                );
            } catch (secureError) {
                if (qz.websocket.isActive()) return;

                try {
                    await waitWithTimeout(
                        qz.websocket.disconnect(),
                        5000,
                        'Não foi possível encerrar a conexão anterior com o serviço de impressão.',
                    );
                } catch {
                    // Continue with the fallback local connection attempt.
                }

                try {
                    await waitWithTimeout(
                        qz.websocket.connect({ host: ['localhost', '127.0.0.1'], usingSecure: false, port: { secure: [], insecure: [8182] }, retries: 1, delay: 1 }),
                        12000,
                        'O serviço de impressão local não respondeu. Confirme se ele está aberto e tente novamente.',
                    );
                } catch (fallbackError) {
                    const secureMessage = secureError instanceof Error ? secureError.message : String(secureError);
                    const fallbackMessage = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
                    throw new Error(`Não foi possível conectar ao serviço de impressão. Conexão segura: ${secureMessage}. Conexão alternativa: ${fallbackMessage}`);
                }
            }
        })();
    }

    try {
        await qzConnectionPromise;
    } finally {
        qzConnectionPromise = null;
    }
}

export function buildEscPosCommands(data: ThermalReceiptData, width: ThermalPaperWidth): unknown[] {
    const esc = '\x1B';
    const gs = '\x1D';
    const center = esc + 'a' + '\x01';
    const left = esc + 'a' + '\x00';
    const bold = esc + 'E' + '\x01';
    const normal = esc + 'E' + '\x00';
    const thermalWidth = width === '58mm' ? 32 : 48;
    const separator = '-'.repeat(thermalWidth);
    const brl = (value: number) => normalizeThermalText(
        new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0),
    );
    const addWrapped = (value: string) => {
        wrapThermalLine(value, thermalWidth).forEach((line) => lines.push(line + '\n'));
    };

    const lines: string[] = [
        esc + '@',
        center,
    ];

    const storeName = normalizeThermalText(data.storeName ?? '');
    if (storeName && storeName.toLocaleLowerCase() !== 'coelhopdv') {
        lines.push(bold + storeName + '\n' + normal);
    }

    lines.push(
        bold + normalizeThermalText(data.title) + '\n' + normal,
        normalizeThermalText(data.code) + '\n',
        left,
        separator + '\n',
    );

    if (data.tableName) addWrapped(`Mesa: ${normalizeThermalText(data.tableName)}`);
    if (data.customerName) addWrapped(`Cliente: ${normalizeThermalText(data.customerName)}`);
    if (data.deliveryAddress) addWrapped(`Entrega: ${normalizeThermalText(data.deliveryAddress)}`);
    if (data.notes) addWrapped(`OBS: ${normalizeThermalText(data.notes)}`);

    lines.push(separator + '\n');

    data.items.forEach((item) => {
        const name = normalizeThermalText(`${item.quantity}x ${item.name}`);
        const price = !data.kind.includes('kitchen') && item.totalPrice !== undefined
            ? brl(item.totalPrice)
            : null;

        if (price) {
            const maxName = thermalWidth - price.length - 1;
            addWrapped(name.length <= maxName ? `${name} ${price}` : name);
            if (name.length > maxName) lines.push(price.padStart(thermalWidth) + '\n');
        } else {
            addWrapped(name);
        }

        item.complements?.forEach((complement) => {
            addWrapped(`+ ${normalizeThermalText(complement)}`);
        });
        if (item.notes) addWrapped(`OBS: ${normalizeThermalText(item.notes)}`);
    });

    if (data.kind !== 'kitchen_ticket' && data.kind !== 'order_kitchen') {
        lines.push(separator + '\n');
        if (data.subtotal !== undefined) addWrapped(`Subtotal: ${brl(data.subtotal)}`);
        if ((data.discount ?? 0) > 0) addWrapped(`Desconto: -${brl(data.discount ?? 0)}`);
        if ((data.deliveryFee ?? 0) > 0) addWrapped(`Entrega: ${brl(data.deliveryFee ?? 0)}`);
        if (data.total !== undefined) {
            lines.push(bold);
            addWrapped(`TOTAL: ${brl(data.total)}`);
            lines.push(normal);
        }
        if (data.paymentMethod) {
            const paymentMethodLabel = data.paymentMethod === 'mercadopago_point'
                ? 'Maquininha Mercado Pago'
                : data.paymentMethod;
            addWrapped(`Pagamento: ${normalizeThermalText(paymentMethodLabel)}`);
        }
        if ((data.paidAmount ?? 0) > 0) addWrapped(`Recebido: ${brl(data.paidAmount ?? 0)}`);
        if ((data.changeAmount ?? 0) > 0) addWrapped(`Troco: ${brl(data.changeAmount ?? 0)}`);
    }

    lines.push('\n');
    lines.push(center + 'Obrigado pela preferencia!\n\n\n');
    lines.push(gs + 'V' + '\x00');

    return [{
        type: 'raw',
        format: 'command',
        flavor: 'plain',
        data: lines.join(''),
        options: { encoding: 'CP860', language: 'CP860', copy: 1, dotsPerInch: width === '58mm' ? 180 : 203 },
    }];
}

function waitWithTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
    let timer: number | undefined;

    const timeout = new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error(message)), timeoutMs);
    });

    return Promise.race([promise, timeout]).finally(() => {
        if (timer !== undefined) window.clearTimeout(timer);
    });
}

export async function printThermalReceiptDirect(
    data: ThermalReceiptData,
    width: ThermalPaperWidth,
    role: ThermalPrinterRole,
): Promise<boolean> {
    const printer = getConfiguredPrinter(role);
    if (!printer) return false;

    await configureQzSecurity();
    await connectQz();

    const availablePrinters = await waitWithTimeout(
        qz.printers.find(),
        15000,
        'Não foi possível consultar as impressoras disponíveis.',
    );
    if (!availablePrinters.some((availablePrinter) => availablePrinter.trim() === printer)) {
        throw new Error('A impressora selecionada não foi encontrada. Confira a configuração de impressoras e tente novamente.');
    }

    const config = qz.configs.create({ name: printer }, { encoding: 'CP860' });
    const printed = await waitWithTimeout(
        qz.print(config, buildEscPosCommands(data, width)),
        20000,
        'A impressora não confirmou o recebimento. Verifique se está ligada, conectada e selecionada corretamente.',
    );
    if (printed === false) {
        throw new Error('A impressão não foi concluída. Verifique a impressora selecionada e tente novamente.');
    }
    return true;
}

function normalizeThermalText(value: string): string {
    return value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[º°]/g, '')
        .replace(/[—–−]/g, '-')
        .replace(/[“”]/g, '"')
        .replace(/[‘’]/g, "'")
        .replace(/[^\x20-\x7E\n]/g, '')
        .replace(/[ \t]+/g, ' ')
        .trim();
}

function wrapThermalLine(value: string, width: number): string[] {
    const text = normalizeThermalText(value);
    if (!text) return [''];

    const words = text.split(' ');
    const lines: string[] = [];
    let line = '';

    words.forEach((sourceWord) => {
        let word = sourceWord;
        const candidate = line ? `${line} ${word}` : word;
        if (candidate.length <= width) {
            line = candidate;
            return;
        }

        if (line) lines.push(line);

        if (word.length <= width) {
            line = word;
            return;
        }

        while (word.length > width) {
            lines.push(word.slice(0, width));
            word = word.slice(width);
        }
        line = word;
    });

    if (line) lines.push(line);
    return lines;
}
