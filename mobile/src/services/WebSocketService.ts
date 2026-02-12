import AsyncStorage from '@react-native-async-storage/async-storage';

type Listener = (data: any) => void;

class WebSocketService {
    private socket: WebSocket | null = null;
    private listeners: Listener[] = [];
    private backendUrl: string | null = null;
    private token: string | null = null;
    private isConnected: boolean = false;

    // Singleton instance
    private static instance: WebSocketService;

    private constructor() { }

    public static getInstance(): WebSocketService {
        if (!WebSocketService.instance) {
            WebSocketService.instance = new WebSocketService();
        }
        return WebSocketService.instance;
    }

    public connect(): Promise<void> {
        return new Promise((resolve) => {
            if (this.socket && this.socket.readyState === WebSocket.OPEN) {
                resolve();
                return;
            }

            // If already connecting, we could append to a queue of resolvers, but for now simple retry or just waiting logic
            // Ideally we logic to handle multiple callers.
            // Let's just create a new one if not open/connecting, or attach listener if connecting?
            // For simplicity in this bug fix, let's just create logic that waits.

            AsyncStorage.getItem('backendUrl').then(url => {
                this.backendUrl = url;
                return AsyncStorage.getItem('token');
            }).then(token => {
                this.token = token;

                if (!this.backendUrl || !this.token) {
                    console.log('Missing credentials for WS');
                    resolve(); // Resolve anyway? Or reject?
                    return;
                }

                const wsUrl = this.backendUrl.replace('http', 'ws') + '/ws';
                console.log(`Connecting to ${wsUrl}`);

                // Close existing if open (handled above) or closed
                if (this.socket) {
                    this.socket.close();
                }

                this.socket = new WebSocket(wsUrl);

                this.socket.onopen = () => {
                    console.log('WS Connected');
                    this.isConnected = true;
                    this.send({
                        type: 'AUTH',
                        token: this.token
                    });
                    resolve();
                };

                this.socket.onmessage = (event) => {
                    try {
                        const data = JSON.parse(event.data);
                        this.notifyListeners(data);
                    } catch (err) {
                        console.error('WS Message Parse Error', err);
                    }
                };

                this.socket.onclose = () => {
                    console.log('WS Disconnected');
                    this.isConnected = false;
                    this.socket = null;
                };

                this.socket.onerror = (err) => {
                    console.log('WS Error', err);
                    // Should we resolve if error?
                };
            });
        });
    }

    public send(data: any) {
        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify(data));
        } else {
            console.warn('WS not connected, cannot send', data);
        }
    }

    public addListener(listener: Listener) {
        this.listeners.push(listener);
        return () => {
            this.listeners = this.listeners.filter(l => l !== listener);
        };
    }

    private notifyListeners(data: any) {
        this.listeners.forEach(l => l(data));
    }

    public disconnect() {
        if (this.socket) {
            this.socket.close();
        }
    }
}

export default WebSocketService.getInstance();
