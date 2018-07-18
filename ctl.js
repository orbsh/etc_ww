const program = require('commander');
const { Etcd3 } = require('etcd3');
const fs = require('fs')
    , path = require('path')
    , toml = require('toml')
    , yaml = require('js-yaml')
    , CWD = process.cwd()
    , walkObj = require('./lib/walkObject')
    , fillObj = require('./lib/fillObject')
    , rmpfx = require('./lib/rmPrefix')
    , child_process = require('child_process')

const loaders = {
    '.json'(path) {
        return require(path)
    },
    '.yml'(path){
        return yaml.load(fs.readFileSync(path, 'utf-8'))
    },
    '.toml'(path){
        return toml.parse(fs.readFileSync(path, 'utf-8'))
    }
}
function getPath(ph){
    return path.resolve(CWD, ph)
}
function loadCfg(ph) {
    let ext = path.parse(ph).ext.toLowerCase()
    return loaders[ext](ph)
}
function dumpCfg(obj, lv=3){
    return yaml.dump(obj, { "flowLevel": lv })
}
function outputToFile(f, txt, level) {
    let c = dumpCfg(txt, level)
    if (f) {
        fs.writeFileSync(getPath(f), c)
    } else {
        console.log(c)
    }
}

function boolToInt(v) {
    if (typeof v==='boolean') {
        v = v ? 1 : 0
    }
    return v
}

function put(client) {
    return async function(prefix, obj) {
        let w = []
        walkObj(obj, async (path, k, v)=>{
            w.push({k: [prefix, ...path, k].join('/'), v})
        })

        await client.stm().transact(tx => {
            return Promise.all(w.map(({k,v}) => tx.put(k).value(boolToInt(v)) ))
        })
    }
}

function get(client) {
    return async function(prefix) {
        let r = await client.getAll().prefix(prefix)
        let obj = {}
        Object.keys(r).forEach(k => {
            let rk = rmpfx(prefix)(k)
            let path = rk.split('/')
            fillObj(obj, path, r[k])
        })
        return obj
    }
}

async function handler({repl, config, upload, output, level, hosts, args:[prefix], livescript}) {
    if (prefix) {
        console.log('prefix :> ', prefix)
    } else {
        console.log('必须指定前缀!')
        return
    }

    let cfg = config ? loadCfg(getPath(config)) : loadCfg(path.resolve(__dirname, 'conf.toml')).etcd
    if (hosts) cfg.hosts = hosts

    const client = new Etcd3(cfg)
    let p = put(client), g = get(client)

    if (repl) {
        let { diff } = require('deep-diff')
        let { cloneDeep } = require('lodash')
        let rl = require('repl')
        let r
        if (livescript) {
            r = require('./lib/livescriptRepl')({
                repl: rl, prompt: '|> '
            })
        } else {
            r = rl.start({
                prompt: '> ',
                useGlobal: true
            })
        }
        const h = () => console.log(`
        put: p(prefix, cfg)
        get: g(prefix)
        `)
        r.defineCommand('[', {
            help: '[',
            action(x) {
                console.log(child_process.execSync(x).toString())
            }
        })
        let origin
        r.defineCommand('g', async pfx => {
            $ = await g(pfx || prefix)
            origin = cloneDeep($)
            console.log($)
        } )
        r.defineCommand('p', async pfx => {
            let px = pfx || prefix
            let x = diff(origin, $)
            if (!x) return
            let txs = client.stm().transact(tx => {
                let ps = x.map(({kind, path, rhs, index, item}) => {
                    if(!rhs && !item) return
                    let po = index ? [...path, index] : path
                    let k = [px, ...po].join('/')
                    if (item && item.kind === 'D' || kind==='D') {
                        console.log('del', k)
                        return tx.delete().key(k).exec()
                    } else {
                        if (item && item.kind==="N") {
                            path.push(index)
                            rhs = item.rhs
                        }
                        console.log('upd', k, rhs)
                        if (typeof rhs==='object') {
                            let w = []
                            walkObj(rhs, async (path1, k1, v)=>{
                                if (v) w.push({k: [px, ...path, ...path1, k1].join('/'), v})
                            })
                            let ps1 = w.map(({k,v}) => tx.put(k).value(boolToInt(v)) )
                            return Promise.all(ps1)
                        } else {
                            return tx.put(k).value(boolToInt(rhs))
                        }
                    }
                } )
                return Promise.all(ps)
            })

            let rv = await txs
            origin = cloneDeep($)
        })
        r.defineCommand('d', () => {
            diff(origin, $).map(x => console.log(x))
        })
        Object.assign(r.context, {p, g, h})
    } else if (upload) {
        await p(prefix, loadCfg(getPath(upload)))
    } else {
        let obj = await g(prefix)
        outputToFile(output, obj, level)
    }
}


program
  .version('0.1.0')
  .option('-r, --repl', '使用交互模式: h() for help')
  .option('-u, --upload <path>', '上传配置')
  .option('-o, --output <path>', '输出结果')
  .option('-l, --level <n>', 'Yaml 展开层级')
  .option('-c, --config <path>', '指定配置文件')
  .option('-h, --host <host>', 'etcd 服务器地址:端口')
  .option('-s, --livescript', 'livescript')
  .parse(process.argv);


handler(program)