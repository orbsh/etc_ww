function objWalker (obj, fn, path=[]) {
    let cr = Object.keys(obj)
    for ( let i of cr ) {
        let c = obj[i]
        if (typeof c === 'object') {
            obj[i] = objWalker(c, fn, [...path, i])
        } else {
            obj[i] = fn(path, i, c)
        }
    }
    return obj
}

class Etcdc {
    constructor(ws, prefix, cfg){
        this.ws = ws
        this.prefix = prefix
        this.cfg = cfg
        ws.onmessage = x => this.handler(x)
    }
    handler(x){
        let {typ, ...pld} = JSON.parse(x.data)
        if (typ==='succ') console.log(pld.msg)
        if (typ==='err') throw new Error(pld.msg)
        if (typ==='upd') {
            let {key, val} = pld
            let path = key.split('/').slice(this.prefix.length)
            console.log(`${path} update: ${val}`)
            path.reduce((acc, x, ix, p) => {
                if (ix+1 === p.length) {
                    acc[x] = val
                } else {
                    return acc[x]
                }
            }, this.cfg)
        }
        if (typ==='regSucc') {
            this.watchAll()
        }
    }
    emit(typ, payload) {
        this.ws.send(JSON.stringify({typ, ...payload}))
        return this
    }
    reg(name, password) {
        this.emit('reg', {name, password})
        return this
    }
    watchAll(){
        objWalker(this.cfg, (path, k, v) => {
            this.watch([...this.prefix, ...path, k].join('/'))
        })
        return this
    }
    watch(...keys) {
        this.emit('watch', {keys})
        return this
    }
}

module.exports = { Etcdc }