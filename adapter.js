const WebSocketClient = require('websocket').client

class NodeAdapter {
    constructor(url, ...x) {
        let client = new WebSocketClient()
        this.ws = client
        this.conn = null
        let that = this
        client.on('connect', function(conn) {
            console.log('WebSocket Client Connected');
            conn.on('error', function(error) {
                console.log("Connection Error: " + error.toString());
            });
            conn.on('close', function() {
                console.log('echo-protocol Connection Closed');
            });
            conn.on('message', that.onmessage)
            that.conn = conn
        })
        this.ws.connect(url, ...x)
    }
    send(...x){
        if (this.conn.connected) {
            this.conn.sendUTF(...x)
        }
        return this
    }
}

module.exports = { NodeAdapter }