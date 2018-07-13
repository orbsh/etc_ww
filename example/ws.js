const client = require('websocket').client()
const { Etcdc } = require('../client')

class wsAdp {
    constructor(url) {
        this.ws = new client()
        this.conn
        this.ws.on('connect', (conn) => {
            conn.on('message', this.onmessage)
            this.conn = conn
        })
    }
    send(...x){
        this.conn.sendUTF(...x)
    }
}

let a = new Etcdc(
    new wsAdp('ws://localhost:3379'),
    ['a', 'b', 'c'],
    {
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
)