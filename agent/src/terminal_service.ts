import * as pty from 'node-pty';
import { WebSocket } from 'ws';
import os from 'os';
import { getWorkspaceRoot } from './fs_service';

// Config
const SHELL = os.platform() === 'win32' ? 'powershell.exe' : 'bash';

interface TerminalSession {
    ptyProcess: pty.IPty;
    history: string;
}

// Store active terminals
// executionId -> Session
const terminals = new Map<string, TerminalSession>();

export function handleTerminalRequest(request: any, socket: WebSocket) {
    const { type, executionId, requestedBy, data, cols, rows } = request;

    switch (type) {
        case 'TERM_INIT':
            createTerminal(executionId, requestedBy, socket, cols, rows);
            break;
        case 'TERM_INPUT':
            writeTerminal(executionId, data);
            break;
        case 'TERM_RESIZE':
            resizeTerminal(executionId, cols, rows);
            break;
        case 'TERM_KILL':
            killTerminal(executionId);
            break;
    }
}

function createTerminal(id: string, user: string, socket: WebSocket, cols: number = 80, rows: number = 24) {
    if (terminals.has(id)) {
        console.log(`Terminal ${id} already exists. Re-attaching?`);
        // Reconnect? or Error?
        // For MVP, if it exists, maybe just ensure it's sending data to this socket?
        return;
    }

    console.log(`Creating terminal ${id} for user ${user} with cols=${cols} rows=${rows}`);
    console.log(`Shell: ${SHELL}, CWD: ${getWorkspaceRoot()}`);

    try {
        const ptyProcess = pty.spawn(SHELL, [], {
            name: 'xterm-color',
            cols: cols || 80,
            rows: rows || 24,
            cwd: getWorkspaceRoot(), // Use dynamic root
            env: process.env as any
        });

        terminals.set(id, { ptyProcess, history: '' });
        console.log(`Terminal ${id} PTY spawned successfully. PID: ${ptyProcess.pid}`);

        ptyProcess.onData((data) => {
            if (socket.readyState === WebSocket.OPEN) {
                socket.send(JSON.stringify({
                    type: 'TERM_OUTPUT',
                    executionId: id,
                    data: data,
                    requestedBy: user
                }));
            }
        });

        ptyProcess.onExit(({ exitCode, signal }) => {
            console.log(`Terminal ${id} exited with ${exitCode} signal=${signal}`);
            terminals.delete(id);
            if (socket.readyState === WebSocket.OPEN) {
                socket.send(JSON.stringify({
                    type: 'TERM_EXIT',
                    executionId: id,
                    exitCode,
                    requestedBy: user
                }));
            }
        });

    } catch (err: any) {
        console.error('Failed to spawn terminal:', err);
        if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({
                type: 'TERM_ERROR',
                executionId: id,
                error: err.message || 'Failed to spawn terminal',
                requestedBy: user
            }));
        }
    }
}

function writeTerminal(id: string, data: string) {
    const terminal = terminals.get(id);
    if (terminal) {
        terminal.ptyProcess.write(data);
    }
}

function resizeTerminal(id: string, cols: number, rows: number) {
    const terminal = terminals.get(id);
    if (terminal) {
        terminal.ptyProcess.resize(cols, rows);
    }
}

function killTerminal(id: string) {
    const terminal = terminals.get(id);
    if (terminal) {
        terminal.ptyProcess.kill();
        terminals.delete(id);
    }
}
