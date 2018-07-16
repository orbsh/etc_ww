module.exports = ({name, password, prefix, sender}) => {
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
            Object.keys(val).forEach(k => {
                let path = k.split('/')
                path.reduce((acc, x, ix, p) => {
                    if (ix+1 === p.length) {
                        acc[x] = val[k]
                    } else {
                        if (!acc[x]) {
                            let n = parseInt(x)
                            if (isNaN(n)) {
                                acc[x] = {}
                            } else {
                                acc[n] = []
                            }
                        }
                        return acc[x]
                    }
                }, cfg)
                console.log(`${path} update: ${val[k]}`)
            })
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
