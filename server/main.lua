-- Opening the panel and giving. The server checks everything the panel sends again

local Busy = {} -- source -> true while a give is running

--- Everyone online except the source, with character names
local function players(source)
    local list = {}
    for _, id in ipairs(GetPlayers()) do
        local ply = tonumber(id)
        if ply and ply ~= source then
            list[#list + 1] = {id = ply, name = DisplayName(ply), character = HasCharacter(ply)}
        end
    end
    table.sort(list, function(a, b) return a.id < b.id end)
    return list
end

local function open(source, refresh)
    if not HasAccess(source) then return Notify(source, T("notify.noPermission")) end
    TriggerLatentClientEvent("ez_itemspawner:client:open", source, 200000, {
        items = LoadItems(),
        weapons = LoadWeapons(),
        groups = LoadGroups(),
        players = players(source),
        limits = Config.Limits,
        image = Config.ImageUrl,
        pageSize = Config.PageSize,
        refresh = refresh == true,
    })
end

RegisterNetEvent("ez_itemspawner:server:open", function(refresh)
    open(source, refresh)
end)

--- "Bread x5, Lasso x1"
local function summary(lines)
    local parts = {}
    for _, line in ipairs(lines) do parts[#parts + 1] = line.label .. " x" .. line.amount end
    return table.concat(parts, ", ")
end

local function give(source, data)
    if not HasAccess(source) then return {ok = false, error = T("errors.noPermission")} end
    if type(data) ~= "table" or type(data.lines) ~= "table" then return {ok = false, error = T("errors.invalid")} end
    if #data.lines == 0 then return {ok = false, error = T("errors.empty")} end
    if #data.lines > Config.Limits.Lines then return {ok = false, error = T("errors.tooMany", Config.Limits.Lines)} end

    local target = data.target == "self" and source or WholeNumber(data.target, 1)
    if not target or not GetPlayerName(target) then return {ok = false, error = T("errors.noPlayer")} end
    if not HasCharacter(target) then return {ok = false, error = T("errors.noCharacter")} end

    local given, failed, seen = {}, {}, {}
    for _, line in ipairs(data.lines) do
        if type(line) ~= "table" then return {ok = false, error = T("errors.invalid")} end
        local key = tostring(line.kind) .. ":" .. tostring(line.name)
        local thing, why = Lookup(line.kind, line.name)
        local amount = thing and WholeNumber(line.amount, 1, thing.max)
        local entry = {key = key, label = thing and thing.label or tostring(line.name):sub(1, 60), amount = WholeNumber(line.amount) or 0}

        if seen[key] then
            -- The same thing twice: the panel never sends that, skip the copy
        elseif not thing then
            entry.reason = why
            failed[#failed + 1] = entry
        elseif not amount then
            entry.reason = "amount"
            failed[#failed + 1] = entry
        else
            local ok, reason = Give(target, thing, amount)
            if ok == true then
                given[#given + 1] = entry
            elseif type(ok) == "number" then
                -- Some of the weapons went in before vorp refused one
                given[#given + 1] = {key = key, label = entry.label, amount = ok}
                failed[#failed + 1] = {key = key, label = entry.label, amount = amount - ok, reason = reason}
            else
                entry.reason = reason
                failed[#failed + 1] = entry
            end
        end
        seen[key] = true
    end

    local targetName = target == source and T("panel.yourself") or DisplayName(target)
    if #given > 0 then
        Notify(target, T("notify.received", summary(given)), 6000)
        if target ~= source then
            Notify(source, #failed == 0 and T("notify.gave", summary(given), targetName)
                or T("notify.gaveSome", summary(given), targetName, #failed))
        end
        LogGive(source, target, given, failed)
    else
        Notify(source, T("notify.gaveNone", targetName))
    end

    -- What the panel needs to update its list
    local failedOut = {}
    for _, line in ipairs(failed) do
        failedOut[#failedOut + 1] = {key = line.key, amount = line.amount, reason = T("errors." .. line.reason)}
    end
    local givenOut = {}
    for _, line in ipairs(given) do givenOut[#givenOut + 1] = {key = line.key, amount = line.amount} end
    return {ok = true, given = givenOut, failed = failedOut, target = targetName, summary = summary(given)}
end

RegisterNetEvent("ez_itemspawner:server:give", function(requestId, data)
    local src = source
    if Busy[src] then
        return TriggerClientEvent("ez_itemspawner:client:reply", src, requestId, {ok = false, error = T("errors.busy")})
    end
    Busy[src] = true
    local ok, result = pcall(give, src, data)
    Busy[src] = nil
    if not ok then
        print("^1ez_itemspawner^7: give failed: " .. tostring(result))
        result = {ok = false, error = T("errors.failed")}
    end
    TriggerClientEvent("ez_itemspawner:client:reply", src, requestId, result)
end)

AddEventHandler("playerDropped", function()
    Busy[source] = nil
end)
