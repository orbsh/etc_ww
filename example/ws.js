const adapter = require('../adapter')
const WebSocketClient = require('websocket').client
const repl = require('repl')

let data = {
    a: 1,
    b: {
        d: 4,
        e: 5,
        f: {
            h: 6
        },
        g: [7,8,9]
    },
    c: [1,2,3]
}
let client = new WebSocketClient('ws://localhost:3379')
let {init, dispatcher} = adapter({
    name: 'foo',
    password: 'bar',
    prefix: 'a/b/c',
    sender: x => client.sendUTF(x)
})
client.on('connect', conn => {
    conn.onmessage(dispatcher(data))
    init(conn)
    repl.start('a > ').context.a = a
})


