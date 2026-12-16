import { createServer } from 'http';
import { app } from './app';
import { env } from './config/env';
import { initSocket } from './socket';

const server = createServer(app);
initSocket(server);
server.listen(env.port, () => console.log(`ThinkNest API listening on http://localhost:${env.port}`));
