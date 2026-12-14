<?php

namespace App\Support;

class Permissions
{
    public const ALL = [
        'dashboard' => [
            'label' => 'Início (Dashboard)',
            'group' => 'Geral',
        ],
        'pdv' => [
            'label' => 'PDV (Frente de Caixa)',
            'group' => 'Vendas',
        ],
        'caixa' => [
            'label' => 'Fluxo de Caixa',
            'group' => 'Vendas',
        ],
        'delivery' => [
            'label' => 'Delivery (Pedidos)',
            'group' => 'Delivery',
        ],
        'delivery.drivers' => [
            'label' => 'Entregadores',
            'group' => 'Delivery',
        ],
        'sales.history' => [
            'label' => 'Histórico de Vendas',
            'group' => 'Vendas',
        ],
        'salao' => [
            'label' => 'Salão / Mesas / Comandas',
            'group' => 'Vendas',
        ],
        'cozinha' => [
            'label' => 'Cozinha (KDS)',
            'group' => 'Vendas',
        ],
        'garcom' => [
            'label' => 'Garçom (Entrega de Pedidos)',
            'group' => 'Vendas',
        ],
        'whatsapp' => [
            'label' => 'WhatsApp Bot',
            'group' => 'Delivery',
        ],
        'customers' => [
            'label' => 'Clientes (CRM)',
            'group' => 'Relacionamento',
        ],
        'coupons' => [
            'label' => 'Cupons de Desconto',
            'group' => 'Relacionamento',
        ],
        'inventory' => [
            'label' => 'Estoque & Produtos',
            'group' => 'Catálogo',
        ],
        'purchasing' => [
            'label' => 'Compras e Fornecedores',
            'group' => 'Compras',
        ],
        'activity.logs' => [
            'label' => 'Logs de Atividades',
            'group' => 'Segurança',
        ],
        'nfe' => [
            'label' => 'Notas Fiscais (NF-e / NFC-e)',
            'group' => 'Fiscal',
        ],
        'settings.store' => [
            'label' => 'Configurações da Loja',
            'group' => 'Configurações',
        ],
        'settings.users' => [
            'label' => 'Usuários e Funções',
            'group' => 'Configurações',
        ],
        'settings.plans' => [
            'label' => 'Planos e Assinatura',
            'group' => 'Configurações',
        ],
        'settings.payments' => [
            'label' => 'Formas de Pagamento',
            'group' => 'Configurações',
        ],
        'digital_menu.settings' => [
            'label' => 'Configurações',
            'group' => 'Cardápio Digital',
        ],
        'digital_menu.banners' => [
            'label' => 'Banners',
            'group' => 'Cardápio Digital',
        ],
    ];

    public const LANDING_ROUTES = [
        'dashboard' => 'dashboard',
        'pdv' => 'pos.index',
        'caixa' => 'cash.index',
        'salao' => 'tables.index',
        'cozinha' => 'kitchen.index',
        'garcom' => 'waiter.index',
        'delivery' => 'delivery.index',
        'delivery.drivers' => 'delivery.courier.index',
        'sales.history' => 'sales.index',
        'inventory' => 'inventory.index',
        'purchasing' => 'purchases.index',
        'activity.logs' => 'activity-logs.index',
        'customers' => 'crm.index',
        'coupons' => 'coupons.index',
        'whatsapp' => 'whatsapp.index',
        'settings.store' => 'settings.store',
        'digital_menu.settings' => 'digital-menu.settings',
        'digital_menu.banners' => 'digital-menu.banners.index',
        'settings.users' => 'settings.users',
        'settings.plans' => 'settings.plans',
        'settings.payments' => 'settings.payments',
        'nfe' => 'settings.fiscal',
    ];

    public static function keys(): array
    {
        return array_keys(self::ALL);
    }
}
