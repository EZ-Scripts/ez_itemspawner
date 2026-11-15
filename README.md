# ez_itemspawner

Give items and weapons to yourself or any player online with **/adminitems**.

Needs `vorp_core`, `vorp_inventory` and `oxmysql`. Logs go straight to this script's own Discord webhook
(not through ez_logs).

## Setup

1. Start the resource after vorp_inventory.
2. Optional: a Discord webhook (server.cfg / webhooks.cfg):
   ```
   set ez_itemspawner_webhook "https://discord.com/api/webhooks/..."
   ```
   What each log shows about the admin and the player is set in `Config.Log.Show` (`server/config.lua`).

## Who can use it

`Config.Groups` in `shared/config.lua`, per vorp group (owner, superadmin, admin and headmoderator by default).
A player can also be let in with an ace: `add_ace identifier.license:xxxx ez_itemspawner.use allow`.

## What it lists

- **Items** are read from vorp's `items` table every time the panel opens, so items made or changed in
  /itemcreator show straight away, and deleted ones go. They can be filtered by vorp's item groups.
- **Weapons** come from vorp_inventory's `config/weapons.lua`, minus `Config.HiddenWeapons`.
- `Config.HiddenItems` hides items by name. Hidden things can't be given either.
- **Refresh** in the header re-reads items, weapons and the player list without closing the panel.

## Giving

Click cards to add them to the list on the right (click again to take them off), set the amounts, pick who gets
them and press **Give**. A summary asks first. The list stays when the panel is closed, until it's given or cleared.

The server checks everything again: the admin's rights, that the player is online with a character, that every item
or weapon exists and isn't hidden, and the amounts (`Config.Limits`: at most 50 lines, an item's stack limit and
1000, 10 per weapon). Anything that doesn't fit in the player's inventory stays in the list marked in red; the rest
is given. The player gets one notification with everything they received.

Keys: `Esc` closes (the summary first), `Enter` confirms the summary, `Ctrl+F` or `/` jumps to the search.
