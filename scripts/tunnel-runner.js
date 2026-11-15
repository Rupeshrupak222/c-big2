const { spawn } = require('child_process');

function startTunnel() {
  console.log('[tunnel] Starting localtunnel on port 4000...');
  const child = spawn(process.execPath, [
    'C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npx-cli.js',
    '--yes',
    'localtunnel',
    '--port',
    '4000',
    '--subdomain',
    'adyapan-crm-live'
  ], { stdio: 'inherit' });

  child.on('close', (code) => {
    console.log(`[tunnel] Tunnel process closed (${code}). Restarting in 2s...`);
    setTimeout(startTunnel, 2000);
  });

  child.on('error', (err) => {
    console.error('[tunnel] Error:', err.message);
    setTimeout(startTunnel, 2000);
  });
}

startTunnel();
