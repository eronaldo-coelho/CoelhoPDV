module.exports = {
    apps: [
        {
            name: 'coelhopdv-whatsapp',
            script: 'server.js',
            cwd: __dirname,
            instances: 1,
            exec_mode: 'fork',
            autorestart: true,
            min_uptime: '10s',
            max_restarts: 10,
            restart_delay: 5000,
            max_memory_restart: process.env.WHATSAPP_PM2_MAX_MEMORY || '512M',
            kill_timeout: 10000,
        },
    ],
};
