import { FastifyInstance } from 'fastify';
import prisma from './db';
import bcrypt from 'bcryptjs';

export const setupAuth = (server: FastifyInstance) => {

    // Register User
    server.post('/auth/register', async (request, reply) => {
        const { email, password } = request.body as any;

        if (!email || !password) {
            return reply.code(400).send({ error: 'Email and password required' });
        }

        try {
            const existingUser = await prisma.user.findUnique({ where: { email } });
            if (existingUser) {
                return reply.code(409).send({ error: 'User already exists' });
            }

            const hashedPassword = await bcrypt.hash(password, 10);
            const user = await prisma.user.create({
                data: {
                    email,
                    password: hashedPassword
                }
            });

            return { id: user.id, email: user.email };
        } catch (err) {
            server.log.error(err);
            return reply.code(500).send({ error: 'Internal Server Error' });
        }
    });

    // Login User
    server.post('/auth/login', async (request, reply) => {
        const { email, password, deviceId } = request.body as any;
        console.log(`[AUTH] Login attempt for: ${email}`);

        if (!email || !password) {
            return reply.code(400).send({ error: 'Email and password required' });
        }

        try {
            const user = await prisma.user.findUnique({ where: { email } });
            if (!user) {
                console.log(`[AUTH] User not found: ${email}`);
                return reply.code(401).send({ error: 'Invalid credentials' });
            }

            const validPassword = await bcrypt.compare(password, user.password);
            if (!validPassword) {
                console.log(`[AUTH] Password mismatch for: ${email}`);
                return reply.code(401).send({ error: 'Invalid credentials' });
            }

            console.log(`[AUTH] Login success for: ${email}`);

            // Generate JWT
            const role = (request.body as any).role || 'mobile';
            const token = server.jwt.sign({
                id: user.id,
                email: user.email,
                role,
                deviceId: deviceId || 'unknown'
            });

            // Create or update session
            // For MVP, just return token. Later store in Session table.

            return { token, user: { id: user.id, email: user.email } };

        } catch (err) {
            server.log.error(err);
            return reply.code(500).send({ error: 'Internal Server Error' });
        }
    });

    // Get Current User
    server.get('/auth/me', {
        onRequest: [async (request, reply) => {
            try {
                await request.jwtVerify();
            } catch (err) {
                reply.send(err);
            }
        }]
    }, async (request, reply) => {
        const user = request.user as any;
        return { user };
    });
};
