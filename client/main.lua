-- Bridge between the panel (html/) and the server

local PanelOpen = false

RegisterCommand(Config.Command, function()
    TriggerServerEvent("ez_itemspawner:server:open", false)
end, false)

RegisterNetEvent("ez_itemspawner:client:open", function(data)
    PanelOpen = true
    SetNuiFocus(true, true)
    SendNUIMessage({action = "open", data = data, lang = Lang.panel})
end)

RegisterNetEvent("ez_itemspawner:client:reply", function(requestId, result)
    SendNUIMessage({action = "reply", id = requestId, result = result})
end)

RegisterNUICallback("close", function(_, cb)
    cb("ok")
    PanelOpen = false
    SetNuiFocus(false, false)
end)

RegisterNUICallback("refresh", function(_, cb)
    cb("ok")
    if PanelOpen then TriggerServerEvent("ez_itemspawner:server:open", true) end
end)

RegisterNUICallback("give", function(data, cb)
    cb("ok")
    if not PanelOpen or type(data) ~= "table" then return end
    TriggerServerEvent("ez_itemspawner:server:give", data.id, data.payload)
end)

AddEventHandler("onResourceStop", function(resource)
    if resource ~= GetCurrentResourceName() then return end
    if PanelOpen then SetNuiFocus(false, false) end
end)

CreateThread(function()
    TriggerEvent("chat:addSuggestion", "/" .. Config.Command, Lang.suggestion, {})
end)
