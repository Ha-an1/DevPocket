import { FastifyInstance } from 'fastify';
import { WebSocket, WebSocketServer } from 'ws';
import { IncomingMessage } from 'http';

interface AgentSession {
    socket: WebSocket;
    userId: string;
    deviceId: string;
}

interface ClientSession {
    socket: WebSocket;
    userId: string;
}

// Store active sessions
const agents = new Map<string, AgentSession>(); // deviceId -> Session
const clients = new Set<ClientSession>();

export const setupWebSockets = (httpServer: any, fastify: FastifyInstance) => {

    const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

    console.log('WebSocket Server attached to /ws');

    wss.on('connection', (socket: WebSocket, req: IncomingMessage) => {
        let session: AgentSession | ClientSession | null = null;

        socket.on('message', (message: any) => {
            try {
                const data = JSON.parse(message.toString());

                if (data.type === 'AUTH') {
                    try {
                        const decoded = fastify.jwt.verify(data.token) as any;
                        const userId = decoded.id || decoded.username; // Normalize to ID

                        if (decoded.role === 'agent') {
                            const deviceId = decoded.deviceId;
                            const agentSession: AgentSession = { socket, userId, deviceId };
                            agents.set(deviceId, agentSession);
                            session = agentSession;

                            console.log(`Agent registered: ${deviceId} for user ${userId}`);
                            socket.send(JSON.stringify({ type: 'AUTH_SUCCESS', message: 'Agent registered' }));

                            // Notify user's clients
                            notifyClients(userId);

                        } else {
                            const clientSession: ClientSession = { socket, userId };
                            clients.add(clientSession);
                            session = clientSession;

                            console.log(`Mobile registered: ${userId}`);
                            sendDeviceList(clientSession);
                        }
                    } catch (err) {
                        console.error('Token verification failed', err);
                        socket.send(JSON.stringify({ type: 'ERROR', message: 'Invalid token' }));
                        socket.close();
                    }
                    return;
                }

                if (!session) {
                    socket.send(JSON.stringify({ type: 'ERROR', message: 'Not authenticated' }));
                    return;
                }

                // Routing logic
                if ('deviceId' in session) {
                    // It's an Agent
                    // Forward OUTPUT, RESULT, FS_RESPONSE, TERM_OUTPUT
                    if (['OUTPUT', 'RESULT', 'FS_RESPONSE', 'TERM_OUTPUT', 'TERM_EXIT', 'TERM_ERROR'].includes(data.type)) {
                        broadcastToUser(session.userId, data);
                    }
                } else {
                    // It's a Client (Mobile)
                    if (['EXECUTE', 'FS_LIST', 'FS_READ', 'FS_WRITE', 'FS_DELETE', 'FS_MKDIR', 'FS_CREATE', 'FS_RENAME', 'TERM_INIT', 'TERM_INPUT', 'TERM_RESIZE', 'TERM_KILL'].includes(data.type)) {
                        const targetDeviceId = data.deviceId;
                        const agent = agents.get(targetDeviceId);

                        // Security check: Agent must belong to User
                        if (agent && agent.userId === session.userId) {
                            if (agent.socket.readyState === WebSocket.OPEN) {
                                // Inject requestedBy for audit/tracking
                                data.requestedBy = session.userId;
                                agent.socket.send(JSON.stringify(data));
                            } else {
                                socket.send(JSON.stringify({ type: 'ERROR', message: 'Agent offline' }));
                            }
                        } else {
                            socket.send(JSON.stringify({ type: 'ERROR', message: 'Agent not found or access denied' }));
                        }
                    }
                }

            } catch (err) {
                console.error('WS Error', err);
            }
        });

        socket.on('close', () => {
            if (session) {
                if ('deviceId' in session) {
                    agents.delete(session.deviceId);
                    notifyClients(session.userId);
                } else {
                    clients.delete(session);
                }
            }
        });

        socket.on('error', (err) => {
            console.error('Socket error:', err);
        });
    });

    function getUserAgents(userId: string) {
        const userAgents: string[] = [];
        for (const agent of agents.values()) {
            if (agent.userId === userId) {
                userAgents.push(agent.deviceId);
            }
        }
        return userAgents;
    }

    function sendDeviceList(client: ClientSession) {
        const list = getUserAgents(client.userId);
        if (client.socket.readyState === WebSocket.OPEN) {
            client.socket.send(JSON.stringify({ type: 'AUTH_SUCCESS', list }));
        }
    }

    function notifyClients(userId: string) {
        for (const client of clients) {
            if (client.userId === userId) {
                sendDeviceList(client);
            }
        }
    }

    function broadcastToUser(userId: string, data: any) {
        for (const client of clients) {
            if (client.userId === userId && client.socket.readyState === WebSocket.OPEN) {
                client.socket.send(JSON.stringify(data));
            }
        }
    }
};
