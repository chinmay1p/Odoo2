import { WebSocketServer } from 'ws';

const userSockets = new Map(); // userId -> Set<WebSocket>
const projectSockets = new Map(); // projectId -> Set<WebSocket>

function addToMap(map, key, ws) {
	if (!map.has(key)) map.set(key, new Set());
	map.get(key).add(ws);
}

function removeFromAll(ws) {
	for (const set of userSockets.values()) set.delete(ws);
	for (const set of projectSockets.values()) set.delete(ws);
}

export function initWebsocket(server) {
	const wss = new WebSocketServer({ server, path: '/ws' });

	wss.on('connection', (ws) => {
		ws.isAlive = true;
		ws.on('pong', () => (ws.isAlive = true));

		ws.on('message', (raw) => {
			try {
				const msg = JSON.parse(raw.toString());
				if (msg.type === 'subscribe') {
					if (msg.userId) addToMap(userSockets, String(msg.userId), ws);
					if (msg.projectId) addToMap(projectSockets, String(msg.projectId), ws);
					ws.send(JSON.stringify({ type: 'subscribed', userId: msg.userId, projectId: msg.projectId }));
				}
			} catch (err) {
				// Ignore malformed JSON messages
			}
		});

		ws.on('close', () => removeFromAll(ws));
	});

	// Heartbeat
	const interval = setInterval(() => {
		wss.clients.forEach((ws) => {
			if (ws.isAlive === false) return ws.terminate();
			ws.isAlive = false;
			ws.ping(() => {});
		});
	}, 30000);

	wss.on('close', () => clearInterval(interval));

	return wss;
}

function sendSet(set, payload) {
	if (!set) return;
	for (const ws of set) {
		if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(payload));
	}
}

export function publishEvent({ type, userId, projectId, payload }) {
	if (userId) sendSet(userSockets.get(String(userId)), { type, ...payload });
	if (projectId) sendSet(projectSockets.get(String(projectId)), { type, ...payload });
}
