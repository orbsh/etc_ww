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

function put(client) {
    return async function(prefix, obj) {
        let w = []
        walkObj(obj, async (path, k, v)=>{
            w.push({k: [prefix, ...path, k].join('/'), v})
        })
        let ps = w.map(({k,v}) => client.put(k).value(v) )
        let r = await Promise.all(ps)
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
            const vm = require('vm')
            const lsc = require('livescript')
            const pld = require('prelude-ls')
            r = rl.start({
                prompt: '|> ',
                eval: function(code, context, file, cb){
                    try {
                        code = lsc.compile(code, {filename: file, bare: true})
                        let script = new vm.Script(code)
                        cb(null, script.runInContext(vm.createContext(Object.assign(pld))))
                    } catch (err) {
                        cb(err)
                    }
                },
                useGlobal: true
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
            ls = await g(pfx || prefix)
            origin = cloneDeep(ls)
            console.log(ls)
        } )
        r.defineCommand('p', async pfx => {
            let px = pfx || prefix
            let x = diff(origin, ls)
            if (!x) return
            let ps = x.map(({kind, path, rhs, index, item}) => {
                let po = index ? [...path, index] : path
                let k = [px, ...po].join('/')
                if (item && item.kind === 'D' || kind==='D') {
                    console.log('del', k)
                    return client.delete().key(k).exec()
                } else {
                    console.log('upd', k, rhs)
                    return client.put(k).value(rhs)
                }
            } )
            let rv = await Promise.all(ps)
            origin = cloneDeep(ls)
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