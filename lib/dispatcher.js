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

const conf = require('./conf')
const rmpfx = require('./rmPrefix')
const { Etcd3 } = require('etcd3');
const client = new Etcd3(conf.etcd);
const {sign, verify} = require('./sign')

let dispatcher = (conn, payload) => {
    let {typ, ...x} = payload
    ;({
        async reg({name, password}) {
            // {typ:'reg', name:'foo', password:''}
            let token = await client.get(`users/${name}`).string()
            if (!token) {
                let pwd = sign(password)
                await client.put(`users/${name}`).value(pwd)
            } else {
                if (!verify(password, token)) {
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
                                let whs = await watches.get(prefix)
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
                                let whs = await watches.get(prefix)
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

module.exports = dispatcher