import 'dotenv/config';
import app from './app.js';
import { initWebsocket } from './websocket/index.js';
import { initializeSlack } from './utils/slack.js';
import { initializeGitHub } from './utils/github.js';

const port = process.env.PORT || 4000;
const server = app.listen(port, () => {
	// eslint-disable-next-line no-console
	console.log(`API listening on http://localhost:${port}`);
});

initWebsocket(server);
initializeSlack();
initializeGitHub();
