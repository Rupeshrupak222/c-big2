// PM2 Ecosystem config for AWS EC2 deployment
// Install: npm install -g pm2
// Start: pm2 start ecosystem.config.js
// Monitor: pm2 monit
// Logs: pm2 logs
// Restart: pm2 restart adyapan-crm-backend
// Save for auto-restart on boot: pm2 save && pm2 startup

module.exports = {
  apps: [{
    name: 'adyapan-crm-backend',
    script: './server.js',
    instances: 1,  // Change to 'max' for cluster mode (uses all CPU cores)
    exec_mode: 'fork',  // Use 'cluster' if instances > 1
    autorestart: true,
    watch: false,  // Set to true only in dev if you want auto-reload on file changes
    max_memory_restart: '1G',  // Restart if memory exceeds 1GB
    env: {
      NODE_ENV: 'production',
      PORT: 4000,
    },
    error_file: './logs/pm2-error.log',
    out_file: './logs/pm2-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    min_uptime: '10s',  // Consider app crashed if uptime < 10s
    max_restarts: 10,  // Max 10 restarts within 1 minute
    restart_delay: 4000,  // Wait 4s before restart after crash
  }],
}

// deploy trigger