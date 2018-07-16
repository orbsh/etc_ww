const adapter = require('./adapter')
const WebSocketClient = require('websocket').client
const client = new WebSocketClient()

module.exports = ({cfg, url='ws://localhost:3379', name, password, prefix}) => {
    client.on('connect', conn => {
        let {init, dispatcher} = adapter({
            name, password, prefix,
            sender: x => conn.sendUTF(JSON.stringify(x))
        })
        conn.on('message', dispatcher(cfg, msg => JSON.parse(msg.utf8Data)))
        init(conn)
    })
    client.connect(url)
    return cfg
}