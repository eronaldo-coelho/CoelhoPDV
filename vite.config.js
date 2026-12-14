import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';
import { bunny } from 'laravel-vite-plugin/fonts';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

const disableQzLna = {
    name: 'disable-qz-lna',
    transform(code, id) {
        if (!id.includes('/node_modules/qz-tray/')) {
            return null;
        }

        const start = code.indexOf('loadLna: function() {');
        if (start === -1) {
            return null;
        }

        const end = code.indexOf('\n            },', start);
        if (end === -1) {
            return null;
        }

        return {
            code: code.slice(0, start) + 'loadLna: function() { return null; }' + code.slice(end + 14),
            map: null,
        };
    },
};

export default defineConfig({
    plugins: [
        disableQzLna,
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.tsx'],
            refresh: true,
            fonts: [
                bunny('Plus Jakarta Sans', {
                    weights: [400, 500, 600, 700, 800],
                }),
            ],
        }),
        react(),
        tailwindcss(),
    ],
    resolve: {
        alias: {
            '@': path.resolve(import.meta.dirname, 'resources/js'),
        },
    },
    server: {
        watch: {
            ignored: ['**/storage/framework/views/**'],
        },
    },
});
