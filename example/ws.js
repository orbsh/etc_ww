const { Etcdc } = require('../client')
const { NodeAdapter } = require('../adapter')
const repl = require('repl')

let ws = new NodeAdapter('ws://localhost:3379')
//let ws = new WebSocket('ws://localhost:3379')
let a = new Etcdc(
    ws,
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
a.reg('foo', 'bar')

repl.start('a > ').context.a = a