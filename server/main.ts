import { gameServer, publicOrigin } from './http.js'

const port = Number(process.env.PORT ?? 5181)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT')

// The public HTTPS endpoint, when configured, belongs to a local reverse proxy.
const origin = publicOrigin(process.env.PUBLIC_ORIGIN)
const server = gameServer(origin)
server.listen(port, '127.0.0.1', () => console.log('Game server listening on loopback port', port))
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close())
