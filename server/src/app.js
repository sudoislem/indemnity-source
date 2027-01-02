import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFound } from './middleware/error.js';
import { AppError } from './utils/errors.js';
import publicRouter from './routes/public.js';
import authRouter from './routes/auth.js';
import claimsRouter, { notificationsRouter } from './routes/claims.js';
import staffRouter from './routes/staff.js';
import citizensRouter from './routes/citizens.js';
import accountRouter from './routes/account.js';
import { auditRouter, employeesRouter, resetRouter } from './routes/superadmin.js';

const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));
app.use(cors({
  origin(origin, callback) {
    if (!origin || config.clientOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(new AppError(403, 'CORS_DENIED', 'Origin is not allowed'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600
}));
app.use(express.json({ limit: '1mb' }));

app.use((req, res, next) => {
  req.id = randomUUID();
  const startedAt = process.hrtime.bigint();
  res.setHeader('X-Request-Id', req.id);
  res.on('finish', () => {
    if (req.originalUrl === '/api/health') {
      return;
    }
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    console.log(JSON.stringify({
      level: 'info',
      msg: 'request',
      requestId: req.id,
      method: req.method,
      path: req.originalUrl.split('?')[0],
      status: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
      uid: req.user?.uid || null
    }));
  });
  next();
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'indemnity-api', time: new Date().toISOString() });
});

app.use('/api', apiLimiter);
app.use('/api/public', publicRouter);
app.use('/api/auth', authRouter);
app.use('/api/claims', claimsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/account', accountRouter);
app.use('/api/staff/citizens', citizensRouter);
app.use('/api/staff', staffRouter);
app.use('/api/super-admin/employees', employeesRouter);
app.use('/api/super-admin/audit', auditRouter);
app.use('/api/super-admin/reset-everything', resetRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
