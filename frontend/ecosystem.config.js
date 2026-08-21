module.exports = {
  apps: [
    {
      name: "adyapan-crm-frontend",
      script: ".next/standalone/server.js",
      cwd: "/var/www/adyapan-backend/frontend",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        PORT: 3000
      }
    }
  ]
};
