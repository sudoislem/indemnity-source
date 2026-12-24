import app from './app.js';
import { config } from './config.js';

const server = app.listen(config.port, '127.0.0.1', () => {
  console.log(JSON.stringify({
    level: 'info',
    msg: 'server_started',
    port: config.port,
    mode: config.firebase.useEmulators ? 'firebase-emulators' : 'firebase-cloud',
    emulatorUi: config.firebase.useEmulators ? 'http://127.0.0.1:4000' : null,
    verificationDelivery: config.firebase.useEmulators ? 'auth-emulator-link' : 'email'
  }));
  if (config.firebase.useEmulators) {
    console.log(JSON.stringify({
      level: 'info',
      msg: 'emulator_notes',
      dataConsole: 'http://127.0.0.1:4000/firestore',
      authConsole: 'http://127.0.0.1:4000/auth',
      verification: 'The Auth emulator does not deliver real email. Sign-up and resend return a verification link that the client opens on the verify-email page.'
    }));
  }
});

function shutdown(signal) {
  console.log(JSON.stringify({ level: 'info', msg: 'server_stopping', signal }));
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
