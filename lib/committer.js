module.exports = async ({updater, path, commit, value, type}) => {
    if (commit && typeof updater==='function' && path.join('/')===commit) {
        await updater(type, value)
    }
}