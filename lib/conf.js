const fs = require('fs'), path = require('path')
const toml = require('toml')
const conf = toml.parse( fs.readFileSync(path.resolve(__dirname, '..', 'conf.toml'), 'utf-8') )

module.exports = conf