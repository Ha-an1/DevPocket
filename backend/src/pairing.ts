import { FastifyInstance } from 'fastify';
import prisma from './db';
import crypto from 'crypto';

export const setupPairing = (server: FastifyInstance) => {

    // 1. Agent calls this to get a pairing code
    // Now supports Authenticated Agents (Device ID provided)
    server.post('/pairing/init', async (request, reply) => {
        const { deviceName, publicKey, deviceId } = request.body as any;

        try {
            let device;

            if (deviceId) {
                // Check if device exists
                device = await prisma.device.findUnique({ where: { id: deviceId } });

                // If not found (maybe first time but claimed ID?), create it
                if (!device) {
                    device = await prisma.device.create({
                        data: {
                            id: deviceId,
                            name: deviceName || 'Unnamed Device',
                            type: 'DESKTOP',
                            publicKey: publicKey || null,
                            isTrusted: false
                        }
                    });
                }
            } else {
                // Fallback to creating new (Old flow)
                device = await prisma.device.create({
                    data: {
                        name: deviceName || 'Unnamed Device',
                        type: 'DESKTOP',
                        publicKey: publicKey || null,
                        isTrusted: false
                    }
                });
            }

            // Generate a 6-digit code
            const code = crypto.randomInt(100000, 999999).toString();

            // Store code (Delete old codes for this device first to avoid duplicates/confusion?)
            await prisma.pairingCode.deleteMany({ where: { deviceId: device.id } });

            await prisma.pairingCode.create({
                data: {
                    code,
                    deviceId: device.id,
                    expiresAt: new Date(Date.now() + 10 * 60 * 1000) // 10 mins
                }
            });

            return { code, deviceId: device.id };

        } catch (err) {
            server.log.error(err);
            return reply.code(500).send({ error: 'Internal Server Error' });
        }
    });

    // 2. Mobile (Authenticated) calls this to claim the device
    server.post('/pairing/verify', {
        onRequest: [async (req, rep) => await req.jwtVerify()]
    }, async (request, reply) => {
        const { code } = request.body as any;
        const user = request.user as any;

        if (!code) return reply.code(400).send({ error: 'Code required' });

        try {
            const pairingRecord = await prisma.pairingCode.findUnique({
                where: { code },
                include: { device: true }
            });

            if (!pairingRecord) {
                return reply.code(404).send({ error: 'Invalid code' });
            }

            if (new Date() > pairingRecord.expiresAt) {
                return reply.code(400).send({ error: 'Code expired' });
            }

            if (pairingRecord.device.userId) {
                return reply.code(409).send({ error: 'Device already claimed' });
            }

            // Link Device to User
            await prisma.device.update({
                where: { id: pairingRecord.deviceId },
                data: {
                    userId: user.id,
                    isTrusted: true
                }
            });

            // Clean up code
            await prisma.pairingCode.delete({ where: { id: pairingRecord.id } });

            return { success: true, deviceId: pairingRecord.deviceId };

        } catch (err) {
            server.log.error(err);
            return reply.code(500).send({ error: 'Pairing failed' });
        }
    });

    // 3. Agent polls this to check if claimed
    server.get('/pairing/status', async (request, reply) => {
        const { deviceId } = request.query as any;

        if (!deviceId) return reply.code(400).send({ error: 'deviceId required' });

        try {
            const device = await prisma.device.findUnique({
                where: { id: deviceId }
            });

            if (!device) return reply.code(404).send({ error: 'Device not found' });

            if (device.userId) {
                // Claimed! Issue token.
                const token = server.jwt.sign({
                    id: device.userId, // Subject is User? Or ensure Role distinguishes.
                    role: 'agent',
                    deviceId: device.id
                });

                // Fetch user email for display if needed
                const user = await prisma.user.findUnique({ where: { id: device.userId } });

                return {
                    status: 'claimed',
                    token,
                    user: { email: user?.email }
                };
            } else {
                return { status: 'waiting' };
            }

        } catch (err) {
            server.log.error(err);
            return reply.code(500).send({ error: 'Internal Error' });
        }
    });

    // 4. Mobile calls this to list their Desktop Agents
    server.get('/devices', {
        onRequest: [async (req, rep) => await req.jwtVerify()]
    }, async (request, reply) => {
        const user = request.user as any;
        try {
            const devices = await prisma.device.findMany({
                where: {
                    userId: user.id,
                    type: 'DESKTOP'
                },
                select: {
                    id: true,
                    name: true,
                    lastSeen: true,
                    isTrusted: true
                }
            });
            return devices;
        } catch (err) {
            server.log.error(err);
            return reply.code(500).send({ error: 'Internal Error' });
        }
    });
};
