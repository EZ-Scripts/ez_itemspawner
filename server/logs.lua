-- Discord logs, sent straight to this script's own webhook (Config.Webhook), not through ez_logs

local PREFIXES <const> = {"steam", "ip", "discord", "license2", "license", "xbl", "live", "fivem"}
local cache = {}

AddEventHandler("playerDropped", function()
    cache[source] = nil
end)

--- All of a player's identifiers, "N/A" for the ones they don't have
local function identifiers(src)
    if cache[src] then return cache[src] end
    local ids = {}
    for _, prefix in ipairs(PREFIXES) do ids[prefix] = "N/A" end
    for _, id in ipairs(GetPlayerIdentifiers(src) or {}) do
        local prefix = id:match("^(%w+):")
        if prefix and ids[prefix] == "N/A" then ids[prefix] = id end
    end
    if ids.license2 ~= "N/A" and ids.license2:gsub("^license2:", "") == ids.license:gsub("^license:", "") then
        ids.license2 = "N/A"
    end
    cache[src] = ids
    return ids
end

--- The details shown under a player in a log
local function details(src)
    if not src or not GetPlayerName(src) then return T("log.noInfo") end
    local ids, show = identifiers(src), Config.Log.Show
    local lines = {"`🔢` **Server ID:** `" .. tostring(src) .. "`"}
    if show.discord and ids.discord ~= "N/A" then
        local id = ids.discord:gsub("^discord:", "")
        lines[#lines + 1] = "`💬` **Discord:** <@" .. id .. "> (||" .. id .. "||)"
    end
    if show.ip and ids.ip ~= "N/A" then
        lines[#lines + 1] = "`🔗` **IP:** ||" .. ids.ip:gsub("^ip:", "") .. "||"
    end
    lines[#lines + 1] = "`📶` **Ping:** `" .. GetPlayerPing(src) .. "ms`"
    if show.steam and ids.steam ~= "N/A" then
        local hex = tonumber((ids.steam:gsub("^steam:", "")), 16)
        local profile = hex and (" [`🔗` Steam Profile](https://steamcommunity.com/profiles/" .. tostring(hex) .. ")") or ""
        lines[#lines + 1] = "`🎮` **Steam Hex:** `" .. ids.steam .. "`" .. profile
    end
    if show.license and ids.license ~= "N/A" then
        lines[#lines + 1] = "`💿` **License:** `" .. ids.license .. "`"
    end
    if show.license2 and ids.license2 ~= "N/A" then
        lines[#lines + 1] = "`💿` **License2:** `" .. ids.license2 .. "`"
    end
    if show.fivem and ids.fivem ~= "N/A" then
        lines[#lines + 1] = "`🛠️` **FiveM:** `" .. ids.fivem .. "`"
    end
    return table.concat(lines, "\n")
end

local function clean(text)
    return tostring(text or ""):gsub("`", "'")
end

--- Logs one give
--- @param admin number
--- @param target number
--- @param given table {label, amount}
--- @param failed table {label, amount, reason}
function LogGive(admin, target, given, failed)
    if Config.Webhook == "" then return DebugPrint("Log (no webhook)", #given .. " given") end

    local message = "**" .. T("log.player") .. ": **`" .. clean(DisplayName(target)) .. "`\n"
        .. "**" .. T("log.admin") .. ": **`" .. clean(DisplayName(admin)) .. "`\n"
        .. "**" .. T("log.given") .. ": **```"
    for _, line in ipairs(given) do
        message = message .. clean(line.label) .. " x" .. line.amount .. "\n"
    end
    message = message .. "```"
    if #failed > 0 then
        message = message .. "\n**" .. T("log.notGiven") .. ": **```"
        for _, line in ipairs(failed) do
            message = message .. clean(line.label) .. " x" .. line.amount .. " - " .. clean(T("errors." .. line.reason)) .. "\n"
        end
        message = message .. "```"
    end

    local fields = {{name = T("log.playerField", clean(GetPlayerName(target))), value = details(target)}}
    if target ~= admin then
        fields[#fields + 1] = {name = T("log.playerField", clean(GetPlayerName(admin))), value = details(admin)}
    end

    PerformHttpRequest(Config.Webhook, function(status)
        if status and status >= 300 then print("^3ez_itemspawner^7: Discord log failed (" .. tostring(status) .. ")") end
    end, "POST", json.encode({
        username = Config.Log.Username,
        avatar_url = Config.Log.Avatar,
        embeds = {{
            color = Config.Log.Color,
            title = "**" .. T("log.title") .. "**",
            description = message:sub(1, 4000),
            fields = fields,
            footer = {text = "Date : " .. os.date("%Y-%m-%d %X")},
        }},
    }), {["Content-Type"] = "application/json"})
end
