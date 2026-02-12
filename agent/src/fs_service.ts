import fs from 'fs';
import path from 'path';
import os from 'os';

// Configurable workspace root
// Default to a folder in User Profile
// Configurable workspace root
let workspaceRoot: string = process.env.WORKSPACE_ROOT
    ? path.resolve(process.env.WORKSPACE_ROOT)
    : path.join(os.homedir(), '.devpocket', 'workspace');

export function setWorkspaceRoot(newPath: string) {
    workspaceRoot = path.resolve(newPath);
    if (!fs.existsSync(workspaceRoot)) {
        fs.mkdirSync(workspaceRoot, { recursive: true });
    }
}

export function getWorkspaceRoot() {
    return workspaceRoot;
}

// Ensure root exists
if (!fs.existsSync(workspaceRoot)) {
    fs.mkdirSync(workspaceRoot, { recursive: true });
}

export interface FsRequest {
    type: 'FS_LIST' | 'FS_READ' | 'FS_WRITE' | 'FS_DELETE' | 'FS_MKDIR' | 'FS_RENAME' | 'FS_CREATE';
    path: string;
    newPath?: string; // For RENAME
    isDirectory?: boolean; // For CREATE
    content?: string; // For WRITE
    requestId: string;
    deviceId?: string;
}

export interface FsResponse {
    type: 'FS_RESPONSE';
    requestId: string;
    status: 'success' | 'error';
    data?: any;
    error?: string;
}

function resolvePath(requestedPath: string): string {
    // Resolve relative to root
    const root = getWorkspaceRoot();
    const absolutePath = path.resolve(root, requestedPath);

    // Security Check: Must start with WORKSPACE_ROOT
    if (!absolutePath.startsWith(root)) {
        throw new Error(`Access Denied: Path traversal detected. Root: ${root}, Req: ${requestedPath}`);
    }

    return absolutePath;
}

export function handleFsRequest(req: FsRequest): FsResponse {
    try {
        const fullPath = resolvePath(req.path);

        switch (req.type) {
            case 'FS_LIST': {
                if (!fs.existsSync(fullPath)) throw new Error('Path does not exist');
                const stats = fs.statSync(fullPath);
                if (!stats.isDirectory()) {
                    // If it's a file, return basic info or parent dir? 
                    // Usually LIST is for directories.
                    throw new Error('Not a directory');
                }

                const files = fs.readdirSync(fullPath, { withFileTypes: true }).map(dirent => ({
                    name: dirent.name,
                    isDirectory: dirent.isDirectory(),
                    size: dirent.isDirectory() ? 0 : fs.statSync(path.join(fullPath, dirent.name)).size
                }));

                return { type: 'FS_RESPONSE', requestId: req.requestId, status: 'success', data: files };
            }

            case 'FS_READ': {
                if (!fs.existsSync(fullPath)) throw new Error('File does not exist');
                const content = fs.readFileSync(fullPath, 'utf-8');
                return { type: 'FS_RESPONSE', requestId: req.requestId, status: 'success', data: content };
            }

            case 'FS_WRITE': {
                if (req.content === undefined) throw new Error('Content required');
                fs.writeFileSync(fullPath, req.content, 'utf-8');
                return { type: 'FS_RESPONSE', requestId: req.requestId, status: 'success' };
            }

            case 'FS_MKDIR': {
                fs.mkdirSync(fullPath, { recursive: true });
                return { type: 'FS_RESPONSE', requestId: req.requestId, status: 'success' };
            }

            case 'FS_DELETE': {
                if (!fs.existsSync(fullPath)) return { type: 'FS_RESPONSE', requestId: req.requestId, status: 'success' };
                const stats = fs.statSync(fullPath);
                if (stats.isDirectory()) {
                    fs.rmSync(fullPath, { recursive: true, force: true });
                } else {
                    fs.unlinkSync(fullPath);
                }
                return { type: 'FS_RESPONSE', requestId: req.requestId, status: 'success' };
            }

            case 'FS_RENAME': {
                if (!req.newPath) throw new Error('New path required');
                const newFullPath = resolvePath(req.newPath); // Ensure new path is also safe
                if (fs.existsSync(newFullPath)) throw new Error('Destination already exists');
                fs.renameSync(fullPath, newFullPath);
                return { type: 'FS_RESPONSE', requestId: req.requestId, status: 'success' };
            }

            case 'FS_CREATE': {
                // Determine if folder or file based on extension or explicit type?
                // For now, let's assume if it ends in / it's a folder, or based on req flag
                const isDir = req.isDirectory;

                if (fs.existsSync(fullPath)) throw new Error('Path already exists');

                if (isDir) {
                    fs.mkdirSync(fullPath, { recursive: true });
                } else {
                    fs.writeFileSync(fullPath, '', 'utf-8');
                }
                return { type: 'FS_RESPONSE', requestId: req.requestId, status: 'success' };
            }

            default:
                throw new Error('Unknown FS command');
        }

    } catch (err: any) {
        return {
            type: 'FS_RESPONSE',
            requestId: req.requestId,
            status: 'error',
            error: err.message
        };
    }
}
