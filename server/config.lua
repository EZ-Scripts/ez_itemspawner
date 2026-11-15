-- Server only settings. Clients never download this file

-- Discord webhook for everything given through /adminitems, set in server.cfg / webhooks.cfg:
--   set ez_itemspawner_webhook "https://discord.com/api/webhooks/..."
Config.Webhook = GetConvar("ez_itemspawner_webhook", "")

Config.Log = {
    Username = "Item Spawner",
    Avatar = "https://media.discordapp.net/attachments/1163182151391527053/1317888980876005417/image-removebg-preview_4.png",
    Color = 16777215,
    -- What each log shows about the admin and the player (Server ID and ping are always shown)
    Show = {
        discord = true,
        steam = true,
        license = true,
        license2 = true,
        fivem = true,
        ip = true,
    },
}
