function DebugPrint(name, info)
    if Config.Debug then print("^5Debug^7: ^2" .. tostring(name) .. "^7: '^6" .. tostring(info) .. "^7'") end
end

--- Text from Lang, with %s filled in
--- @param key string Dotted path, e.g. "notify.noPermission"
function T(key, ...)
    local value = Lang
    for part in key:gmatch("[^%.]+") do
        value = type(value) == "table" and value[part] or nil
    end
    if type(value) ~= "string" then return key end
    if select("#", ...) == 0 then return value end
    return value:format(...)
end

--- Whole number between min and max, or nil
function WholeNumber(value, min, max)
    value = tonumber(value)
    if not value or value ~= value or value == math.huge or value == -math.huge then return nil end
    if value ~= math.floor(value) then return nil end
    if (min and value < min) or (max and value > max) then return nil end
    return value
end
