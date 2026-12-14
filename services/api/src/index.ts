import { createApp } from './app';
import { env } from './config/env';
import { RbacBootstrapService } from './modules/rbac/rbac.bootstrap';

async function startServer() {
  try {
    await RbacBootstrapService.ensureBootstrap();
  } catch (error) {
    console.error('Failed to run RBAC bootstrap:', error);
  }

  const app = createApp();

  const server = app.listen(env.port, () => {
    console.log(`🚀 NxtOpp API Server running on port ${env.port} in ${env.nodeEnv} mode`);
    console.log(`📡 Health endpoint: http://localhost:${env.port}/health`);
    console.log(`🌐 Base API: http://localhost:${env.port}/api/v1`);
  });

  process.on('SIGTERM', () => {
    console.log('SIGTERM signal received: closing HTTP server');
    server.close(() => {
      console.log('HTTP server closed');
    });
  });
}

startServer();
