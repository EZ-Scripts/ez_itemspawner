-- Everything that touches vorp_core or vorp_inventory lives here

Core = exports.vorp_core:GetCore()
local Inv = exports.vorp_inventory

--- May this player open the panel and give things (Config.Groups or the Config.Ace ace)
function HasAccess(source)
    local user = Core.getUser(source)
    if not user then return false end
    if Config.Groups[user.getGroup] == true then return true end
    return Config.Ace and IsPlayerAceAllowed(tostring(source), Config.Ace) or false
end

--- "Firstname Lastname (steam name)", or just the steam name without a character
function DisplayName(source)
    local steam = GetPlayerName(source) or ("#" .. tostring(source))
    local user = Core.getUser(source)
    local character = user and user.getUsedCharacter
    if not character then return steam end
    local name = ((character.firstname or "") .. " " .. (character.lastname or "")):gsub("^%s+", ""):gsub("%s+$", "")
    if name == "" then return steam end
    return name .. " (" .. steam .. ")"
end

function HasCharacter(source)
    local user = Core.getUser(source)
    return user and user.getUsedCharacter ~= nil or false
end

function Notify(source, text, duration)
    TriggerClientEvent("vorp:TipRight", source, text, duration or 4000)
end

---------------------------------------------------------------- Lists for the panel

--- {id, label} from vorp's item_group table, or {} when it doesn't exist
function LoadGroups()
    local ok, rows = pcall(function() return MySQL.query.await("SELECT `id`, `description` FROM `item_group`") end)
    local groups = {}
    if ok and type(rows) == "table" then
        for _, row in ipairs(rows) do
            groups[#groups + 1] = {id = tonumber(row.id), label = tostring(row.description or row.id)}
        end
    end
    return groups
end

--- Every item in vorp's items table (read fresh, so /itemcreator changes show at once)
function LoadItems()
    local items = {}
    for _, row in ipairs(MySQL.query.await("SELECT * FROM `items`") or {}) do
        if type(row.item) == "string" and not Config.HiddenItems[row.item] then
            items[#items + 1] = {
                name = row.item,
                label = tostring(row.label or row.item),
                limit = tonumber(row.limit) or Config.Limits.ItemAmount,
                group = tonumber(row.groupId),
            }
        end
    end
    return items
end

--- Every weapon in vorp_inventory's config/weapons.lua (loaded into SharedData by the fxmanifest)
function LoadWeapons()
    local weapons = {}
    for name, data in pairs(SharedData and SharedData.Weapons or {}) do
        if not Config.HiddenWeapons[name] then
            weapons[#weapons + 1] = {name = name, label = tostring(data.Name or name)}
        end
    end
    return weapons
end

---------------------------------------------------------------- Giving

--- What the server knows about a thing the panel asked for. nil and why not when it can't be given
--- @return table|nil {kind, name, label, max}
--- @return string|nil Lang.errors key
function Lookup(kind, name)
    if type(name) ~= "string" or #name == 0 or #name > 100 then return nil, "unknown" end
    if kind == "weapon" then
        name = name:upper()
        local data = SharedData and SharedData.Weapons and SharedData.Weapons[name]
        if not data then return nil, "unknown" end
        if Config.HiddenWeapons[name] then return nil, "hidden" end
        return {kind = "weapon", name = name, label = tostring(data.Name or name), max = Config.Limits.WeaponAmount}
    elseif kind == "item" then
        if Config.HiddenItems[name] then return nil, "hidden" end
        -- vorp_inventory's own copy, which /itemcreator keeps up to date
        local data = Inv:getItemDB(name)
        if not data then return nil, "unknown" end
        local limit = tonumber(data.limit) or Config.Limits.ItemAmount
        return {kind = "item", name = name, label = tostring(data.label or name), max = math.min(limit, Config.Limits.ItemAmount)}
    end
    return nil, "unknown"
end

--- Gives one line. true, or false and the Lang.errors key
function Give(target, thing, amount)
    if thing.kind == "item" then
        if not Inv:canCarryItems(target, amount) or not Inv:canCarryItem(target, thing.name, amount) then
            return false, "cantCarry"
        end
        if Inv:addItem(target, thing.name, amount) == false then return false, "failed" end
        return true
    end
    if not Inv:canCarryWeapons(target, amount, nil, thing.name) then return false, "cantCarry" end
    for i = 1, amount do
        if not Inv:createWeapon(target, thing.name, {}) then
            -- The ones before it were given
            return i > 1 and i - 1 or false, "failed"
        end
    end
    return true
end
