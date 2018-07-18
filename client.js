const adapter = require('./lib/adapter')
const WebSocketClient = require('websocket').client

module.exports = ({cfg, url='ws://localhost:3379', name, password, prefix, updater, commit}) => {
    function reconnect(e) {
        console.log(`${e.errno}. Reconnect will be attempted in 1 second.`)
        setTimeout(start, 1000)
    }
    function start () {
        const client = new WebSocketClient()
        client.on('connect', conn => {
            let {init, dispatcher} = adapter({
                name, password, prefix, updater, commit,
                sender: x => conn.sendUTF(JSON.stringify(x))
            })
            conn.on('message', dispatcher(cfg, msg => JSON.parse(msg.utf8Data)))
            init(conn)
            conn.on('close', reconnect)
            conn.on('error', reconnect)
        })
        client.on('connectFailed', reconnect)
        client.connect(url)
    }

    start()
    return cfg
}