const program = require('commander');
const { Etcd3 } = require('etcd3');
const fs = require('fs')
    , path = require('path')
    , toml = require('toml')
    , yaml = require('js-yaml')
    , CWD = process.cwd()
    , walkObj = require('./lib/walkObject')
    , fillObj = require('./lib/fillObject')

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
function dumpCfg(obj, lv=1){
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
        await Promise.all(w.map(({k,v}) =>
          async() => await client.put(k).value(v) ))
    }
}

function get(client) {
    return async function(prefix) {
        let r = await client.get(prefix), obj = {}
        let {pfx, val} = r
        Object.keys(val).forEach(k => {
            let path = k.split('/')
            fillObj(obj, path, val[k])
        })
        return obj
    }
}

async function handler({repl, config, upload, output, level, host, port, args:[prefix]}) {
    if (!prefix && !repl) {
        console.log('必须指定前缀!')
        return
    } else {
        console.log('prefix :> ', prefix)
    }

    let cfg = config ? loadCfg(getPath(config)) : {}
    if (host) cfg.host = host
    if (port) cfg.port = port

    const client = new Etcd3(cfg)
    let p = put(client), g = get(client)

    if (repl) {
        let repl = require('repl')
        let r = repl.start('p,g > ')
        const h = () => console.log(`
        p<put>(prefix, cfg)
        g<get>(prefix)
        `)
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
  .option('-r, --repl', '交互模式: h() for help')
  .option('-u, --upload <path>', '上传配置')
  .option('-o, --output <path>', '输出结果')
  .option('-l, --level <n>', 'Yaml 展开层级')
  .option('-c, --config <path>', '指定配置文件')
  .option('-h, --host <host>', 'etcd 服务器地址')
  .option('-p, --port <port>', 'etcd 服务器端口')
  .parse(process.argv);


handler(program)