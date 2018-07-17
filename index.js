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

const rmpfx = require('./lib/rmPrefix')

let connections = new Map()
let agents = new WeakMap()
let watches = {}
watches.set = async (k, v) => {
    let old = await watches.get(k) || new Set()
    let n = JSON.stringify([...old.add(v)])
    await client.put(`watches/${k}`).value(n)
}
watches.get = async k => {
    let r = await client.get(`watches/${k}`)
    if (!r) return
    return new Set(JSON.parse(r))
}

let WATCH_SHOULD_INIT = true
let dispatcher = (conn, payload) => {
    let {typ, ...x} = payload
    ;({
        async reg({name, password}) {
            // {typ:'reg', name:'foo', password:''}
            let token = await client.get(`users/${name}`).string()
            if (!token) {
                let salt = Math.random().toString(36).slice(2,10)
                let pwd = `${salt}:${verify(salt, password)}`
                await client.put(`users/${name}`).value(pwd)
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

            let whs = await watches.get(prefix)
            if (WATCH_SHOULD_INIT || !whs) {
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
                                for (let user of whs.values()){
                                    let conn = connections.get(user)
                                    if (!conn) continue
                                    conn.sendUTF(JSON.stringify({
                                        typ:'upd', prefix, val
                                    }))
                                }
                            })
                            .on('delete', async res => {
                                let key = rmpfx(prefix)(res.key.toString())
                                for (let user of whs.values()){
                                    let conn = connections.get(user)
                                    if (!conn) continue
                                    conn.sendUTF(JSON.stringify({
                                        typ:'del', prefix, key
                                    }))
                                }
                            })
                    })
                WATCH_SHOULD_INIT = false
            }
            let u = agents.get(conn)
            watches.set(prefix, u)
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