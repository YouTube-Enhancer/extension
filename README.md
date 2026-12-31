# YouTube Enhancer Extension 🚀

The YouTube Enhancer Extension is a powerful browser extension designed to enhance your YouTube experience.

[![Website](https://img.shields.io/badge/Website-yt--enhancer.dev-4fca21?labelColor=5b5b5b)](https://yt-enhancer.dev)
[![Get the YouTube Enhancer Extension on Firefox](https://img.shields.io/amo/v/youtube-enhancer-vc?label=Firefox&logo=Firefox-Browser&labelColor=5b5b5b&color=4fca21)](https://addons.mozilla.org/en-US/firefox/addon/youtube-enhancer-vc?utm_source=github&utm_medium=social)
[![Mozilla Add-on Users](https://img.shields.io/amo/users/youtube-enhancer-vc?logo=Firefox-Browser&labelColor=5b5b5b&color=4fca21)](https://addons.mozilla.org/en-US/firefox/addon/youtube-enhancer-vc?utm_source=github&utm_medium=social)
[![Mozilla Add-on Downloads](https://img.shields.io/amo/dw/youtube-enhancer-vc?logo=Firefox-Browser&labelColor=5b5b5b&color=4fca21)](https://addons.mozilla.org/en-US/firefox/addon/youtube-enhancer-vc?utm_source=github&utm_medium=social)
[![Get the YouTube Enhancer Extension on Google Chrome](https://img.shields.io/chrome-web-store/v/dejhhgdpambaambdifcfbmpliolehfaj?logo=googlechrome&labelColor=5b5b5b&color=4fca21)](https://chromewebstore.google.com/detail/youtube-enhancer/dejhhgdpambaambdifcfbmpliolehfaj)
[![Chrome Extension Users](https://img.shields.io/chrome-web-store/users/dejhhgdpambaambdifcfbmpliolehfaj?logo=googlechrome&labelColor=5b5b5b&color=4fca21)](https://chromewebstore.google.com/detail/youtube-enhancer/dejhhgdpambaambdifcfbmpliolehfaj)
[![Chrome Extension Downloads](https://img.shields.io/chrome-web-store/rating/dejhhgdpambaambdifcfbmpliolehfaj?logo=googlechrome&labelColor=5b5b5b&color=4fca21)](https://chromewebstore.google.com/detail/youtube-enhancer/dejhhgdpambaambdifcfbmpliolehfaj)
<br/>
[![GitHub Release](https://img.shields.io/github/v/release/YouTube-Enhancer/extension?label=Github&logo=Github&labelColor=5b5b5b&color=4fca21)](https://github.com/YouTube-Enhancer/extension/releases/latest)
![GitHub Downloads](https://img.shields.io/github/downloads/YouTube-Enhancer/extension/total?logo=Github&labelColor=5b5b5b&color=4fca21)
![Stars](https://img.shields.io/github/stars/YouTube-Enhancer/extension?logo=Github&labelColor=5b5b5b&color=4fca21)
[![All Contributors](https://img.shields.io/github/all-contributors/YouTube-Enhancer/extension?labelColor=5b5b5b&color=4fca21)](#-contributors)
[![Crowdin Translation Project Badge](https://badges.crowdin.net/youtube-enhancer/localized.svg)](https://crowdin.com/project/youtube-enhancer)
[![Join our Discord server](https://img.shields.io/discord/1180688348675838132?label=Discord&logo=Discord&labelColor=5b5b5b&color=4fca21)](https://discord.gg/VpdGFmuB4B)

## Table of Contents

- [Introduction](#-introduction)
- [Features](#%EF%B8%8F-features)
- [Installing from pre-built package](#installing-from-pre-built-zip-archive)
- [Building the Extension](#%EF%B8%8F-building-the-extension)
- [Configuration](#-configuration)
- [Usage](#-usage)
- [Contributing](#-contributing)
- [Contributors](#-contributors)
- [Internationalization (i18n)](#-internationalization-i18n)
- [License](#-license)

## 🌟 Introduction

[YouTube Enhancer](https://yt-enhancer.dev) is a browser extension that aims to improve your YouTube experience by providing a set of customizable features and enhancements. Whether you want to fine-tune your video settings, improve navigation, or simplify common tasks, this extension has you covered.
<!-- YOUTUBE-ENHANCER-FEATURES-LIST:START - Do not remove or modify this section -->

## 🎛️ Features • 109 features

<details>
<summary>Playback • 18 features (15 settings)</summary>
<!-- setting-parents: {"Seek Duration":"Custom Seek Duration","Forward/rewind Time":"Forward/rewind Buttons","Hold Speed":"Custom Press-and-hold Speed","Gesture Speed Increment":"Playback Speed Boost Gesture","Playback Buttons Speed":"Playback Speed Buttons","Player Speed":"Forced Playback Speed","Music Video Speed":"Forced Playback Speed","Shorts Speed":"Forced Playback Speed","Speed Change Per Scroll Over Buttons":"Scroll Wheel Over Speed Buttons","Speed Change Per Scroll":"Scroll Wheel Speed Control","Player Quality":"Automatic Quality Adjustment","Quality Fallback Strategy":"Automatic Quality Adjustment","Frame Rate Preference":"Automatic Quality Adjustment","Speed Modifier Key":"Scroll Wheel Speed Control","Per-channel Playback Speed":"Forced Playback Speed"} -->

- **Block Number Key Seeking**: Prevents pressing 0-9 from jumping to a percentage of the video
- **Custom Seek Duration**: Customize the video seek duration
- **Scrub From The Timeline Start**: Lets you drag the timeline from the very start without opening the guide menu; swiping from the left edge anywhere else still opens the guide
- **Forward/rewind Buttons**: Adds forward and rewind buttons to the video player
- **Keep Scrub Previews Visible After Seeking**: Keeps the progress bar preview thumbnail on screen after a seek loads, while your pointer is still over the progress bar
- **Custom Press-and-hold Speed**: Press and hold the video to play at your chosen speed instead of YouTube's 2x
- **Playback Speed Boost Gesture**: Mouse-Drag to temporarily boost playback speed
- **Playback Speed Buttons**: Adds buttons to increase or decrease the playback speed of the video you're watching
- **Reset Speed Button**: Adds a button between the speed buttons that resets the playback speed
- **Automatic Quality Adjustment**: Automatically adjusts the video quality to the selected level
- **Prefer Premium Enhanced Bitrate**: Use Premium itags (356/721) when available. Requires YouTube Premium.
- **Forced Playback Speed**: Sets the video speed to what you choose below
- **Scroll Wheel Over Speed Buttons**: Adjust the playback speed with the mouse scroll wheel while the pointer is over a speed button
- **Scroll Wheel Speed Control**: Lets you use the scroll wheel to adjust the speed of the video you're watching
- **When Holding Speed Modifier Key**: Press a modifier key to enable speed adjustment with the scroll wheel
- **Show Controls While Scrubbing**: Keep the player controls visible while you hover or drag the timeline scrubber instead of fading them out
- **Skip "Video Is Paused. Continue Watching?"**: Skips the idle dialog that pauses video playback
- **Timestamp Preview**: Preview the video by hovering over a timestamp. Click the preview to start playback from that moment.
- **Seek Duration**: Time to seek forward or backward
- **Forward/rewind Time**: The amount of time to forward/rewind the video by
- **Hold Speed**: Speed to play at while pressing and holding the player
- **Gesture Speed Increment**: Amount of speed to change for each horizontal drag segment
- **Playback Buttons Speed**: Amount of speed to be changed per click
- **Player Speed**: The speed to set the video to
- **Music Video Speed**: The speed to set music videos to.
- **Shorts Speed**: The speed to set Shorts to.
- **Speed Change Per Scroll Over Buttons**: How much one scroll notch over a speed button changes the playback speed (default 0.25)
- **Speed Change Per Scroll**: Adjust the speed change per scroll
- **Player Quality**: The quality to set the video to
  - Options: 4320p, 2880p, 2160p, 1440p, 1080p, 720p, 480p, 360p, 240p, 144p
- **Quality Fallback Strategy**: The strategy to use when the selected quality is not available
  - Options: Higher, Lower
- **Frame Rate Preference**: Prefer higher or lower frame rate when multiple formats are available
  - Options: Default, Higher FPS, Lower FPS
- **Speed Modifier Key**: The modifier key to use
  - Options: Alt key, Ctrl key, Shift key
- **Per-channel Playback Speed**: Sets a specific playback speed for videos from a channel
</details>

<details>
<summary>Audio • 11 features (6 settings)</summary>
<!-- setting-parents: {"Video Start Volume":"Always Start Videos With This Volume","Volume Change Per Scroll":"Scroll Wheel Volume Control","Volume Boost Amount (dB)":"Volume Boost","Preferred Audio Languages":"Preferred Audio Language","Volume Modifier Key":"Scroll Wheel Volume Control","Volume Boost Mode":"Volume Boost"} -->

- **Default To Original Audio Track**: Always defaults to the original audio track
- **Always Start Videos With This Volume**: Makes all videos begin at your selected volume automatically
- **Mono To Stereo Button**: Adds a button to convert mono audio to stereo. Stereo tracks remain unchanged.
- **Enable Stereo By Default**: Starts every video with the conversion already on, so you don't have to click the button. The button still turns it off for the current video.
- **Preferred Audio Language**: Plays the first of your preferred languages that the video offers, otherwise the original audio track. Turns off 'Default to original audio track'
- **Allow Auto-dubbed Tracks**: Lets a preferred language match an auto-dubbed track. When off, only the original and creator-provided tracks count
- **Remember Last Volume**: Remembers the volume of the last video you were watching and sets it when you open a new video
- **Scroll Wheel Volume Control**: Lets you use the scroll wheel to control the volume of the video you're watching
- **When Holding Right Click**: Holds right click to enable scroll wheel volume control
- **When Holding Volume Modifier Key**: Press a modifier key to enable volume adjustment with the scroll wheel
- **Volume Boost**: Enable volume boost
- **Video Start Volume**: The volume applied to every video when it begins playing
- **Volume Change Per Scroll**: Adjust the volume change per scroll
- **Volume Boost Amount (dB)**: The amount to boost the volume by. You can also scroll over the volume boost button (Shift/Ctrl for larger steps) to adjust it.
- **Preferred Audio Languages**: Plays the first language in this list that the video has. With no match it falls back to the original audio track
- **Volume Modifier Key**: The modifier key to use
  - Options: Alt key, Ctrl key, Shift key
- **Volume Boost Mode**: Choose how volume boost is applied. 'Per video' allows enabling boost for each video individually in the feature menu. 'Global' applies boost to all videos when volume boost is enabled.
  - Options: Global, Per video
</details>

<details>
<summary>Buttons • 13 features (7 settings)</summary>
<!-- setting-parents: {"Screenshot Format":"Screenshot Button","Date Format":"Screenshot Button","Video Timestamp Format":"Screenshot Button","Timestamp Separator":"Screenshot Button","Screenshot Save Type":"Screenshot Button","Screenshot File Name Template":"Screenshot Button","Screenshot Subfolder":"Screenshot Button"} -->

- **Copy Video URL With Timestamp Button**: Copies video URL with timestamp (?t=123)
- **Flip Video Horizontally Button**: Adds a button to flip the video horizontally
- **Flip Video Vertically Button**: Adds a button to flip the video vertically
- **Hide End Screen Cards Button**: Adds a button to show/hide the cards at the end of the video
- **Loop Button**: Adds a button to the feature menu to loop the video you're watching
- **Maximize Player Button**: Adds a button to the feature menu to maximize the player
- **Open Transcript Button**: Adds a button to the feature menu to open the transcript of the video you're watching
- **Remove Video Button**: Adds a button to remove videos from the playlist
- **Mark As Unwatched Button**: Adds a button to mark videos as unwatched
- **Remove All Watched Videos Button**: Adds a button to remove all watched videos from the playlist
- **Reverse Playlist Button**: Adds a button to reverse the order of videos in playlists
- **Enable Save To Watch Later Button**: Adds a button to videos on Home, Search, Subscriptions, and Watch pages to save them to the 'Watch later' playlist
- **Screenshot Button**: Adds a button to the player to take a screenshot of the video
- **Screenshot Format**: The format to save the screenshot in
  - Options: PNG, JPEG, WEBP
- **Date Format**: The format used for the {date} placeholder
  - Options: ISO (YYYY-MM-DDTHH-MM-SS-mmmZ), YYYY-MM-DD, YYYY-MM-DD_HH-MM-SS, DD-MM-YYYY
- **Video Timestamp Format**: The format used for the {video timestamp} placeholder
  - Options: MM-SS or HH-MM-SS, HH-MM-SS, MM-SS, MM-SS.mmm or HH-MM-SS.mmm
- **Timestamp Separator**: The separator used in the {video timestamp} placeholder. Colons aren't allowed in file names on Windows, so Auto uses hyphens there.
  - Options: Auto, Colon (MM:SS), Hyphen (MM-SS)
- **Screenshot Save Type**: The screenshot save type
  - Options: File, Clipboard, Both (File and Clipboard)
- **Screenshot File Name Template**: The template used to name the screenshot file
- **Screenshot Subfolder**: Folder inside Downloads to save screenshots in (empty saves directly in Downloads)
</details>

<details>
<summary>Automation • 17 features (2 settings)</summary>
<!-- setting-parents: {"Subtitle Size":"Default Subtitle Size","Stable Volume State":"Automatically Set Stable Volume"} -->

- **Auto Transfer Focus To Play/pause Button**: After seeking, moves focus from the progress bar to the play/pause button so arrow keys adjust volume again
- **Automatic Theater Mode**: Automatically enables theater mode when you load a video
- **Automatically Disable Ambient Mode**: Automatically disables ambient mode when you load a video
- **Automatically Disable Autoplay**: Automatically disables autoplay when you load a video
- **Disable Autoplay At Stream End**: When a live stream ends, stay on the stream instead of advancing to the next video. The autoplay toggle alone does not stop this
- **Automatically Disable Closed Captions**: Automatically disables closed captions when you load a video
- **Automatically Enable Closed Captions**: Automatically enables closed captions when you load a video
- **Automatically Maximize Player**: Automatically maximizes the player when you load a video
- **Automatically Show More Videos On End Screen**: Automatically shows more videos on end screen when you load a video
- **Convert Shorts To Regular Videos**: Opens Shorts links in the regular video player instead of the Shorts player
- **Default Subtitle Size**: Sets the caption font size to the chosen size whenever a video loads
- **Double-click To Like Shorts**: Likes a Short when you double-click the video
- **Pause Background Players**: Pauses video players in background tabs when you start a new player in the foreground tab
- **Pause Videos Until Clicked**: Stops videos from autoplaying when they load; playback starts only when you click play, and each new video starts paused
- **Shorts Auto Scroll**: Automatically scrolls to the next short
- **Automatically Set Stable Volume**: Forces YouTube's Stable Volume setting to the chosen state when you load a video
- **Stop Shorts At End**: Holds a Short on its last frame instead of looping it
- **Subtitle Size**: Caption font size to apply when a video loads
  - Options: 50%, 75%, 100%, 150%, 200%, 300%, 400%
- **Stable Volume State**: Choose whether stable volume is forced off or on
  - Options: Off, On
</details>

<details>
<summary>Hide • 30 features (3 settings)</summary>
<!-- setting-parents: {"When To Hide":"Hide Live Stream Chat","Minimum Watched Percent":"Hide Watched Videos","Hide Videos Shown Repeatedly":"Hide Watched Videos"} -->

- **Disable Double-click Fullscreen**: Prevents double-clicking the player from entering fullscreen. The fullscreen button and double-click to exit fullscreen still work
- **Disable Video Previews**: Disables the muted video preview that plays when you hover over a video thumbnail
- **Hide AI**: Hides AI-powered features, such as video summaries and Ask AI
- **Hide Autoplay Button**: Hides the autoplay toggle button from the player controls
- **Hide End Screen Cards**: Hides the cards at the end of the video
- **Hide Recommended Videos On Endscreen**: Hides the suggested videos that appear on the endscreen
- **Hide Fullscreen Button**: Hides the fullscreen button from the player controls
- **Hide Live Stream Chat**: Hides the live stream chat
- **Hide Member-only Videos**: Hides videos that only members can watch
- **Hide New Badge**: Hides the 'New' badge on recommended videos in the watch page sidebar
- **Hide Next Button**: Hides the next video button from the player controls
- **Hide Official Artist Videos**: Hides official artist videos from the home page
- **Hide Paid Promotion Banner**: Hides the banner that appears when you watch a video that has a paid promotion
- **Hide Play Button Tooltip**: Hides the play button tooltip when the player controls auto-hide, so it does not stay on screen after the controls fade away
- **Hide Playables**: Hides all playables
- **Hide Playlist Recommendations**: Hides recommended videos and playlists on playlist pages
- **Hide Playlists From The Home Page**: Removes playlists from the home page
- **Hide Posts**: Hides posts from the home page
- **Hide On Channel Pages**: Removes the Shorts shelf and tab on channel pages
- **Hide On Home Feed**: Removes the Shorts section from the Home feed
- **Hide In Search Results**: Removes Shorts videos from search results
- **Hide In Sidebar**: Removes the Shorts button from the sidebar
- **Hide On Watch Pages**: Removes Shorts videos from recommendations on watch pages
- **Hide On Subscriptions Feed**: Removes the Shorts section from the Subscriptions feed
- **Hide Recommended Videos**: Hides the sidebar that recommends videos
- **Expand Player To Theater Mode**: Switches the player to theater mode (the wide, centred layout) while recommended videos are hidden; the playlist and chat move below the player
- **Hide Translate Comment Button**: Hides 'Translate to Language' button under comments
- **Hide Video Duration**: Hides the duration overlay on video thumbnails
- **Hide Watched Videos**: Hides already-watched videos in feeds and watch-page recommendations, but not on Search or channel pages, so watched videos stay findable there. Optionally hides videos shown many times without a click.
- **Exclude Music Videos**: Never hides videos whose category is Music, however often you watch or are shown them. Music videos are replayed by design
- **When To Hide**: Choose whether to always hide the chat or only hide it in fullscreen
  - Options: Always hide, Only hide in fullscreen
- **Minimum Watched Percent**: Hides videos whose progress bar reaches at least this percent. 95 hides only finished videos; 1 hides any video with a progress bar
- **Hide Videos Shown Repeatedly**: Hides videos shown at least this many times without being clicked. 0 turns this off (default). Clicking a video or starting to watch it clears its count. Warning: a very low value (1-2) hides videos almost as soon as they appear, which can make the feed jump around while scrolling.
</details>

<details>
<summary>Appearance • 7 features (2 settings)</summary>
<!-- setting-parents: {"Bar Height (px)":"Seek Bar Height","Number Of Videos Per Row":"Videos Per Row"} -->

- **Hide Scrollbar**: Hides the page scrollbar
- **Seek Bar Height**: Makes the video progress bar taller so it is easier to aim at
- **Hide The Scrubber Dot**: Removes the round scrubber dot from the seek bar
- **Sharp Corners**: Removes border-radius from YouTube elements for a sharp corners look
- **Show Exact Upload Date**: Shows the exact upload date instead of the relative time on video info and cards
- **Show Full Chapter Title On Hover**: Shows the full chapter title on hover and hides the duplicate SponsorBlock adds
- **Videos Per Row**: Changes the number of videos displayed per row on YouTube feeds
- **Bar Height (px)**: The height of the seek bar in pixels, from the native 6px up to 60px (default 30)
- **Number Of Videos Per Row**: The number of videos to show per row on the subscription, home, and channel video pages
</details>

<details>
<summary>Deep Dark CSS</summary>
<!-- setting-parents: {"Select Theme":"Deep Dark Theme","Accent Color":"Deep Dark Theme","Main Background Color":"Deep Dark Theme","Secondary Background Color":"Deep Dark Theme","Hover Background Color":"Deep Dark Theme","Main Text Color":"Deep Dark Theme","Secondary Text Color":"Deep Dark Theme","Shadow Color":"Deep Dark Theme"} -->

- **Deep Dark Theme**: Activates the selected theme for the page
- **Select Theme**: Select a theme to be applied to the page
  - Options: 9anime, Adapta-Breath-Nokto, Adapta-Nokto, Arc-Dark, Black-and-White, Breeze-Dark, Catppuccin-Mocha, Custom, Deep-Dark, Discord, Dracula, Firefox-57, Firefox-Alpenglow-Dark, Firefox-Dark, Firefox-Dark-91, Gruvbox-Dark, Gruvbox-Light, HavocOS, Inspired-Dark, Jisho, Mint-Y-Dark, NierAutomata-Dark, NierAutomata-Light, Orange, Solarized-Dark, Solarized-Light, Ubuntu-Grey, Ubuntu-Purple, Vertex-Dark, Yellow, Yellow-2, YouTube-Dark
- **Accent Color**: Color for accent
- **Main Background Color**: Color for main background
- **Secondary Background Color**: Color for secondary background
- **Hover Background Color**: Color for hover background
- **Main Text Color**: Color for main text
- **Secondary Text Color**: Color for secondary text
- **Shadow Color**: Color for shadows
</details>

<details>
<summary>Custom Font Family</summary>
<!-- setting-parents: {"Font Family":"Custom Font Family"} -->

- **Custom Font Family**: Changes the font family used across YouTube
- **Font Family**: The CSS font-family value to apply
</details>

<details>
<summary>Mini Player • 2 features (2 settings)</summary>
<!-- setting-parents: {"Default Mini Player Position":"Open Mini Player When Viewing Comments","Default Mini Player Size":"Open Mini Player When Viewing Comments"} -->

- **Open Mini Player When Viewing Comments**: Automatically opens the Mini Player when you scroll to comments
- **Mini Player Button**: Adds a button that opens the Mini Player
- **Default Mini Player Position**: Sets the starting position before you move the Mini Player
  - Options: Bottom center, Bottom left, Bottom right, Top center, Top left, Top right
- **Default Mini Player Size**: Sets the initial size before you resize the Mini Player
  - Options: 320x180, 400x225, 480x270, 560x315
</details>

<details>
<summary>Playlist Length</summary>
<!-- setting-parents: {"Method To Get Playlist Length":"Display Playlist Length Information","Method To Get Watched Time":"Display Playlist Length Information"} -->

- **Display Playlist Length Information**: Shows the total length of the playlist, how much has been watched, and how much remains
- **Method To Get Playlist Length**: The way to get playlist length information (API method will fall back to HTML if an error occurs)
  - Options: API, HTML
- **Method To Get Watched Time**: The way to get the amount of time watched (Video Length type only used on watch page)
  - Options: Video Length, Video Watch Time
</details>

<details>
<summary>Keyword Blocklist</summary>
<!-- setting-parents: {"Blocked Keywords":"Enable Keyword Blocklist"} -->

- **Enable Keyword Blocklist**: Masks the titles and thumbnails of videos whose title contains a blocked keyword
- **Blocked Keywords**: Videos with any of these keywords in their title get their title and thumbnail masked
</details>

<details>
<summary>Video History</summary>
<!-- setting-parents: {"Resume Type":"Track Watched Videos"} -->

- **Track Watched Videos**: Keeps track of where you left off on videos you were watching and enables resuming playback
- **Resume Type**: Select how you want to resume videos
  - Options: Automatic, Prompt
</details>

<details>
<summary>Miscellaneous • 5 features</summary>

- **Open You Tube Settings On Hover**: Opens the YouTube settings menu when you hover over the settings button
- **Remaining Time**: Shows the remaining time of the video you're watching
- **Remove You Tube /redirect URLs**: Replaces YouTube redirect URLs with actual URLs, skipping the redirect warning dialogue
- **Restore Fullscreen Scrolling**: Restores scrolling in fullscreen mode
- **Shorten You Tube Video Share Link**: Shortens YouTube video share link (youtu.be) by stripping si/feature parameters from it
</details>

<details>
<summary>Custom CSS</summary>
<!-- setting-parents: {"CSS Code":"Custom CSS"} -->

- **Custom CSS**: Enables custom CSS to be applied to the page
- **CSS Code**: Custom CSS code input
</details>

<!-- YOUTUBE-ENHANCER-FEATURES-LIST:END -->
## Installing from pre-built zip archive

To install the YouTube Enhancer Extension from the latest release, follow these steps:

1. Visit the [Latest Release Page](https://github.com/YouTube-Enhancer/extension/releases/latest).

2. Download the pre-built zip archive for your preferred browser.

3. Extract the contents of the zip archive to a directory of your choice.

4. Depending on your browser, follow these steps:

   - **Google Chrome, Microsoft Edge, Brave:**

     - Open your browser and go to `chrome://extensions/` (or `edge://extensions/` for Edge, `brave://extensions/` for Brave).
     - Enable 'Developer mode'.
     - Click 'Load unpacked' and select the extracted directory.

   - **Mozilla Firefox:**
     - Open Firefox and go to `about:debugging#/runtime/this-firefox`.
     - Click on 'Load Temporary Add-on' and select any file in the extracted directory.

5. Test the extension on YouTube to ensure it functions as expected.

That's it! You've successfully installed the YouTube Enhancer Extension from the latest release.

## 🛠️ Building the Extension

To build the YouTube Enhancer extension from scratch, follow these steps. We'll start with installing the necessary dependencies:

### 1. Install Required Software

Before you begin, ensure you have the following software installed on your system:

- **Node.js and pnpm:** If you don't have Node.js and pnpm installed, you can download and install them from the official website: [Node.js Downloads](https://nodejs.org/en/download/). Then enable pnpm: `corepack enable`

- **Git:** If you don't have Git installed, download and install it from [Git Downloads](https://git-scm.com/downloads).

### 2. Clone the Repository

Next, open your terminal (command prompt or shell) and navigate to the directory where you want to store the YouTube Enhancer extension project. Run the following command to clone the repository:

```bash
git clone https://github.com/YouTube-Enhancer/extension.git youtube-enhancer
```

### 3. Navigate to the Project Directory

Change your working directory to the project folder:

```bash
cd youtube-enhancer
```

### 4. Check Out the `dev` Branch

Check out `dev`: active development happens on `dev`, while `main` only receives releases.

```bash
git checkout dev
```

### 5. Install Project Dependencies

Inside the project folder, run the following command to install the required dependencies:

```bash
pnpm install
```

### 6. Build the Extension

After the installation is complete, build the extension using the following command:

```bash
pnpm run build
```

This command will bundle the extension's code and assets into a 'dist' directory.

### 7. Loading the Extension from the 'dist' Folder

After building the extension, you can load it into your browser for testing. Follow these steps:

Depending on your browser, follow these steps:

- **Google Chrome, Microsoft Edge, Brave:**

  - Open your browser and go to `chrome://extensions/` (or `edge://extensions/` for Edge, `brave://extensions/` for Brave).
  - Enable 'Developer mode'.
  - Click 'Load unpacked' and select the 'dist/Chrome' directory.

- **Mozilla Firefox:**
  - Open Firefox and go to `about:debugging#/runtime/this-firefox`.
  - Click on 'Load Temporary Add-on' and select any file in the 'dist/Firefox' directory.

### 8. Test the Extension

Your extension should now be loaded. Test it on YouTube to ensure it functions as expected.

That's it! You've successfully built the YouTube Enhancer extension from scratch.

## ⚙ Configuration

The extension provides a range of configuration options to tailor your YouTube experience to your liking. Simply access the extension's settings page to customize its behavior.

## 🔧 Usage

Using the YouTube Enhancer Extension is straightforward:

1. Ensure the extension is installed and the icon is visible in your browser's toolbar.

2. Click on the extension icon to access its features and settings.

3. Configure the extension according to your preferences. Adjust settings related to volume control, on-screen displays, video quality, playback speed, volume boost, and more.

4. Save your changes to apply them to your YouTube experience.

5. Enjoy an enhanced YouTube experience with the extension's features working seamlessly in the background.

## 📝 Contributing

Contributions to the YouTube Enhancer Extension are welcome! If you'd like to contribute to the development of this extension or report issues, please see [CONTRIBUTING.md](CONTRIBUTING.md).

## 🤝 Contributors

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- markdownlint-disable -->
<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://hioctane.org"><img src="https://avatars.githubusercontent.com/u/46955469?v=4?s=100" width="100px;" alt="mist8kengas"/><br /><sub><b>mist8kengas</b></sub></a><br /><a href="#translation-mist8kengas" title="Translation">🌍</a> <a href="https://github.com/YouTube-Enhancer/extension/commits?author=mist8kengas" title="Code">💻</a> <a href="https://github.com/YouTube-Enhancer/extension/issues?q=author%3Amist8kengas" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://hikari-bot.com"><img src="https://avatars.githubusercontent.com/u/45531575?v=4?s=100" width="100px;" alt="Nathan"/><br /><sub><b>Nathan</b></sub></a><br /><a href="#design-VampireChicken12" title="Design">🎨</a> <a href="https://github.com/YouTube-Enhancer/extension/commits?author=VampireChicken12" title="Code">💻</a> <a href="#translation-VampireChicken12" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/commonly-ts"><img src="https://avatars.githubusercontent.com/u/51011212?v=4?s=100" width="100px;" alt="Commonly"/><br /><sub><b>Commonly</b></sub></a><br /><a href="https://github.com/YouTube-Enhancer/extension/issues?q=author%3Acommonly-ts" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://eduardozgz.com"><img src="https://avatars.githubusercontent.com/u/30407412?v=4?s=100" width="100px;" alt="Eduardo Aznar"/><br /><sub><b>Eduardo Aznar</b></sub></a><br /><a href="#translation-eduardozgz" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/lamyergeier"><img src="https://avatars.githubusercontent.com/u/42092626?v=4?s=100" width="100px;" alt="Lamyergeier"/><br /><sub><b>Lamyergeier</b></sub></a><br /><a href="#ideas-lamyergeier" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/SleepyPrince"><img src="https://avatars.githubusercontent.com/u/670216?v=4?s=100" width="100px;" alt="Jackal Chan"/><br /><sub><b>Jackal Chan</b></sub></a><br /><a href="#translation-SleepyPrince" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://livingflore.me"><img src="https://avatars.githubusercontent.com/u/63370734?v=4?s=100" width="100px;" alt="livingflore"/><br /><sub><b>livingflore</b></sub></a><br /><a href="#translation-livingflore" title="Translation">🌍</a> <a href="https://github.com/YouTube-Enhancer/extension/commits?author=livingflore" title="Code">💻</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://artkfwks.carrd.co"><img src="https://artkfwks.carrd.co/assets/images/image01.jpg?s=100" width="100px;" alt="artkfwks"/><br /><sub><b>artkfwks</b></sub></a><br /><a href="#design-artkfwks" title="Design">🎨</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/crvt7"><img src="https://avatars.githubusercontent.com/u/79649679?v=4?s=100" width="100px;" alt="Patryk Popardowski"/><br /><sub><b>Patryk Popardowski</b></sub></a><br /><a href="#translation-crvt7" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/luisaosan"><img src="https://avatars.githubusercontent.com/u/48157083?v=4?s=100" width="100px;" alt="Luis Felipe"/><br /><sub><b>Luis Felipe</b></sub></a><br /><a href="#translation-luisaosan" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://nosesisaid.com"><img src="https://avatars.githubusercontent.com/u/74506415?v=4?s=100" width="100px;" alt="Vic"/><br /><sub><b>Vic</b></sub></a><br /><a href="#translation-v1ctorio" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/rado84-github"><img src="https://avatars.githubusercontent.com/u/41172201?v=4?s=100" width="100px;" alt="rado84"/><br /><sub><b>rado84</b></sub></a><br /><a href="https://github.com/YouTube-Enhancer/extension/issues?q=author%3Arado84-github" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/pulsar2105"><img src="https://avatars.githubusercontent.com/u/54115653?v=4?s=100" width="100px;" alt="pulsar2105"/><br /><sub><b>pulsar2105</b></sub></a><br /><a href="#translation-pulsar2105" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/G-Ran-Berg"><img src="https://avatars.githubusercontent.com/u/12037193?v=4?s=100" width="100px;" alt="Granberg"/><br /><sub><b>Granberg</b></sub></a><br /><a href="#translation-G-Ran-Berg" title="Translation">🌍</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Secret-Peter"><img src="https://avatars.githubusercontent.com/u/166921574?v=4?s=100" width="100px;" alt="Secret-Peter"/><br /><sub><b>Secret-Peter</b></sub></a><br /><a href="#translation-Secret-Peter" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/szaumoor"><img src="https://avatars.githubusercontent.com/u/78204388?v=4?s=100" width="100px;" alt="Marcos C.R."/><br /><sub><b>Marcos C.R.</b></sub></a><br /><a href="#ideas-szaumoor" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/charlymoon741"><img src="https://avatars.githubusercontent.com/u/62484941?v=4?s=100" width="100px;" alt="Carlos Ramos Luna"/><br /><sub><b>Carlos Ramos Luna</b></sub></a><br /><a href="#ideas-charlymoon741" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Angsimosaurus"><img src="https://avatars.githubusercontent.com/u/79510039?v=4?s=100" width="100px;" alt="앙시모사우루스"/><br /><sub><b>앙시모사우루스</b></sub></a><br /><a href="#translation-Angsimosaurus" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Mabra51"><img src="https://avatars.githubusercontent.com/u/12016338?v=4?s=100" width="100px;" alt="Mabra51"/><br /><sub><b>Mabra51</b></sub></a><br /><a href="#ideas-Mabra51" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://eduardozgz.com"><img src="https://avatars.githubusercontent.com/u/30407412?v=4?s=100" width="100px;" alt="Eduardo Aznar"/><br /><sub><b>Eduardo Aznar</b></sub></a><br /><a href="#translation-eduardozgz" title="Translation">🌍</a> <a href="https://github.com/YouTube-Enhancer/extension/commits?author=eduardozgz" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://notyasho.netlify.app/blogs"><img src="https://avatars.githubusercontent.com/u/90166733?v=4?s=100" width="100px;" alt="pyrix"/><br /><sub><b>pyrix</b></sub></a><br /><a href="#ideas-at-pyrix" title="Ideas, Planning, & Feedback">🤔</a> <a href="#design-at-pyrix" title="Design">🎨</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/CaiCheng-Li"><img src="https://avatars.githubusercontent.com/u/150627108?v=4?s=100" width="100px;" alt="CaiCheng-Li"/><br /><sub><b>CaiCheng-Li</b></sub></a><br /><a href="https://github.com/YouTube-Enhancer/extension/issues?q=author%3ACaiCheng-Li" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://sites.google.com/u/0/d/1OdIAWachs1svsjOS4lT9jqwlE632B6rP"><img src="https://avatars.githubusercontent.com/u/121247693?v=4?s=100" width="100px;" alt="Lexiosity"/><br /><sub><b>Lexiosity</b></sub></a><br /><a href="https://github.com/YouTube-Enhancer/extension/issues?q=author%3ALexiosity" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/HelloIamarandomperson"><img src="https://avatars.githubusercontent.com/u/136181387?v=4?s=100" width="100px;" alt="HelloIamarandomperson"/><br /><sub><b>HelloIamarandomperson</b></sub></a><br /><a href="https://github.com/YouTube-Enhancer/extension/commits?author=HelloIamarandomperson" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/TheMajor-GitHub"><img src="https://avatars.githubusercontent.com/u/94167392?v=4?s=100" width="100px;" alt="The Major"/><br /><sub><b>The Major</b></sub></a><br /><a href="#ideas-TheMajor-GitHub" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/dnicolson"><img src="https://avatars.githubusercontent.com/u/2276355?v=4?s=100" width="100px;" alt="Dave Nicolson"/><br /><sub><b>Dave Nicolson</b></sub></a><br /><a href="https://github.com/YouTube-Enhancer/extension/commits?author=dnicolson" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Dheatly23"><img src="https://avatars.githubusercontent.com/u/71598333?v=4?s=100" width="100px;" alt="Dheatly23"/><br /><sub><b>Dheatly23</b></sub></a><br /><a href="https://github.com/YouTube-Enhancer/extension/commits?author=Dheatly23" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/minkses"><img src="https://avatars.githubusercontent.com/u/33008182?v=4?s=100" width="100px;" alt="Minks S"/><br /><sub><b>Minks S</b></sub></a><br /><a href="https://github.com/YouTube-Enhancer/extension/issues?q=author%3Aminkses" title="Bug reports">🐛</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/kindofabuzz"><img src="https://avatars.githubusercontent.com/u/1378108?v=4?s=100" width="100px;" alt="kindofabuzz"/><br /><sub><b>kindofabuzz</b></sub></a><br /><a href="#security-kindofabuzz" title="Security">🛡️</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/jtoya85"><img src="https://avatars.githubusercontent.com/u/90115330?v=4?s=100" width="100px;" alt="jtoya85"/><br /><sub><b>jtoya85</b></sub></a><br /><a href="#ideas-jtoya85" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/SoSeDiK"><img src="https://avatars.githubusercontent.com/u/19875118?v=4?s=100" width="100px;" alt="Illia Bondar"/><br /><sub><b>Illia Bondar</b></sub></a><br /><a href="#ideas-SoSeDiK" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/HALL4Y"><img src="https://avatars.githubusercontent.com/u/35395608?v=4?s=100" width="100px;" alt="Hall4y"/><br /><sub><b>Hall4y</b></sub></a><br /><a href="#translation-HALL4Y" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/adawolfa"><img src="https://avatars.githubusercontent.com/u/92433271?v=4?s=100" width="100px;" alt="adawolfa"/><br /><sub><b>adawolfa</b></sub></a><br /><a href="https://github.com/YouTube-Enhancer/extension/commits?author=adawolfa" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/hajosattila"><img src="https://avatars.githubusercontent.com/u/1567493?v=4?s=100" width="100px;" alt="Archttila"/><br /><sub><b>Archttila</b></sub></a><br /><a href="https://github.com/YouTube-Enhancer/extension/commits?author=hajosattila" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/TheRGuy9201"><img src="https://avatars.githubusercontent.com/u/191140580?v=4?s=100" width="100px;" alt="Reeck Mondal"/><br /><sub><b>Reeck Mondal</b></sub></a><br /><a href="https://github.com/YouTube-Enhancer/extension/commits?author=TheRGuy9201" title="Code">💻</a> <a href="#translation-TheRGuy9201" title="Translation">🌍</a></td>
    </tr>
  </tbody>
</table>

<!-- markdownlint-restore -->

<!-- ALL-CONTRIBUTORS-LIST:END -->

## 🌐 Internationalization (i18n)

### Crowdin Translation Project

Our YouTube Enhancer extension supports multiple languages to provide a more inclusive experience for users around the world. We use Crowdin for managing translations.

### Contributing Translations

We welcome contributions to improve translations and make the extension accessible to a wider audience. If you'd like to contribute translations or suggest improvements, follow these steps:

1. Visit our [Crowdin project](https://crowdin.com/project/youtube-enhancer).
2. Select your language and start translating.
3. If your language is not listed, feel free to request its addition.

## 📜 License

The YouTube Enhancer Extension is open-source and available under the [MIT License](LICENSE). Feel free to explore, modify, and share it as needed.

![Alt](https://repobeats.axiom.co/api/embed/262a11c40b9db9e119db0a64a23049ead4eaed96.svg "Repobeats analytics image")

## Star History

<a href="https://www.star-history.com/?type=date&repos=VampireChicken12%2Fyoutube-enhancer">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=YouTube-Enhancer/extension&type=date&theme=dark&legend=top-left&sealed_token=uN6fZDtbTJDNjgdDQ802A9COexMJZijo0BGdT6wvQXlVSNFfSb8PEZoQaHlVArJdtyKKWqOBrXIBrY4MdSjKDfh_-tCAJM31Onfs62xho7Lghl1jtLKpZvV641IoHfqYYcfN6lA0uLHEbZJv7dHp9UzDWUnsIvudrVlbdL3cTGvp5tSXIvCLEEfkqvRw" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=YouTube-Enhancer/extension&type=date&legend=top-left&sealed_token=uN6fZDtbTJDNjgdDQ802A9COexMJZijo0BGdT6wvQXlVSNFfSb8PEZoQaHlVArJdtyKKWqOBrXIBrY4MdSjKDfh_-tCAJM31Onfs62xho7Lghl1jtLKpZvV641IoHfqYYcfN6lA0uLHEbZJv7dHp9UzDWUnsIvudrVlbdL3cTGvp5tSXIvCLEEfkqvRw" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=YouTube-Enhancer/extension&type=date&legend=top-left&sealed_token=uN6fZDtbTJDNjgdDQ802A9COexMJZijo0BGdT6wvQXlVSNFfSb8PEZoQaHlVArJdtyKKWqOBrXIBrY4MdSjKDfh_-tCAJM31Onfs62xho7Lghl1jtLKpZvV641IoHfqYYcfN6lA0uLHEbZJv7dHp9UzDWUnsIvudrVlbdL3cTGvp5tSXIvCLEEfkqvRw" />
 </picture>
</a>

