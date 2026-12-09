/**
 * Historical screenshots covering strings the automated capture cannot reach: native
 * window.confirm / alert dialogs (OS-rendered, invisible to Playwright) and states the
 * product cannot enter (the decrease-speed limit never fires - see the never-tagged
 * report). Source files live under assets/translation context screenshots/ and are
 * uploaded alongside every run's captures, so the wipe-all never loses them.
 *
 * Tags resolve by locale identifier, not by text matching, so each entry states
 * explicitly which string its region shows. Rects are in the PNG's natural pixels.
 */

export type GapFiller = {
	/** File name under assets/translation context screenshots/. */
	file: string;
	/** Locale key whose text the region shows. */
	key: string;
	/** Registered Crowdin screenshot name; ASCII only, Crowdin normalizes → and … away. */
	name: string;
	/** Region of the string in the natural PNG. */
	rect: { height: number; width: number; x: number; y: number };
};

export const GAP_FILLERS: GapFiller[] = [
	{
		file: "YouTube Page/Buttons/Decrease_Limit.png",
		key: "pages.content.features.playbackSpeedButtons.extras.decreaseLimit",
		name: "Player button - Can't decrease further (0.25)",
		rect: { height: 34, width: 225, x: 50, y: 6 }
	},
	{
		file: "Bottom Buttons/Error_Importing_Unknown_Error.png",
		key: "pages.options.extras.importExportSettings.importButton.error.unknown",
		name: "Options - Import error (unknown)",
		rect: { height: 58, width: 375, x: 18, y: 45 }
	},
	{
		file: "Bottom Buttons/Error_Importing_Error_Message.png",
		key: "pages.options.extras.importExportSettings.importButton.error.validation",
		name: "Options - Import error (validation)",
		rect: { height: 58, width: 415, x: 18, y: 45 }
	},
	{
		file: "Bottom Buttons/Delete_All_Data.png",
		key: "pages.options.extras.clearData.confirmAlert",
		name: "Options - Clear data confirmation",
		rect: { height: 38, width: 415, x: 18, y: 50 }
	}
];
