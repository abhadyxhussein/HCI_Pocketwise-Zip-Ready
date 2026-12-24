const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');

function isPortAvailable(port) {
  return new Promise(resolve => {
    const probe = net.createServer();

    probe.once('error', () => resolve(false));
    probe.listen(port, () => probe.close(() => resolve(true)));
  });
}

async function findAvailablePort(firstPort, lastPort) {
  for (let port = firstPort; port <= lastPort; port += 1) {
    if (await isPortAvailable(port)) return port;
  }

  throw new Error(`No free port found between ${firstPort} and ${lastPort}.`);
}

function stopServices(signal, services) {
  for (const service of services) {
    if (service.exitCode === null) service.kill(signal);
  }
}

async function startApplication() {
  const apiPort = await findAvailablePort(3000, 3100);
  const webPort = await findAvailablePort(4201, 4300);
  const environment = { ...process.env, API_PORT: String(apiPort) };
  const angularCli = path.join(__dirname, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');

  const apiServer = spawn(process.execPath, ['server.js'], {
    cwd: __dirname,
    env: environment,
    stdio: 'inherit'
  });

  const angularServer = spawn(process.execPath, [
    angularCli,
    'serve',
    '--proxy-config',
    'proxy.conf.cjs',
    '--port',
    String(webPort)
  ], {
    cwd: __dirname,
    env: environment,
    stdio: 'inherit'
  });

  const services = [apiServer, angularServer];
  let isStopping = false;

  function stopAll(signal) {
    if (isStopping) return;
    isStopping = true;
    stopServices(signal, services);
  }

  process.on('SIGINT', () => stopAll('SIGINT'));
  process.on('SIGTERM', () => stopAll('SIGTERM'));

  for (const service of services) {
    service.once('error', error => {
      console.error(error.message);
      process.exitCode = 1;
      stopAll('SIGTERM');
    });

    service.once('exit', code => {
      if (isStopping) return;

      console.error(`A Pocketwise service stopped${code ? ` with code ${code}` : ''}.`);
      process.exitCode = code || 1;
      stopAll('SIGTERM');
    });
  }
}

startApplication().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
