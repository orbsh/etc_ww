const fill = require('./fillObject')
const committer = require('./committer')

module.exports = ({name, password, prefix, sender, updater, commit}) => {
    const regT = (name, password) => ({ typ: 'reg', name, password })
    const watchT = (prefix) => ({ typ: 'watch', prefix })

    const handler = {
        succ(pld) {
            console.log(pld.msg)
        },
        err(pld) {
            throw new Error(pld.msg)
        },
        upd(pld, cfg) {
            let {prefix, val} = pld
            Object.keys(val).forEach(async k => {
                let path = k.split('/')
                fill(cfg, path, val[k])
                committer({updater, path, commit, value:val[k], type: 'U'})
            })
        },
        async del(pld, cfg) {
            let {prefix, key} = pld
            let path = key.split('/')
            let curr = cfg, end = path.length - 1
            for (let i=0; i < path.length; i++) {
                if (i===end) {
                    delete curr[path[i]]
                } else {
                    curr = curr[path[i]]
                }
            }
            committer({updater, path, commit, value:val[k], type: 'D'})
        },
        async regSucc(pld) {
            console.log(pld.msg)
            await sender(watchT(prefix))
        }
    }

    const dispatcher = (cfg, trans) => msg => {
        let {typ, ...pld} = trans ? trans(msg) : JSON.parse(msg.data)
        handler[typ](pld, cfg)
    }

    const init = async conn => await sender(regT(name, password))

    return {init, dispatcher}
}
