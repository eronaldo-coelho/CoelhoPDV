<?php

namespace App\Http\Controllers\Pos;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class OrderPdfController extends Controller
{
    public function show(Request $request, Order $order)
    {
        abort_if($order->store_id !== $request->user()->store_id, 403);

        $order->load(['items', 'customer', 'store', 'user']);

        $validated = $request->validate([
            'type' => ['nullable', Rule::in(['cupom_nao_fiscal', 'etv', 'cozinha'])],
        ]);

        $type = $validated['type'] ?? 'cupom_nao_fiscal';
        $titles = [
            'cupom_nao_fiscal' => 'CUPOM NÃO FISCAL',
            'etv' => 'ETV',
            'cozinha' => 'COMANDA DE COZINHA',
        ];

        $title = $titles[$type] ?? 'CUPOM NÃO FISCAL';
        $isThermal = in_array($type, ['cupom_nao_fiscal', 'etv', 'cozinha'], true);

        $pdf = Pdf::loadView('pdf.order-receipt', [
            'order' => $order,
            'title' => $title,
            'type' => $type,
        ]);

        if ($isThermal) {
            // 80mm thermal receipt width (approx 226.77pt)
            $pdf->setPaper([0, 0, 226.77, 600], 'portrait');
        } else {
            $pdf->setPaper('a4', 'portrait');
        }

        return $pdf->stream("pedido-{$order->code}-{$type}.pdf");
    }
}
