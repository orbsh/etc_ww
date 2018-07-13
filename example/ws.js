a = new WebSocket('ws://localhost:3379')

a.onmessage = x => console.log(x.data)

a.send(JSON.stringify({typ:'reg', name:'foo', password:'bar'}))

a.send(JSON.stringify({typ:'watch', keys:['/a']}))