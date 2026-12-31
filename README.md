# Atlas Front · World Command

**Forty Studios — v75 · Director**

[Play in your browser](https://forty-299.github.io/Atlas-Front/) · [Download v75 for offline play](https://github.com/forty-299/Atlas-Front/raw/refs/heads/main/Atlas-Front-v75.zip)

You are the observer of a fictional political world. Select countries, form alliances, watch events, make peace, or intervene in the sandbox. No nation is your permanent faction.

## Render scale

Open Settings in World Command or Skirmish, or Game menu in Campaign.

Leave the graphics profile and Render scale on Auto to start from the local calibration result. During play, two slow seconds lower the render scale one step. Six healthy seconds restore a step up to the calibrated limit. The lowest automatic scale is 60% before the pixel cap.

Low lag caps the scale at 72% and 1.1 million pixels. Balanced caps it at 86% and 2.1 million pixels. Full uses the graphics profile’s resolution. These choices are saved locally. A manual graphics profile disables automatic scaling. Fixed scale choices still apply. Simulation rules and the number of simulated objects stay the same.

## New in v75 · Director

In World Command, your current camera is A. The first two saved map views supply B and C. Empty slots default to Europe and East Asia. A camera tour leaves the world save’s original viewpoint intact. Campaign and Skirmish keep their existing controls.

Press **C** or use the camera button to open Director. Drag to frame a view, scroll or pinch to zoom, then choose **Set** beside A, B or C. Drag the timeline to preview the move. **Glide** travels between the shots in 4, 8, 16 or 30 seconds. **Loop** plays the path back and forth.

**Clean take** starts at A with the controls hidden. Tap or press **H** to show them again. **Space** runs or pauses the simulation independently of the camera. **Esc** returns to the original view without rewinding the simulation. Custom shots last for the current scene in this tab. Use a screen recorder to save a video.

## New in v74

- Compare civic development remembers both selected countries while you visit their project panels, including budget planning, cancellation, funding and project history. Return straight to the same pair, swap or reset the selections, and see which completed services differ by how many game levels. An unavailable country clears its selection instead of silently switching to another. This is session-only navigation and display; world rules and saves are unchanged.

## New in v73

- Construction queue now remembers search, service, sort and result page while you visit other panels. Open a project to manage its country, then return directly to the same queue, even after funding, cancellation, planning or project history. Reset filters restores the full list; the page clamps if projects disappear. These are session-only interface settings, not world state or changes to construction rules.

## New in v72

- Ocean and sea names no longer draw under fixed navigation, controls or the studio mark, or partially outside the map. Their geographic anchors and zoom rules remain unchanged; ordinary country and alliance labels retain priority. This is a map display repair only.

## New in v71

- Alliance badges now avoid the same visible map controls and rotating studio watermark as country labels. If the largest member’s anchor is obscured, the badge tries another visible member; ordinary country labels remain available if every badge anchor is blocked. Diplomacy, ownership and saves are unchanged.

## New in v70

- Country names avoid the visible map controls and Forty Studios watermark, including the mark’s rotation envelope. Settled-region names can find another clear point on the same owned land; regular and selected labels are clipped cleanly rather than being hidden under controls. No changes to ownership, map geometry, saves or match rules.

## New in v69

- Settled-region labels no longer treat decorative lakes as valid land for text placement. The ownership mask used to draw borders remains identical; only the label mask excludes visible lake surfaces and shores. Selected-country labels also no longer draw a misleading dot at an obsolete source anchor. No changes to ownership, saves, map geometry or local match rules.

## New in v68

- Partial map settlements no longer split an existing connected region group into disconnected pieces. The same abstract result-point budget and deterministic adjacent-region ordering apply, but the game skips a region whose removal would divide the other owner’s existing land group. If no valid region remains, the settlement stops early. Previously existing islands, saved claims, treasuries and local match rules are unchanged.

## New in v67

- After territorial changes, country labels are placed only in contiguous visible land of their actual current owner, using the same political-map raster as the border outlines. If no safe readable placement fits, hide the label rather than putting it on another country. Original map, territory, simulation rules and saves are unchanged.

## New in v66

- Export all matching civilian construction projects as a spreadsheet-ready CSV, in the current filter and sort order, including world time, country, service, level, progress, remaining time, funded and unspent fictional credits. Export is local and read-only, including projects on other pages. No world rules or save format changed.

## New in v65

- Browse the observer journal six notes per page. Search and sort reset to page one; editing, adding or removing a note preserves filters and the current page when possible. Matching CSV export still includes every matching note, not just the visible page. No changes to world state format or simulation rules.

## New in v64

- Preview any saved World checkpoint before restoring it. Compare saved and current world time, independent nations, alliances, fictional treasury, completed civic upgrades, active construction, bookmarks and observer notes. The preview reads the local snapshot without reconstructing battles, changing the world, replacing a save or modifying any simulation rules.

## New in v63

- City Explorer now remembers the search text, mapped country, capitals filter and result page while you visit a city or other menus. Click a pin to reopen the same search. Reset city search clears the filters and returns to the first page; entering through a country profile starts a fresh scoped search and retains its back link. Geographic browsing is session-only and does not change the map, politics or saved simulation.

## New in v62

- Geographic search pins no longer compete with duplicate ordinary labels or nearby city names. Their actual on-screen ring and responsive label reserve space on the city text layer. City dots, map geometry, filter settings and label priority remain unchanged. Clearing the pin restores ordinary names immediately, even while paused. No political or saved-world changes.

## New in v61

- City names and capitals now use the same independent, resolution-bounded geographic text layer as country names. Lowering the world-map graphics scale no longer blurs ordinary city text at typical screen sizes. The map still draws dots at the original locations, with the same zoom and label collision rules, capital/marker-only settings and display-only city data. No simulation, ownership or saved-world changes.

## New in v60

- Relations now displays at most 32 countries per page instead of building every country row at once. Filter by country, capital, alliance, relationship or bookmarked nations; starred rows identify existing observer bookmarks. Global relationship counts remain visible, and all matching sovereigns remain reachable. No political or simulation rules, saved state or map data changed.

## New in v59

- Browse only the mapped cities of a selected geographic country using the new country selector in Find a city, or open the scoped directory directly from a political profile under History and regions. Text, capital filters and paging combine with the exact geographic scope. Borders, country ownership and the simulation are unchanged.

## New in v58

- Select a city in Find a city, then tap its gold pin label to open pin options. Return to it from City Explorer after panning away, open the mapped country's political profile, or clear the pin. The pin also recalculates its layout when the visible map area changes. These are geographic navigation tools only; no simulation or saved-world changes.

## New in v57

- In the construction queue, arm Pause at next completion, then resume the world. At the first completed civilian upgrade the world pauses, with all completions from that same tick shown together. Review the queue, remain paused or resume normally. Cancel the one-time watch in the queue; resetting or restoring a world clears it. No changes to construction costs or simulation.

## New in v56

- Plan several civilian upgrades before spending credits. The planner shows combined cost, remaining treasury and time until all projects finish. Insufficient funding prevents the entire plan; approved projects use the same existing construction, refund and history rules. No new military or real-world effects.

## New in v55

- The construction queue can filter by public service, find a country, sort by earliest completion, full funding, unspent credits or country name, and browse up to 32 projects per page. Funding and refund totals cover all matching projects. No changes to project costs, simulation, progression or saved worlds.

## New in v54

- Nation ledger now renders up to 32 nation rows per page. Search by country, capital or alliance, sort by credits or territory, and filter bookmarked or allied nations across the complete directory. The matching treasury total covers every matching nation, not only the current page. Paging leaves filters and world state unchanged. All prior modes, saves and bookmarks are preserved.

## New in v53

- World development now displays up to 32 nation rows per page, with previous/next navigation and result counts. Search, service, status and sort filters still apply to the entire directory, reset to page one when changed, and remain unchanged when paging. The smaller list avoids creating nearly 200 flag rows at once; no simulation or save changes.

## New in v52

- Game menu → World checkpoints: rename the three saved local timelines, distinguish them during restore, or clear a name to return to the original slot label. Replacing a checkpoint keeps its label. Older checkpoints continue to load and renaming never changes the saved world or current world clock.

## New in v51

- Saved map views can now be renamed or updated to the current camera position and zoom, without deleting and recreating the bookmark. Renaming alone preserves the saved camera; replacing the camera is an explicit opt-in. Opening a view clears a previous city search pin. Long names wrap, keeping the dialog and its controls inside the screen. Existing bookmarks, local saves, and simulation rules are preserved.

## New in v50

- Country names use a separate transparent, resolution-bounded text layer, so automatic low-lag map scaling no longer blurs the names at ordinary screen sizes. At globe zoom they are placed above the anchor, or below if needed, to avoid the compact symbol at the center. Names respect the existing label toggle, collision checks and alliance labels; the map symbols and world simulation are unchanged.

## New in v49

- Selecting a country now keeps Center country, Bookmark, Civic development and Diplomatic relations immediately above collapsible Economy, Name and map color, Diplomatic actions, Other sandbox tools, and History and regions groups. Opening a group reveals the existing controls; group expansion is remembered for this tab, independently of the saved world. No simulation or action rules change.

## New in v48

- Map notifications wrap at a bounded width and sit below the actual header, time controls, country finder and visible map legend, including on smaller displays. Long messages no longer cover the top controls.
- Find a city now marks the selected geographic place with a crisp named pin, even when ordinary city names and markers are hidden. The pin follows zoom/pan, hides when offscreen, and can be cleared from its label or the city directory. Selecting a country or returning to Full world clears it. No geographical, ownership, saved-world or simulation rules change.

## New in v47

- World development now shows separate worldwide level totals and active project counts for libraries, parks and clinics. Browse one service to filter and sort sovereign countries by that service’s actual fictional development and construction status, or switch back to the original all-services directory. The overview reflects existing saved state and never changes the simulation.

## New in v46

- Find a city now lets you browse every search result in pages of 80, with previous/next controls, exact result range and the current page. The same case- and accent-insensitive search and capital filter remain; changing filters resets to page one. Search reuses normalized geographic labels while the directory is open, and selecting any result centers the map as before. No changes to the world simulation or saved data.

## New in v45

- Zoomed map redraws use a cached geographic index to skip offscreen decorative town labels before projection. Original drawing priority, label collision checks, zoom/detail thresholds and all city display preferences are preserved. Geographic data, political simulation and saved worlds are unchanged.

## New in v44

- Map layers or Settings: choose all mapped cities, capital/primary cities only, or markers without city text. The existing city toggle still hides both markers and names. The two options can be combined, persist in local settings, and default to the previous display for older saves. This reduces visual clutter (and skips small-town drawing in capital-only mode) without changing geographic data, world objects or simulation.

## New in v43

- Game menu → Saved map views: save up to twelve named camera locations and zoom levels, reopen or remove them. Stored independently of political worlds and checkpoints in each browser. Saved views do not alter simulation state and remain available after a world reset. Invalid or damaged stored records are ignored safely.

## New in v42

- Find a city, from the main menu or the country finder, searches existing map cities and capitals (case/accent-insensitive). Filter capitals, enter a city or original geographic country, and select a result to center the map. The result list is capped at 80 for responsiveness and reports the actual match count. No political or world-state changes.

## New in v41

- World development and individual civilian development panels now open a prefiltered Project history. Show funding, completion or cancellation events, search by country/project, sort and export. Matching recorded events give funded credits, refunds and completed upgrades; the label makes clear these are not lifetime totals. Back returns to the development panel. Simulation and saves are unchanged.

## New in v40

- Game menu → World development → Construction queue. See all currently funded civilian projects sorted by remaining world time, with actual completion bars and funded/unspent credit totals. Filter by nation, open its civic panel, or resume the world. This is a read-only view of fictional sandbox projects; existing saves and completion rules are unchanged.

## New in v39

- Game menu → World development → Compare two countries. Choose any two sovereign countries to see their fictional completed library, park and clinic levels, projects under construction, and remaining credits. The panel pauses world time and opens either country's existing civic development menu. This is a read-only comparison of the sandbox state, not a real-world ranking.

## New in v38

- In the development map, hover over a country to see completed library, park and clinic levels plus the number of active projects. The readout follows sovereign ownership and refreshes as projects complete, even without moving the mouse. Tap a country on phones or desktops to see the same summary in its Politics panel, with normal political options preserved. Other map layers retain the existing simple country tooltip. All values are fictional game progress.

## New in v37

- Game menu → World development → Show development map (also Map layers → Civic development). Sovereigns and their settled regions are colored by completed library, park and clinic levels, using fixed bands from 0 to 15. The view updates when a nation crosses a band, and the legend returns to political colors. The choice saves locally and remains mutually exclusive with alliance and treasury colors. The map measures only fictional game progress, not real national development. No simulated project, treasury, military or ownership rules change.

## New in v36

- Fixed the damaged embedded opening-screen WebP: Atlas now uses a clean, complete PNG from the supplied Forty Studios artwork, with no image filters, clipping, blending or animated transforms on the wordmark. The map/radar animations remain.
- Portrait and landscape loading layouts keep the progress information and a large Skip/Continue action together within safe areas; very short viewports may scroll rather than cut off controls. Reduced motion is respected.
- Missing/failed render-scale helpers and failed or timed-out benchmarks use a safe fallback; Skip, Continue, Escape and automatic completion remove the modal. Manual graphics preferences and existing world saves remain untouched.

## New in v35

- The political map now draws strong borders from the final rendered sovereign ownership where settled regions are visible. Adjacent regions of the same sovereign no longer get separate international outlines, and the old whole-country outline is not used for selection. Small gaps between the independent simplified province and country cartography are repaired within the original source country shape. Lake overlays and optional former administrative borders remain visible. This is a bounded, display-only rendering pass; the existing match scoring and region award rules are unchanged.
- Politics → Settled regions → select a region to review its existing treaty. Show it on the map or sign a peaceful return to its source country's current sovereign when both sides are at peace. The action changes only the existing fictional region claim, is recorded in the diplomatic timeline, and persists in saves.

## New in v34

- Politics → Civic development: fund libraries, parks and community clinics in any nation using its fictional treasury. Each has five levels, increasing costs and simulated build times. Multiple projects can progress in parallel; pausing the world pauses them. Cancel returns only the unspent credits. Completed upgrades, projects and their timeline events persist in saves and checkpoints. A retired sovereign's development record is removed, not transferred.
- Game menu → World development: browse, filter and rank current sovereign nations by active projects or completed upgrades, then open a nation’s project panel. Civic levels are fictional and are independent of warfare, troop production and political borders.

## New in v33

- Game menu → Observer journal → Export matching notes (.csv) downloads the current search results in displayed order with each note’s original world time and text. The existing all-notes plain-text export stays available. Spreadsheet formula-like note text is escaped; exporting never changes saves, notes or the simulation.

## New in v32

- In Game menu → Observer journal, edit any existing note while preserving its original simulated world time. Cancel leaves the note intact; saving only changes its plain-text content, not the world. The journal retains your search and sort selection, and edited notes are included in local saves, checkpoints and exports. A full journal can still be edited.

## New in v31

- Open a nation’s Politics → Settled regions to see region transfers in both directions, search by region or country, filter gained/transferred-away and sort by region, original country or current owner. Select a result to center the political map on its largest mapped shape. Browsing never changes territory ownership, credits or events; it reads the persistent province claims from v29. A country may remain independent even after losing some regions.

## New in v30

- Search the last 96 diplomacy events by country, name, province or event description. Combine existing category filters, choose oldest/newest order and export only matching history as plain text. The new province settlement events are included in the Conflict and peace category. Game state, map ownership and Astra's adaptive rendering settings remain unchanged.

## New in v29

- A partial local match win can award one or more named, connected administrative regions on the political map. The result awards one region for a positive partial result, with additional regions for each ten points of abstract map control (up to nine additional regions); every award shares a mapped edge with the winner's territory or the preceding connected region. No disconnected islands are awarded, and the losing nation retains its political identity and treasury. No transfer occurs without a positive score and mapped connection. A full annexation needs essentially full board control and the existing board-size safeguard.
- The new province ownership map is persistent in saves and checkpoints. Tap an acquired region to select its controlling nation and open Politics → Settled regions to view the names. The original political map, independent nations, classic abstract match rules, manual peace, and graphics calibration remain intact.
- Administrative boundaries and names are simplified public-domain Natural Earth 1:10m admin-1 map data. This is an abstract sandbox settlement mechanic; current terrain, troop movement and the game match grid are not real-world strategic models. Only areas covered by the map data can be transferred.

## New in v28

- Map-themed Forty Studios loading screen runs a brief local canvas drawing and frame-pacing benchmark with real progress and timing.
- Automatic graphics chooses Smooth, Balanced, or Detail based on the measurement. Canvas resolution and pixel budget change only; units, rules, simulation, and save format do not.
- Skip or benchmark failure uses a safe default if Auto is selected. Manual choice remains active.
- Override graphics in World Command and Skirmish Settings or the Campaign game menu. Your choice is stored on this browser, separate from your saves. No hardware identifiers or benchmark data are transmitted.

## New in v27

- Redesigned the infantry pictogram with a recognizable helmet, shoulders, arms and separated boots. The same high-contrast directional silhouette is used on map pieces and unit controls; no balance or movement rules changed.

## New in v26

- Revolts create a rival political faction with its own randomly generated flag, support score and persistent civil-war state. The incumbent keeps its name, flag, treasury and territory until a settlement.
- The map shows a schematic split and civil-war badge. Open Revolts to inspect both sides, negotiate peace or choose a political outcome. Civil-war support changes while time runs. A separate **Stage coup** action changes the government immediately.
- An independence revolt in an occupied territory must resolve before independence. Active factions and flags persist through saves and checkpoints. This is an abstract political game system, not a real-world conflict model.
- A match between very unequal board sizes no longer automatically annexes the much larger side. Such a match ends in limited settlement instead. This changes a game ownership rule, not real national power.

## New in v25

- Real flag artwork for all 238 named country/territory codes, including 196 playable nations, packaged offline in every game mode (no country-letter emoji fallback).
- Menu → Revolts and flags: trigger a fictional government change or restore an occupied territory’s independence, with a unique procedurally generated flag, a new government name and map color, history and checkpoint persistence. Automatic revolts can occur after a few simulated minutes and are optional. Active wars are unchanged. Current map resolution supports whole-territory independence, not subdivision secession.

## New in v24

- Search the observer journal by keyword, sort notes oldest or newest, and export all notes as a plain text file. Filtering never changes the saved journal, and deletion still affects only the selected note.

## New in v23

- Peacetime cleanup returns stranded toy map pieces to an existing valid home marker while preserving count and condition. If no home is available, the piece remains in reserve rather than frozen on another country's map. No combat routing or weapon effects changed.
- Former national boundaries use the identical thin administrative line style only when both territories share the same sovereign. Current international boundaries remain distinct.

## New in v22

- Automatic peacetime duties start while world time runs, independently of autonomous politics. Alternate game tokens patrol their decorative map outline or return to their own home marker. Existing player orders are preserved. Standing Forces displays active duties and offers Return to base and Resume automatic duties.
- Former national borders remain visible as darker administrative lines, including on an active map overlay; the map layers setting can hide them. Current international lines stay visually distinct.
- Fixed stale subdivision-path redraws and made the version badge visible in compact world/skirmish headers.

## New in v21

- Replaced independently closed administrative polygons with open shared boundary linework for 192 mapped countries or areas. Shared international line art is visible only between different current game owners; no changes to the underlying game geometry, politics or ownership.
- The current build number is visible beside the game title. The previous release remains downloadable.

## New in v20

- Peace-time pieces return to existing home markers or repeat local decorative patrol loops while time runs. The former Stop movement button is now Return to base.
- A local match win no longer automatically transfers an entire opposing country. Whole-map ownership requires substantial opposing map-color coverage, with a stricter fictional threshold for very unequal map sizes. This is an arcade rule, not a measure of actual national military power.
- Added 332 lake polygons worldwide, including the Great Lakes; true shared administrative boundary linework for Ukraine; and thousands of additional cartographic place labels at closer zoom. These are visual overlays, not simulation objectives or terrain mechanics.

## Earlier updates since v9

- **Politics:** country and world histories, searchable Nation Ledger, custom nation names and map colors, named alliances and diplomatic relations.
- **Alliance map:** alliance dashboard, member search, labels and a control to frame an entire alliance.
- **Economy:** editable fictional treasuries, credit transfers and a separate treasury map.
- **Your world:** nation bookmarks, observer journal and three separate checkpoints. Automatic saves remain local.
- **Presentation:** animated Forty Studios introduction, classic directional 2D game pieces and map-first controls.
- **Sandbox:** select a country for its political inspector; place game pieces from the Spawn menu on a country. Pause, zoom, change time speed, and explore separate Skirmish, World Conquest and Battle Royale modes.

## Downloads

| Edition | Download |
|---|---|
| Historical v27 | [Atlas-Front-v27.zip](https://github.com/forty-299/Atlas-Front/raw/refs/heads/main/Atlas-Front-v27.zip) |
| Previous v26 | [Atlas-Front-v26.zip](https://github.com/forty-299/Atlas-Front/raw/refs/heads/main/Atlas-Front-v26.zip) |
| Previous v25 | [Atlas-Front-v25.zip](https://github.com/forty-299/Atlas-Front/raw/refs/heads/main/Atlas-Front-v25.zip) |
| Previous v24 | [Atlas-Front-v24.zip](https://github.com/forty-299/Atlas-Front/raw/refs/heads/main/Atlas-Front-v24.zip) |
| Previous v23 | [Atlas-Front-v23.zip](https://github.com/forty-299/Atlas-Front/raw/refs/heads/main/Atlas-Front-v23.zip) |
| Previous v22 | [Atlas-Front-v22.zip](https://github.com/forty-299/Atlas-Front/raw/refs/heads/main/Atlas-Front-v22.zip) |
| Previous v21 | [Atlas-Front-v21.zip](https://github.com/forty-299/Atlas-Front/raw/refs/heads/main/Atlas-Front-v21.zip) |
| Previous v20 | [Atlas-Front-v20.zip](https://github.com/forty-299/Atlas-Front/raw/refs/heads/main/Atlas-Front-v20.zip) |
| Previous v19 | [Atlas-Front-v19.zip](https://github.com/forty-299/Atlas-Front/raw/refs/heads/main/Atlas-Front-v19.zip) |
| Previous v9 | [Atlas-Front-v9.zip](https://github.com/forty-299/Atlas-Front/raw/refs/heads/main/Atlas-Front-v9.zip) |
| Previous v8 | [Atlas-Front-v8.zip](https://github.com/forty-299/Atlas-Front/raw/refs/heads/main/Atlas-Front-v8.zip) |

Extract the ZIP, then open `index.html` in a modern browser. No install required. Online and offline saves belong to their own browser origins. The browser update keeps the original public save key.

## Credits

Forty Studios. Illustrative world geography and the added visual lakes, shared administrative lines and place labels are derived from [Natural Earth](https://www.naturalearthdata.com/) public-domain map data; Inter and Barlow fonts are distributed under the included SIL Open Font Licenses. Country flag icons from [flag-icons v7.9.0](https://github.com/lipis/flag-icons), MIT license included in FLAG-ART-LICENSE.txt. All political events, wars, units and outcomes are fictional game abstractions.
