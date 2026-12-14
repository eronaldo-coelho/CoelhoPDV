import { Head } from '@inertiajs/react';

interface BreadcrumbItem {
    name: string;
    url: string;
}

interface SeoHeadProps {
    title: string;
    description: string;
    canonicalPath: string;
    keywords?: string;
    ogType?: 'website' | 'article';
    breadcrumbs?: BreadcrumbItem[];
    schema?: Record<string, unknown> | Record<string, unknown>[];
}

const BASE_URL = 'https://coelhopdv.com.br';

export default function SeoHead({
    title,
    description,
    canonicalPath,
    keywords = 'PDV, sistema PDV, frente de caixa, controle de estoque, sistema delivery, bot whatsapp ia, emissão NFC-e, CRM para lojas, CoelhoPDV',
    ogType = 'website',
    breadcrumbs,
    schema,
}: SeoHeadProps) {
    const canonicalUrl = `${BASE_URL}${canonicalPath === '/' ? '' : canonicalPath}`;

    const breadcrumbSchema = breadcrumbs
        ? {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: breadcrumbs.map((item, idx) => ({
                  '@type': 'ListItem',
                  position: idx + 1,
                  name: item.name,
                  item: `${BASE_URL}${item.url === '/' ? '' : item.url}`,
              })),
          }
        : null;

    const schemas: Record<string, unknown>[] = [];
    if (breadcrumbSchema) schemas.push(breadcrumbSchema);
    if (schema) {
        if (Array.isArray(schema)) {
            schemas.push(...schema);
        } else {
            schemas.push(schema);
        }
    }

    return (
        <Head title={title}>
            <meta name="description" content={description} />
            <meta name="keywords" content={keywords} />
            <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
            <link rel="canonical" href={canonicalUrl} />

            {/* Open Graph */}
            <meta property="og:type" content={ogType} />
            <meta property="og:locale" content="pt_BR" />
            <meta property="og:site_name" content="CoelhoPDV" />
            <meta property="og:title" content={`${title} · CoelhoPDV`} />
            <meta property="og:description" content={description} />
            <meta property="og:url" content={canonicalUrl} />
            <meta property="og:image" content={`${BASE_URL}/images/coelhopdv.png`} />

            {/* Twitter */}
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:title" content={`${title} · CoelhoPDV`} />
            <meta name="twitter:description" content={description} />
            <meta name="twitter:image" content={`${BASE_URL}/images/coelhopdv.png`} />

            {schemas.map((item, i) => (
                <script key={i} type="application/ld+json">
                    {JSON.stringify(item)}
                </script>
            ))}
        </Head>
    );
}
