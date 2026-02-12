import fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import { setupWebSockets } from './socket';
import { setupAuth } from './auth';
import { setupPairing } from './pairing';

const server = fastify({ logger: true });

const start = async () => {
  try {
    // Register plugins
    await server.register(cors, { origin: '*' });
    await server.register(jwt, { secret: process.env.JWT_SECRET || 'supersecret' });

    // Setup Auth Routes
    setupAuth(server);
    setupPairing(server);

    // Health check
    server.get('/ping', async () => {
      return { status: 'ok' };
    });

    // Wait for Fastify to bootstrap to access server.server
    await server.ready();

    // Attach WebSocket Server
    setupWebSockets(server.server, server);

    const port = parseInt(process.env.PORT || '3000');

    // Listen
    await server.listen({ port, host: '0.0.0.0' });
    console.log(`Server listening on port ${port}`);

  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

start();
