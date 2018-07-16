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
let ws = new WebSocket('ws://localhost:3379')
let {init, dispatcher} = a({
    name: 'foo',
    password: 'bar',
    prefix: 'a/b/c',
    sender: x => ws.send(JSON.stringify(x))
})
ws.onmessage = dispatcher(data)
ws.onopen = init
