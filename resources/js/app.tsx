import '../css/app.css';
import { createInertiaApp } from '@inertiajs/react';
import { MotionConfig } from 'framer-motion';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';

const pages = import.meta.glob<{ default: ComponentType<Record<string, unknown>> }>('./pages/**/*.tsx', {
    eager: true,
});

createInertiaApp({
    title: (title) => (title ? `${title} · CoelhoPDV` : 'CoelhoPDV — PDV, Estoque, Delivery & CRM'),
    resolve: (name) => {
        const page = pages[`./pages/${name}.tsx`];
        if (!page) {
            throw new Error(`Inertia page not found: ${name}`);
        }
        return page.default;
    },
    setup({ el, App, props }) {
        createRoot(el).render(
            <MotionConfig reducedMotion="user">
                <App {...props} />
            </MotionConfig>
        );
    },
    progress: {
        color: '#6d28d9',
        showSpinner: false,
    },
});
