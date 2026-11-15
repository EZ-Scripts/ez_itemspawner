--[[ HOW IT FITS TOGETHER
    /adminitems opens a panel where staff give items and weapons to themselves or any player online.

    Items     Read from vorp's `items` table every time the panel opens, so items made in /itemcreator (or by
              SQL, or by other scripts) show up straight away, and deleted ones disappear.
    Weapons   Taken from vorp_inventory's own weapon list (config/weapons.lua), minus Config.HiddenWeapons.
    Basket    Pick what to give and how many, pick a player, check the summary and give.
              The server checks everything again (rights, item, amount, space) before anything is given.
]]
Config = {}
Config.Debug = false

Config.Command = "adminitems"

--[[ vorp groups (user.getGroup) that may open the panel. Groups that aren't listed (or are false) can't.
    A player can also be let in with an ace:  add_ace identifier.license:xxxx ez_itemspawner.use allow ]]
Config.Groups = {
    owner = true,
    superadmin = true,
    admin = true,
    headmoderator = true,
    moderator = false,
    discordmoderator = false,
    helper = false,
}
Config.Ace = "ez_itemspawner.use"

-- How much can be given in one go
Config.Limits = {
    Lines = 50, -- different items / weapons per give
    ItemAmount = 1000, -- per item (also never more than the item's stack limit)
    WeaponAmount = 10, -- per weapon (each one is a separate weapon with its own serial)
}

-- Weapons from vorp_inventory's list that don't show in the panel and can't be given
Config.HiddenWeapons = {
    WEAPON_MELEE_KNIFE_RUSTIC = true,
    WEAPON_MELEE_KNIFE_HORROR = true,
    WEAPON_MELEE_KNIFE_JAWBONE = true,
    WEAPON_MELEE_KNIFE_TRADER = true,
    WEAPON_MELEE_MACHETE = true,
    WEAPON_PISTOL_M1899 = true,
    WEAPON_REVOLVER_NAVY_CROSSOVER = true,
    WEAPON_REVOLVER_CATTLEMAN_MEXICAN = true,
    WEAPON_REVOLVER_DOUBLEACTION_GAMBLER = true,
}

-- Items that don't show in the panel and can't be given, by item name
Config.HiddenItems = {
    -- ["gold_bar"] = true,
}

Config.ImageUrl = "nui://vorp_inventory/html/img/items/%s.png" -- %s = item or weapon name
Config.PageSize = 60 -- Cards per page
