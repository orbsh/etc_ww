const adapter = require('../lib/adapter')
const WebSocketClient = require('websocket').client
const repl = require('repl')
const r = repl.start('==> ')

let data = {}
let client = new WebSocketClient()
client.on('connect', conn => {
    console.log('...online')

    let {init, dispatcher} = adapter({
        name: 'foo1',
        password: 'bar2',
        prefix: 'a/b/c',
        sender: x => conn.sendUTF(JSON.stringify(x))
    })
    conn.on('message', dispatcher(data, msg => JSON.parse(msg.utf8Data)))
    init(conn)

    Object.assign(r.context, {conn, init, dispatcher})

})
client.connect('ws://localhost:3379')

Object.assign(r.context, {client, data})

process.on('uncaughtException', console.log.bind(console))