-- Game Corner: play with the mouse in mGBA 0.11 or newer.
--
-- Every time:  Tools > Scripting... > File > Load script... > this file
-- Only once:   Tools > Scripting... > File > Edit autorun scripts... > Add > this file
--              It starts with the next start of mGBA, or right away with File > Reset in the same window.
--
-- Left click: choose, drag in the boxes and the shop. Wheel: scroll. Names: type them.
-- Back: press the wheel, or the back button on the side of the mouse. The right button works too, but mGBA
-- opens its own menu with it and has no option to turn that off.
-- It only does something while Game Corner is running, other games stay as they are.

if not input or not C.EV_TYPE then
	console:error("The mouse needs mGBA 0.11 or newer. You can get it on mgba.io")
	return
end
if _G.gameCornerMouse then -- twice would count everything twice
	console:log("The mouse is already on.")
	return
end
_G.gameCornerMouse = true

local MAGIC = "MAUSPTR1" -- the game keeps a small mailbox in its RAM that starts with this
local TYPING_ON = 0xA7
local DOUBLE_CLICK = 5 -- pixels

local box                -- where the mailbox is
local search = 0         -- frames until the next look for it
local x, y, outside = 120, 80, true
local held = false
local BACK = { [C.MOUSE_BUTTON.SECONDARY] = true, [C.MOUSE_BUTTON.MIDDLE] = true, [3] = true }
local backHeld = {}
local clickX, clickY = 120, 80
local still = 0          -- frames the mouse stays at the click, or a quick drag takes what is next to it
local left, right, up, down = 0, 0, 0, 0 -- new ones the game doesn't know yet
local beat = 0
local wheel = 0
local replay             -- a drag mGBA only told us about when it was over
local letters = {}       -- typed, but the game hasn't taken them yet
local keys = {}          -- letter keys that are down
local quiet = 0          -- frames in which they must not press GBA buttons (X is also A, for example)
local typing = false
local lastFrame = 0      -- in seconds

local function near(ax, ay, bx, by)
	return math.abs(ax - bx) < DOUBLE_CLICK and math.abs(ay - by) < DOUBLE_CLICK
end

local function click(atX, atY)
	left = left + 1
	clickX, clickY = atX, atY
	still = 4
end

callbacks:add("mouseMove", function(ev)
	outside = ev.x < 0 or ev.x > 240 or ev.y < 0 or ev.y > 160
	x = math.max(0, math.min(239, ev.x))
	y = math.max(0, math.min(159, ev.y))
end)

callbacks:add("mouseButton", function(ev)
	local pressed = ev.state == C.INPUT_STATE.DOWN
	if BACK[ev.button] then
		-- the second press of a double click never arrives, only its release
		if pressed or not backHeld[ev.button] then
			right = right + 1
		end
		backHeld[ev.button] = pressed
	elseif ev.button == C.MOUSE_BUTTON.PRIMARY then
		if pressed then
			held = true
			click(x, y)
		elseif held then
			held = false
		elseif near(x, y, clickX, clickY) then
			click(x, y)
		else
			replay = { fromX = clickX, fromY = clickY, toX = x, toY = y, frame = 0 }
		end
	end
end)

callbacks:add("mouseWheel", function(ev)
	wheel = wheel + ((ev.y + 0x8000) & 0xFFFF) - 0x8000 -- mGBA 0.11.0 forgets the sign of these 16 bits
	while wheel >= 120 do
		wheel = wheel - 120
		up = up + 1
	end
	while wheel <= -120 do
		wheel = wheel + 120
		down = down + 1
	end
end)

-- The real keyboard, but only while the game asks for a name.
local function letterOf(ev)
	if ev.key == C.KEY.BACKSPACE then
		return 8
	elseif ev.key == C.KEY.ENTER or ev.key == C.KEY.KP_ENTER then
		return 13
	elseif ev.key >= 32 and ev.key < 256 then
		local key = ev.key
		local shift = ev.modifiers & C.KMOD.SHIFT ~= 0
		if key >= 65 and key <= 90 and not shift then
			key = key + 32
		elseif key >= 0xC0 and key <= 0xDE and key ~= 0xD7 and not shift then
			key = key + 32
		end
		return key
	elseif ev.key >= C.KEY.KP_0 and ev.key <= C.KEY.KP_9 then
		return 48 + ev.key - C.KEY.KP_0
	end
end

callbacks:add("key", function(ev)
	if ev.state == C.INPUT_STATE.UP then
		if keys[ev.key] then
			keys[ev.key] = nil
		else
			keys = {} -- let go in another order, with Shift for example
		end
		return
	end
	if not typing then
		return
	end
	local letter = letterOf(ev)
	if letter then
		keys[ev.key] = true
		quiet = 3
		if #letters < 16 then
			table.insert(letters, letter)
		end
	end
end)

callbacks:add("keysRead", function()
	if quiet > 0 then
		emu:setKeys(0)
	end
end)

local function forget()
	box = nil
	search = 0
	keys = {}
	quiet = 0
	letters = {}
	typing = false
end

callbacks:add("start", forget)
callbacks:add("reset", forget)

local function find()
	if box and emu:readRange(box, 8) == MAGIC then
		return true
	end
	box = nil
	search = search - 1
	if search > 0 or emu:platform() ~= C.PLATFORM.GBA then
		return false
	end
	search = 30
	local at = emu:readRange(0x02000000, 0x40000):find(MAGIC, 1, true)
	if not at then
		return false
	end
	box = 0x02000000 + at - 1
	console:log("Game Corner found, the mouse is on.")
	return true
end

-- The mailbox counts, so nothing gets lost. Only adding to it means that a save state brings no clicks from before.
local function count(offset, new)
	if new > 0 then
		emu:write8(box + offset, (emu:read8(box + offset) + new) & 0xFF)
	end
end

callbacks:add("frame", function()
	local now = os.time()
	if not find() or now > lastFrame + 1 then
		left, right, up, down = 0, 0, 0, 0 -- another game, or clicks while it was paused
	end
	lastFrame = now
	if not box then
		return
	end
	if next(keys) then
		quiet = 3
	elseif quiet > 0 then
		quiet = quiet - 1
	end

	local atX, atY, isHeld = x, y, held
	if replay then
		if replay.frame == 0 then
			click(replay.fromX, replay.fromY)
		end
		replay.frame = replay.frame + 1
		isHeld = replay.frame < 16
		atX, atY = replay.toX, replay.toY
		if not isHeld then
			replay = nil
		end
	end
	if still > 0 then
		still = still - 1
		atX, atY = clickX, clickY
	end

	beat = (beat + 1) & 0xFF
	emu:write8(box + 0x08, atX)
	emu:write8(box + 0x09, atY)
	emu:write8(box + 0x0A, (isHeld and 1 or 0) | (outside and 2 or 0))
	emu:write8(box + 0x10, clickX)
	emu:write8(box + 0x11, clickY)
	count(0x0B, left)
	count(0x0C, right)
	count(0x0D, up)
	count(0x0E, down)
	left, right, up, down = 0, 0, 0, 0
	emu:write8(box + 0x0F, beat)

	typing = emu:read8(box + 0x1C) == TYPING_ON
	if not typing then
		letters = {}
	elseif #letters > 0 and emu:read8(box + 0x1E) == emu:read8(box + 0x1F) then
		emu:write8(box + 0x1D, table.remove(letters, 1))
		emu:write8(box + 0x1E, (emu:read8(box + 0x1E) + 1) & 0xFF)
	end
end)

console:log("Mouse for Game Corner is ready.")
