const toml = require('toml'), fs = require('fs'), path = require('path')
const conf = toml.parse( fs.readFileSync(path.resolve(__dirname, '..', 'conf.toml'), 'utf-8') )
const client = require('../client')
const repl = require('repl')
const r = repl.start('==> ')

let cfg = client({
    cfg: conf,
    name: 'foo',
    password: 'bar',
    prefix: 'test/etcd_ww',
    async updater(t, k, v) {
        console.log(t, ':', k, v)
    }
})

r.context.cfg = cfg