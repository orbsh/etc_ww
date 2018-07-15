#!/usr/bin/env node
const fs = require('fs'), path = require('path')
const toml = require('toml')
const conf = toml.parse( fs.readFileSync(path.resolve(__dirname, 'conf.toml'), 'utf-8') )
const { Etcd3 } = require('etcd3');
const client = new Etcd3(conf.etcd);

const crypto = require('crypto')
const verify = (salt, pwd) => crypto.createHmac('sha256', salt).update(pwd).digest('hex')

var WebSocketServer = require('websocket').server;
var http = require('http');

var server = http.createServer(function(request, response) {
    console.log((new Date()) + ' Received request for ' + request.url);
    response.writeHead(404);
    response.end();
});
server.listen(conf.port, function() {
    console.log((new Date()) + ` Server is listening on port ${conf.port}`);
});

wsServer = new WebSocketServer({
    httpServer: server,
    // You should not use autoAcceptConnections for production
    // applications, as it defeats all standard cross-origin protection
    // facilities built into the protocol and the browser.  You should
    // *always* verify the connection's origin and decide whether or not
    // to accept it.
    autoAcceptConnections: false
});


let connections = new Map()
let agents = new WeakMap()
const rmpfx = prefix => s => s.replace(new RegExp(`^${prefix}/`), '')
let watchs = {}
watchs.set = async (k, v) => {
    let old = await watchs.get(k) || new Set()
    let n = JSON.stringify([...old.add(v)])
    await client.put(`/watchs/${k}`).value(n)
}
watchs.get = async k => {
    let r = await client.get(`/watchs/${k}`)
    if (!r) return
    return new Set(JSON.parse(r))
}

let dispatcher = (conn, payload) => {
    let {typ, ...x} = payload
    ;({
        async reg({name, password}) {
            // {typ:'reg', name:'foo', password:''}
            let token = await client.get(`/users/${name}`).string()
            if (!token) {
                let salt = Math.random().toString(36).slice(2,10)
                let pwd = `${salt}:${verify(salt, password)}`
                await client.put(`/users/${name}`).value(pwd)
            } else {
                let [salt, pwd] = token.split(':')
                if (verify(salt, password)!==pwd) {
                    conn.sendUTF(JSON.stringify({
                        typ: 'err', msg: '注册失败'
                    }))
                    return
                }
            }
            agents.set(conn, name)
            connections.set(name, conn)
            conn.sendUTF(JSON.stringify({
                typ: 'regSucc', msg: '注册成功'
            }))
        },
        async watch({prefix}) {
            // {typ: 'watch', keys: ['a','b']}
            if (!agents.has(conn)) {
                conn.sendUTF(JSON.stringify({
                    typ: 'err', msg: '未注册'
                }))
                return
            }

            if (true) {
                client.watch()
                    .prefix(prefix)
                    .create()
                    .then(watcher => {
                        watcher
                            .on('disconnected', () => {

                            })
                            .on('connected', () => {

                            })
                            .on('put', async res => {
                                let k = rmpfx(prefix)(res.key.toString())
                                let v = res.value.toString()
                                let val = {[k]: v}
                                let us = await watchs.get(prefix)
                                for (let ua of us.values()){
                                    let u1 = connections.get(ua)
                                    if (!u1) continue
                                    u1.sendUTF(JSON.stringify({
                                        typ:'upd', prefix, val
                                    }))
                                }
                            })
                    })
            }
            let u = agents.get(conn)
            watchs.set(prefix, u)
            let v = await client.getAll().prefix(prefix)
            let val = {}
            Object.keys(v).forEach(k => {
                val[rmpfx(prefix)(k)] = v[k]
            })
            conn.sendUTF(JSON.stringify({typ:'upd', prefix, val}))
        }

    })[typ](x)
}

wsServer.on('request', function(request) {

    var connection = request.accept();
    console.log((new Date()) + ' Connection accepted.');
    connection.on('message', function(message) {
        if (message.type === 'utf8') {
            let d = JSON.parse(message.utf8Data)
            dispatcher(connection, d)
            //connection.sendUTF(message.utf8Data);
        }
        else if (message.type === 'binary') {
            console.log('Received Binary Message of ' + message.binaryData.length + ' bytes');
            connection.sendBytes(message.binaryData);
        }
    });
    connection.on('close', function(reasonCode, description) {
        console.log((new Date()) + ' Peer ' + connection.remoteAddress + ' disconnected.');
    });
});