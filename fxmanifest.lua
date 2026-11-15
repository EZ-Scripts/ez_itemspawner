fx_version 'cerulean'
games {'rdr3'}
lua54 'yes'

rdr3_warning 'I acknowledge that this is a prerelease build of RedM, and I am aware my resources *will* become incompatible once RedM ships.'

name 'ez_itemspawner'
author 'Rayaan Uddin'
version '2.0.0'
description 'Give items and weapons to yourself or any player with /adminitems'

ui_page 'html/index.html'

files {
    'html/index.html',
    'html/style.css',
    'html/app.js',
    'html/assets/**/*',
}

shared_scripts {
    'shared/config.lua',
    'shared/lang.lua',
    'shared/functions.lua',
}

client_scripts {
    'client/main.lua',
}

server_scripts {
    '@oxmysql/lib/MySQL.lua',
    '@vorp_inventory/config/weapons.lua', -- SharedData.Weapons, the weapons the panel lists
    'server/config.lua',
    'server/framework.lua',
    'server/logs.lua',
    'server/main.lua',
}

dependencies {
    'vorp_core',
    'vorp_inventory',
    'oxmysql',
}
