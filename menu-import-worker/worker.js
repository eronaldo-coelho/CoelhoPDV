import { startWorker } from './src/worker.js';

startWorker().catch((error) => {
    console.error('[menu-import] Worker fatal:', error);
    process.exitCode = 1;
});