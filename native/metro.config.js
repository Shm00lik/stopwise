const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')

const config = getDefaultConfig(__dirname)
// The website's pure logic (../src/core, strings, icon paths) is shared with this app.
config.watchFolders = [path.resolve(__dirname, '../src')]
module.exports = config
