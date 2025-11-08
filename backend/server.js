import 'dotenv/config';
import app from './app.js';
import { initWebsocket } from './websocket/index.js';

const port = process.env.PORT || 4000;
const server = app.listen(port, () => {
	// eslint-disable-next-line no-console
	console.log(`API listening on http://localhost:${port}`);
});

initWebsocket(server);
