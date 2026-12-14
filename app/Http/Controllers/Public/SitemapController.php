<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use Illuminate\Http\Response;

class SitemapController extends Controller
{
    public function index(): Response
    {
        $baseUrl = rtrim(config('app.url', 'https://coelhopdv.com.br'), '/');
        $now = now()->toAtomString();

        $urls = [
            ['loc' => '/', 'priority' => '1.0', 'changefreq' => 'weekly'],
            ['loc' => '/quem-somos', 'priority' => '0.8', 'changefreq' => 'monthly'],
            ['loc' => '/funcionalidades', 'priority' => '0.9', 'changefreq' => 'weekly'],
            ['loc' => '/funcionalidades/pdv-e-caixa', 'priority' => '0.8', 'changefreq' => 'monthly'],
            ['loc' => '/funcionalidades/delivery-e-frete', 'priority' => '0.8', 'changefreq' => 'monthly'],
            ['loc' => '/funcionalidades/whatsapp-ia', 'priority' => '0.9', 'changefreq' => 'weekly'],
            ['loc' => '/funcionalidades/estoque-e-crm', 'priority' => '0.8', 'changefreq' => 'monthly'],
            ['loc' => '/funcionalidades/emissao-nfce', 'priority' => '0.8', 'changefreq' => 'monthly'],
            ['loc' => '/segmentos', 'priority' => '0.9', 'changefreq' => 'weekly'],
            ['loc' => '/segmentos/restaurantes-e-lanchonetes', 'priority' => '0.8', 'changefreq' => 'monthly'],
            ['loc' => '/segmentos/pizzarias-e-delivery', 'priority' => '0.8', 'changefreq' => 'monthly'],
            ['loc' => '/segmentos/mercados-e-mercearias', 'priority' => '0.8', 'changefreq' => 'monthly'],
            ['loc' => '/segmentos/lojas-e-varejo', 'priority' => '0.8', 'changefreq' => 'monthly'],
            ['loc' => '/planos', 'priority' => '0.9', 'changefreq' => 'weekly'],
            ['loc' => '/contato', 'priority' => '0.7', 'changefreq' => 'monthly'],
            ['loc' => '/termos-de-uso', 'priority' => '0.3', 'changefreq' => 'yearly'],
            ['loc' => '/privacidade', 'priority' => '0.3', 'changefreq' => 'yearly'],
        ];

        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n";
        $xml .= '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";

        foreach ($urls as $item) {
            $loc = htmlspecialchars($baseUrl.$item['loc'], ENT_XML1, 'UTF-8');
            $xml .= "  <url>\n";
            $xml .= "    <loc>{$loc}</loc>\n";
            $xml .= "    <lastmod>{$now}</lastmod>\n";
            $xml .= "    <changefreq>{$item['changefreq']}</changefreq>\n";
            $xml .= "    <priority>{$item['priority']}</priority>\n";
            $xml .= "  </url>\n";
        }

        $xml .= '</urlset>';

        return response($xml, 200, [
            'Content-Type' => 'application/xml; charset=utf-8',
        ]);
    }
}
