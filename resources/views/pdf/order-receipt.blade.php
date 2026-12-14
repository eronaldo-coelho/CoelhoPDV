<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>{{ $title }} - #{{ $order->code }}</title>
    <style>
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: {{ $type === 'nota_fiscal' ? '12px' : '10px' }};
            color: #111827;
            margin: 0;
            padding: {{ $type === 'nota_fiscal' ? '24px' : '10px' }};
        }
        .center { text-align: center; }
        .right { text-align: right; }
        .bold { font-weight: bold; }
        .divider {
            border-top: 1px dashed #6b7280;
            margin: 8px 0;
        }
        table {
            width: 100%;
            border-collapse: collapse;
        }
        th, td {
            padding: 3px 0;
            vertical-align: top;
        }
        .header-title {
            font-size: {{ $type === 'nota_fiscal' ? '16px' : '12px' }};
            font-weight: bold;
            margin-bottom: 4px;
        }
        .meta {
            font-size: {{ $type === 'nota_fiscal' ? '11px' : '9px' }};
            color: #374151;
        }
        .total-row td {
            font-weight: bold;
            font-size: {{ $type === 'nota_fiscal' ? '14px' : '11px' }};
            padding-top: 6px;
        }
    </style>
</head>
<body>
    <div class="center">
        <div class="header-title">{{ $order->store?->display_name ?? 'Loja' }}</div>
        @if(!empty($order->store->document))
            <div class="meta">CNPJ/CPF: {{ $order->store->document }}</div>
        @endif
        @if(!empty($order->store->address))
            <div class="meta">{{ $order->store->address }}</div>
        @endif
        @if(!empty($order->store->phone))
            <div class="meta">Tel: {{ $order->store->phone }}</div>
        @endif
    </div>

    <div class="divider"></div>

    <div class="center bold">{{ $title }}</div>
    <div class="meta center">
        Pedido #{{ $order->code }} &bull; {{ $order->created_at?->format('d/m/Y H:i') }}
    </div>

    @if($order->customer)
        <div class="divider"></div>
        <div class="meta">
            <strong>Cliente:</strong> {{ $order->customer->name }}<br>
            @if($order->customer->phone)
                <strong>Tel:</strong> {{ $order->customer->phone }}<br>
            @endif
            @if($order->delivery_address)
                <strong>Entrega:</strong> {{ $order->delivery_address }}
                @if($order->delivery_neighborhood)
                    - {{ $order->delivery_neighborhood }}
                @endif
            @endif
        </div>
    @elseif($order->delivery_address)
        <div class="divider"></div>
        <div class="meta">
            <strong>Entrega:</strong> {{ $order->delivery_address }}
            @if($order->delivery_neighborhood)
                - {{ $order->delivery_neighborhood }}
            @endif
        </div>
    @endif

    <div class="divider"></div>

    <table>
        <thead>
            <tr>
                <th align="left">Item</th>
                <th align="right">Qtd</th>
                @if($type !== 'cozinha')
                    <th align="right">Total</th>
                @endif
            </tr>
        </thead>
        <tbody>
            @foreach($order->items as $item)
                <tr>
                    <td>
                        {{ $item->product_name }}
                        @if(!empty($item->complements) && is_array($item->complements))
                            @foreach($item->complements as $comp)
                                <div class="meta" style="padding-left: 8px;">+ {{ $comp['name'] ?? '' }}</div>
                            @endforeach
                        @endif
                    </td>
                    <td align="right">{{ $item->quantity }}x</td>
                    @if($type !== 'cozinha')
                        <td align="right">R$ {{ number_format((float) $item->total, 2, ',', '.') }}</td>
                    @endif
                </tr>
            @endforeach
        </tbody>
    </table>

    @if(!empty($order->notes))
        <div class="divider"></div>
        <div class="meta"><strong>OBS:</strong> {{ $order->notes }}</div>
    @endif

    @if($type !== 'cozinha')
    <div class="divider"></div>

    <table>
        <tr>
            <td>Subtotal</td>
            <td align="right">R$ {{ number_format((float) $order->subtotal, 2, ',', '.') }}</td>
        </tr>
        @if((float) $order->delivery_fee > 0)
            <tr>
                <td>Taxa de Entrega</td>
                <td align="right">R$ {{ number_format((float) $order->delivery_fee, 2, ',', '.') }}</td>
            </tr>
        @endif
        @if((float) $order->discount > 0)
            <tr>
                <td>Desconto</td>
                <td align="right">- R$ {{ number_format((float) $order->discount, 2, ',', '.') }}</td>
            </tr>
        @endif
        <tr class="total-row">
            <td>TOTAL</td>
            <td align="right">R$ {{ number_format((float) $order->total, 2, ',', '.') }}</td>
        </tr>
        @if((float) $order->paid_amount > 0)
            <tr>
                <td>Pago ({{ strtoupper($order->payment_method ?? '-') }})</td>
                <td align="right">R$ {{ number_format((float) $order->paid_amount, 2, ',', '.') }}</td>
            </tr>
        @endif
        @if((float) $order->change_amount > 0)
            <tr>
                <td>Troco</td>
                <td align="right">R$ {{ number_format((float) $order->change_amount, 2, ',', '.') }}</td>
            </tr>
        @endif
    </table>
    @endif

    <div class="divider"></div>
    <div class="center meta">{{ $type === 'cozinha' ? 'COZINHA • PRODUÇÃO' : 'Obrigado pela preferência!' }}</div>
</body>
</html>
