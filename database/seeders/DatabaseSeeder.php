<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Plan;
use App\Models\Product;
use App\Models\Role;
use App\Models\StockMovement;
use App\Models\Store;
use App\Models\User;
use App\Support\Permissions;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $planBasico = Plan::firstOrCreate(
            ['slug' => 'basico'],
            [
                'name' => 'Básico',
                'description' => 'Ideal para quem está começando com PDV e controle de estoque.',
                'price' => 49.90,
                'features' => ['dashboard', 'pdv', 'caixa', 'sales.history', 'inventory', 'purchasing', 'customers', 'coupons', 'settings.store', 'settings.plans', 'settings.payments', 'digital_menu.settings', 'digital_menu.banners'],
                'max_users' => 2,
                'is_active' => true,
            ]
        );

        $planPro = Plan::firstOrCreate(
            ['slug' => 'profissional'],
            [
                'name' => 'Profissional',
                'description' => 'PDV completo com Delivery, WhatsApp Bot e gestão de equipe.',
                'price' => 99.90,
                'features' => ['dashboard', 'pdv', 'caixa', 'sales.history', 'delivery', 'delivery.drivers', 'whatsapp', 'inventory', 'purchasing', 'customers', 'coupons', 'settings.store', 'settings.users', 'activity.logs', 'settings.plans', 'settings.payments', 'salao', 'cozinha', 'garcom', 'digital_menu.settings', 'digital_menu.banners'],
                'max_users' => 10,
                'is_active' => true,
            ]
        );

        $planEnterprise = Plan::updateOrCreate(
            ['slug' => 'enterprise'],
            [
                'name' => 'Enterprise',
                'description' => 'Todos os recursos liberados, incluindo NF-e / NFC-e e usuários ilimitados.',
                'price' => 179.90,
                'features' => Permissions::keys(),
                'max_users' => null,
                'is_active' => true,
            ]
        );

        $store = Store::firstOrCreate(
            ['document_number' => '00000000000191'],
            [
                'plan_id' => $planEnterprise->id,
                'document_type' => 'cnpj',
                'legal_name' => 'Coelho PDV Ltda',
                'trade_name' => 'Coelho PDV',
                'phone' => '11999999999',
                'email' => 'contato@coelhopdv.com.br',
                'delivery_notification_sound' => '1',
            ]
        );

        if (! $store->plan_id) {
            $store->update(['plan_id' => $planEnterprise->id]);
        }

        $adminRole = Role::firstOrCreate(
            ['store_id' => $store->id, 'slug' => 'administrador'],
            [
                'name' => 'Administrador',
                'permissions' => Permissions::keys(),
                'is_admin' => true,
            ]
        );

        $caixaRole = Role::firstOrCreate(
            ['store_id' => $store->id, 'slug' => 'caixa'],
            [
                'name' => 'Operador de Caixa',
                'permissions' => ['dashboard', 'pdv', 'caixa', 'customers'],
                'is_admin' => false,
            ]
        );

        Role::firstOrCreate(
            ['store_id' => $store->id, 'slug' => 'atendente-delivery'],
            [
                'name' => 'Atendente Delivery',
                'permissions' => ['dashboard', 'delivery', 'whatsapp', 'customers'],
                'is_admin' => false,
            ]
        );

        $admin = User::firstOrCreate(
            ['login' => 'admin'],
            [
                'store_id' => $store->id,
                'name' => 'Lucas Coelho',
                'email' => 'admin@coelhopdv.com.br',
                'password' => Hash::make('coelho123'),
                'role' => 'admin',
                'role_id' => $adminRole->id,
                'is_active' => true,
            ]
        );

        User::firstOrCreate(
            ['login' => 'caixa'],
            [
                'store_id' => $store->id,
                'name' => 'Operador Caixa',
                'email' => null,
                'password' => Hash::make('123456'),
                'role' => 'operator',
                'role_id' => $caixaRole->id,
                'is_active' => true,
            ]
        );

        $categoriesData = [
            ['name' => 'Lanches & Burgers', 'slug' => 'lanches', 'color' => '#f97316', 'icon' => 'utensils', 'sort_order' => 1],
            ['name' => 'Bebidas Geladas', 'slug' => 'bebidas', 'color' => '#06b6d4', 'icon' => 'cup-soda', 'sort_order' => 2],
            ['name' => 'Cafeteria & Doces', 'slug' => 'cafeteria', 'color' => '#8b5cf6', 'icon' => 'coffee', 'sort_order' => 3],
            ['name' => 'Mercearia & Kits', 'slug' => 'mercearia', 'color' => '#10b981', 'icon' => 'shopping-bag', 'sort_order' => 4],
            ['name' => 'Combos Promocionais', 'slug' => 'combos', 'color' => '#ec4899', 'icon' => 'sparkles', 'sort_order' => 5],
        ];

        $categories = [];
        foreach ($categoriesData as $cat) {
            $categories[$cat['slug']] = Category::firstOrCreate(['slug' => $cat['slug']], $cat);
        }

        $productsData = [
            [
                'category_id' => $categories['lanches']->id,
                'name' => 'Coelho Smash Duplo',
                'sku' => 'LAN-001',
                'barcode' => '7891000100011',
                'description' => 'Dois blends 90g, cheddar cremoso, cebola caramelizada e molho da casa no brioche.',
                'price' => 34.90,
                'cost_price' => 14.50,
                'stock_quantity' => 48,
                'min_stock' => 10,
                'unit' => 'un',
                'badge_color' => '#f97316',
            ],
            [
                'category_id' => $categories['lanches']->id,
                'name' => 'Burger Crispy Bacon',
                'sku' => 'LAN-002',
                'barcode' => '7891000100028',
                'description' => 'Blend 160g, bacon crocante artesanal, queijo prato e maionese defumada.',
                'price' => 38.50,
                'cost_price' => 16.00,
                'stock_quantity' => 32,
                'min_stock' => 10,
                'unit' => 'un',
                'badge_color' => '#f97316',
            ],
            [
                'category_id' => $categories['lanches']->id,
                'name' => 'Batata Rústica Trufada',
                'sku' => 'LAN-003',
                'barcode' => '7891000100035',
                'description' => 'Porção 350g com alecrim, páprica e parmesão ralado na hora.',
                'price' => 24.00,
                'cost_price' => 8.20,
                'stock_quantity' => 6,
                'min_stock' => 12,
                'unit' => 'un',
                'badge_color' => '#f59e0b',
            ],
            [
                'category_id' => $categories['bebidas']->id,
                'name' => 'Refrigerante Lata 350ml',
                'sku' => 'BEB-001',
                'barcode' => '7894900011517',
                'description' => 'Lata bem gelada (Cola, Guaraná ou Laranja).',
                'price' => 7.50,
                'cost_price' => 3.10,
                'stock_quantity' => 140,
                'min_stock' => 24,
                'unit' => 'un',
                'badge_color' => '#06b6d4',
            ],
            [
                'category_id' => $categories['bebidas']->id,
                'name' => 'Suco Natural Laranja 500ml',
                'sku' => 'BEB-002',
                'barcode' => '7891000200025',
                'description' => 'Espremido na hora, 100% fruta sem adição de açúcar.',
                'price' => 12.90,
                'cost_price' => 4.50,
                'stock_quantity' => 28,
                'min_stock' => 10,
                'unit' => 'un',
                'badge_color' => '#0ea5e9',
            ],
            [
                'category_id' => $categories['bebidas']->id,
                'name' => 'Água Mineral c/ Gás 500ml',
                'sku' => 'BEB-003',
                'barcode' => '7891000200032',
                'description' => 'Garrafa 500ml com gás natural.',
                'price' => 5.50,
                'cost_price' => 1.80,
                'stock_quantity' => 85,
                'min_stock' => 20,
                'unit' => 'un',
                'badge_color' => '#38bdf8',
            ],
            [
                'category_id' => $categories['cafeteria']->id,
                'name' => 'Cappuccino Cremoso G',
                'sku' => 'CAF-001',
                'barcode' => '7891000300015',
                'description' => 'Espresso duplo, leite vaporizado e toque de cacau belga.',
                'price' => 14.50,
                'cost_price' => 4.20,
                'stock_quantity' => 55,
                'min_stock' => 15,
                'unit' => 'un',
                'badge_color' => '#8b5cf6',
            ],
            [
                'category_id' => $categories['cafeteria']->id,
                'name' => 'Brownie Belga c/ Nozes',
                'sku' => 'CAF-002',
                'barcode' => '7891000300022',
                'description' => 'Chocolate 70% cacau com casquinha crocante.',
                'price' => 16.00,
                'cost_price' => 5.80,
                'stock_quantity' => 4,
                'min_stock' => 8,
                'unit' => 'un',
                'badge_color' => '#a855f7',
            ],
            [
                'category_id' => $categories['mercearia']->id,
                'name' => 'Café Especial Grãos 250g',
                'sku' => 'MER-001',
                'barcode' => '7891000400012',
                'description' => 'Torra média artesanal, notas de caramelo e chocolate.',
                'price' => 42.00,
                'cost_price' => 21.00,
                'stock_quantity' => 19,
                'min_stock' => 6,
                'unit' => 'pct',
                'badge_color' => '#10b981',
            ],
            [
                'category_id' => $categories['mercearia']->id,
                'name' => 'Molho Secreto Coelho 280g',
                'sku' => 'MER-002',
                'barcode' => '7891000400029',
                'description' => 'Pote vidro com nosso molho defumado para levar para casa.',
                'price' => 26.90,
                'cost_price' => 10.50,
                'stock_quantity' => 3,
                'min_stock' => 8,
                'unit' => 'un',
                'badge_color' => '#059669',
            ],
            [
                'category_id' => $categories['combos']->id,
                'name' => 'Combo Coelho Família',
                'sku' => 'CMB-001',
                'barcode' => '7891000500019',
                'description' => '2 Smash Duplos + 2 Batatas Rústicas + 2 Refrigerantes Lata.',
                'price' => 98.00,
                'cost_price' => 41.00,
                'stock_quantity' => 25,
                'min_stock' => 5,
                'unit' => 'un',
                'badge_color' => '#ec4899',
            ],
            [
                'category_id' => $categories['combos']->id,
                'name' => 'Combo Individual Express',
                'sku' => 'CMB-002',
                'barcode' => '7891000500026',
                'description' => '1 Burger Crispy Bacon + 1 Refrigerante Lata.',
                'price' => 42.90,
                'cost_price' => 18.50,
                'stock_quantity' => 30,
                'min_stock' => 8,
                'unit' => 'un',
                'badge_color' => '#f43f5e',
            ],
        ];

        $products = [];
        foreach ($productsData as $prod) {
            $product = Product::firstOrCreate(['sku' => $prod['sku']], $prod);
            $products[] = $product;

            if ($product->stockMovements()->count() === 0) {
                StockMovement::create([
                    'product_id' => $product->id,
                    'type' => 'in',
                    'quantity' => $product->stock_quantity,
                    'previous_stock' => 0,
                    'new_stock' => $product->stock_quantity,
                    'reason' => 'Saldo inicial de implantação',
                    'reference' => 'INIT-01',
                    'user_id' => $admin->id,
                ]);
            }
        }

        $customersData = [
            [
                'name' => 'Mariana Almeida',
                'phone' => '(11) 99842-1120',
                'email' => 'mariana.almeida@email.com',
                'document' => '389.421.880-12',
                'address' => 'Rua das Palmeiras, 412 - Apto 54',
                'neighborhood' => 'Jardim Paulista',
                'city' => 'São Paulo',
                'notes' => 'Prefere hambúrguer ao ponto e sem cebola.',
                'segment' => 'vip',
                'loyalty_points' => 840,
                'total_spent' => 942.50,
                'orders_count' => 14,
                'last_order_at' => now()->subHours(2),
            ],
            [
                'name' => 'Rafael Monteiro',
                'phone' => '(11) 98711-3304',
                'email' => 'rafael.m@empresa.com.br',
                'document' => '412.119.550-09',
                'address' => 'Av. Brasil, 1280 - Bloco B',
                'neighborhood' => 'Centro',
                'city' => 'São Paulo',
                'notes' => 'Sempre pede Combo Express no almoço.',
                'segment' => 'recorrente',
                'loyalty_points' => 310,
                'total_spent' => 365.40,
                'orders_count' => 6,
                'last_order_at' => now()->subDays(1),
            ],
            [
                'name' => 'Camila Ferreira',
                'phone' => '(11) 97654-9087',
                'email' => 'camila.f@gmail.com',
                'document' => '299.830.112-44',
                'address' => 'Rua dos Pinheiros, 790',
                'neighborhood' => 'Pinheiros',
                'city' => 'São Paulo',
                'notes' => 'Pede entregas sexta à noite para a família.',
                'segment' => 'vip',
                'loyalty_points' => 620,
                'total_spent' => 689.00,
                'orders_count' => 9,
                'last_order_at' => now()->subHours(5),
            ],
            [
                'name' => 'Bruno Oliveira',
                'phone' => '(11) 99123-4455',
                'email' => 'bruno.oliveira@outlook.com',
                'address' => 'Rua Augusta, 2140',
                'neighborhood' => 'Consolação',
                'city' => 'São Paulo',
                'notes' => 'Cliente novo via Delivery.',
                'segment' => 'novo',
                'loyalty_points' => 68,
                'total_spent' => 68.50,
                'orders_count' => 1,
                'last_order_at' => now()->subHours(1),
            ],
            [
                'name' => 'Juliana Costa',
                'phone' => '(11) 98220-7761',
                'email' => 'juliana.costa@uol.com.br',
                'address' => 'Alameda Santos, 980',
                'neighborhood' => 'Cerqueira César',
                'city' => 'São Paulo',
                'notes' => 'Compra Café Especial em grãos mensalmente.',
                'segment' => 'recorrente',
                'loyalty_points' => 240,
                'total_spent' => 274.00,
                'orders_count' => 4,
                'last_order_at' => now()->subDays(4),
            ],
        ];

        $customers = [];
        foreach ($customersData as $cust) {
            $customers[] = Customer::firstOrCreate(['phone' => $cust['phone']], $cust);
        }

        if (Order::count() === 0) {
            $seedOrders = [
                [
                    'code' => '#CP-1001',
                    'customer_id' => $customers[0]->id,
                    'channel' => 'pdv',
                    'status' => 'completed',
                    'payment_method' => 'pix',
                    'subtotal' => 49.40,
                    'discount' => 0,
                    'delivery_fee' => 0,
                    'total' => 49.40,
                    'amount_paid' => 49.40,
                    'change_amount' => 0,
                    'created_at' => now()->subHours(4),
                    'items' => [
                        ['product' => $products[0], 'qty' => 1],
                        ['product' => $products[6], 'qty' => 1],
                    ],
                ],
                [
                    'code' => '#CP-1002',
                    'customer_id' => $customers[1]->id,
                    'channel' => 'pdv',
                    'status' => 'completed',
                    'payment_method' => 'credito',
                    'subtotal' => 42.90,
                    'discount' => 0,
                    'delivery_fee' => 0,
                    'total' => 42.90,
                    'amount_paid' => 42.90,
                    'change_amount' => 0,
                    'created_at' => now()->subHours(3),
                    'items' => [
                        ['product' => $products[11], 'qty' => 1],
                    ],
                ],
                [
                    'code' => '#CP-1003',
                    'customer_id' => $customers[2]->id,
                    'channel' => 'delivery',
                    'status' => 'out_for_delivery',
                    'payment_method' => 'pix',
                    'subtotal' => 98.00,
                    'discount' => 0,
                    'delivery_fee' => 8.00,
                    'total' => 106.00,
                    'amount_paid' => 106.00,
                    'change_amount' => 0,
                    'delivery_address' => 'Rua dos Pinheiros, 790',
                    'delivery_neighborhood' => 'Pinheiros',
                    'driver_name' => 'Thiago Moto',
                    'notes' => 'Interfone 12, entregar na portaria.',
                    'created_at' => now()->subMinutes(42),
                    'items' => [
                        ['product' => $products[10], 'qty' => 1],
                    ],
                ],
                [
                    'code' => '#CP-1004',
                    'customer_id' => $customers[3]->id,
                    'channel' => 'delivery',
                    'status' => 'preparing',
                    'payment_method' => 'dinheiro',
                    'subtotal' => 62.50,
                    'discount' => 0,
                    'delivery_fee' => 6.00,
                    'total' => 68.50,
                    'amount_paid' => 100.00,
                    'change_amount' => 31.50,
                    'delivery_address' => 'Rua Augusta, 2140',
                    'delivery_neighborhood' => 'Consolação',
                    'driver_name' => 'Carlos Express',
                    'notes' => 'Troco para R$ 100,00.',
                    'created_at' => now()->subMinutes(18),
                    'items' => [
                        ['product' => $products[1], 'qty' => 1],
                        ['product' => $products[2], 'qty' => 1],
                    ],
                ],
                [
                    'code' => '#CP-1005',
                    'customer_id' => $customers[0]->id,
                    'channel' => 'delivery',
                    'status' => 'pending',
                    'payment_method' => 'credito',
                    'subtotal' => 57.40,
                    'discount' => 5.00,
                    'delivery_fee' => 7.00,
                    'total' => 59.40,
                    'amount_paid' => 59.40,
                    'change_amount' => 0,
                    'delivery_address' => 'Rua das Palmeiras, 412 - Apto 54',
                    'delivery_neighborhood' => 'Jardim Paulista',
                    'notes' => 'Sem cebola no lanche.',
                    'created_at' => now()->subMinutes(5),
                    'items' => [
                        ['product' => $products[0], 'qty' => 1],
                        ['product' => $products[3], 'qty' => 1],
                        ['product' => $products[4], 'qty' => 1],
                    ],
                ],
                [
                    'code' => '#CP-1006',
                    'customer_id' => $customers[4]->id,
                    'channel' => 'pdv',
                    'status' => 'completed',
                    'payment_method' => 'debito',
                    'subtotal' => 68.90,
                    'discount' => 0,
                    'delivery_fee' => 0,
                    'total' => 68.90,
                    'amount_paid' => 68.90,
                    'change_amount' => 0,
                    'created_at' => now()->subMinutes(25),
                    'items' => [
                        ['product' => $products[8], 'qty' => 1],
                        ['product' => $products[9], 'qty' => 1],
                    ],
                ],
            ];

            foreach ($seedOrders as $oData) {
                $items = $oData['items'];
                unset($oData['items']);
                $oData['user_id'] = $admin->id;

                $order = Order::create($oData);
                foreach ($items as $item) {
                    $prod = $item['product'];
                    $order->items()->create([
                        'product_id' => $prod->id,
                        'product_name' => $prod->name,
                        'quantity' => $item['qty'],
                        'unit_price' => $prod->price,
                        'total_price' => round($prod->price * $item['qty'], 2),
                    ]);
                }
            }
        }
    }
}
