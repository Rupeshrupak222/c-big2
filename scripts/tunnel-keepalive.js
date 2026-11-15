const { spawn } = require('child_process');

function start() {
  console.log('[tunnel] Starting persistent keep-alive tunnel...');
  const child = spawn('ssh', [
    '-o', 'ServerAliveInterval=15',
    '-o', 'ServerAliveCountMax=9999',
    '-o', 'StrictHostKeyChecking=no',
    '-R', '80:localhost:4000',
    'nokey@localhost.run'
  ], { stdio: 'pipe' });

  child.stdout.on('data', (data) => {
    const str = data.toString();
    const match = str.match(/https:\/\/[a-z0-9]+\.app\.lhr\.life/);
    if (match) {
      console.log('>>> ACTIVE PERMANENT TUNNEL URL:', match[0] + '/api/webhooks/google-forms');
    }
  });

  child.stderr.on('data', () => {});

  child.on('close', (code) => {
    console.log(`[tunnel] Tunnel closed (${code}). Reconnecting...`);
    setTimeout(start, 1500);
  });
}

start();
