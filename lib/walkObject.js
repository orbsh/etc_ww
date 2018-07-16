const walkObject = (obj, fn, path=[]) => {
    Object.keys(obj).forEach(k=>{
        if (typeof obj[k]==='object') {
            walkObject(obj[k], fn, [...path, k])
        } else {
            fn(path, k, obj[k])
        }
    })
}

module.exports = walkObject