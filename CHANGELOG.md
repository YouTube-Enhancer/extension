# [1.38.0](https://github.com/YouTube-Enhancer/extension/compare/v1.37.1...v1.38.0) (2026-12-28)

### Bug Fixes

* **automaticallyDisableAmbientMode:** pin the shorts more button by its icon ([4e579fb](https://github.com/YouTube-Enhancer/extension/commit/4e579fb6b6c594157ff74fe3d5104f9662329b0b))
* **background:** activate content script in already-open YouTube tabs ([f1a421b](https://github.com/YouTube-Enhancer/extension/commit/f1a421b0c0ac2cdd31a834c2aaa862435ef041b4))
* **build:** add a debugName to the vendor code-splitting group ([4688682](https://github.com/YouTube-Enhancer/extension/commit/4688682c55831dd0b58e88db1cd1d741ee56f3b3))
* **build:** drop the rolldown pin so vite 8.4.5 resolves rolldown ~1.5.1 ([2eaeaf9](https://github.com/YouTube-Enhancer/extension/commit/2eaeaf9940cd88fd8e587f41cf3fc86b22aa86d0))
* **buttonController:** defer buttons whose shouldRender condition is not ready ([5442532](https://github.com/YouTube-Enhancer/extension/commit/54425320846836de42d67c633a142d9d87668fc8))
* **buttonController:** place buttons in declared order instead of arrival order ([d3f7f92](https://github.com/YouTube-Enhancer/extension/commit/d3f7f92468a50f17dc03c2ac61f4f09a12b3b8f7))
* **buttonController:** re-arm fullscreen tracking after navigation ([1de8126](https://github.com/YouTube-Enhancer/extension/commit/1de81268dbaf706b617cfc8b147ba9c63e4ef674))
* **buttonController:** reset the feature-menu position pin and clamp to real space ([e17f1ef](https://github.com/YouTube-Enhancer/extension/commit/e17f1efe41242c0a0a7f95f5b2539f02b260d225))
* **buttonController:** resume placement observers after navigation ([#1535](https://github.com/YouTube-Enhancer/extension/issues/1535)) ([73b6ac5](https://github.com/YouTube-Enhancer/extension/commit/73b6ac50e5745210d55f0882604da0f332d63d3e))
* **buttonPlacement:** evaluate shouldRender in the placement fast path ([9bc7815](https://github.com/YouTube-Enhancer/extension/commit/9bc781552666b0f2b7012e3b544f5c6712373c03))
* **config:** gate onConfigChange on the feature's page dependencies ([78093e0](https://github.com/YouTube-Enhancer/extension/commit/78093e0d0b51dd8a36af33c91265caf606533d9a))
* **configProvider:** compare pre-seed baseline in the page-loaded reconcile ([4c48460](https://github.com/YouTube-Enhancer/extension/commit/4c48460f3667c29c6ac8accedf9961b0cde66520))
* **crowdin:** bubble native titles and state-scoped reasons ([dfe70f0](https://github.com/YouTube-Enhancer/extension/commit/dfe70f0550227be735d3d77b43f36831b2cdf203))
* **crowdin:** stop singular templates claiming list sentences ([aa5f60e](https://github.com/YouTube-Enhancer/extension/commit/aa5f60ec282a4cb1a9acdbf8ae348a0091c33797))
* **defaults:** only write the settings defaults actually change ([c9f3544](https://github.com/YouTube-Enhancer/extension/commit/c9f3544c306ca7ff574ceef2f42c35ae49d7e586))
* **demos:** remove the temp auth-profile copy after recording ([8e95ded](https://github.com/YouTube-Enhancer/extension/commit/8e95dede5e2db42025ad6a59e61c241526c927b3))
* **demos:** repair the markUnwatched demo scenario ([018a95d](https://github.com/YouTube-Enhancer/extension/commit/018a95dfec086ef2c236b81b1dbece8efaf02a1e))
* **demos:** shim __name for tsx keepNames in the stableVolume scenarios ([a8bc18b](https://github.com/YouTube-Enhancer/extension/commit/a8bc18b2583dcb43df5019f27f447b1333962995))
* **featureMenu:** cap the menu at the player height so top items stay visible ([a1dbe3f](https://github.com/YouTube-Enhancer/extension/commit/a1dbe3f01e93861c958a3fea6a7e796c2e4773b1))
* **featureOrchestrator:** preserve direction changes in the pending-update queue ([bb4ff85](https://github.com/YouTube-Enhancer/extension/commit/bb4ff85f35cd7ab3e2a33a5bb3aecaba392ceed0))
* **hideScrollBar:** hide the bar on every scrollable box in fullscreen ([2540077](https://github.com/YouTube-Enhancer/extension/commit/254007795bc1c9658620591f0592926e84cdd004)), closes [#1166](https://github.com/YouTube-Enhancer/extension/issues/1166)
* **hideSidebarRecommendedVideos:** apply the hide on live streams ([64f8b01](https://github.com/YouTube-Enhancer/extension/commit/64f8b01df21cd93435e4c0ea696c2dd04b8b9693)), closes [#1229](https://github.com/YouTube-Enhancer/extension/issues/1229) [#1547](https://github.com/YouTube-Enhancer/extension/issues/1547)
* **hooks:** run lint-staged through pnpm exec [skip ci] ([befc01c](https://github.com/YouTube-Enhancer/extension/commit/befc01cc7eff3e26d101b4bc7e4474f06734bc4f))
* **lint:** drop tailwindcss config path so plugin resolves it absolutely ([4909cd8](https://github.com/YouTube-Enhancer/extension/commit/4909cd85eb7a1d7862d3ad84fbc6c638bd6429cf))
* **maximize player:** close the maximize and theater races behind [#1301](https://github.com/YouTube-Enhancer/extension/issues/1301) ([33b56ce](https://github.com/YouTube-Enhancer/extension/commit/33b56ceaafd84db7cd258f262938c609d79c4a6b))
* **messages:** specify sendMessage type args instead of asserting response ([189a340](https://github.com/YouTube-Enhancer/extension/commit/189a340b43eb14e5d771dfdca824357656e8e771))
* **monoToStereoButton:** make the manual toggle per-video ([e33f4cd](https://github.com/YouTube-Enhancer/extension/commit/e33f4cd912ec7cbbc2bb8d1e7617811dbd9d6da0))
* **monoToStereoButton:** retry the default enable until the audio engine is up ([02b9cc9](https://github.com/YouTube-Enhancer/extension/commit/02b9cc9d6cbb8ffdc254a7d304fe2ce7ff75cb1d))
* **monoToStereoButton:** skip the per-video disable when no audio engine exists ([e0dbce9](https://github.com/YouTube-Enhancer/extension/commit/e0dbce918a82f3e0258e4e284b5dbe5133c2bfc9))
* **options:** clear the title tooltip when its anchor unmounts ([da5c77a](https://github.com/YouTube-Enhancer/extension/commit/da5c77a0ac5c5c6081a6bf4479cd5bb5a1b6925f))
* **player:** keep the original ahead of auto-dubs in findPreferredTrack ([2c882ce](https://github.com/YouTube-Enhancer/extension/commit/2c882ce95909b439f0877f256c38c02cb9360595))
* **playlistLength:** rebuild the widget in place on config change ([70f6fc2](https://github.com/YouTube-Enhancer/extension/commit/70f6fc2dc80f1c39dbb41a28f636c0c1e4212e43))
* **playlistManagementButtons:** show the processing message as a DOM tooltip ([9db6f0c](https://github.com/YouTube-Enhancer/extension/commit/9db6f0ca8c5f0893390ecc7fedde14739e11c21b))
* **playlist:** restore watch-history and playlist removal writes ([43f208c](https://github.com/YouTube-Enhancer/extension/commit/43f208c19b76547fcd743d14c3a7e673a9d1fff1))
* **playlist:** submit watch-history removals through youtubei actions.execute ([559d2ca](https://github.com/YouTube-Enhancer/extension/commit/559d2ca86bd6e9ce8cf84b115cc6aabf06149b84))
* **preferredAudioLanguage:** enforce audio-track feature exclusion at runtime ([c3e6c32](https://github.com/YouTube-Enhancer/extension/commit/c3e6c32462d89aa9e4ce4e38d80b9f7936a0c9fc))
* preserve watch page menu spacing when hiding AI ([467cb51](https://github.com/YouTube-Enhancer/extension/commit/467cb5193e2273c6817b0615c6e2efc459430c12))
* **registry:** replay queued feature updates with their own options ([119852b](https://github.com/YouTube-Enhancer/extension/commit/119852be1b1a40aad8dbe84f8b15fc68871de5d3))
* **registry:** return 0 from compareSections for equal ids ([2d2683b](https://github.com/YouTube-Enhancer/extension/commit/2d2683bb3bcf424b84bb9f427f48c0096735c7fd))
* **removeRedirect:** re-subscribe when the chat message list is re-stamped ([d6d4c7d](https://github.com/YouTube-Enhancer/extension/commit/d6d4c7d02f8aabfd08200c6505b87497820be82c)), closes [#1536](https://github.com/YouTube-Enhancer/extension/issues/1536)
* **removeRedirect:** scope the chat frame subscription to the message list ([#1536](https://github.com/YouTube-Enhancer/extension/issues/1536)) ([c590b6d](https://github.com/YouTube-Enhancer/extension/commit/c590b6d0f9204e13fb1e7965cc3909dfc583ed50))
* resolve video ID for mark as unwatched ([fe6e3de](https://github.com/YouTube-Enhancer/extension/commit/fe6e3de5ea577952f869ebce49d50142d97f2286))
* **saveToWatchLater:** classify mix links as non-video in the lockup fallback ([2964cc6](https://github.com/YouTube-Enhancer/extension/commit/2964cc67ff24c25786a04b4129fb5ce86d162baa))
* **saveToWatchLater:** classify playlist-linked videos as videos in the DOM fallback ([a93cc7d](https://github.com/YouTube-Enhancer/extension/commit/a93cc7d187a1860107c541fb01e68718be3eb9f8))
* **saveToWatchLater:** search all Watch Later pages for the row to remove ([7de9fc3](https://github.com/YouTube-Enhancer/extension/commit/7de9fc3e9b3335244931d63e02ef78cd0989876d))
* **saveToWatchLater:** send Watch Later removes through the edit endpoint directly ([8e51868](https://github.com/YouTube-Enhancer/extension/commit/8e5186889178a054232b076e24b59e546b832405))
* **screenshotButton:** add a millisecond timestamp format for screenshot names ([14bfd2c](https://github.com/YouTube-Enhancer/extension/commit/14bfd2c1ab904575b60d941760320d7a04af77fd)), closes [#1544](https://github.com/YouTube-Enhancer/extension/issues/1544)
* **scrollWheelController:** stop the wheel calibration from ratcheting upward ([371c2dd](https://github.com/YouTube-Enhancer/extension/commit/371c2dd6c6ebfcb0c239ba487443807c2574d5ad))
* **scrollWheelSpeedButtonControl:** bound the step setting in its schema ([70b08c4](https://github.com/YouTube-Enhancer/extension/commit/70b08c444c39dce1a695b3de506659f873fe0f93))
* **scrollWheelSpeedButtonControl:** drop in-flight speed commits after disable ([718066a](https://github.com/YouTube-Enhancer/extension/commit/718066a42a766241ccdd9002125a251407ef024d))
* **scrollWheelSpeedButtonControl:** rename the step label to avoid a slug collision ([8a0bc4c](https://github.com/YouTube-Enhancer/extension/commit/8a0bc4ccaa09f4798cf635d1f14e979a7b353725))
* **settings:** anchor the hover tooltip under the pointer ([48dfd4e](https://github.com/YouTube-Enhancer/extension/commit/48dfd4eba13e51426ebbcc2267a7d5f5536c5d73))
* **settings:** keep the hover tooltip off its own element ([7843190](https://github.com/YouTube-Enhancer/extension/commit/7843190493dfbe33bc68314f38a68cf8d0603627))
* **settings:** keep typed text when an earlier save echoes back ([facece9](https://github.com/YouTube-Enhancer/extension/commit/facece9517003e293906ca0f41c672da66b43676))
* **settings:** match list add buttons to the other settings controls ([31ee211](https://github.com/YouTube-Enhancer/extension/commit/31ee211d7baf6faaa73f58d093c59f56b84d3578))
* **settings:** open select menus over the page instead of pushing it down ([2f3f049](https://github.com/YouTube-Enhancer/extension/commit/2f3f0498ba87786cfc15059f1fc879b3e4807d1e))
* **shortsAutoScroll:** stop incoming short being skipped right after advance ([4950f8d](https://github.com/YouTube-Enhancer/extension/commit/4950f8dd963bbab1395a1f1b664e5aac08ae4e11))
* **showExactUploadDate:** declare its settings section ([7cec068](https://github.com/YouTube-Enhancer/extension/commit/7cec068f7519f55a7fa5326572fc8447d9afb404))
* **stableVolume:** restore the DRC preference from any page on teardown ([76ea867](https://github.com/YouTube-Enhancer/extension/commit/76ea867a4a1c5ae42f9451311c1527c02ed8a97e))
* **tests:** contain SponsorBlock archive entries and verify the download ([fc738fb](https://github.com/YouTube-Enhancer/extension/commit/fc738fbf0943502c083a2257550a39d821aebeee))
* **types:** annotate JSON.parse results as unknown ([ab142e2](https://github.com/YouTube-Enhancer/extension/commit/ab142e227cc8e254ecc78df237283d98b10c41f8))
* **videoHistory:** land the resume position when playback is held ([2e627b4](https://github.com/YouTube-Enhancer/extension/commit/2e627b4f77a332dcb96c09266ce78ed70eeb704d))

### Features

* add Custom CSS snippet deep-link apply with bridge delivery ([570fbb1](https://github.com/YouTube-Enhancer/extension/commit/570fbb1076b398cbbec578cef9b240fcf05c5880))
* **background:** add welcome and goodbye lifecycle triggers ([27d86ec](https://github.com/YouTube-Enhancer/extension/commit/27d86ec1a0c5f99cf46ca7112cbe58fe4ca20d57))
* **demos:** add the caption system, frame-accurate trim, and the per-feature scenario library ([9313433](https://github.com/YouTube-Enhancer/extension/commit/9313433f1118b7d503f494905592252df6bc5edb))
* **demos:** emit setting-parent comments in README feature list ([a505a3f](https://github.com/YouTube-Enhancer/extension/commit/a505a3f8efec7e16d2a59719c7852c4ee5e8e732))
* **demos:** emit uploadDate and duration for video entries ([60cfa14](https://github.com/YouTube-Enhancer/extension/commit/60cfa140d10642be9e36f6a5dfbfefc09443f79b))
* **demos:** encode demo output at 720p from the 1080p layout ([563bd64](https://github.com/YouTube-Enhancer/extension/commit/563bd64512add35ddb4279d6346e0c3d5a5f4de8))
* **demos:** record all demos at 1080p ([db975a6](https://github.com/YouTube-Enhancer/extension/commit/db975a6fe0d7921d81fae90a7ed79309745eeb42))
* **disableGuideDragOverPlayerControls:** let timeline drags win over the guide swipe ([1d89026](https://github.com/YouTube-Enhancer/extension/commit/1d89026125a69789514d4fed7901c025f4adbe27)), closes [#1548](https://github.com/YouTube-Enhancer/extension/issues/1548) [#1548](https://github.com/YouTube-Enhancer/extension/issues/1548)
* **disableVideoPreviews:** suppress hover video previews on thumbnails ([c09cd07](https://github.com/YouTube-Enhancer/extension/commit/c09cd07ca633a7716ed1557b2c98826a4b894fb4)), closes [#864](https://github.com/YouTube-Enhancer/extension/issues/864)
* **emit:** validate released/upcoming buckets and guard live media keys ([6adbb84](https://github.com/YouTube-Enhancer/extension/commit/6adbb84a10f27cb836b894798c80f7687af59835))
* **Hide translate comment:** Expand to hide in shorts comment section [#471](https://github.com/YouTube-Enhancer/extension/issues/471) ([dbe276e](https://github.com/YouTube-Enhancer/extension/commit/dbe276e1ee4eb098872bf58a722b55679a77ca63))
* **hideNewBadge:** hide the New badge on watch page recommendations ([fb67da8](https://github.com/YouTube-Enhancer/extension/commit/fb67da8c04b24dfd4d2c3d6eb610e988095dec0f)), closes [#1425](https://github.com/YouTube-Enhancer/extension/issues/1425)
* **hideSidebarRecommendedVideos:** expand player into the hidden sidebar space ([8e8194f](https://github.com/YouTube-Enhancer/extension/commit/8e8194f10a3979b5ad6cde78c58ad2d440db85b5)), closes [#1229](https://github.com/YouTube-Enhancer/extension/issues/1229)
* **monoToStereoButton:** add enable stereo by default option ([7fc48da](https://github.com/YouTube-Enhancer/extension/commit/7fc48daf355e2ffbf6fa4761be28b110afd42777))
* **pauseUntilClick:** pause videos until the user clicks play ([af07bad](https://github.com/YouTube-Enhancer/extension/commit/af07bada80a77170eb3f58922eb4dedbc962a9b3)), closes [#528](https://github.com/YouTube-Enhancer/extension/issues/528) [#1222](https://github.com/YouTube-Enhancer/extension/issues/1222)
* **playbackSpeedButtons:** add a reset speed button between the speed controls ([a9226ca](https://github.com/YouTube-Enhancer/extension/commit/a9226caf1dd739ca226eb63cb26c20ca382f227e)), closes [#661](https://github.com/YouTube-Enhancer/extension/issues/661)
* **preferredAudioLanguage:** play the first preferred audio language a video offers ([70068aa](https://github.com/YouTube-Enhancer/extension/commit/70068aa85f5cf8b11db7347ba9fd1d49da2330b9))
* **screenshotButton:** add video title placeholder ([053b0e7](https://github.com/YouTube-Enhancer/extension/commit/053b0e7e0b2a1c477093ae9acff640a464f32d51)), closes [#1545](https://github.com/YouTube-Enhancer/extension/issues/1545) [#1545](https://github.com/YouTube-Enhancer/extension/issues/1545)
* **scrollWheelSpeedButtonControl:** adjust speed with the wheel over the speed buttons ([9e2bf32](https://github.com/YouTube-Enhancer/extension/commit/9e2bf32c2d1da0583ebd028ac0f9ae81876027ae)), closes [#599](https://github.com/YouTube-Enhancer/extension/issues/599)
* **scrollWheelSpeedControl:** add a holdModifierKey option for bare-scroll speed ([5c0c382](https://github.com/YouTube-Enhancer/extension/commit/5c0c382a7e39d256fb1c9a2fec9604c2ffea0937))
* **seekbarHeight:** add a configurable seekbar height with fitted scrubber dot ([1ae9377](https://github.com/YouTube-Enhancer/extension/commit/1ae9377dc7eb6186f5a9578a7ffd0a4e1a407c1f)), closes [#848](https://github.com/YouTube-Enhancer/extension/issues/848)
* **settings:** add a ranked-list setting input ([9ab298d](https://github.com/YouTube-Enhancer/extension/commit/9ab298db38e5c18b29c0008e0059025c578693fa))
* **settings:** link the project website from the options header ([35de472](https://github.com/YouTube-Enhancer/extension/commit/35de47223b837bf5cfa90a5cd1e468e2cd08c4e6))
* **settings:** regroup options sections into thematic categories ([3436f95](https://github.com/YouTube-Enhancer/extension/commit/3436f95e40e52d34ae526797203f029369efb272))
* **settings:** render hover copy as styled DOM tooltips ([f595f71](https://github.com/YouTube-Enhancer/extension/commit/f595f718acd9067921ababbc21dc67cf0092e64e))
* **settings:** show why a setting is disabled in its hover tooltip ([8cec6c7](https://github.com/YouTube-Enhancer/extension/commit/8cec6c759a188ef60d756fd9712cd71b3dac42eb))
* **showControlsWhileScrubbing:** keep player controls visible while scrubbing ([d429d03](https://github.com/YouTube-Enhancer/extension/commit/d429d032a43a2c6d8e4cb0295addc2c7a4f692ae)), closes [#1534](https://github.com/YouTube-Enhancer/extension/issues/1534)
* **showExactUploadDate:** show exact upload dates instead of relative times ([c78bf93](https://github.com/YouTube-Enhancer/extension/commit/c78bf930d54357f49cadc7a32e7cc0111e07a29e)), closes [#262](https://github.com/YouTube-Enhancer/extension/issues/262)
* **showFullChapterTitleOnHover:** show full hover title and hide SponsorBlock's duplicate ([0f85836](https://github.com/YouTube-Enhancer/extension/commit/0f858365cef33bf7bf16ef1f6a409acbdb3dc734)), closes [#1278](https://github.com/YouTube-Enhancer/extension/issues/1278)
* **stableVolume:** force the player's Stable Volume preference ([499d851](https://github.com/YouTube-Enhancer/extension/commit/499d8518915c7f05274a9c8791c9ebf0ade702c7)), closes [#730](https://github.com/YouTube-Enhancer/extension/issues/730)
* **videoHistory:** add targeted clear watch history control ([f83487d](https://github.com/YouTube-Enhancer/extension/commit/f83487d4bdf45c0839b6808b02df9ce6e5e28e2a))

### Performance Improvements

* **buttonController:** evaluate the unchanged predicate once per button and pass ([51cc467](https://github.com/YouTube-Enhancer/extension/commit/51cc4672310ffef052933b119bdb4744214fb5df))
* **settings:** keep Monaco out of the settings entry graph ([5192a07](https://github.com/YouTube-Enhancer/extension/commit/5192a07ad01f8569ca9b0ecbf65aa85958fb2ee2))
* **showExactUploadDate:** cap per-session Innertube fetches ([187aa62](https://github.com/YouTube-Enhancer/extension/commit/187aa62776ac1ddf72482023d5f401984308d883))
* **showExactUploadDate:** scan only dirty cards in the heal pass ([f042c6d](https://github.com/YouTube-Enhancer/extension/commit/f042c6dc3837df1c1c386ceae0562368cb54bf52))


## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.38.0-Chrome.zip | 86f3852e907bd87d29cdaf3d642cda9470b0e9bd9087e12471064e3edaa70ec1 |
| youtube-enhancer-v1.38.0-Firefox.zip | 6d0ea4faf28988aed6d86f9213021863f766232aaa78f39a3ab77303770933a5 |

## [1.37.1](https://github.com/YouTube-Enhancer/extension/compare/v1.37.0...v1.37.1) (2026-12-05)


### Bug Fixes

* **deepDarkCSS:** apply themes when inline styles are blocked ([428506c](https://github.com/YouTube-Enhancer/extension/commit/428506c70cb0c25902006f3cde3fabb8b1c7d836))
* **playerQuality:** stop seeking a new video back to the previous video's position ([69f871b](https://github.com/YouTube-Enhancer/extension/commit/69f871beafb69be4641b1adfe3156378d4e9a326))
* **scrollWheelVolumeControl:** apply the scroll step without snapping to the step grid ([#1516](https://github.com/YouTube-Enhancer/extension/issues/1516)) ([b636314](https://github.com/YouTube-Enhancer/extension/commit/b636314ad8fc60b2373d84e79a558cbe061161ea))
* **settings:** stop the font family text box reverting and swallowing spaces ([b86b145](https://github.com/YouTube-Enhancer/extension/commit/b86b1458998da5ac3a6fdf30852a2008aac2f552))


## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.37.1-Chrome.zip | 6ac3c6d2b395077b2f837ff9b883d1837020dde5f9764dc54b9d56bfed29d9d2 |
| youtube-enhancer-v1.37.1-Firefox.zip | 5ed484927e3f3d2ac17d5bfa94ed6d934a95d1f3f21948c0ba7171465e62c609 |

# [1.37.0](https://github.com/YouTube-Enhancer/extension/compare/v1.36.0...v1.37.0) (2026-12-03)


### Bug Fixes

* **background:** reset innertube cache on pause on the pause hosts ([b29d4be](https://github.com/YouTube-Enhancer/extension/commit/b29d4befe99570b7215cd891749320daf51fa079))
* **buttonController:** own menu readiness once, not per add ([ed21aa9](https://github.com/YouTube-Enhancer/extension/commit/ed21aa9ecd16a2bfb41a77fc147e118cd2943cd4))
* **buttons:** cancel deferred adds when placement goes stale ([117b53a](https://github.com/YouTube-Enhancer/extension/commit/117b53a141c7020be514efca5a1a2e6ad2a114ef))
* **buttons:** drop the mislabeled feature-button tooltip ([24b7640](https://github.com/YouTube-Enhancer/extension/commit/24b7640178451cdfda1843eb32de2a8f60df16cf))
* **buttons:** re-attach after lifecycle steps (cleanup mirror + poll generation guard) ([e3b7291](https://github.com/YouTube-Enhancer/extension/commit/e3b7291ae441343f924298c3bc11c85fcc241ac9))
* **buttons:** recheck placement after deferred adds ([4e3cd47](https://github.com/YouTube-Enhancer/extension/commit/4e3cd47419f07a6a7a8b1cf645c8dacb3bb664e2))
* **config:** preserve top-level arrays in parseStoredValue ([df318cc](https://github.com/YouTube-Enhancer/extension/commit/df318ccf2c5096ee382797332d34fa53f07865b2))
* **config:** validate incoming feature updates against schemas ([2ee0427](https://github.com/YouTube-Enhancer/extension/commit/2ee0427f283fc678e0e6b3677b81e127a7500135))
* **config:** validate state writes at the dispatch boundary ([30ff5fe](https://github.com/YouTube-Enhancer/extension/commit/30ff5fea56649e34d35889ab02e6a113684f4c26))
* **devtools:** gate the dev config-write handlers on DEV_MODE ([155601f](https://github.com/YouTube-Enhancer/extension/commit/155601f9e0340e49c24da0753ed4841bd95337d3))
* **devtools:** settle on rejection instead of retrying ([710c1eb](https://github.com/YouTube-Enhancer/extension/commit/710c1eb256cfa3df3f6585e9fb0462b5bdac2142))
* **devtools:** validate the storage bridge response ([1f1f75c](https://github.com/YouTube-Enhancer/extension/commit/1f1f75c1b596da91c8acbed801604b5835f3ecdc))
* **embedded:** gate dispose on instanceLiveness; pin the pageLoaded handshake ([a5ff6eb](https://github.com/YouTube-Enhancer/extension/commit/a5ff6eb10995869ad48ed9e1ddce1b6b528696c3))
* **events:** key tracked listener dedup by callback and target ([ccfb782](https://github.com/YouTube-Enhancer/extension/commit/ccfb78226e1f16da154c14b5acbbc22f99d26e46))
* **firefox:** load the background script as a module ([aadcff1](https://github.com/YouTube-Enhancer/extension/commit/aadcff15e8e43a3ec03b731e74ff0e8f10e2458d))
* **font-family:** guard CSS injection against invalid families ([db828d8](https://github.com/YouTube-Enhancer/extension/commit/db828d862761a8d47dc7ccaab7f821fe67e825dc))
* **globalVolume, rememberVolume:** seed the stored volume before the player boots ([ca3d1e9](https://github.com/YouTube-Enhancer/extension/commit/ca3d1e99e522987f084ea19d60861c848ad02e3c))
* **i18n:** serve translations from the background service worker ([8dbedf5](https://github.com/YouTube-Enhancer/extension/commit/8dbedf5128f0bdb44be3c5c54366299cded5e9f6))
* **i18n:** sync the three missing locale keys ([9c13184](https://github.com/YouTube-Enhancer/extension/commit/9c131849436c00de8deb1f485cbd58a911eec753))
* **injection:** deliver the embedded bundle via background executeScript into the MAIN world ([ff53621](https://github.com/YouTube-Enhancer/extension/commit/ff536215f0387b032182ed3a89f7480b9ee7911b))
* **innertube:** clear the cache only on real failure; widen the hosts pattern ([402eba2](https://github.com/YouTube-Enhancer/extension/commit/402eba230ca22553ec27e90320197b917100a563))
* **lint:** generate locale types before oxlint runs ([430eeb6](https://github.com/YouTube-Enhancer/extension/commit/430eeb65c70f0385b3a3de90d2b4ca36fc16cbb7))
* **maximize:** report success only when theater landed; set the start-layout state once ([3436028](https://github.com/YouTube-Enhancer/extension/commit/343602887192e5b40d49f182fa9a3d2c5a7badf4))
* **messaging:** answer the content script's cache invalidation past the tab-sender guard ([3726253](https://github.com/YouTube-Enhancer/extension/commit/37262536f12269eadf36cf5a71272e903a7c681f))
* **mini-player:** guard restore on teardown ([735cb53](https://github.com/YouTube-Enhancer/extension/commit/735cb535b0b9053f4df122b4435f4f60ca7db013))
* **osd:** place shorts displays against the current reel layout ([1965b29](https://github.com/YouTube-Enhancer/extension/commit/1965b2925116b26e8987d0fadd8f861e4fb875e9))
* **player-quality:** re-apply config on change ([fef4b36](https://github.com/YouTube-Enhancer/extension/commit/fef4b366f3bfa006f3a74b34b7485deab9701c01))
* **player-speed:** remove the leaked menu listener ([66e9676](https://github.com/YouTube-Enhancer/extension/commit/66e9676d28514c60e33803384ae40a77781f861a))
* **playerQuality:** hold position across resolution changes (or document upstream limit) ([8688ca2](https://github.com/YouTube-Enhancer/extension/commit/8688ca2fc8e95c1427c75b0a70685fb8d00b60ac))
* **playerQuality:** keep the quality pin across navigation ([06dcbdc](https://github.com/YouTube-Enhancer/extension/commit/06dcbdc3c695155c0d053a17499e3a7b7b24d578))
* **playerSpeed,volumeBoost:** uninstall listeners on feature disable ([c012eaa](https://github.com/YouTube-Enhancer/extension/commit/c012eaad719c1ed1b0f04aacf7997f9c34462f38))
* **playerSpeed:** re-attach the rate-change listener when the video lands after the player root ([398aca1](https://github.com/YouTube-Enhancer/extension/commit/398aca164eeae129ee064cc7499859988eb654a6))
* playlist management buttons ([d8fa97d](https://github.com/YouTube-Enhancer/extension/commit/d8fa97d27df8e2b7e05ed4a42307a08f5a0cb6d5))
* **playlistManagementButtons:** null-guard the button state read ([9d2922f](https://github.com/YouTube-Enhancer/extension/commit/9d2922f303dd8c4c472688245db94b8cd1388451))
* **readiness:** convert the straggler player-owned waits ([8540cd2](https://github.com/YouTube-Enhancer/extension/commit/8540cd29398db68afbe34521a362ec5734b3e203))
* **readiness:** re-check player identity after the race-prone await ([d540a73](https://github.com/YouTube-Enhancer/extension/commit/d540a73302ca2286f682e3b671e39464389b4821))
* **removeRedirect:** validate the q scheme before writing it into href ([53efb32](https://github.com/YouTube-Enhancer/extension/commit/53efb32eaadc8aaba7800b1b759ae03766696a6f))
* **saveToWatchLaterButton:** skip title clearance on moved-menu layouts ([#1416](https://github.com/YouTube-Enhancer/extension/issues/1416)) ([0be2ab8](https://github.com/YouTube-Enhancer/extension/commit/0be2ab82e077a536d87037fa3b6fe8a2488b38dd))
* **scripts:** match YouTube origin exactly in auth setup ([cc2567b](https://github.com/YouTube-Enhancer/extension/commit/cc2567b4a537509f467f17afd392dd043b349aa7))
* **settings:** apply managed settings after the initial defaults write ([41b97b9](https://github.com/YouTube-Enhancer/extension/commit/41b97b9920bcfc42f55e5116b29cfc6252cfc168))
* **settings:** match translated text in options search ([374d951](https://github.com/YouTube-Enhancer/extension/commit/374d951ab225229147913f44f7783ba82c75ccc4))
* **settings:** show disabled reason on button placement tooltips ([d0b79ad](https://github.com/YouTube-Enhancer/extension/commit/d0b79ad60e9c9db6f2091b397f05c21c2fd834c2))
* **tests:** extract card title text via DOM instead of regex strip ([6edf372](https://github.com/YouTube-Enhancer/extension/commit/6edf3725bef9b4068cd1d545a338f006884beeeb))
* **time:** parse colon-less durations as seconds ([7b2cc82](https://github.com/YouTube-Enhancer/extension/commit/7b2cc82ddb9364c6b1c64132338f812c2ec476d6))
* **timestamp-peek:** guard restore against missing state ([dc5f21d](https://github.com/YouTube-Enhancer/extension/commit/dc5f21dd4111a1dec74893730f078308c3f1c034))
* **trustedTypes:** reject-only policy and five sink conversions ([6dd7e06](https://github.com/YouTube-Enhancer/extension/commit/6dd7e06b644f9cb82df720c4d44d1ec395eaa288))
* update playlist length on video reset ([d83ec68](https://github.com/YouTube-Enhancer/extension/commit/d83ec68944b5bfaf9f1bb8886da913c23cd3ecfb))
* **video-history:** drop stale listeners on teardown ([cac14e7](https://github.com/YouTube-Enhancer/extension/commit/cac14e7f081d89625fe402278cdf61e3ca177b5c))
* **videoHistory:** 500 ms scoped-entry budget with a loud timeout ([95829ac](https://github.com/YouTube-Enhancer/extension/commit/95829ac8b42649344dccae44e42c412c3c533e28))
* **videoHistory:** forward pageshow state after bfcache restores ([3759123](https://github.com/YouTube-Enhancer/extension/commit/3759123ebca2157a968a6b4f7034d08c6919ab04))
* **videoHistory:** quota caps and current-video scoping ([3b6564a](https://github.com/YouTube-Enhancer/extension/commit/3b6564ab1b2877f9cfe812a2397c75e95de53e42))
* **videoHistory:** scope page-facing history to a real entry ([5b8ad18](https://github.com/YouTube-Enhancer/extension/commit/5b8ad1820f0526900267fb0fd05083a41cf010f5))
* **volume:** registry disposers and the global-volume guard ([bc4cdc1](https://github.com/YouTube-Enhancer/extension/commit/bc4cdc108b951ebf7dc5fa4296e03289a41db1bd))


### Features

* add batch video removal ([6d22a3c](https://github.com/YouTube-Enhancer/extension/commit/6d22a3c62dcf0a0fe57e41e68123ed2016bc9d03))
* add save to watch later button to search ([76b2371](https://github.com/YouTube-Enhancer/extension/commit/76b237167d58edd67494b11889c2d04b7361b96b))
* **autoTransferFocus:** focus play/pause button after seeking ([#1317](https://github.com/YouTube-Enhancer/extension/issues/1317)) ([5fd7949](https://github.com/YouTube-Enhancer/extension/commit/5fd7949497b8f9e79779aa21f57dc3142bb447ae))
* **osd:** keep the OSD alive across SPA navigations ([0572f23](https://github.com/YouTube-Enhancer/extension/commit/0572f239c069beadaff9627725c1444528773a2b))
* **readiness:** one-shot whenReady continuation budget ([d382011](https://github.com/YouTube-Enhancer/extension/commit/d382011adeb750a4b0f9efc53f9d2595dba34609))
* **screenshot:** surface failures instead of swallowing them ([1db8bc0](https://github.com/YouTube-Enhancer/extension/commit/1db8bc00306160922982dfd3502a759e0de8de16))
* **settings:** apply enterprise-policy settings from storage.managed ([43144b1](https://github.com/YouTube-Enhancer/extension/commit/43144b160af3fe50bfed18e71385567e4bc6316f))
* **test:** product hooks for the E2E harness ([f6aed9b](https://github.com/YouTube-Enhancer/extension/commit/f6aed9bec91319e1dc98ecaa58d1d59e524fc7a4))


### Performance Improvements

* **innertube:** load the client as an on-demand chunk ([8d99a4a](https://github.com/YouTube-Enhancer/extension/commit/8d99a4a168c2083a6700672640f64d0d47a10177))
* **keyword-blocklist:** cut scan cost ([71a9938](https://github.com/YouTube-Enhancer/extension/commit/71a9938749b1435d67f57da3624ca8fcd7b38b68))
* **share-shortener:** cut per-render cost ([502a9ad](https://github.com/YouTube-Enhancer/extension/commit/502a9adbe4c0fd339b80d07159609e64fe17f087))


## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.37.0-Chrome.zip | 1691084ef9ab1a2a30185804490653f10e20df949724012e738d032da1e31410 |
| youtube-enhancer-v1.37.0-Firefox.zip | 717bc3d8866e8b7779ecad778028f695d5516418683864e089f44123b2651b8a |

# [1.36.0](https://github.com/YouTube-Enhancer/extension/compare/v1.35.0...v1.36.0) (2026-11-04)


### Bug Fixes

* add timeout and AbortSignal support to waitForSpecificMessage ([ac3f937](https://github.com/YouTube-Enhancer/extension/commit/ac3f9377ca5128f468e4155835f80152596e8043))
* **automaticallyDisableAmbientMode:** run on shorts against the current sheet ([956f18d](https://github.com/YouTube-Enhancer/extension/commit/956f18da8f1663959f9f12d64edc305c35a03216))
* **automaticallyMaximizePlayer:** raise the player retry budget for live loads ([a7326ac](https://github.com/YouTube-Enhancer/extension/commit/a7326ac29bb8c18d57f890b2c4c2c97a869c81eb))
* **build:** inject feature CSS at top execution priority everywhere ([237615e](https://github.com/YouTube-Enhancer/extension/commit/237615e1513862277b1314f2af7cc178286697a9))
* **build:** move existsSync import to fs module ([6d2f8e1](https://github.com/YouTube-Enhancer/extension/commit/6d2f8e1332fc1d8f02094de2ad4a46bc1b948976))
* **build:** use named import for archiver in makeReleaseZips ([3cd5af6](https://github.com/YouTube-Enhancer/extension/commit/3cd5af65966973ed5a886cdfe91d8e2bdc788300))
* **buttonController:** probe placement targets instead of waiting inline ([b4af32e](https://github.com/YouTube-Enhancer/extension/commit/b4af32ebae0a8fdb3f30110b3fd1017a1b549350))
* **buttonController:** recover feature buttons when player controls render late ([e4a54fc](https://github.com/YouTube-Enhancer/extension/commit/e4a54fc20281cf9734a323a186b9937599223a64))
* **buttonController:** single-flight the below-player container creation ([d549406](https://github.com/YouTube-Enhancer/extension/commit/d549406be261dcb4bdf1f7a995ac3725372453fe))
* **buttonController:** tell toggle icons apart with a type guard ([886245a](https://github.com/YouTube-Enhancer/extension/commit/886245a4b8ef12c4ed7470ed12845dc9a8cd20ea))
* cache page type to resolve sync/async disagreement for live streams ([7b67b8c](https://github.com/YouTube-Enhancer/extension/commit/7b67b8c8a758763f7c48833221e9fa3cfe22af88))
* **captions:** arbitrate conflicting auto-enable and auto-disable retries ([91b627d](https://github.com/YouTube-Enhancer/extension/commit/91b627dfb3cc7033aee2ac4ac287cb0513d55c2b))
* compute phase breakdown wall-clock time accounting for parallel features ([e545f12](https://github.com/YouTube-Enhancer/extension/commit/e545f121ede8c85c292aad593af551a1e42bec49))
* **config:** migrate the remove-all flag onto its own button and drop the debug logging ([89df852](https://github.com/YouTube-Enhancer/extension/commit/89df8527af7186ebc1d558f416b410d74c790a97))
* configure VS Code for TypeScript 7 native language server ([d4c07bd](https://github.com/YouTube-Enhancer/extension/commit/d4c07bd087069a96ac00c9545fd0b52101c284d8))
* **customSeekDuration:** position OSD using the seeked video element ([8105e6e](https://github.com/YouTube-Enhancer/extension/commit/8105e6e6308231c949227c8c5cb0a74646753463))
* **customSeekDuration:** preserve native seeking when duration is unsupported ([3a1d8b9](https://github.com/YouTube-Enhancer/extension/commit/3a1d8b9f9fb8ee04cad876522d56062f538da9a5))
* **customSeekDuration:** prevent redundant seeks at video boundaries and rename clampSeekTime ([8e3a8f9](https://github.com/YouTube-Enhancer/extension/commit/8e3a8f9b3f06d6febb6cfbd80986b96a17092d1a))
* **customSeekDuration:** reset accumulated jump when seek direction changes ([bfe368e](https://github.com/YouTube-Enhancer/extension/commit/bfe368e0e82ab2d3484ab61342c21906864de8e7))
* **defaultToOriginalAudioTrack:** fix track selection for videos with inverted isDefault flags ([4aab67e](https://github.com/YouTube-Enhancer/extension/commit/4aab67e5b64aca5ec561ddb53a4ecbb8386f70a7)), closes [#1185](https://github.com/YouTube-Enhancer/extension/issues/1185)
* **defaultToOriginalAudioTrack:** run on shorts ([f43280b](https://github.com/YouTube-Enhancer/extension/commit/f43280bb208c69cba2f393068ecfb1a835041e5a))
* **dev:** authenticate the hot-reload channel with a nonce ([788ec9a](https://github.com/YouTube-Enhancer/extension/commit/788ec9ad974546f6cbbcbcebe32fc8c36ef8c9eb))
* **devtools:** prevent loading failures from QueryClient reset and unhandled errors ([2131501](https://github.com/YouTube-Enhancer/extension/commit/213150162811e90b5b51b81b3e6118de069138b5))
* **domMutationBus:** detect cross-frame element nodes by nodeType ([bcab9f2](https://github.com/YouTube-Enhancer/extension/commit/bcab9f2cd69e8f99705e6efb58387c476bb1f4d0))
* **domMutationBus:** scope detached-root records to their parent subscribers ([12652b6](https://github.com/YouTube-Enhancer/extension/commit/12652b663f94cab23a8977ac50d9eb056eebf0b2))
* **embedded:** stop stacked scripts and navigation storms on long-lived tabs ([#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)) ([6b47875](https://github.com/YouTube-Enhancer/extension/commit/6b478757b046eb4cc2e520823ad40cc1664fd539))
* **featureMenu:** defer menu button creation when player controls are absent ([f2a43f0](https://github.com/YouTube-Enhancer/extension/commit/f2a43f08d0fc47e70f01b651e0d87aa371885b59))
* **featureNavigationManager:** retry when page-type detection misses a navigation ([1ecf2a9](https://github.com/YouTube-Enhancer/extension/commit/1ecf2a9537fcc6368fc7ff2ba9bb1c6dc1c22a87))
* **featureOrchestrator:** re-check button placement shortly after enable ([5201608](https://github.com/YouTube-Enhancer/extension/commit/52016080b5cf27ed405aa66fcd9ac51bc75d2ea3))
* **features:** opt nested-element subscribers into deep matching ([7914af6](https://github.com/YouTube-Enhancer/extension/commit/7914af61f6469124cb631541fe1a8b5b4c25f7f8))
* **features:** rename monoToStereo directory to match its feature id ([0512965](https://github.com/YouTube-Enhancer/extension/commit/05129658db349933d673ff5c4032c9956679bf61))
* **globalVolume:** re-assert the volume when the native restore wins on shorts ([9c9bb9d](https://github.com/YouTube-Enhancer/extension/commit/9c9bb9d4475a09fa3edfbb1d8f5a6ce0b58b40d8))
* **hideArtificialIntelligence:** re-inject chat styles through the mutation bus ([051ea86](https://github.com/YouTube-Enhancer/extension/commit/051ea8635d4826995b8d8f9ba00498341ec2060a))
* **hideLiveStreamChat:** detect YouTube attribute-only fullscreen ([181b21f](https://github.com/YouTube-Enhancer/extension/commit/181b21f16565a2c73bf4abfb8f226408fb9724ab))
* **hideLiveStreamChat:** extend the apply retry budget past live pre-roll ads ([e734e54](https://github.com/YouTube-Enhancer/extension/commit/e734e54a71b6232d1150a6371ec713dd92e71be0))
* **i18n:** disable i18next debug logging in production builds ([ff07294](https://github.com/YouTube-Enhancer/extension/commit/ff072945d0ec5b1603b5dbf06719fa1314b3bb86))
* **i18n:** supply en-US resources so fallbackLng resolves missing keys ([#1470](https://github.com/YouTube-Enhancer/extension/issues/1470)) ([0553c73](https://github.com/YouTube-Enhancer/extension/commit/0553c7391d6415340e6dcd7e362463056bf4eba0))
* **i18n:** unify Watch later casing per locale Google style ([79d396a](https://github.com/YouTube-Enhancer/extension/commit/79d396a9a97c30a81b05bda480f00af97e6b57a4))
* **keywordBlocklist:** ignore config changes while disabled ([ffd2ec4](https://github.com/YouTube-Enhancer/extension/commit/ffd2ec45db145e5cf7926583df307536297f4bff))
* **loopButton:** pair onDisable with onEnable so the feature registers ([a4a9373](https://github.com/YouTube-Enhancer/extension/commit/a4a93732e0498bc023a7b5f91496d23f794d4bf7))
* make automatic theater mode and maximize player mutually exclusive ([23ed0e2](https://github.com/YouTube-Enhancer/extension/commit/23ed0e22c376d4f9271962a3e0715c075edc76d8)), closes [#1318](https://github.com/YouTube-Enhancer/extension/issues/1318)
* make waitForAllElements retry-based and non-blocking ([c9d1a2a](https://github.com/YouTube-Enhancer/extension/commit/c9d1a2a100d85ea78dc7e0b6d7daef63ed1bf054)), closes [#1007](https://github.com/YouTube-Enhancer/extension/issues/1007)
* **maximizePlayerButton:** delegate player control clicks to survive control re-renders ([b1124e3](https://github.com/YouTube-Enhancer/extension/commit/b1124e32df28d3033559fd7aca6b3a6d002e6b81))
* **maximizePlayerButton:** retry the maximize click through theater transitions ([e607f29](https://github.com/YouTube-Enhancer/extension/commit/e607f29d018c9775a3fbfed2a9f7abb104384b9b))
* **maximizePlayerButton:** scope CSS so mini player can show full video ([09f1883](https://github.com/YouTube-Enhancer/extension/commit/09f18833c6ed9e731d9b153d2ffb6b879537c56a)), closes [#movie_player](https://github.com/YouTube-Enhancer/extension/issues/movie_player) [#1442](https://github.com/YouTube-Enhancer/extension/issues/1442)
* **miniPlayer:** insert the sentinel without waiting for a loaded player and re-arm it on live ([11d6fe2](https://github.com/YouTube-Enhancer/extension/commit/11d6fe2fe01aaad386e7ebbda59d0e611080d52d)), closes [#player](https://github.com/YouTube-Enhancer/extension/issues/player)
* **miniPlayer:** raise the attach retry budget for live loads ([1073317](https://github.com/YouTube-Enhancer/extension/commit/1073317a695be5f03ad3bc84e150ef5ac78ab986))
* **nav:** queue mid-pipeline events and own signature policy ([#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)) ([4ffabcf](https://github.com/YouTube-Enhancer/extension/commit/4ffabcfe189ca97ce16d86f11ebe3663f5cf93a3))
* **onScreenDisplay:** position on shorts against the current layout ([767020d](https://github.com/YouTube-Enhancer/extension/commit/767020d1b90c8055a8c0d43a53c564582d1a60b4)), closes [Div#overlay](https://github.com/Div/issues/overlay) [#shorts-player](https://github.com/YouTube-Enhancer/extension/issues/shorts-player)
* **openYouTubeSettingsOnHover:** close the menu when the pointer moves out ([7038ba4](https://github.com/YouTube-Enhancer/extension/commit/7038ba4d51f61e72bcc58a5ef4eec966a742c84f))
* **pauseBackgroundPlayers:** remove the playing listener on disable ([5410e22](https://github.com/YouTube-Enhancer/extension/commit/5410e229b6725b884ee36629297c443f62e3e723))
* persist manual playback speed across playlist navigation ([c1c59ba](https://github.com/YouTube-Enhancer/extension/commit/c1c59ba9a2b7b8acb37f95f016acab97999bdce4))
* place buttons sequentially per feature to prevent interleaving ([f625b1f](https://github.com/YouTube-Enhancer/extension/commit/f625b1f846059e33a56b42e464cfcc7bec535b53))
* **playback-speed:** clear stale drag click suppression ([02b3c2f](https://github.com/YouTube-Enhancer/extension/commit/02b3c2fdc3bf0e3a31ee665fc3694e5e07f07365))
* **playerQuality:** clean up the player-state hook before restoring on disable ([bfc9644](https://github.com/YouTube-Enhancer/extension/commit/bfc964482898ac2ef3eb295ed38e42d648cd940b))
* **playerQuality:** exclude auto quality from manual override detection in verifyTask ([829164d](https://github.com/YouTube-Enhancer/extension/commit/829164d5b14e7ffa225d06533cae3b78db5cec57))
* **playerQuality:** keep enforcement alive and re-apply when the pin is auto ([#862](https://github.com/YouTube-Enhancer/extension/issues/862)) ([99a46c6](https://github.com/YouTube-Enhancer/extension/commit/99a46c60623829fe2d73b6bc45b7ed26d301880d))
* **playerRetry:** catch state changes that arrive while a run is active ([a803fdd](https://github.com/YouTube-Enhancer/extension/commit/a803fdd3ce138be944948808d4a824cd11a6f887))
* **playerSpeed:** arm the persistence observer on enable ([73990a9](https://github.com/YouTube-Enhancer/extension/commit/73990a99fb928a4efc1f71bab13b08109f93618d))
* **playerSpeed:** raise the speed retry budgets for live loads ([aa8af2a](https://github.com/YouTube-Enhancer/extension/commit/aa8af2aed8ca0f4ff5935454ca561f95f130c0bf))
* **playerSpeed:** re-arm the settings menu observer across navigation ([8cb0209](https://github.com/YouTube-Enhancer/extension/commit/8cb0209056b1f530400ccb60a76ddb6c3de32da1))
* **playerSpeed:** treat only rate changes with input behind them as manual ([a5070e8](https://github.com/YouTube-Enhancer/extension/commit/a5070e83561eac5de012335432d094b5e1824eef))
* playlist management button order ([233def3](https://github.com/YouTube-Enhancer/extension/commit/233def3bf0a0f85878a4a6d4982a05f71b23b50f))
* **playlistLength:** check for duration ([28cbd40](https://github.com/YouTube-Enhancer/extension/commit/28cbd40cfd04ad2007f8a70d22a950177d7871fa))
* **playlistLength:** correct the youtubei.js git pin and LockupView import ([207d87c](https://github.com/YouTube-Enhancer/extension/commit/207d87c468e6d80fb7e2c30fa3466543aabf4ac6)), closes [#1303](https://github.com/YouTube-Enhancer/extension/issues/1303)
* **playlistLength:** fix duration calculation ([e0126d2](https://github.com/YouTube-Enhancer/extension/commit/e0126d2518363ba687772816a232dad2b0e9732f))
* **playlistLength:** rebuild the UI after playlist to watch navigation ([0f94451](https://github.com/YouTube-Enhancer/extension/commit/0f9445156f6e34a2a227b335da2caebe478529c2))
* **playlistLength:** retry the duration guard instead of ending the render ([9622b98](https://github.com/YouTube-Enhancer/extension/commit/9622b98004f826fa61b1f89b4112d91354302802))
* **playlistLength:** support long durations ([1ddf948](https://github.com/YouTube-Enhancer/extension/commit/1ddf9483aac828539b2467f73de21915af2b647c))
* **playlistManagementButtons:** debounce bus-driven playlist passes ([6300805](https://github.com/YouTube-Enhancer/extension/commit/63008050769570dfe404c7b69ea3a66dc8edabc2))
* **playlistManagementButtons:** let the chip bar settle before the Watch Later recount ([ba1a24e](https://github.com/YouTube-Enhancer/extension/commit/ba1a24ed1deaa0dd12f07757015c3b7252818717))
* **playlistReverseButton:** delegate the tooltip hover to the document ([3c08887](https://github.com/YouTube-Enhancer/extension/commit/3c08887de694b300841af43153b4ca9b9d84c1bb))
* **playlistReverseButton:** fetch every page of the playlist before reversing it ([30c4183](https://github.com/YouTube-Enhancer/extension/commit/30c41835103393fb05319449567ad15ab2eb3ea1))
* **playlistReverseButton:** keep the reversed order and the playlist across autoplay navigation ([3f10b69](https://github.com/YouTube-Enhancer/extension/commit/3f10b69528c05bb32171dc9a94bfb4ee65ee1a33)), closes [#1411](https://github.com/YouTube-Enhancer/extension/issues/1411)
* **playlistReverseButton:** restore the order across late panel renders ([ca5f27f](https://github.com/YouTube-Enhancer/extension/commit/ca5f27fcc4e4694b652ac6cc3140c05789317215))
* prevent below-player container from sticking above player after exiting theater mode ([adabb5d](https://github.com/YouTube-Enhancer/extension/commit/adabb5de06422a28cd169d2302f122cd19817864)), closes [div#primary-inner](https://github.com/div/issues/primary-inner) [#player](https://github.com/YouTube-Enhancer/extension/issues/player) [#player](https://github.com/YouTube-Enhancer/extension/issues/player) [#player](https://github.com/YouTube-Enhancer/extension/issues/player) [#1302](https://github.com/YouTube-Enhancer/extension/issues/1302)
* **readiness:** do not pin null waits for the navigation generation ([#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)) ([d198678](https://github.com/YouTube-Enhancer/extension/commit/d1986781f174d0e3c4c6669fe47f9bd31ab5b399))
* **registry:** enforce and document the onEnable and onDisable pair contract ([b7301c7](https://github.com/YouTube-Enhancer/extension/commit/b7301c7060bc02632cba39f4d0f1b5520cb80bd5))
* **registry:** restore the readiness contract and live refine after cold-load enable ([#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)) ([5aade8c](https://github.com/YouTube-Enhancer/extension/commit/5aade8c52a71a1ca2b1c0129d49ac5231699dcc0))
* **rememberVolume:** re-apply the remembered volume through player retries ([d6f887d](https://github.com/YouTube-Enhancer/extension/commit/d6f887d7060f368c6a2ad0f3bc7beaf4a4adac68))
* remove duplicate fullscreenPlacement from ButtonTrackedState ([c7ab565](https://github.com/YouTube-Enhancer/extension/commit/c7ab5653cda0facd512406b61e6d4a796ce49bc7))
* remove duplicate hideEndscreenRecommendedVideos in configuration type ([1038efc](https://github.com/YouTube-Enhancer/extension/commit/1038efc15d31ccc4522834040b8adca8b9495a71))
* remove unnecessary waitForAllElements in hideEndScreenCards ([fe87df8](https://github.com/YouTube-Enhancer/extension/commit/fe87df87abcb6c85a6b011abf2ad7d0bb158e450)), closes [#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)
* remove videos button after reset ([6a2867f](https://github.com/YouTube-Enhancer/extension/commit/6a2867f478b21fc6f79ddcfb60a28569bc0a412c))
* **removeRedirect:** match redirect links with a narrow deep subscription ([80f5153](https://github.com/YouTube-Enhancer/extension/commit/80f5153a923535d04dbefe4cf3cedad9e5a49112))
* **removeRedirect:** unwrap redirect links inside frame documents ([5d06296](https://github.com/YouTube-Enhancer/extension/commit/5d06296c7d823571887ed8e70694cbac71d2771f)), closes [#chatframe](https://github.com/YouTube-Enhancer/extension/issues/chatframe)
* resolve cross-cutting defects in config and messaging ([6ef3923](https://github.com/YouTube-Enhancer/extension/commit/6ef3923f8f617687ca8b41e270bfb8f346c605d8))
* resolve Theater Mode race with automaticallyMaximizePlayer ([#1301](https://github.com/YouTube-Enhancer/extension/issues/1301)) ([95d2773](https://github.com/YouTube-Enhancer/extension/commit/95d27733ff2da73aa0f3de4dcc34da254950c01a))
* **restoreFullscreenScrolling:** re-arm the class on watch root attach ([7d9ff87](https://github.com/YouTube-Enhancer/extension/commit/7d9ff8773a08ffe2a440e7461f6fa5238b95cc84))
* restrict Vite dev server watcher to src/public/config files ([5edf94b](https://github.com/YouTube-Enhancer/extension/commit/5edf94b3d03a8df336e85438f612eeacfe67f9d7))
* **saveToWatchLaterButton:**  wasted video card title width when buttons are place bottom-right ([dc72fe8](https://github.com/YouTube-Enhancer/extension/commit/dc72fe81ae7325ce99e9bdd205ebf077f5366f55)), closes [#1416](https://github.com/YouTube-Enhancer/extension/issues/1416)
* **saveToWatchLaterButton:** fix button group hover shape in video cards ([fbddf89](https://github.com/YouTube-Enhancer/extension/commit/fbddf899cb7a26adfb15a3bd1f25bccd610bb3db))
* **saveToWatchLaterButton:** keep failed-save errors on the button ([0e2134f](https://github.com/YouTube-Enhancer/extension/commit/0e2134f65539dc29c8ca1945219cb0634a3d1f21))
* **saveToWatchLaterButton:** show confirmation snackbars matching YouTube's native toasts ([40221a1](https://github.com/YouTube-Enhancer/extension/commit/40221a19a522be25bdc6c65a04262150c436ed06))
* **scripts:** harden deep-dark updaters and preserve local presets ([8b36b90](https://github.com/YouTube-Enhancer/extension/commit/8b36b902bb409063d9380e70369ab358270f2da5))
* **scrollWheelController:** calibrate scroll delta at runtime instead of hardcoding lines-per-notch ([ed80c6f](https://github.com/YouTube-Enhancer/extension/commit/ed80c6f4bf9d5a5e3d586bc8a860bc0209faf8a6)), closes [#1426](https://github.com/YouTube-Enhancer/extension/issues/1426)
* **security:** harden the page-to-extension messaging boundary ([9462ff5](https://github.com/YouTube-Enhancer/extension/commit/9462ff57c3933d520eef77149f77563e61ac54d8))
* **settings:** render the attribution a section's groups declare ([886a5b0](https://github.com/YouTube-Enhancer/extension/commit/886a5b0b4977b51086f13de531f456c84a2b4adb))
* **settings:** store the quality the untouched conflict picker shows ([e631cda](https://github.com/YouTube-Enhancer/extension/commit/e631cda6985cc3b9e39479183bffa4b00a8bd360))
* **shortsAutoScroll:** re-arm on shorts player replacement ([19204b9](https://github.com/YouTube-Enhancer/extension/commit/19204b9638c2f487d3004d1c18e453d389a2a779))
* **skipContinueWatching:** gate the patch retry to watch pages ([efa6855](https://github.com/YouTube-Enhancer/extension/commit/efa68557aa0e5c6d91e9e980ba73be144009a7d0))
* **skipContinueWatching:** re-apply the handler patch through player retries ([e89e56f](https://github.com/YouTube-Enhancer/extension/commit/e89e56f756b8d6569639efc86dd52c5cba688f8b))
* **timestampPeek:** attach the overlay listeners before the preview starts ([fb89697](https://github.com/YouTube-Enhancer/extension/commit/fb896971e90c38bc749f2a3f153640ec82227e75))
* **ui:** build snackbar thumbnails with DOM APIs ([362378a](https://github.com/YouTube-Enhancer/extension/commit/362378a0cb9a47b3de1ff22f98521df44251a420))
* update youtubei.js from 17.2.0 to 18.0.0 ([0e25fde](https://github.com/YouTube-Enhancer/extension/commit/0e25fded05256347c12222f5974da6f44f896dd5)), closes [#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)
* **url:** detect the channel posts and streams tabs ([e717d32](https://github.com/YouTube-Enhancer/extension/commit/e717d32d41f32f8a29fc5fa0c227f41d83ca6b58))
* use lifecycle config directly in customFontFamily, remove redundant waitForSpecificMessage ([98f90ff](https://github.com/YouTube-Enhancer/extension/commit/98f90fff4281629af574e61264c43ad48155ce24))
* use real package name for pnpm vendor chunks in rolldown code splitting ([2b8a83e](https://github.com/YouTube-Enhancer/extension/commit/2b8a83ee7d126334dd918556ea1781c720ac5766))
* **utils:** clear wait timers on resolve and cancel player readiness ([4ca8415](https://github.com/YouTube-Enhancer/extension/commit/4ca8415b5ddab3be2f5b7e8f639d23048be2bf2f))
* **videoHistory:** queue the video change through player retries ([f67e8bc](https://github.com/YouTube-Enhancer/extension/commit/f67e8bce20e68b7d0f8e9f54af319a239da50eff))
* **videoHistory:** scope page-facing history and share the entry schema ([f4c47ac](https://github.com/YouTube-Enhancer/extension/commit/f4c47acbc24c57b613750d6bf70c8e19eb5d96aa))
* **videoHistory:** track the video the page is about after an in-page navigation ([981fc5d](https://github.com/YouTube-Enhancer/extension/commit/981fc5d24c8b716319a7708148a043935f55a07a))
* **videoHistory:** wait for the player and the page's video at start-up ([434397e](https://github.com/YouTube-Enhancer/extension/commit/434397ed6a690b75fa22875ead04fcb556a4c474)), closes [div#movie_player](https://github.com/div/issues/movie_player)
* **wait:** opt waitForElement/waitForAllElements into deep matching ([ae420b2](https://github.com/YouTube-Enhancer/extension/commit/ae420b282f34e51e38e96cfd00b0611ce0fd8a41))


### Features

* add custom font family feature ([553c87b](https://github.com/YouTube-Enhancer/extension/commit/553c87b32d85546309dbecb21adc0bbd70e4edff)), closes [#1060](https://github.com/YouTube-Enhancer/extension/issues/1060)
* add hide autoplay button feature ([ce31ef7](https://github.com/YouTube-Enhancer/extension/commit/ce31ef76794b5feadae3b99b052428ad10805673)), closes [#402](https://github.com/YouTube-Enhancer/extension/issues/402)
* add hide endscreen recommended videos ([#1414](https://github.com/YouTube-Enhancer/extension/issues/1414)) ([cbdd474](https://github.com/YouTube-Enhancer/extension/commit/cbdd474d334c457294e8cdfff3f1b2c4f97ea1bb))
* add hide fullscreen button feature ([c0d525c](https://github.com/YouTube-Enhancer/extension/commit/c0d525c5756f2ccba5c8a7501d74da4d5c6dd29b)), closes [#1357](https://github.com/YouTube-Enhancer/extension/issues/1357)
* add hide next button feature ([dc5f9eb](https://github.com/YouTube-Enhancer/extension/commit/dc5f9ebeb2c3ef5d99b7cb6bd6f575ebda1d8465)), closes [#990](https://github.com/YouTube-Enhancer/extension/issues/990)
* add hide playlist recommendations feature ([2822cc8](https://github.com/YouTube-Enhancer/extension/commit/2822cc879b900165b82b69300d94dc059ca50f18)), closes [#1374](https://github.com/YouTube-Enhancer/extension/issues/1374)
* add hide video duration feature ([7a38f77](https://github.com/YouTube-Enhancer/extension/commit/7a38f77aea2d7773136a650e31647440bfb70c4f)), closes [#1153](https://github.com/YouTube-Enhancer/extension/issues/1153)
* add sharp corners feature ([20e4cc0](https://github.com/YouTube-Enhancer/extension/commit/20e4cc0ee212f877f87db222a2f07cb049e3c754)), closes [#1020](https://github.com/YouTube-Enhancer/extension/issues/1020)
* **customSeekDuration:** implement custom seek duration feature ([9af6dec](https://github.com/YouTube-Enhancer/extension/commit/9af6dec8ecf4d6fd9642e6703222c7b2c77aaa0b))
* **hideLiveStreamChat:** add two-mode settings section with fullscreen detection ([6416046](https://github.com/YouTube-Enhancer/extension/commit/64160464df9a10b9b10a8437172498c2fa29cd6a)), closes [#1290](https://github.com/YouTube-Enhancer/extension/issues/1290)
* improve remove all videos ([dbeeb65](https://github.com/YouTube-Enhancer/extension/commit/dbeeb6572d0fa3ea3d3dcac0b23d85171f36a8c8))
* **keywordBlocklist:** mask titles and thumbnails of videos with blocked keywords ([fa4a44d](https://github.com/YouTube-Enhancer/extension/commit/fa4a44d5f85ace02241173c0f43d90022bbfacfa)), closes [#1364](https://github.com/YouTube-Enhancer/extension/issues/1364)
* **playbackSpeedBoostGesture:** add horizontal drag speed boost gesture ([8181d10](https://github.com/YouTube-Enhancer/extension/commit/8181d10e2d17473cfc4c1d846a6e44de49ef59b2))


### Performance Improvements

* add safelyExecuteSync for synchronous operations in orchestrator ([9bd4915](https://github.com/YouTube-Enhancer/extension/commit/9bd4915177eef6dd657bd9a43087bd8ce2dc5e25))
* **build:** migrate sync fs operations to fs/promises ([804a3a1](https://github.com/YouTube-Enhancer/extension/commit/804a3a11f7db05275054d4167c8c5af60ecaf250))
* cache resolved button placement containers to avoid redundant DOM waits ([f0639ec](https://github.com/YouTube-Enhancer/extension/commit/f0639ecb6b0cf6238787fdb9d1198fbdc8c48563))
* cache settings reads to reduce storage IPC ([52af6e9](https://github.com/YouTube-Enhancer/extension/commit/52af6e9b429b8bdb2010b9b7b2fae0fa0cb1931d)), closes [#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)
* **content:** cache config keys and skip deepMerge on empty settings ([fa71715](https://github.com/YouTube-Enhancer/extension/commit/fa717153f0213363e3ed6d197c80bcd296d9d8f8))
* **content:** remove redundant deepEqual in storage change handler ([a4b7d3c](https://github.com/YouTube-Enhancer/extension/commit/a4b7d3c4ea5a8d6d6dcec854cba50cbcfbb02fc7))
* debounce navigation re-runs and move recharts to devDependencies ([1a3c0aa](https://github.com/YouTube-Enhancer/extension/commit/1a3c0aa7023d6ae313382da210bc312cb9354223))
* **deep-dark:** debounce buttonColorCache clear on theme changes ([ee3c02d](https://github.com/YouTube-Enhancer/extension/commit/ee3c02db728a3267ce6eff3679b5972a64db9aca))
* **deep-dark:** keep material CSS off the button color path ([#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)) ([c309844](https://github.com/YouTube-Enhancer/extension/commit/c3098446e46cd8904bdaa2e27ce381ec8cd3f331))
* **dom:** memoize player readiness per navigation generation ([#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)) ([92f7f27](https://github.com/YouTube-Enhancer/extension/commit/92f7f27e394a17a09914cf0a466240de11a1a5bd))
* **events:** O(1) callback deduplication via WeakMap ([2c8eaa1](https://github.com/YouTube-Enhancer/extension/commit/2c8eaa17b2072c53796dad95c17ebe5913689805))
* fix button container chicken-and-egg (2525ms → 70ms) ([c9032aa](https://github.com/YouTube-Enhancer/extension/commit/c9032aa6ce06438524ad007f6323af1d070a0a33)), closes [#yte-button-container](https://github.com/YouTube-Enhancer/extension/issues/yte-button-container) [#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)
* guard navigation handler against concurrent execution ([6799e57](https://github.com/YouTube-Enhancer/extension/commit/6799e5711a619e30a45c731ee27d54c2302e92cf)), closes [#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)
* **nav:** remove redundant page type extraction in processNavigation ([dce9822](https://github.com/YouTube-Enhancer/extension/commit/dce98220be8bd19db609aace3457ce2fdb38c088))
* parallelize feature chunk imports during registration ([8c2ba96](https://github.com/YouTube-Enhancer/extension/commit/8c2ba961410c19a55e1e96b97af748b5e542d6ac)), closes [#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)
* parallelize videoHistory DOM waits ([0888b2d](https://github.com/YouTube-Enhancer/extension/commit/0888b2d15942a9dbe0cf0640ef6da50a96e0927a))
* read only known config keys from storage instead of full dump ([c2673f8](https://github.com/YouTube-Enhancer/extension/commit/c2673f8bb47c34aaf3d33a1c98c164bf8c8d8d5d))
* reduce unnecessary overhead in manifest and build config ([4a5f1f5](https://github.com/YouTube-Enhancer/extension/commit/4a5f1f542381546dafe45e4d55660d4259c0b3b0)), closes [#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)
* **registry:** avoid array allocation in safelyExecute string parsing ([bb93e8a](https://github.com/YouTube-Enhancer/extension/commit/bb93e8a4fee5111c1560fba70d91948e0feb2e16))
* **registry:** enable page-relevant features on cold load ([#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)) ([c00eb5e](https://github.com/YouTube-Enhancer/extension/commit/c00eb5ec99339b88e6dffa2bc56e12f4b26e8178))
* **registry:** staggered feature loading by phase ([9901c36](https://github.com/YouTube-Enhancer/extension/commit/9901c36d6c1c44eba79c4adbbca4472c6a359919))
* remove characterData from keyword blocklist MutationObserver ([b8289dd](https://github.com/YouTube-Enhancer/extension/commit/b8289dd5d864887eadb8a47e3eb41fbd0b9339ce)), closes [#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)
* **removeRedirect:** keep subscription shallow to fix sidebar thumbnail jank ([51d1b21](https://github.com/YouTube-Enhancer/extension/commit/51d1b21f9d60ee67ddc8df538d79c5c3819c8c99))
* replace DOM-element messaging with window.postMessage ([e212d54](https://github.com/YouTube-Enhancer/extension/commit/e212d547c20fa04a6638babc2a8530635ef76a6a)), closes [#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)
* skip playlistLength initialization when no playlist exists ([4ed2a9d](https://github.com/YouTube-Enhancer/extension/commit/4ed2a9d85ce609a138b12424eba4ef50d9f4c579)), closes [#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)
* **tracker:** make stack trace capture opt-in to reduce DEV_MODE overhead ([d3bb92f](https://github.com/YouTube-Enhancer/extension/commit/d3bb92f74085254b889731e2fb3a5cb97b32e50d))
* **url:** classify pages from the URL before the player settles ([#1415](https://github.com/YouTube-Enhancer/extension/issues/1415)) ([c08a575](https://github.com/YouTube-Enhancer/extension/commit/c08a575d8d869cf598a0ef467e7d8008641659a9))


### Reverts

* Revert "feat: improve remove all videos" ([0dbfe12](https://github.com/YouTube-Enhancer/extension/commit/0dbfe12432c75a215881a3ee70742aa74a09446e))


## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.36.0-Chrome.zip | fbde29a6a6999567e37fbd614e5bc80c9175674f00f7278883ac3ba3b8e8526d |
| youtube-enhancer-v1.36.0-Firefox.zip | 4b71a36127d28a078895ef0f4daa368adbf180046eae7d2b6c93830f912bbe83 |

# [1.35.0](https://github.com/YouTube-Enhancer/extension/compare/v1.34.2...v1.35.0) (2026-09-06)


### Bug Fixes

* add livestream chat AI summary selector to Hide AI feature ([#1380](https://github.com/YouTube-Enhancer/extension/issues/1380)) ([4214323](https://github.com/YouTube-Enhancer/extension/commit/4214323906a2349ddf82904f5abd4022d795284f))
* **audioEngine:** return the engine that was just created ([c8266db](https://github.com/YouTube-Enhancer/extension/commit/c8266dbaf1a7c31b46b54fb159f066da98ac0558))
* **automaticallyDisableAutoPlay:** give each video its own click budget instead of ending the override ([64f229a](https://github.com/YouTube-Enhancer/extension/commit/64f229ae385196c43b573cfd27bf560df3d53e3d))
* **automaticallyDisableAutoPlay:** only count a toggle click once autoplay reports off ([7a84a82](https://github.com/YouTube-Enhancer/extension/commit/7a84a825758aff9b9ed36c09f9e4b46f11935f22))
* **automaticallyDisableAutoPlay:** switch autoplay off when YouTube folds the toggle away ([75125ec](https://github.com/YouTube-Enhancer/extension/commit/75125ec23b650a564720fdf8dacb83d9d55c5754))
* **automaticTheaterMode:** end the theater task when the mode reads as desired, not on the click ([9478c65](https://github.com/YouTube-Enhancer/extension/commit/9478c656e4a200e9be299a9559fcf03667dc1129))
* **buttonController:** keep the tracked checked state in step with external toggles ([c3e241f](https://github.com/YouTube-Enhancer/extension/commit/c3e241f6173536d12b80ac1ccacc9553d09ff14d))
* **buttons:** keep toggle state across relocation, scope listener removal, own container ids ([4187de8](https://github.com/YouTube-Enhancer/extension/commit/4187de89d2916d6578081432c3474757ede7f5f4))
* center below-player buttons on player instead of page width ([1736dcd](https://github.com/YouTube-Enhancer/extension/commit/1736dcd6bdaca05f76f983d97008e87d6676c194))
* **closedCaptions:** force the caption state on navigation instead of toggling it ([c4e4817](https://github.com/YouTube-Enhancer/extension/commit/c4e481747eff60df43fccbb0af89253485efab69))
* **closedCaptions:** keep trying the subtitles button until the player takes the click ([9212cd0](https://github.com/YouTube-Enhancer/extension/commit/9212cd05baae05da4de2572d0262dddb2c87aea7))
* **closedCaptions:** track the captions state per video before restoring it on disable ([1124c29](https://github.com/YouTube-Enhancer/extension/commit/1124c290bcba5b306c211b7bdda51eafefdc6109))
* **defaultToOriginalAudioTrack:** capture the original track per video ([a998e55](https://github.com/YouTube-Enhancer/extension/commit/a998e55291c258de68b998fe04b12b6405891b73))
* **defaultToOriginalAudioTrack:** hand the player the track object, not its descriptor ([458f3f4](https://github.com/YouTube-Enhancer/extension/commit/458f3f4e63bf0729738b77b6a928a53e468572ec))
* **embedded:** apply settings changed while a page's extension setup was still running ([6087ead](https://github.com/YouTube-Enhancer/extension/commit/6087ead8e96fd42191c2f0f2879756006e51daef))
* **embedded:** catch up the on-screen display settings after page setup ([b56cc1e](https://github.com/YouTube-Enhancer/extension/commit/b56cc1e05c6eecea85b8891dcd8e92775d5f37ed))
* **embedded:** run page setup once per load and harden watch page-type detection ([6dc31ed](https://github.com/YouTube-Enhancer/extension/commit/6dc31eddd66d34d80d1638047338b53862a20a9f))
* ensure thumbnail overlay stays above video when player is maximized ([#1353](https://github.com/YouTube-Enhancer/extension/issues/1353)) ([c3a5b8b](https://github.com/YouTube-Enhancer/extension/commit/c3a5b8b6ec3228489f8b85475d4f0c22e5f3dd17))
* **events:** remove listeners with the options they were registered with ([916da36](https://github.com/YouTube-Enhancer/extension/commit/916da36bb453ea6cdf97ca10139d2f2413cbcb89))
* **globalVolume:** apply a changed volume while the feature is enabled ([7a4d682](https://github.com/YouTube-Enhancer/extension/commit/7a4d68269f57835b439e910327d5794fd66d5c9c))
* **globalVolume:** apply the volume once the player has loaded ([0afd8e6](https://github.com/YouTube-Enhancer/extension/commit/0afd8e6c042609f8e36ceca3ce25167698e1a834)), closes [#movie_player](https://github.com/YouTube-Enhancer/extension/issues/movie_player)
* **hideArtificialIntelligence:** hide the AI summary inside the live chat iframe ([5aae3f2](https://github.com/YouTube-Enhancer/extension/commit/5aae3f23e80a962fa1d9bc8ed516d3cfed005068))
* **hideEndScreenCardsButton:** one checked-state convention for every placement ([6e2925b](https://github.com/YouTube-Enhancer/extension/commit/6e2925b855332fcb6aa22ccb9bff830bcae19dd7))
* **hideLiveStreamChat:** always remove the hide class on disable ([d3dc483](https://github.com/YouTube-Enhancer/extension/commit/d3dc4833d00ae2d624a157666bd8650480ff2f88))
* **hideLiveStreamChat:** read the live flag once the player has loaded the stream ([5529f49](https://github.com/YouTube-Enhancer/extension/commit/5529f49fa5a63fc54d584c30b75f071121c94adb)), closes [#movie_player](https://github.com/YouTube-Enhancer/extension/issues/movie_player)
* **i18n:** honour the requested locale instead of returning the cached instance ([c94d410](https://github.com/YouTube-Enhancer/extension/commit/c94d4107e93ea0a4848469f63b50570b60ad1f58))
* isolate button container pointer-events and scope gradient to visible controls ([#1316](https://github.com/YouTube-Enhancer/extension/issues/1316)) ([eff1286](https://github.com/YouTube-Enhancer/extension/commit/eff1286f34948163d4d39ddcbe05798f90ff1598))
* **miniPlayer:** announce state changes from the controller so the button stays in sync ([ed2e95d](https://github.com/YouTube-Enhancer/extension/commit/ed2e95df2b2a9a777a79760d1950f25c13c62434))
* **notifications:** identify a notification by its own id ([cc42430](https://github.com/YouTube-Enhancer/extension/commit/cc424300ffcaf7fdd3a1d081e624d071e31c2a4e))
* **notifications:** remove a notification by what identifies it, not by object reference ([0ff20c7](https://github.com/YouTube-Enhancer/extension/commit/0ff20c73f831b036254c0e857b7c2f2e805ff113))
* **openYouTubeSettingsOnHover:** invalidate a pending setup on disable ([71f6af9](https://github.com/YouTube-Enhancer/extension/commit/71f6af9f4d5a6d66153635732631a363b33c71c3))
* **openYouTubeSettingsOnHover:** keep the settings menu open when a submenu is opened ([e204882](https://github.com/YouTube-Enhancer/extension/commit/e2048828b2e6a232c8a8a899da46bbb2f7750583))
* **openYouTubeSettingsOnHover:** replace the hover listeners on navigation instead of stacking them ([d195dea](https://github.com/YouTube-Enhancer/extension/commit/d195dea343e29412415d1fe6929f2a7e936f08b2))
* **osd:** create a fresh canvas for every on-screen display ([11a0a2c](https://github.com/YouTube-Enhancer/extension/commit/11a0a2cb3b6a668b50cc0a7c37156b928d53d04d))
* **pipeline:** stop emitting preload links for the content-script build ([8bd5bab](https://github.com/YouTube-Enhancer/extension/commit/8bd5bab0d14bb846b981fddc355775dcfcc999fd))
* **playbackSpeedButtons:** resolve the buttons after the options request ([a1f67b4](https://github.com/YouTube-Enhancer/extension/commit/a1f67b46c979ca2f6002ee58f100434ef4753ce0))
* **playerManager:** stop an aborted retry run from invalidating its replacement ([724562d](https://github.com/YouTube-Enhancer/extension/commit/724562da349fe928e598eea8a243042b6b43e3b1))
* **playerQuality:** detect manual quality changes through the requested quality ([69e2b9d](https://github.com/YouTube-Enhancer/extension/commit/69e2b9d256b644d63efd8f30a6d467150d7fc464))
* **playerQuality:** enforce the quality once an ad ends or an unstarted player holds the video ([217bfdc](https://github.com/YouTube-Enhancer/extension/commit/217bfdcafe7f69daa30fdd8d5fba55648af4c9e3))
* **playerQuality:** suspend enforcement when user manually changes quality ([3be1193](https://github.com/YouTube-Enhancer/extension/commit/3be1193c6493b633b0cf3ced7d4e2a347098a309))
* **playlistLength:** compare the header width itself instead of a nullish fallback ([5018886](https://github.com/YouTube-Enhancer/extension/commit/5018886626f220600cc1fcbdf920f91b748ff14b))
* **playlistManagementButtons:** abort stale setup after teardown ([e74f46f](https://github.com/YouTube-Enhancer/extension/commit/e74f46fee3db8aaf778123b3da39d423c9793b4a))
* **removeRedirect:** disconnect the observer when the feature is disabled ([222d769](https://github.com/YouTube-Enhancer/extension/commit/222d769aee8607d541ebd11911c753c5fd3e1cdf))
* resume AudioContext on visibility change for Firefox ([#1232](https://github.com/YouTube-Enhancer/extension/issues/1232)) ([f6c9910](https://github.com/YouTube-Enhancer/extension/commit/f6c9910e5d73d9fabd5c056ade81143572f2ac39))
* **saveToWatchLaterButton:** abort stale setup after teardown ([dc5aa13](https://github.com/YouTube-Enhancer/extension/commit/dc5aa131c0032f5b97d32c8d72c974a11449ddcd))
* **saveToWatchLaterButton:** wait for YouTube's component registration on slow loads ([6b33788](https://github.com/YouTube-Enhancer/extension/commit/6b3378879f75a863f71799086a31f2ba168152a0))
* **scrollWheelController:** listen in the capture phase on the document and resolve the player per event ([f580d99](https://github.com/YouTube-Enhancer/extension/commit/f580d99d1c1c55c7bd491c759ba1efe0effed67d))
* **scrollWheelController:** remove the volume listeners when the volume control is disabled ([8411e11](https://github.com/YouTube-Enhancer/extension/commit/8411e11846159688036160ef4ffaceb652788794))
* **shareShortener:** clean every share dialog input instead of the first one found ([1427ffd](https://github.com/YouTube-Enhancer/extension/commit/1427ffd06bfd336f818d1802b2726e7f34cb4170))
* sync maximize button state when player is maximized automatically ([8b1f97c](https://github.com/YouTube-Enhancer/extension/commit/8b1f97c34fd8c5e696b30c89cbc123edce463dae))
* **timestampPeek:** give the video back to the player before the preview overlay is removed ([91eb533](https://github.com/YouTube-Enhancer/extension/commit/91eb53325a3f2a9b0d6c1a4c4528b29e8fa1711e))
* **timestampPeek:** stand down a pending preview once the video is restored ([c8b8cc9](https://github.com/YouTube-Enhancer/extension/commit/c8b8cc91d602b9ff34bacfe37b419c23cdffe1f5))
* **url:** ignore a stale live flag when the player still holds the previous video ([05e06eb](https://github.com/YouTube-Enhancer/extension/commit/05e06ebd4852e2810959acb790e35fb6d3d0710e))
* **url:** wait for the player to report the navigated video before reading its live flag ([07f3142](https://github.com/YouTube-Enhancer/extension/commit/07f3142a587695398bb64fcf7dca5547c256174d))
* video progress selector ([17ee84c](https://github.com/YouTube-Enhancer/extension/commit/17ee84cd176f320d5bea82c2ccce23c3a1a131e6))
* **videoHistory:** run the navigation hook for the signature it receives ([e13892c](https://github.com/YouTube-Enhancer/extension/commit/e13892ce05e1efa8ea7fd0884b41e302f885ee68))


### Features

* add Catppuccin Mocha preset ([468c362](https://github.com/YouTube-Enhancer/extension/commit/468c3627009cbb4111f64faf68a8e9d44ebf316b))
* broadcast on-screen display config changes to the page context ([a090a87](https://github.com/YouTube-Enhancer/extension/commit/a090a873bc9be3304b6c91bf12874d725d7b954e))
* **saveToWatchLaterButton:** build the button from YouTube's native components ([9144384](https://github.com/YouTube-Enhancer/extension/commit/9144384cf4a8938c7593a60aae9767fbc0fec688))
* **saveToWatchLaterButton:** confirm removals with a toast ([254bf48](https://github.com/YouTube-Enhancer/extension/commit/254bf48660e2baa75a7f7815e1d2cdb64fa47acb))
* **saveToWatchLaterButton:** reuse YouTube's native watch-later icon ([a98da3e](https://github.com/YouTube-Enhancer/extension/commit/a98da3e120e8f8436dd5de769f59a8d9d7fd4c5f))
* **saveToWatchLaterButton:** show save errors with YouTube's native toast ([4563776](https://github.com/YouTube-Enhancer/extension/commit/4563776d97a36b5a16fa876b4efa055156c3fb8f))
* **saveToWatchLaterButton:** turn the actions-row button into a persistent toggle ([f020493](https://github.com/YouTube-Enhancer/extension/commit/f0204933d16d0978132a42ebb421c1d40a1a6149))
* **scrollWheelController:** mark the body while the speed control is attached ([25e8e4e](https://github.com/YouTube-Enhancer/extension/commit/25e8e4ecde0cdceca3fde7bbec46fc4d3bf0849e))


### Performance Improvements

* coalesce queued scroll wheel steps into single player calls ([dddd27d](https://github.com/YouTube-Enhancer/extension/commit/dddd27d8d6daa3134a55adb372d335fa9ef80251))
* push config slices to scroll wheel controller instead of refetching ([3550ca7](https://github.com/YouTube-Enhancer/extension/commit/3550ca76b47234d63c74cc16c8b689a5e04c514e))
* skip options fetch in speed button tooltips when buttons absent ([901340f](https://github.com/YouTube-Enhancer/extension/commit/901340fcc121438920e8dbe8dd364db1c4849ba2))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.35.0-Chrome.zip | 60bad98246ce7872ad5ffc6b44e1de6bf0da410bc97a5be036da9e80b2db7618 |
| youtube-enhancer-v1.35.0-Chromium.zip | 60bad98246ce7872ad5ffc6b44e1de6bf0da410bc97a5be036da9e80b2db7618 |
| youtube-enhancer-v1.35.0-Edge.zip | 60bad98246ce7872ad5ffc6b44e1de6bf0da410bc97a5be036da9e80b2db7618 |
| youtube-enhancer-v1.35.0-Firefox.zip | 41831aea3739d5e5dce421d6c0dc8d754bca0330e21c28509d0a55fd53f643f6 |

## [1.34.2](https://github.com/YouTube-Enhancer/extension/compare/v1.34.1...v1.34.2) (2026-08-21)


### Bug Fixes

* **miniPlayer:** ensure Trusted Types policy globally and harden enable/restore flow ([e6566be](https://github.com/YouTube-Enhancer/extension/commit/e6566bef1edc319502f31a9c2f1eab8ab75ed49d))
* **playerSpeed:** respect manual playback speed adjustments over forced speed ([#1372](https://github.com/YouTube-Enhancer/extension/issues/1372)) ([ae48b59](https://github.com/YouTube-Enhancer/extension/commit/ae48b59da51edc34757c87688827ceb53eda2e35))
* **popup:** constrain html to fit-content so popup width no longer stretches to Chrome's max canvas ([9ca2466](https://github.com/YouTube-Enhancer/extension/commit/9ca2466b9c7018413794a21e6b803584f6268e80))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.34.2-Chrome.zip | 9ad9d6224c0698c5d96ddc54d4b7f09a6c224bf773a6835e6f03994c5a971638 |
| youtube-enhancer-v1.34.2-Chromium.zip | 9ad9d6224c0698c5d96ddc54d4b7f09a6c224bf773a6835e6f03994c5a971638 |
| youtube-enhancer-v1.34.2-Edge.zip | 9ad9d6224c0698c5d96ddc54d4b7f09a6c224bf773a6835e6f03994c5a971638 |
| youtube-enhancer-v1.34.2-Firefox.zip | c7cf64b6f6eb17de1f91098ef7fadf5a9f0279e6a988182f6d03464aa2896629 |

## [1.34.1](https://github.com/YouTube-Enhancer/extension/compare/v1.34.0...v1.34.1) (2026-08-20)


### Bug Fixes

* **settings:** merge defaults into stored settings to fix options page crash ([#1370](https://github.com/YouTube-Enhancer/extension/issues/1370)) ([ca5ee13](https://github.com/YouTube-Enhancer/extension/commit/ca5ee132789067306c5604b1abd571f1401aa379))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.34.1-Chrome.zip | a19492a0ea59467bf35548c8f9df681e078582a5b1dbd72a7211bcea4a994901 |
| youtube-enhancer-v1.34.1-Chromium.zip | a19492a0ea59467bf35548c8f9df681e078582a5b1dbd72a7211bcea4a994901 |
| youtube-enhancer-v1.34.1-Edge.zip | a19492a0ea59467bf35548c8f9df681e078582a5b1dbd72a7211bcea4a994901 |
| youtube-enhancer-v1.34.1-Firefox.zip | fddaa8699a7e449e61d3f01ed7d0dae77479bfc5850bc7a7cb326b58c3cd3bb9 |

# [1.34.0](https://github.com/YouTube-Enhancer/extension/compare/v1.33.0...v1.34.0) (2026-08-20)


### Bug Fixes

* add missing pageTypes for shorts in scroll wheel volume/speed control ([cdc05f7](https://github.com/YouTube-Enhancer/extension/commit/cdc05f740514d761b93c8e3d0d6bad64c1fef62a))
* Adjust tooltips ([8f85223](https://github.com/YouTube-Enhancer/extension/commit/8f852230f3bae1c4bffc7f52dfe2cf8b9714cf6d))
* automatic theater mode and automatically maximize player conflict I think [#1318](https://github.com/YouTube-Enhancer/extension/issues/1318) ([0c16e34](https://github.com/YouTube-Enhancer/extension/commit/0c16e340bc6f57c606aeeb1e8b1dccc5fe537011))
* **automaticallyDisableAmbientMode:** Re-disable ambient mode on navigation ([2a7bcd6](https://github.com/YouTube-Enhancer/extension/commit/2a7bcd6c2860e9289bfbafd76c906027687f312f))
* **automaticallyDisableAutoPlay:** Re-disable autoplay on SPA navigation ([a45029c](https://github.com/YouTube-Enhancer/extension/commit/a45029cea63d21859f444597c52dc23eb2e9e4b8))
* **automaticallyDisableClosedCaptions:** Re-disable closed captions on navigation ([36ef69c](https://github.com/YouTube-Enhancer/extension/commit/36ef69cdcacdee6f5f4f96f37ceb9364a54b0286))
* **automaticallyEnableClosedCaptions:** Re-enable closed captions on navigation ([e7ad70d](https://github.com/YouTube-Enhancer/extension/commit/e7ad70d03973cf22f6fb3477b0d8416e590f778a))
* **automaticallyShowMoreVideosOnEndScreen:** scope endscreen display to ended-mode to prevent blocking player controls ([#1335](https://github.com/YouTube-Enhancer/extension/issues/1335)) ([2195cb2](https://github.com/YouTube-Enhancer/extension/commit/2195cb2424298da5e844e9d53d63d41747e61786))
* **autoplay:** disable autoplay reliably on slow player loads ([#1334](https://github.com/YouTube-Enhancer/extension/issues/1334)) ([04b86de](https://github.com/YouTube-Enhancer/extension/commit/04b86de9ba6fb2c505f702b16821294519843181))
* conflict between automatically maximize player and automatic theater mode [#1318](https://github.com/YouTube-Enhancer/extension/issues/1318) ([5b5b3ce](https://github.com/YouTube-Enhancer/extension/commit/5b5b3ce68d91e1c4903fe717941f935617fb3e78))
* **css-editor:** prevent editor content resetting to empty on settings search re-render ([ad46503](https://github.com/YouTube-Enhancer/extension/commit/ad4650367bdd67154b2c40fa828f775423528898))
* **defaultToOriginalAudioTrack:** Re-apply default audio track on navigation ([33f7567](https://github.com/YouTube-Enhancer/extension/commit/33f7567bfe56f9bb0b37329b9fea9b25cd253d22))
* defer embedded script and lazily create Trusted Types policy ([#1361](https://github.com/YouTube-Enhancer/extension/issues/1361)) ([27b02a6](https://github.com/YouTube-Enhancer/extension/commit/27b02a6f8ec77c7b03c1f85e9b5c6cd8a97cab0a))
* devtools not loading because of invalid page path ([6401f11](https://github.com/YouTube-Enhancer/extension/commit/6401f11a1f21c2b09c82d5b09f06767f0c933a22))
* **devtools:** Not working in firefox ([4a3cb68](https://github.com/YouTube-Enhancer/extension/commit/4a3cb686d9166425afe3a1d9288fcee707306acd))
* ESLint auto-fix on save ([3905dda](https://github.com/YouTube-Enhancer/extension/commit/3905dda6a1f4febf48075090d4a30b50bd82b519))
* **globalVolume:** Re-apply volume override on SPA navigation ([a80b9df](https://github.com/YouTube-Enhancer/extension/commit/a80b9df6e124c0fbe8bb17d2ba2767dd8bc4eca9))
* handle 'auto' quality in playerQuality during migration and import ([4ccb5d2](https://github.com/YouTube-Enhancer/extension/commit/4ccb5d2da8b4f2f582ddec6c5a2768293694588c))
* handle speed values stored as strings from previous version bug ([fe70bb7](https://github.com/YouTube-Enhancer/extension/commit/fe70bb7522e5b6d77b7897e9a6ccf21d004f9f5f))
* **Hide AI:** hide "Ask Questions" section in video description ([73b538c](https://github.com/YouTube-Enhancer/extension/commit/73b538c44ab037d672f85ea2480f7619c8715db3))
* **Hide AI:** Remove dependency array so the feature runs on all pages ([e5379b7](https://github.com/YouTube-Enhancer/extension/commit/e5379b738773600cef1afa88d637d8129fed2042))
* **Hide playables:** Run on all pages ([f46b575](https://github.com/YouTube-Enhancer/extension/commit/f46b5756ef2cc7865cc37c98661b8659f528de3d))
* **Hide Shorts:** Edge case where shorts wasn't hidden on other channel pages ([71f9b6e](https://github.com/YouTube-Enhancer/extension/commit/71f9b6e2c546010919f46361eb0593241c98d239))
* **hideLiveStreamChat:** Re-evaluate live state and toggle chat on navigation ([265475e](https://github.com/YouTube-Enhancer/extension/commit/265475edbc3f0c820c1107c7a66b26b996957151))
* **hideShorts:** Re-apply shorts section visibility on navigation ([3ce1d98](https://github.com/YouTube-Enhancer/extension/commit/3ce1d986f0ca0a686974306f2d6a3f6d9e798453))
* improve en-US locale grammar, casing, and wording consistency ([8920e0a](https://github.com/YouTube-Enhancer/extension/commit/8920e0a9b18d2b3a3b65ea6326e4e847644aaac2))
* increase waitForElement timeouts for button placement and feature menu ([6ef288f](https://github.com/YouTube-Enhancer/extension/commit/6ef288f296080d0a82ccf7f7100e30f00815248f))
* lazily code-split features and heavy dependencies ([#1361](https://github.com/YouTube-Enhancer/extension/issues/1361)) ([9b581c5](https://github.com/YouTube-Enhancer/extension/commit/9b581c53e8283ad2504ab2f7dd96ae4aa0eaa3e4)), closes [#1346](https://github.com/YouTube-Enhancer/extension/issues/1346) [#1355](https://github.com/YouTube-Enhancer/extension/issues/1355) [#1319](https://github.com/YouTube-Enhancer/extension/issues/1319)
* lazily defer audio engine init and feature menu button setup ([#1319](https://github.com/YouTube-Enhancer/extension/issues/1319)) ([ad8c906](https://github.com/YouTube-Enhancer/extension/commit/ad8c90642420828a94989117856ed2903063d4ea))
* **loopButton:** Re-attach loop MutationObserver on navigation ([a8b545a](https://github.com/YouTube-Enhancer/extension/commit/a8b545a7950a179737cef51070ce63740ae9cfcc))
* **miniPlayer:** Re-attach auto mini-player detection on navigation ([44223f7](https://github.com/YouTube-Enhancer/extension/commit/44223f7e77c97b98975d1749a23af2bb2adcd4c4))
* only initialize messaging elements once ([24c9f28](https://github.com/YouTube-Enhancer/extension/commit/24c9f2864134fe8667f77b9d62f0cf07aac7710d))
* **Open YouTube Settings On Hover:** menu closing when clicking setting e.g quality menu ([3186e75](https://github.com/YouTube-Enhancer/extension/commit/3186e75507b00f499ddfbc8659086d13c027d13c))
* **openYouTubeSettingsOnHover:** Re-attach hover listeners on navigation ([3cb6c8d](https://github.com/YouTube-Enhancer/extension/commit/3cb6c8df19b867c2ae10c1381163bf82a9aa1bd7))
* **pauseBackgroundPlayers:** Re-attach player observer and listener on navigation ([bd54ccc](https://github.com/YouTube-Enhancer/extension/commit/bd54ccc56a6d2d2d7559cf2f7ac1a2926fa43536))
* **Playback Speed Buttons:** NaN showing in tooltip ([fac4b0f](https://github.com/YouTube-Enhancer/extension/commit/fac4b0f725f9922fa01dc9bf41b92f1624a64fd1))
* **playback speed buttons:** NaN when increasing speed from popup [#1324](https://github.com/YouTube-Enhancer/extension/issues/1324) ([72d4b8a](https://github.com/YouTube-Enhancer/extension/commit/72d4b8a15ce18b8c6895294a60a58aef2244fd53))
* **playerQuality:** Re-apply preferred quality on SPA navigation ([669c1d2](https://github.com/YouTube-Enhancer/extension/commit/669c1d2f86c0368849570b4eed0ef009595f9b96))
* **playerSpeed:** Re-apply playback speed on SPA navigation ([8b69284](https://github.com/YouTube-Enhancer/extension/commit/8b69284eb6f1107581691313d3db61ea13dd8588))
* **playerSpeed:** remove leaked player state hook on disable ([8a44076](https://github.com/YouTube-Enhancer/extension/commit/8a44076df502f10eb7767da9581241d23fb86cd1))
* **playlist reverse button:** type error related to locale structure ([38313f9](https://github.com/YouTube-Enhancer/extension/commit/38313f95af85837e7826dc56376a41b72167338a))
* **playlistLength:** Re-initialize playlist length UI on navigation ([fcf9f21](https://github.com/YouTube-Enhancer/extension/commit/fcf9f21ec8d2304126cdcb5c60f66965d20bab19))
* **playlistManagementButtons:** Re-attach playlist management buttons on navigation ([edba87e](https://github.com/YouTube-Enhancer/extension/commit/edba87efe0bc45260e66d6504f2831003f1d28bc))
* properly handle navigation handler cleanup ([43b4510](https://github.com/YouTube-Enhancer/extension/commit/43b4510bfa75166da60af6e48130ca41e64d08ed))
* **Registry:** Re-place feature buttons on SPA navigation ([664bdcd](https://github.com/YouTube-Enhancer/extension/commit/664bdcd37984da56e83829adca9a4c729e1b2400))
* **remainingTime:** Re-inject time display and re-attach listener on navigation ([5954e69](https://github.com/YouTube-Enhancer/extension/commit/5954e6935936e1c63fb4159b9432ec822913f785))
* **rememberVolume:** Re-apply saved volume and re-attach listener on navigation ([36e02f2](https://github.com/YouTube-Enhancer/extension/commit/36e02f2d87c77d2e440828d9b6091a7850c85312))
* Remove all videos button ([5fb461e](https://github.com/YouTube-Enhancer/extension/commit/5fb461e427e94e20a2cb9fb80be44442a3b00ced))
* Remove light appearance background color ([e512515](https://github.com/YouTube-Enhancer/extension/commit/e5125159f5989365a1f3560c2ffab6322a93e2fe))
* **restoreFullscreenScrolling:** Re-add CSS classes on navigation ([eee7279](https://github.com/YouTube-Enhancer/extension/commit/eee72791da86d20f2baa24380ef6690f035763d0))
* **saveToWatchLaterButton:** Re-attach save watch later buttons on navigation ([27398e6](https://github.com/YouTube-Enhancer/extension/commit/27398e615dc965cace6a38b79576bc7363b85d49))
* scope error handler to only catch extension-originated errors ([2092eeb](https://github.com/YouTube-Enhancer/extension/commit/2092eebc3ce1eb3807b29965612a1da0ef72efe1))
* **screenshotButton:** preserve timestamp colons on non-Windows file names ([#1367](https://github.com/YouTube-Enhancer/extension/issues/1367)) ([840a486](https://github.com/YouTube-Enhancer/extension/commit/840a486c93dc11a16032eb1548870a8f25ef1e97))
* **screenshotButton:** zero-pad timestamp minutes ([#1367](https://github.com/YouTube-Enhancer/extension/issues/1367)) ([d4ad884](https://github.com/YouTube-Enhancer/extension/commit/d4ad884312ef972a5c2a36fc412fd6da906cdf6f))
* **scrollWheelSpeedControl:** Re-attach scroll wheel listeners on navigation ([4123f5a](https://github.com/YouTube-Enhancer/extension/commit/4123f5a1fbf24dcdd5930ddfd175bdf60662f067))
* **scrollWheelVolumeControl:** Re-attach scroll wheel listeners on navigation ([ea65256](https://github.com/YouTube-Enhancer/extension/commit/ea652569a6279fcd2f573adb50aaf4cd1f4e484d))
* settings import file input not reset on early returns, state keys lost during conflict resolution ([2457595](https://github.com/YouTube-Enhancer/extension/commit/2457595b3ef8ad8414c24c00da4761aa0e42b20e))
* Settings import unable to import old settings properly ([c5f50d2](https://github.com/YouTube-Enhancer/extension/commit/c5f50d24b837a721ac008698a45cff4439ea47cc))
* **settings:** reset rememberVolume enabled state on settings reset ([b407e5f](https://github.com/YouTube-Enhancer/extension/commit/b407e5f7fbad140b3138e028a689c8d485cffdf3))
* **shareShortener:** Re-observe new share URL input and clean search page on navigation ([c8d678c](https://github.com/YouTube-Enhancer/extension/commit/c8d678cdedca419f7a73ec0f4ceb526b89b0e1bd))
* **shortsAutoScroll:** Re-setup auto-scroll on shorts navigation ([c45ae2e](https://github.com/YouTube-Enhancer/extension/commit/c45ae2edc704a955113065ea2bb1806b52286c1b))
* **skipContinueWatching:** Re-patch youthereDataChanged_ on navigation ([1a84895](https://github.com/YouTube-Enhancer/extension/commit/1a84895a57352588a134e54bc16db8188ab414c0))
* stop extension from loading on unsupported YouTube hosts ([#1346](https://github.com/YouTube-Enhancer/extension/issues/1346)) ([8c09ac7](https://github.com/YouTube-Enhancer/extension/commit/8c09ac75acbfe83e99862c2a980ad667372f1697))
* **timestampPeek:** Re-observe timestamp hover elements on navigation ([183d6c3](https://github.com/YouTube-Enhancer/extension/commit/183d6c3536c50845960905d98b9c6d95e5d036bd))
* use messaging bridge for extension origin instead of webextension-polyfill in embedded script ([71ece9b](https://github.com/YouTube-Enhancer/extension/commit/71ece9bb711796b7a3401bdd0a89fda6cf58a6ae))
* **videoHistory:** stop automatic resume from starting playback ([#1355](https://github.com/YouTube-Enhancer/extension/issues/1355)) ([2884094](https://github.com/YouTube-Enhancer/extension/commit/2884094dd8252a6cb5be9abb39d315c05039c0bd))
* **volumeBoost:** Re-connect AudioContext and re-apply boost on navigation ([2e4dd19](https://github.com/YouTube-Enhancer/extension/commit/2e4dd19501ebb51a76932367f6ff0a9ecdec8054))
* **waitForPlayerLoaded:** add readyState fallback for live streams ([#1337](https://github.com/YouTube-Enhancer/extension/issues/1337)) ([5874ff7](https://github.com/YouTube-Enhancer/extension/commit/5874ff739489e48479d94d2285a9809c725f0058))


### Features

* Add remove all videos button ([72514d1](https://github.com/YouTube-Enhancer/extension/commit/72514d1a74c231d5f98c7fc0ab054f80603f678e))
* **Hide AI:** Expand hiding to ask youtube section in search dropdown ([9a2c933](https://github.com/YouTube-Enhancer/extension/commit/9a2c933488769b76a2969371c7274528be389d53))
* **Hide Shorts:** Add option to hide on subscriptions page ([f931b1a](https://github.com/YouTube-Enhancer/extension/commit/f931b1a2361aab0226b4fb9a99c142d6a0f422d6))
* **playerQuality:** add FPS preference controls ([#1337](https://github.com/YouTube-Enhancer/extension/issues/1337), [#434](https://github.com/YouTube-Enhancer/extension/issues/434)) ([20d5a5f](https://github.com/YouTube-Enhancer/extension/commit/20d5a5fc5a154a9a005ab64cbc35342da5ad069b))
* **playerQuality:** add premium enhanced bitrate support ([#1337](https://github.com/YouTube-Enhancer/extension/issues/1337), [#434](https://github.com/YouTube-Enhancer/extension/issues/434)) ([f3c7d38](https://github.com/YouTube-Enhancer/extension/commit/f3c7d38a08bfa8465ea79889c0e0b04fd8946cdc))
* **playerSpeed:** add per-channel playback speed overrides ([#1368](https://github.com/YouTube-Enhancer/extension/issues/1368)) ([b0c3a42](https://github.com/YouTube-Enhancer/extension/commit/b0c3a4286fa60e5218dffe5ec928056bf54200e0))
* Reverse playlist button [#985](https://github.com/YouTube-Enhancer/extension/issues/985) ([6964265](https://github.com/YouTube-Enhancer/extension/commit/69642653fa5f3b4b0166520504e4cb7d21831136))
* **screenshotButton:** add timestamp separator option ([#1367](https://github.com/YouTube-Enhancer/extension/issues/1367)) ([5520159](https://github.com/YouTube-Enhancer/extension/commit/5520159b862a3b416f64f9646a62c2ac47e2cc5b))
* **screenshotButton:** customizable screenshot filename template ([#1367](https://github.com/YouTube-Enhancer/extension/issues/1367)) ([8c53917](https://github.com/YouTube-Enhancer/extension/commit/8c53917dde1a787bbb0e412f3fde05373cebf0b5))
* **videosPerRow:** allow users to set the number of videos per row [#579](https://github.com/YouTube-Enhancer/extension/issues/579) ([7848f01](https://github.com/YouTube-Enhancer/extension/commit/7848f0101c0b0a3c919a8cea3fb1637ea97729cd))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.34.0-Chrome.zip | d63797c1c07f94b826ae5842e3c356b816038c30218cdb06816799b9a07f923a |
| youtube-enhancer-v1.34.0-Chromium.zip | d63797c1c07f94b826ae5842e3c356b816038c30218cdb06816799b9a07f923a |
| youtube-enhancer-v1.34.0-Edge.zip | d63797c1c07f94b826ae5842e3c356b816038c30218cdb06816799b9a07f923a |
| youtube-enhancer-v1.34.0-Firefox.zip | a021e7f4d591d51475548dad743a09c5e9b01fca826846defea169c3f8f39eaa |

# [1.33.0](https://github.com/YouTube-Enhancer/extension/compare/v1.32.0...v1.33.0) (2026-06-08)


### Bug Fixes

* [#454](https://github.com/YouTube-Enhancer/extension/issues/454) ([c499df1](https://github.com/YouTube-Enhancer/extension/commit/c499df151c5d4b7421ab2b0aaaca0c328bd81d3b))
* Add to watch later button ([4727aa8](https://github.com/YouTube-Enhancer/extension/commit/4727aa8361618cd4fd0a1fac42c2f998f2109aaf))
* **auto disable autoplay:** restore previous state when disabling the feature ([439aaba](https://github.com/YouTube-Enhancer/extension/commit/439aaba35f9f25bbb23a7892b02cdbd5cce46764))
* **default to original audio track:** Add support for shorts and fix [#1185](https://github.com/YouTube-Enhancer/extension/issues/1185) ([da28260](https://github.com/YouTube-Enhancer/extension/commit/da282606064466d65767c8ca76d6a72a609c5a70))
* **feature menu:** Adjust positioning to be over feature menu button ([3e3cbd0](https://github.com/YouTube-Enhancer/extension/commit/3e3cbd0f6764c026e913e633a9ac62859ea35b94))
* **feature menu:** Not able to hover into menu ([27b74ac](https://github.com/YouTube-Enhancer/extension/commit/27b74ac0e5220413ecee8f7e5aff1e03cd3b7322))
* formatting in Conventional Commits section ([46f99f3](https://github.com/YouTube-Enhancer/extension/commit/46f99f3506a16028ff8939f1b562ab711ef8c15a))
* **hide paid promotion banner:** Hide banner when hovering over videos [#1217](https://github.com/YouTube-Enhancer/extension/issues/1217) ([4c1e215](https://github.com/YouTube-Enhancer/extension/commit/4c1e215695d4782e9ad4c589170d002f602840e5))
* **hide playlist recommendations:** Hiding playlists on playlist page [#1113](https://github.com/YouTube-Enhancer/extension/issues/1113) ([0046935](https://github.com/YouTube-Enhancer/extension/commit/00469353c4d9380150d7992ab9d78543821b3f0a))
* **hide-shorts:** hide shorts home not hiding only on home ([96ac3cb](https://github.com/YouTube-Enhancer/extension/commit/96ac3cbdba59dc21c04ea161ef57d25e510585e0))
* **maximize player:** Progress bar 'split' into two [#1179](https://github.com/YouTube-Enhancer/extension/issues/1179) ([59d9d23](https://github.com/YouTube-Enhancer/extension/commit/59d9d23ada4bc68caaccf92f9a1c13510fb6ba05))
* **maximize player:** Video being shifted up when in fullscreen mode [#1180](https://github.com/YouTube-Enhancer/extension/issues/1180) ([2db2f7a](https://github.com/YouTube-Enhancer/extension/commit/2db2f7a3121348922fa22fb9955a0e8e61dd461b))
* **maximize-player:** overflow caused by header height variable being applied in multiple places instead of only the full-bleed container ([61a0144](https://github.com/YouTube-Enhancer/extension/commit/61a0144c12fa83663d836a08faae599693acd56e))
* **maximize-player:** Player didn't minimize properly when pressing Escape [#1309](https://github.com/YouTube-Enhancer/extension/issues/1309) ([f64cbe6](https://github.com/YouTube-Enhancer/extension/commit/f64cbe6889b382c8680be4510935705a7c8ebbf0))
* **mini player:** manual override migration returning number instead of boolean ([e8f530f](https://github.com/YouTube-Enhancer/extension/commit/e8f530f512441962eafdf5506d21def7062f7b4f))
* **mini player:** Preview thumbnail not updating when video changed + thumbnail aspect ratio not fitting ([5652511](https://github.com/YouTube-Enhancer/extension/commit/5652511a59d5c978e673fbd0963802332ccec920))
* **number-input:** replace transition-all with transition-colors ([9f8307e](https://github.com/YouTube-Enhancer/extension/commit/9f8307ea343806ea69652b984af44ecb27a5f449))
* **open youtube settings on hover:** Not closing when moving mouse away from bottom in controls; Not working if feature menu didn't exist ([e252852](https://github.com/YouTube-Enhancer/extension/commit/e25285245ecfd35d4d335ef375808b3da701c351))
* **playback speed buttons:** speed icons ([2b2a4bc](https://github.com/YouTube-Enhancer/extension/commit/2b2a4bcb63492588a61b6be975e8686e151ef3d1))
* **player-speed:** Playback speed UI was changed breaking listeners for change of speed for updating speed buttons and speed to restore after forcing a speed set by the user ([0ca407f](https://github.com/YouTube-Enhancer/extension/commit/0ca407f3bfc875f75100deb36627273b90e71de2))
* **player:** correct ready state detection in Firefox ([0e743e1](https://github.com/YouTube-Enhancer/extension/commit/0e743e19b17c9d14eb623b5858e527110042e1b2))
* Playlist length margin ([497cd5d](https://github.com/YouTube-Enhancer/extension/commit/497cd5dd046c19c39440355c3e2ed73d023582af))
* **playlist length:** NaN appeared sometimes ([b76b5d7](https://github.com/YouTube-Enhancer/extension/commit/b76b5d73430240ff24acc363ca33fbd326e5ddb3))
* **playlist length:** update css variables ([0c545a3](https://github.com/YouTube-Enhancer/extension/commit/0c545a32ea1173dfeb0da5c4aa55379e04444d03))
* **playlist length:** Update selectors, reduce unnecessary updates ([6a8faad](https://github.com/YouTube-Enhancer/extension/commit/6a8faade3f9bb6cc566430a726691f3f3afb3672))
* **playlist-length:** API method not working because of change in youtubei ([967f658](https://github.com/YouTube-Enhancer/extension/commit/967f65869b0922086aafda9eb05d464a36bd2446))
* prevent duplicate initialization in iframes ([bf4d245](https://github.com/YouTube-Enhancer/extension/commit/bf4d245a02a084d61e2d6af0712a51997ed9d518))
* **rememberVolume:** state not persisting - credit: @CaiCheng-Li ([94a40be](https://github.com/YouTube-Enhancer/extension/commit/94a40be2c4558e1cea320f8b3e9c08c8b49e30bf))
* replace deprecated unload/beforeunload with pagehide event ([8d9492b](https://github.com/YouTube-Enhancer/extension/commit/8d9492bce31413dea01fffe478ca00b4a8d4a3ab))
* **shorts-auto-scroll:** Improve video end detection and fix not scrolling after first scroll [#1264](https://github.com/YouTube-Enhancer/extension/issues/1264) ([e2ecabc](https://github.com/YouTube-Enhancer/extension/commit/e2ecabc0675df74922ba24bebd5dd835b7268cd4))
* silent bug, features not running on pages in deps ([d40d5ff](https://github.com/YouTube-Enhancer/extension/commit/d40d5ff7be7e0933bb44a2edbc219fa4f986525d))
* skip redundant feature re-enabling on same URL ([089d0b5](https://github.com/YouTube-Enhancer/extension/commit/089d0b5e882f12f2281f8d449428d721a2b71a29))
* **timestamp preview:** Previewing timestamp while mini player for comments showed both overlays [#1176](https://github.com/YouTube-Enhancer/extension/issues/1176) ([04a5c21](https://github.com/YouTube-Enhancer/extension/commit/04a5c212b90f1e417112a19aa806a6bb93c111b4))
* **timestamp preview:** Timestamp near end of video being previewed left behind preview when auto playing to the next video [#1175](https://github.com/YouTube-Enhancer/extension/issues/1175) ([90f73ed](https://github.com/YouTube-Enhancer/extension/commit/90f73edbe2aacc2ab4592b8bfdd9738af5c5c8ff))
* Watch later playlist length ([652b3b4](https://github.com/YouTube-Enhancer/extension/commit/652b3b446674c266b36784c6fa103449afc0e9ea))
* Watch later playlist length margin ([ad4e462](https://github.com/YouTube-Enhancer/extension/commit/ad4e4625aa7157b5b8f6505190cbaadb19484889))


### Features

* Add separate button positioning for fullscreen [#1221](https://github.com/YouTube-Enhancer/extension/issues/1221) ([e614e82](https://github.com/YouTube-Enhancer/extension/commit/e614e822c7fd1c3ab01ccda46c5b7991ca92c2cf))
* Block number key seeking [#1181](https://github.com/YouTube-Enhancer/extension/issues/1181) ([510a68e](https://github.com/YouTube-Enhancer/extension/commit/510a68ed5a683ed71f6d827617128eac3355f8ff))
* Flip video buttons (horizontal, vertical) [#1069](https://github.com/YouTube-Enhancer/extension/issues/1069) ([4784d1b](https://github.com/YouTube-Enhancer/extension/commit/4784d1b8baa36e6f720804ebe8b82eeeb511d905))
* **Hide AI:** Hide more AI related things [#1233](https://github.com/YouTube-Enhancer/extension/issues/1233) ([9c3f078](https://github.com/YouTube-Enhancer/extension/commit/9c3f078f1135a274e1fe7386fd639fb21c058269))
* Hide posts [#1143](https://github.com/YouTube-Enhancer/extension/issues/1143) ([215b7d6](https://github.com/YouTube-Enhancer/extension/commit/215b7d60c87ae0bbd007832275c550f087e771d5))
* **hide-ai:** Add support for "Ask YouTube" button by search bar ([7c37b6d](https://github.com/YouTube-Enhancer/extension/commit/7c37b6de5eb1611b21e76c8590b93a69debb9011))
* **hide-ai:** expand scope to cover more AI elements ([16ca700](https://github.com/YouTube-Enhancer/extension/commit/16ca700f502a236d2f533e27718e7bb619d3472e))
* **hide-shorts:** split feature into per-section settings and update CSS [#1208](https://github.com/YouTube-Enhancer/extension/issues/1208) ([6c1fd49](https://github.com/YouTube-Enhancer/extension/commit/6c1fd490c9cc3bea77e4eb8dc33a7e064eeacfe5))
* **mono-to-stereo-button:** Add toggle button to convert mono audio to stereo [#257](https://github.com/YouTube-Enhancer/extension/issues/257) ([0627cca](https://github.com/YouTube-Enhancer/extension/commit/0627cca24d327b4154efbb51605e7ad516b89994))
* new icon ([96a8689](https://github.com/YouTube-Enhancer/extension/commit/96a8689a0f75d5c954178244a14f339aca5bf26c))
* **settings:** Add conflict resolution dialog when importing settings ([a3e1d50](https://github.com/YouTube-Enhancer/extension/commit/a3e1d50133750c5948ece4d8fb38ec82a6f8c4fe))
* **settings:** Add fuzzy search to options page / popup ([631e1d2](https://github.com/YouTube-Enhancer/extension/commit/631e1d2cdebb4ae2f1bbb641d93c530c06f27957))
* **volume-boost:** allow scrolling on button to adjust boost amount ([#992](https://github.com/YouTube-Enhancer/extension/issues/992)) ([0f908e4](https://github.com/YouTube-Enhancer/extension/commit/0f908e45adabe4cb1a53fa224d66b7ee62a3ed57))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.33.0-Chrome.zip | 5c249594706c8125849cf04a1618bf3355f11b5193f5abddc47db9d28d4f5389 |
| youtube-enhancer-v1.33.0-Chromium.zip | 5c249594706c8125849cf04a1618bf3355f11b5193f5abddc47db9d28d4f5389 |
| youtube-enhancer-v1.33.0-Edge.zip | 5c249594706c8125849cf04a1618bf3355f11b5193f5abddc47db9d28d4f5389 |
| youtube-enhancer-v1.33.0-Firefox.zip | 503964b9e38995dabb18e3099716b8aa27ccd27700bba4d83b3a62e567cbb8df |

# [1.32.0](https://github.com/YouTube-Enhancer/extension/compare/v1.31.1...v1.32.0) (2026-02-07)


### Bug Fixes

* **automatic theater mode:** Not enabling on live streams [#1167](https://github.com/YouTube-Enhancer/extension/issues/1167) ([d7abef3](https://github.com/YouTube-Enhancer/extension/commit/d7abef396179e7aff825d6b7c31468843e6549ac))
* **button placement:** left placed buttons not hiding, YouTube changed something ([23cf842](https://github.com/YouTube-Enhancer/extension/commit/23cf8423dabc01627b95dede2050f34e69ef8bd2))
* **default to original audio track:** YouTube changed something breaking the feature again.. ([339ff81](https://github.com/YouTube-Enhancer/extension/commit/339ff81f365be7fd8e7101d0f461997367fc4182))
* Firefox defaults not being set because of error ([2292b4b](https://github.com/YouTube-Enhancer/extension/commit/2292b4b37e92c16871f439d58b539d9d1f053507))
* **hide artificial intelligence summary:** not hiding summary ([ab8fe63](https://github.com/YouTube-Enhancer/extension/commit/ab8fe638acf1a3ba2cc8edc1f56e0a075085bcb1))
* **hide members only videos:** Home page and channel videos page not hiding [#1114](https://github.com/YouTube-Enhancer/extension/issues/1114) ([5946bdc](https://github.com/YouTube-Enhancer/extension/commit/5946bdcd047c7d44708f3e869a4ebce5e3ef581a))
* **hide members only videos:** recommended videos were hidden on accident when a members only video exists in them ([bca3175](https://github.com/YouTube-Enhancer/extension/commit/bca31759d4ab5774d3f06f66f3d4c30a44aea9b5))
* High risk security vulnerability related to NPM version [#1118](https://github.com/YouTube-Enhancer/extension/issues/1118) ([eab8ee3](https://github.com/YouTube-Enhancer/extension/commit/eab8ee392e1c50f564cb54e23a6f41983076ee13))
* make icons bigger on left side of controls ([96592cf](https://github.com/YouTube-Enhancer/extension/commit/96592cf35789b49ea25938f39312d474cc263392))
* **on screen display:** Overlapping shorts top and bottom ([15a9a75](https://github.com/YouTube-Enhancer/extension/commit/15a9a75782970f3395d15c3fa71c89c038b203d4))
* **player quality:** Not selecting highest available quality when selected isn't available [#1160](https://github.com/YouTube-Enhancer/extension/issues/1160) ([f1fdef0](https://github.com/YouTube-Enhancer/extension/commit/f1fdef06ece1ad6af6633c974787e2bf35ffcb71))
* **restore player speed:** The speed the user set was not being properly persisted to local storage ([758eea2](https://github.com/YouTube-Enhancer/extension/commit/758eea2a0c4f726120d5c2f24ca6d06d1f885dfb))
* **scroll wheel controls:** Not working on shorts page [#1161](https://github.com/YouTube-Enhancer/extension/issues/1161) ([fe64a83](https://github.com/YouTube-Enhancer/extension/commit/fe64a83472718533f8df21a16506e3bd143f8fe7))
* **scroll wheel speed + volume control:** Selector was matching wrong element causing the feature to not work [#1132](https://github.com/YouTube-Enhancer/extension/issues/1132) ([4fbe17d](https://github.com/YouTube-Enhancer/extension/commit/4fbe17d32aae73f07547d9c359821643b6d4a93a))
* **scroll wheel volume control:** Page scrolling in fullscreen interfering with adjusting volume [#1087](https://github.com/YouTube-Enhancer/extension/issues/1087) ([f92b89f](https://github.com/YouTube-Enhancer/extension/commit/f92b89faf2ed0fabd98b64579c81d3c0fd2e1c41))


### Features

* **Global Volume:** Always set volume to the same volume based on user settings [#1044](https://github.com/YouTube-Enhancer/extension/issues/1044) ([04a87b8](https://github.com/YouTube-Enhancer/extension/commit/04a87b8200f10ffd898328db548ce118a0d758f3))
* Mini player when scrolling down to comments [#248](https://github.com/YouTube-Enhancer/extension/issues/248) ([db03d54](https://github.com/YouTube-Enhancer/extension/commit/db03d54699a5fe53f562bf2ec6279db5c65e3234))
* Option to disable automatic opening of settings page on update [#1159](https://github.com/YouTube-Enhancer/extension/issues/1159) ([1eb531c](https://github.com/YouTube-Enhancer/extension/commit/1eb531cc7313df8b2e1a2c94bb19aa2e459a0241))
* Timestamp preview [#675](https://github.com/YouTube-Enhancer/extension/issues/675) ([d488c72](https://github.com/YouTube-Enhancer/extension/commit/d488c72f75788a75a1864f515fb3d35064de99f1))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.32.0-Chrome.zip | 2dd5385a5af91076601e65b260a9cfa9cf3a4ee0d07e174a6aa865ec70f2115e |
| youtube-enhancer-v1.32.0-Chromium.zip | 2dd5385a5af91076601e65b260a9cfa9cf3a4ee0d07e174a6aa865ec70f2115e |
| youtube-enhancer-v1.32.0-Edge.zip | 2dd5385a5af91076601e65b260a9cfa9cf3a4ee0d07e174a6aa865ec70f2115e |
| youtube-enhancer-v1.32.0-Firefox.zip | ce6bb4e16030cab71044c34d6e2891f403daf44e817620101b475b5a31c5de00 |

## [1.31.1](https://github.com/YouTube-Enhancer/extension/compare/v1.31.0...v1.31.1) (2026-01-11)


### Bug Fixes

* **hide artificial intelligence summary:** not hiding summary ([1931381](https://github.com/YouTube-Enhancer/extension/commit/19313810058bd8b7d90d8421d28240d0844e52cd))
* **hide members only videos:** Home page and channel videos page not hiding [#1114](https://github.com/YouTube-Enhancer/extension/issues/1114) ([5de03de](https://github.com/YouTube-Enhancer/extension/commit/5de03de88ea3853cd3461cbf3076e44544b36298))
* **hide members only videos:** recommended videos were hidden on accident when a members only video exists in them ([f9256a8](https://github.com/YouTube-Enhancer/extension/commit/f9256a872efc5bef6c13e79b9bfb54cffc1491ee))
* High risk security vulnerability related to NPM version [#1118](https://github.com/YouTube-Enhancer/extension/issues/1118) ([c26d59f](https://github.com/YouTube-Enhancer/extension/commit/c26d59f9b7287d41c044e949ac65bfbd86cdf5c6))
* **scroll wheel speed + volume control:** Selector was matching wrong element causing the feature to not work [#1132](https://github.com/YouTube-Enhancer/extension/issues/1132) ([175583f](https://github.com/YouTube-Enhancer/extension/commit/175583f7d81f0351f9423119521255507fcfb35b))
* **scroll wheel volume control:** Page scrolling in fullscreen interfering with adjusting volume [#1087](https://github.com/YouTube-Enhancer/extension/issues/1087) ([4286976](https://github.com/YouTube-Enhancer/extension/commit/4286976a6880c5700882801b22cf4f4773c8796d))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.31.1-Chrome.zip | f93ae424af60503b5975bc001c636bd5fc9c9a5463f413b020584cf196a22f28 |
| youtube-enhancer-v1.31.1-Chromium.zip | f93ae424af60503b5975bc001c636bd5fc9c9a5463f413b020584cf196a22f28 |
| youtube-enhancer-v1.31.1-Edge.zip | f93ae424af60503b5975bc001c636bd5fc9c9a5463f413b020584cf196a22f28 |
| youtube-enhancer-v1.31.1-Firefox.zip | 8538bd3f4ddba32811e85c79cb15632334fabf7a9b7c1f2ef518c19baa9069da |

# [1.31.0](https://github.com/YouTube-Enhancer/extension/compare/v1.30.1...v1.31.0) (2025-12-19)


### Bug Fixes

* add comments and remove redundant code ([4e3c2ea](https://github.com/YouTube-Enhancer/extension/commit/4e3c2ea06d6d9552b65cb80f599be01f6b044793))
* **default to original audio track:** More robust way of handling the audio tracks implemented ([8284222](https://github.com/YouTube-Enhancer/extension/commit/8284222836159ebb2e4bde6fea7beb08fe02b350))
* ensure button order without a timeout ([cc11c51](https://github.com/YouTube-Enhancer/extension/commit/cc11c512be450839f387d7c757bc6bd7780b34e8))
* **hide playlists from homepage:** hiding playlists from playlist page ([79e9657](https://github.com/YouTube-Enhancer/extension/commit/79e9657fbf16441b4030454ec40d068c4138f838))
* make settings capitalization consistent ([0f96e2b](https://github.com/YouTube-Enhancer/extension/commit/0f96e2b438113b9f1adf55dc1f4cb3d1e386fd5a))
* playlist management translation strings ([c23f018](https://github.com/YouTube-Enhancer/extension/commit/c23f0187133171cd3d4204c7557a2773dc959458))
* **remaining time:** Selector was broken ([a585fdf](https://github.com/YouTube-Enhancer/extension/commit/a585fdfbea09a580ede73bac64076f4c02eea111))
* remove redundant code ([0a73b82](https://github.com/YouTube-Enhancer/extension/commit/0a73b8273fc59db0bd87a4ebb9213351e6a08bac))
* remove unused selector ([fa68ad8](https://github.com/YouTube-Enhancer/extension/commit/fa68ad8a4d388b1c867074f882f1aff01dcc83e1))
* unintended translation change ([83c5e91](https://github.com/YouTube-Enhancer/extension/commit/83c5e91a0370782bbaaf0dad754fef34cec1ca21))
* Update playback buttons speed when player speed is changed in menu [#1106](https://github.com/YouTube-Enhancer/extension/issues/1106) ([ff1253f](https://github.com/YouTube-Enhancer/extension/commit/ff1253f972f19fd8a5bfab078800dab54f1bf4d3))
* **video history:** Resuming on official artist channels when it shouldn't ([fd2bfe1](https://github.com/YouTube-Enhancer/extension/commit/fd2bfe14504ee947e32816602962fa9911fe53e1))
* Watch Later buttons on page navigation ([b8a6431](https://github.com/YouTube-Enhancer/extension/commit/b8a643101ee7fea9e6c1b082923cba355ae34536))


### Features

* Automatically disable autoplay [#1103](https://github.com/YouTube-Enhancer/extension/issues/1103) ([581ba24](https://github.com/YouTube-Enhancer/extension/commit/581ba245a9bbe1b04ac67ca470ca350f540e96e8))
* Hide recommended videos sidebar [#1079](https://github.com/YouTube-Enhancer/extension/issues/1079) ([3232240](https://github.com/YouTube-Enhancer/extension/commit/323224015e7bfb0e8b590ed377a193891b47c52e))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.31.0-Chrome.zip | 11b79a87ff3e0367de317c1a2e07025cbb0eb4e1007cef619fd3d6c9deb36ba9 |
| youtube-enhancer-v1.31.0-Chromium.zip | 11b79a87ff3e0367de317c1a2e07025cbb0eb4e1007cef619fd3d6c9deb36ba9 |
| youtube-enhancer-v1.31.0-Edge.zip | 11b79a87ff3e0367de317c1a2e07025cbb0eb4e1007cef619fd3d6c9deb36ba9 |
| youtube-enhancer-v1.31.0-Firefox.zip | 3124b306c71e76f363b7fc57e415f5351ff26a3aa14343c35f8536cc402b349c |

## [1.30.1](https://github.com/YouTube-Enhancer/extension/compare/v1.30.0...v1.30.1) (2025-11-19)


### Bug Fixes

* Disable vite build hashes ([590eca4](https://github.com/YouTube-Enhancer/extension/commit/590eca4e64519cd0a4ae057bb3b2a02d182d1287))
* **maximize player:** elements under player were overlapped by the player ([7446ea7](https://github.com/YouTube-Enhancer/extension/commit/7446ea7bb20c88ff47bde7c9e8569dfad4f14b40))
* **maximize player:** fix columns being under player ([466ebd1](https://github.com/YouTube-Enhancer/extension/commit/466ebd1b09668492da2bc84d3b28dea5a06d544e))
* **maximize player:** Unable to scroll + allow user to access the top bar when maximized [#1070](https://github.com/YouTube-Enhancer/extension/issues/1070) ([a8d4d99](https://github.com/YouTube-Enhancer/extension/commit/a8d4d993ce0a6a60494273d711bd7b1aa3c9ac95))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.30.1-Chrome.zip | 0569eedb1c59ed5a963189aa6fd3ad10fd1ddf6cbfe910c956dffd9220c9c244 |
| youtube-enhancer-v1.30.1-Chromium.zip | 0569eedb1c59ed5a963189aa6fd3ad10fd1ddf6cbfe910c956dffd9220c9c244 |
| youtube-enhancer-v1.30.1-Edge.zip | 0569eedb1c59ed5a963189aa6fd3ad10fd1ddf6cbfe910c956dffd9220c9c244 |
| youtube-enhancer-v1.30.1-Firefox.zip | 959a1ee3a96b776d36192a247cae68d9b1e48b1732cf93aaae9d0b4509ae0f26 |

# [1.30.0](https://github.com/YouTube-Enhancer/extension/compare/v1.29.0...v1.30.0) (2025-11-06)


### Bug Fixes

* add backwards compatibility for old layout in features that updated for new layout ([f67c8b1](https://github.com/YouTube-Enhancer/extension/commit/f67c8b1ffa7b7c61bbcd7267b4ec172c7a80ff5e))
* Hide AI summary not enabling on page load ([210855d](https://github.com/YouTube-Enhancer/extension/commit/210855d5d09550c8a1ee22aabf198b584c2fc053))
* **maximize player button:** Fix two progress bar when maximized [#1039](https://github.com/YouTube-Enhancer/extension/issues/1039) ([bc5677d](https://github.com/YouTube-Enhancer/extension/commit/bc5677df51c407a91c9a8916d18aecf755c38e39))


### Features

* Automatically show more videos on end screen [#1035](https://github.com/YouTube-Enhancer/extension/issues/1035) ([ca8511e](https://github.com/YouTube-Enhancer/extension/commit/ca8511ebda5c744f9c45b271ff2f8127912d2090))
* Hide members only videos [#966](https://github.com/YouTube-Enhancer/extension/issues/966) ([6fcf639](https://github.com/YouTube-Enhancer/extension/commit/6fcf6399d7a74336d6821db3f9f5c47774043fdd))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.30.0-Chrome.zip | c7b1d2e1ba69b8d5cbd641317c5236d69588705023598c30911fcbbf1c5684e7 |
| youtube-enhancer-v1.30.0-Chromium.zip | c7b1d2e1ba69b8d5cbd641317c5236d69588705023598c30911fcbbf1c5684e7 |
| youtube-enhancer-v1.30.0-Edge.zip | c7b1d2e1ba69b8d5cbd641317c5236d69588705023598c30911fcbbf1c5684e7 |
| youtube-enhancer-v1.30.0-Firefox.zip | 96c020471aaaed359d3d635a9ac8d8671207eb24849b0f4df9f227496fd14f1b |

# [1.29.0](https://github.com/YouTube-Enhancer/extension/compare/v1.28.1...v1.29.0) (2025-10-23)


### Bug Fixes

* **automatically disable ambient mode:** update code for Modern Delhi UI ([a87d68a](https://github.com/YouTube-Enhancer/extension/commit/a87d68a0967ffc3e1d293f28b18448138f6c4589))
* **deep dark theme:** Make color options only show if theme is 'Custom' ([5f951d3](https://github.com/YouTube-Enhancer/extension/commit/5f951d3ad7db554d0ce7ce663d72550e70392932))
* **hide end screen cards:** Hide 'show/hide' button and inconsistent hiding behavior [#1006](https://github.com/YouTube-Enhancer/extension/issues/1006) ([9492c08](https://github.com/YouTube-Enhancer/extension/commit/9492c08077dfd2321fba49122ffc19c47771f2ac))
* **hide shorts:** improper selector was causing gaps in home page at times ([14490c9](https://github.com/YouTube-Enhancer/extension/commit/14490c9cfd36f9ddf2c5c9cf308eaa6a28914bbf))
* Make player buttons match new layout ([8e8dc26](https://github.com/YouTube-Enhancer/extension/commit/8e8dc26dc2b79b58808d950048d0749d5a45256d))
* **maximize player button:** New layout and fix positioning [#738](https://github.com/YouTube-Enhancer/extension/issues/738) [#1013](https://github.com/YouTube-Enhancer/extension/issues/1013) ([5e0798e](https://github.com/YouTube-Enhancer/extension/commit/5e0798ecda3126d4bea73444badd82da58342e50))
* **playlist length:** Add support for immersive header layout ([0937fa6](https://github.com/YouTube-Enhancer/extension/commit/0937fa63a44c1fce724031b502c6f013af694195))
* **screenshot button:** File mimeType not matching file extension ([a78eb16](https://github.com/YouTube-Enhancer/extension/commit/a78eb165c86e44d0c819235afdafe1e885260459))
* update feature menu for Modern Delhi player [#1017](https://github.com/YouTube-Enhancer/extension/issues/1017) ([b4dea7d](https://github.com/YouTube-Enhancer/extension/commit/b4dea7d9d41e57cf89770f2ad654000c2ade2aa5))
* update tooltip for Modern Delhi player ([4d0e4c6](https://github.com/YouTube-Enhancer/extension/commit/4d0e4c64bab2ec8807cddfbc4465eb0907e6653a))


### Features

* Automatically enable closed captions [#989](https://github.com/YouTube-Enhancer/extension/issues/989) ([3af50d1](https://github.com/YouTube-Enhancer/extension/commit/3af50d112fbc605280e6598b7da6e4ee9714e6d5))
* automatically maximize player [#163](https://github.com/YouTube-Enhancer/extension/issues/163) ([cc2b903](https://github.com/YouTube-Enhancer/extension/commit/cc2b903340f0669ef5401706cb37d0806e9d3c19))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.29.0-Chrome.zip | 5445ce55c3d41e778d3ff12551f3de2b12a6ff19b348d0784f2aee0425c032cc |
| youtube-enhancer-v1.29.0-Chromium.zip | 5445ce55c3d41e778d3ff12551f3de2b12a6ff19b348d0784f2aee0425c032cc |
| youtube-enhancer-v1.29.0-Edge.zip | 5445ce55c3d41e778d3ff12551f3de2b12a6ff19b348d0784f2aee0425c032cc |
| youtube-enhancer-v1.29.0-Firefox.zip | dddef3a594d2cce5d7466bc6d406f3126200208daf4d4ebcc382a76e13e83a64 |

## [1.28.1](https://github.com/YouTube-Enhancer/extension/compare/v1.28.0...v1.28.1) (2025-09-25)


### Bug Fixes

* **restore fullscreen scrolling:** youtube changed how they stopped scrolling ([d7e8281](https://github.com/YouTube-Enhancer/extension/commit/d7e8281db5e92d62edba87962f419d169f207080))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.28.1-Chrome.zip | 27cfc56bbc9dd212b472b0f191faf8e95fb9e4d7640ad1a2caa1edeca900574c |
| youtube-enhancer-v1.28.1-Chromium.zip | 27cfc56bbc9dd212b472b0f191faf8e95fb9e4d7640ad1a2caa1edeca900574c |
| youtube-enhancer-v1.28.1-Edge.zip | 27cfc56bbc9dd212b472b0f191faf8e95fb9e4d7640ad1a2caa1edeca900574c |
| youtube-enhancer-v1.28.1-Firefox.zip | b5f17e32bde3ba97940c7b1e969af1edba6e78203f414dd56456706d2c96d034 |

# [1.28.0](https://github.com/YouTube-Enhancer/extension/compare/v1.27.0...v1.28.0) (2025-09-24)


### Bug Fixes

* [#745](https://github.com/YouTube-Enhancer/extension/issues/745) ([b6e2039](https://github.com/YouTube-Enhancer/extension/commit/b6e2039539e40be1070e2bea978dba952cefa1da))
* **auto disable ambient mode:** Add support for shorts [#856](https://github.com/YouTube-Enhancer/extension/issues/856) ([6e1ea1e](https://github.com/YouTube-Enhancer/extension/commit/6e1ea1e8ec681ff2d4110291964f95c935c58feb))
* **auto disable ambient mode:** not enabling properly ([3193c3f](https://github.com/YouTube-Enhancer/extension/commit/3193c3fa98d95c03f6ec47dacfca7600a5d37ea9))
* boolean logic for isOSDDisabled ([34bc253](https://github.com/YouTube-Enhancer/extension/commit/34bc25360dbaf8ddc8cea65093787666343b06f8))
* **button placement:** button sizing wasn't correct in theater/fullscreen mode ([d00fcf3](https://github.com/YouTube-Enhancer/extension/commit/d00fcf352556b59f01f0af32e050db432f2c2c8d))
* **button placement:** Buttons not visible on light mode [#937](https://github.com/YouTube-Enhancer/extension/issues/937) ([6411415](https://github.com/YouTube-Enhancer/extension/commit/64114156a1913d72219eccb2ffd3eff803b961f7))
* chrome.runtime.getURL error ([f22b364](https://github.com/YouTube-Enhancer/extension/commit/f22b364716502f5ce99d0695ab3d3489a8092088))
* **default original audio track:** not working ([0e4397b](https://github.com/YouTube-Enhancer/extension/commit/0e4397bd70429ff6b7f7fef202d62f4c7c8da376))
* dependabot.yml ([5756c01](https://github.com/YouTube-Enhancer/extension/commit/5756c01ae1544e1cd5b201ef19dbd21217fe310c))
* dupe hide scroll bar elements ([8c58787](https://github.com/YouTube-Enhancer/extension/commit/8c58787e5c200f3d9be7f9f273e7c28c00208322))
* eslint tsconfigRootDir error ([c8f993e](https://github.com/YouTube-Enhancer/extension/commit/c8f993e1b65f38c20b7e2e6d54acaea78ec6239d))
* expand OSD canvas for shadow ([0d3e3fc](https://github.com/YouTube-Enhancer/extension/commit/0d3e3fc2cb5f721b8a4544332b1054f85a5c7d24))
* features enabling more than once ([e83367a](https://github.com/YouTube-Enhancer/extension/commit/e83367aa90401eae91e0d9de5b630714efb20730))
* **gitattributes:** enforce binary handling for images ([3b2c592](https://github.com/YouTube-Enhancer/extension/commit/3b2c592f654b5c8b02dabd18b4abef0cf2f248a8))
* **hide official artist videos:** Not working ([d5fad3f](https://github.com/YouTube-Enhancer/extension/commit/d5fad3f7db6c5b626d8425102dcf470c790b70c8))
* hide shorts [#930](https://github.com/YouTube-Enhancer/extension/issues/930) [#931](https://github.com/YouTube-Enhancer/extension/issues/931) ([3dc4d48](https://github.com/YouTube-Enhancer/extension/commit/3dc4d486887b4098b4448bb615157a6ec67bcc36))
* hide shorts was hiding community posts ([0e05c95](https://github.com/YouTube-Enhancer/extension/commit/0e05c95e12fe96461ffb44b3d9efa67cc5d5ca49))
* improve tasks OS cross compatibility ([ef99734](https://github.com/YouTube-Enhancer/extension/commit/ef99734310801a42072bd988c9097a41da15b8f1))
* npm install could not resolve dependency errors ([5707045](https://github.com/YouTube-Enhancer/extension/commit/5707045d666f28c9672c857f5fbfc07cd5e2ceb3))
* options page not opening on fresh install ([5ae052c](https://github.com/YouTube-Enhancer/extension/commit/5ae052c13b36bda469adeb2b98d6fb6f6ca4dca3))
* page progress bar color not right [#662](https://github.com/YouTube-Enhancer/extension/issues/662) ([e0773bd](https://github.com/YouTube-Enhancer/extension/commit/e0773bd7c5e5df9de3f6c7ca7eee45d489fb8a23))
* playbackSpeedButtons ([f30f1d2](https://github.com/YouTube-Enhancer/extension/commit/f30f1d26e09e18dc6b4f5254d48dcba8c97327e0))
* **playerSpeed:** playback speed change listener was broken ([ec6e82c](https://github.com/YouTube-Enhancer/extension/commit/ec6e82ccb0f15c7b6f336d4fed7ae624e3863bdd))
* playlist length causing page hangs [#830](https://github.com/YouTube-Enhancer/extension/issues/830) ([a848336](https://github.com/YouTube-Enhancer/extension/commit/a848336513f4769748c78d03c8ffc2ca0a060337))
* **playlist length:** Improve light mode visibility ([98d42c1](https://github.com/YouTube-Enhancer/extension/commit/98d42c1acee5444a55d53397e193c13f9bcbb36c))
* **playlist length:** Not enabling on playlist page ([4d2f2a7](https://github.com/YouTube-Enhancer/extension/commit/4d2f2a772ab4fde3ba137381dfcbbb113c5bedd0))
* **playlist length:** not showing on playlist page ([c2e318f](https://github.com/YouTube-Enhancer/extension/commit/c2e318f8b9a5f72d3009f159b16cf59a2734c8c0))
* remaining time bug ([584d72d](https://github.com/YouTube-Enhancer/extension/commit/584d72d63e97c57531620396a96e45cb235eab65))
* **remaining time:** not appearing properly ([718ea39](https://github.com/YouTube-Enhancer/extension/commit/718ea393cc2cb1f5a34f81115028f462b852af8f))
* saving on every stroke, not restoring cursor position on save ([4131f67](https://github.com/YouTube-Enhancer/extension/commit/4131f6709fa2082c1d63b9b21d61fc6186541cbc))
* set locale to en-US for fallback ([25f08db](https://github.com/YouTube-Enhancer/extension/commit/25f08db07e8a73d22b4f1444626a4147be540810))
* **share shortener:** Improve functionality [#899](https://github.com/YouTube-Enhancer/extension/issues/899) ([b608e14](https://github.com/YouTube-Enhancer/extension/commit/b608e14ad7c4bafabf451188435a4cb5831f387a))
* stub type def ([485e419](https://github.com/YouTube-Enhancer/extension/commit/485e41997bdb1bbc1edb00f829b4f2415aab16b3))
* type errors ([2c33145](https://github.com/YouTube-Enhancer/extension/commit/2c331458f1743247beba102c6ba9a877bb0ca1e4))
* zod type errors ([4fdb464](https://github.com/YouTube-Enhancer/extension/commit/4fdb464cf7201637b48500e70944171acde43ea1))


### Features

* Add support for youtube mobile ([65f317b](https://github.com/YouTube-Enhancer/extension/commit/65f317b70fa41dc4a24f1fd9368ad02f02f2704b))
* automatically disable ambient mode [#708](https://github.com/YouTube-Enhancer/extension/issues/708) ([33ff22c](https://github.com/YouTube-Enhancer/extension/commit/33ff22c863da57866c97a38405fb5f23c45c14af))
* Default to Original Audio Track [#808](https://github.com/YouTube-Enhancer/extension/issues/808) ([0783c05](https://github.com/YouTube-Enhancer/extension/commit/0783c059df0ef421c7c3b3f4abc10ee2e05e3b22))
* hide AI summary [#729](https://github.com/YouTube-Enhancer/extension/issues/729) ([648a409](https://github.com/YouTube-Enhancer/extension/commit/648a409dcea08cbc7473584df8a8cb7c18a891fc))
* Hide playables [#739](https://github.com/YouTube-Enhancer/extension/issues/739) ([aab3869](https://github.com/YouTube-Enhancer/extension/commit/aab3869df5b13255038b46fbe92d50629eb9e369))
* Improve user experience by making section title visible when an option underneath is visible. ([48f3a85](https://github.com/YouTube-Enhancer/extension/commit/48f3a85c0c0baefd6549fd526f5337eaa408cd8b))
* **playlist length:** add support for queue playlist type [#814](https://github.com/YouTube-Enhancer/extension/issues/814) ([1b845da](https://github.com/YouTube-Enhancer/extension/commit/1b845da7cfae2bdb5789dd29e7a8f4125130d710))
* Restore fullscreen scrolling [#953](https://github.com/YouTube-Enhancer/extension/issues/953) ([569e335](https://github.com/YouTube-Enhancer/extension/commit/569e33547c2f019acad7905aaea3b53dc3b8ee24))
* Visual indicator that more settings exist [#807](https://github.com/YouTube-Enhancer/extension/issues/807) ([4051abe](https://github.com/YouTube-Enhancer/extension/commit/4051abe0470538ecb4b6ad714916938a0db79883))


### Reverts

* d417b7d ([eb0e585](https://github.com/YouTube-Enhancer/extension/commit/eb0e5852a277ac0a83ae26e783a8b038ed32ddb6))
* version increment ([6a16c80](https://github.com/YouTube-Enhancer/extension/commit/6a16c80de123410628c1b66cb47b9d3033fbfa0c))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.28.0-Chrome.zip | 2aefc7868b5986d698933e9dc0ad80fa2d19240904e4d77fdc4854b6a617babe |
| youtube-enhancer-v1.28.0-Chromium.zip | 2aefc7868b5986d698933e9dc0ad80fa2d19240904e4d77fdc4854b6a617babe |
| youtube-enhancer-v1.28.0-Edge.zip | 2aefc7868b5986d698933e9dc0ad80fa2d19240904e4d77fdc4854b6a617babe |
| youtube-enhancer-v1.28.0-Firefox.zip | 7f89ee8d131892f9b18d16d8b94adc5f135d697012ac09b2e6aa54bad23891a7 |

# [1.27.0](https://github.com/YouTube-Enhancer/extension/compare/v1.26.0...v1.27.0) (2024-10-13)


### Bug Fixes

* add missing function call ([fb3fdfd](https://github.com/YouTube-Enhancer/extension/commit/fb3fdfd11e080e5bc5905f410fac97fc42dfb713))
* Add shadow around on screen display to improve visibility [#591](https://github.com/YouTube-Enhancer/extension/issues/591) ([4a54256](https://github.com/YouTube-Enhancer/extension/commit/4a5425676daad69f72000d607931fce200871ec2))
* disable playback speed buttons when live ([585adc9](https://github.com/YouTube-Enhancer/extension/commit/585adc9cb1b0453485a8b2978d5c2172a5b61024))
* **eslint:** migrate to flat config ([9a086ad](https://github.com/YouTube-Enhancer/extension/commit/9a086adb86261cc6d3c943b188d315797ee07a05))
* Features being enabled multiple times ([f758184](https://github.com/YouTube-Enhancer/extension/commit/f75818486332d9266e97ddc2d05f1c1cbddf0b5f))
* features not working on '/live' page ([3759d7f](https://github.com/YouTube-Enhancer/extension/commit/3759d7f39efa31b2eb134cd287b38a3976b61776))
* **hide scrollbar:** Failed to set the 'innerHTML' property on 'Element' [#621](https://github.com/YouTube-Enhancer/extension/issues/621) ([74a46b5](https://github.com/YouTube-Enhancer/extension/commit/74a46b52baa26e7642e720514bdef136ccabb33a))
* **hide translate comment:** comment replies showed translate button [#471](https://github.com/YouTube-Enhancer/extension/issues/471) ([82a8104](https://github.com/YouTube-Enhancer/extension/commit/82a8104238660ecaf44ae10d93002b5279b584b0))
* Make speed limit higher [#637](https://github.com/YouTube-Enhancer/extension/issues/637) ([35bcd4f](https://github.com/YouTube-Enhancer/extension/commit/35bcd4f689afb502b13f7a31af78db67000ee657))
* playback speed buttons tooltip ([394b59f](https://github.com/YouTube-Enhancer/extension/commit/394b59fa8e77ce070dc0bf2037e020d0f362d52c))
* **playback speed buttons:** decrease increasing speed ([5269f33](https://github.com/YouTube-Enhancer/extension/commit/5269f33e700134c1753999b0e0151f4dcc83617c))
* **playback speed buttons:** label not updating when adjusting speed with scroll wheel ([a16cd44](https://github.com/YouTube-Enhancer/extension/commit/a16cd44d86424920ff8446960964087f959735a9))
* **playback speed buttons:** label not updating when player speed changes ([a88d29d](https://github.com/YouTube-Enhancer/extension/commit/a88d29d1c3fdcb81f6b12b6a1cec531f4abb8b88))
* video id obtaining ([8edf9a4](https://github.com/YouTube-Enhancer/extension/commit/8edf9a4e7d2adae048dc6047ecd66069e01070ba))


### Features

* automatically disable closed captions [#371](https://github.com/YouTube-Enhancer/extension/issues/371) ([00a4870](https://github.com/YouTube-Enhancer/extension/commit/00a4870f400b1897af1592b431708d7ed3ff7936))
* copyTimestampUrlButton ([80c7685](https://github.com/YouTube-Enhancer/extension/commit/80c7685c27fad2c54d23f030ccff58b14f3bb48a))
* hide official artist videos from home page ([7e202f1](https://github.com/YouTube-Enhancer/extension/commit/7e202f1d1108df515c9897c44a9b493784b9b4ef))
* Playlist length bar [#542](https://github.com/YouTube-Enhancer/extension/issues/542) ([8ed563f](https://github.com/YouTube-Enhancer/extension/commit/8ed563ff360b08e8c28b5ec4cb064aa80dfd5716))
* **playlist length:** watch time options ([6782340](https://github.com/YouTube-Enhancer/extension/commit/67823405e1610ae57a902fc63d90c7078232e14b))
* **video history:** do not resume or track history on official artist channels ([60e7797](https://github.com/YouTube-Enhancer/extension/commit/60e7797e18de76e7009cd4bdfc4239a69168511c))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.27.0-Chrome.zip | 18f54c95d20543efa191d0438daf9362b7a0b9a6060f3f011a6c699d6cbfb353 |
| youtube-enhancer-v1.27.0-Chromium.zip | 18f54c95d20543efa191d0438daf9362b7a0b9a6060f3f011a6c699d6cbfb353 |
| youtube-enhancer-v1.27.0-Edge.zip | 18f54c95d20543efa191d0438daf9362b7a0b9a6060f3f011a6c699d6cbfb353 |
| youtube-enhancer-v1.27.0-Firefox.zip | 9899180b25e1e74fd251de0516fd442b1bcbdd277fd8b7c12629a618474a9b16 |

# [1.26.0](https://github.com/YouTube-Enhancer/extension/compare/v1.25.0...v1.26.0) (2024-06-29)


### Bug Fixes

* broken features ([742be90](https://github.com/YouTube-Enhancer/extension/commit/742be90f71ad12de28deff895ec41e49025b2e0a))
* Button placement change causing multi buttons to stop working. ([caed598](https://github.com/YouTube-Enhancer/extension/commit/caed5987c09349bff7a7d906fe5053aa75096d4b))
* color pickers opening when they shouldn't ([b53edd7](https://github.com/YouTube-Enhancer/extension/commit/b53edd7cfe4e6802bc28a3155a6625d125c15cf6))
* continue when old and new placement is the same ([dd9b089](https://github.com/YouTube-Enhancer/extension/commit/dd9b089b68fd3fd750025439cd88536b4c0b8382))
* deep dark author/co author title ([a3503d5](https://github.com/YouTube-Enhancer/extension/commit/a3503d5cda2002cab329b73507be13f9f8242776))
* features with multi buttons placement issue ([50014cb](https://github.com/YouTube-Enhancer/extension/commit/50014cb2fa3b8ed0510c40dc217b2e0b3bfed8b3))
* object type not being handled properly ([b34b86e](https://github.com/YouTube-Enhancer/extension/commit/b34b86e4209d7b1438a8bf6d85ba91f6f00ac526))
* old button placement not being removed ([b995911](https://github.com/YouTube-Enhancer/extension/commit/b995911ef71f7362a04fdee1f4af507281bf14f5))
* playback speed button order issue ([186c4c5](https://github.com/YouTube-Enhancer/extension/commit/186c4c5620c6f6256b2b94916ce27af260ae1794))


### Features

* **automatic quality:** Fallback strategy [#461](https://github.com/YouTube-Enhancer/extension/issues/461) ([c621580](https://github.com/YouTube-Enhancer/extension/commit/c6215801845cc9569e389300246a7f7230a7b94e))
* Disable button's placement select when button isn't enabled [#504](https://github.com/YouTube-Enhancer/extension/issues/504) ([916b39c](https://github.com/YouTube-Enhancer/extension/commit/916b39c034cab3a5e4467c305346410f1b22d2d1))
* forward rewind buttons [#486](https://github.com/YouTube-Enhancer/extension/issues/486) ([1a80122](https://github.com/YouTube-Enhancer/extension/commit/1a801220fffcfab9ded603b99990e120f276cdec))
* Hide end screen cards button [#484](https://github.com/YouTube-Enhancer/extension/issues/484) ([5e047c5](https://github.com/YouTube-Enhancer/extension/commit/5e047c518b574ae8aaa40342f078d8d2d769d920))
* hide paid promotion banner [#519](https://github.com/YouTube-Enhancer/extension/issues/519) ([5356f8d](https://github.com/YouTube-Enhancer/extension/commit/5356f8deafbb977f9c24b63797d0daa4d5cd02db))
* Setting search bar ([013ce19](https://github.com/YouTube-Enhancer/extension/commit/013ce19e02f31e158c37377fc32220054f7969e2))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.26.0-Chrome.zip | a97eca36b647d176c303bd30096509052695a70152c0f56550a319762e9827a3 |
| youtube-enhancer-v1.26.0-Chromium.zip | a97eca36b647d176c303bd30096509052695a70152c0f56550a319762e9827a3 |
| youtube-enhancer-v1.26.0-Edge.zip | a97eca36b647d176c303bd30096509052695a70152c0f56550a319762e9827a3 |
| youtube-enhancer-v1.26.0-Firefox.zip | 0eee8b8088e4fdbe87b997d252851e4b6918f20180c83574f3405ce2126955fb |

# [1.25.0](https://github.com/YouTube-Enhancer/extension/compare/v1.24.2...v1.25.0) (2024-05-15)


### Bug Fixes

* false pause on channel page ([22aadaa](https://github.com/YouTube-Enhancer/extension/commit/22aadaabff895b5a6e0f77de9b291b9924b4c6e3))


### Features

* hide end screen cards [#373](https://github.com/YouTube-Enhancer/extension/issues/373) ([d414119](https://github.com/YouTube-Enhancer/extension/commit/d414119722b1ffe2b723d2e7a9fef313af87cc66))
* Hide live stream chat [#452](https://github.com/YouTube-Enhancer/extension/issues/452) ([e823cb5](https://github.com/YouTube-Enhancer/extension/commit/e823cb539bd1d3014ecbcdc50dc4fa5a602621e8))
* hide translate comment [#471](https://github.com/YouTube-Enhancer/extension/issues/471) ([7e86d00](https://github.com/YouTube-Enhancer/extension/commit/7e86d00839d7d38fe06fa1aaeca636554c3fa386))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.25.0-Chrome.zip | 28c7211cd2265b44e183f09dded9a391d14d81ecfd0b8c4949b5bf648772b990 |
| youtube-enhancer-v1.25.0-Chromium.zip | 28c7211cd2265b44e183f09dded9a391d14d81ecfd0b8c4949b5bf648772b990 |
| youtube-enhancer-v1.25.0-Edge.zip | 28c7211cd2265b44e183f09dded9a391d14d81ecfd0b8c4949b5bf648772b990 |
| youtube-enhancer-v1.25.0-Firefox.zip | 20617e0111eb1fefd15260dcd66799e731dfbd5762be880de96ede78493fb9d0 |

## [1.24.2](https://github.com/YouTube-Enhancer/extension/compare/v1.24.1...v1.24.2) (2024-04-25)


### Bug Fixes

* background script import error on firefox ([acef3d9](https://github.com/YouTube-Enhancer/extension/commit/acef3d947017238b9fe7d2cf8a0bd3715a193154))
* chrome background script error ([3c90c0b](https://github.com/YouTube-Enhancer/extension/commit/3c90c0bfcbb10d5508cb1a7c7e8a137188a58f5a))
* clipboard image copy ([3ede9eb](https://github.com/YouTube-Enhancer/extension/commit/3ede9eb06d6be65a446c23b04dd43c763ffa14cf))
* **volume boost:** Boost was enabled on per video mode when adjusting boost amount ([e4e8d38](https://github.com/YouTube-Enhancer/extension/commit/e4e8d38795732108c1f36db0826d9baca2ce50ec))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.24.2-Chrome.zip | bc08d03917d484c8560446ff4ff61ffa4d992230fe3b2aa6b4f9f7168bdcafbe |
| youtube-enhancer-v1.24.2-Chromium.zip | bc08d03917d484c8560446ff4ff61ffa4d992230fe3b2aa6b4f9f7168bdcafbe |
| youtube-enhancer-v1.24.2-Edge.zip | bc08d03917d484c8560446ff4ff61ffa4d992230fe3b2aa6b4f9f7168bdcafbe |
| youtube-enhancer-v1.24.2-Firefox.zip | aa18540e6d766ee8ec9de7085cfae0bf37d6f55bf69d0c5b5619e56b5fc660f9 |

## [1.24.1](https://github.com/YouTube-Enhancer/extension/compare/v1.24.0...v1.24.1) (2024-04-25)


### Bug Fixes

* button ordering is consistent now ([a340ee0](https://github.com/YouTube-Enhancer/extension/commit/a340ee086dabab080c063ba9b249fb6e6bc37ae0))
* enable feature menu before buttons ([267b4e8](https://github.com/YouTube-Enhancer/extension/commit/267b4e8532589dd577fd03fe8a5767306dfbe8c5))
* volumeBoost enabled twice ([00102dd](https://github.com/YouTube-Enhancer/extension/commit/00102dd009ce4bdbc75264dfca78f3c57fc05e26))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.24.1-Chrome.zip | f0448b286e19d3b29976f02e8257b513b4f6dcdf1a4138484d871caa19c7fb18 |
| youtube-enhancer-v1.24.1-Chromium.zip | f0448b286e19d3b29976f02e8257b513b4f6dcdf1a4138484d871caa19c7fb18 |
| youtube-enhancer-v1.24.1-Edge.zip | f0448b286e19d3b29976f02e8257b513b4f6dcdf1a4138484d871caa19c7fb18 |
| youtube-enhancer-v1.24.1-Firefox.zip | 10ac176c10771eddcf7279b64033cbeb84480d27071670892f438bdc6a44408a |

# [1.24.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.23.3...v1.24.0) (2024-04-16)


### Bug Fixes

* [#176](https://github.com/VampireChicken12/youtube-enhancer/issues/176) ([b2fa867](https://github.com/VampireChicken12/youtube-enhancer/commit/b2fa867a6437ef01b94e95c7bca5abcc52042b34))
* [#422](https://github.com/VampireChicken12/youtube-enhancer/issues/422) ([01e6d7c](https://github.com/VampireChicken12/youtube-enhancer/commit/01e6d7c27de380e26166796d9d59679fd802d3ee))
* applying styles only to a new tab button ([5aa54b2](https://github.com/VampireChicken12/youtube-enhancer/commit/5aa54b296eb94e59b5b840d674377a59cf07893b))
* Checkbox not re-rendering when checked changed ([89f6230](https://github.com/VampireChicken12/youtube-enhancer/commit/89f6230706e7355231c1feadd70dcf0e1604bcaa))
* gainNode being undefined ([cf1f120](https://github.com/VampireChicken12/youtube-enhancer/commit/cf1f1201444f57842c0bce7c169e0aa831c39697))
* **hide-shorts:** collapsed shorts side button wasn't hidden ([910c103](https://github.com/VampireChicken12/youtube-enhancer/commit/910c103bb2b3b44ccacf981c2fa6622a23bd6caf))
* jpeg ([3c10720](https://github.com/VampireChicken12/youtube-enhancer/commit/3c107201a34a532c5776218d9d0a7ef4b955bcb7))
* localePercentages being undefined ([739fd50](https://github.com/VampireChicken12/youtube-enhancer/commit/739fd50de6933e79d4d76cef14c53d5ef092d453))
* proper label position when select is visible ([61e186f](https://github.com/VampireChicken12/youtube-enhancer/commit/61e186fc062dcdaa727ccab9a664bd5e359bbd8a))
* select not closing when clicking inside the labels container ([a18637e](https://github.com/VampireChicken12/youtube-enhancer/commit/a18637ee8329fdad0c99ee5283d57a999de2dfc2))
* select overflow issue ([ab0ce5a](https://github.com/VampireChicken12/youtube-enhancer/commit/ab0ce5a0124d0093fab5effa0a444f97d302eb5e))
* **settings:** Resolve issue where default values weren't being set on existing configuration properties with the type of object ([f10d43d](https://github.com/VampireChicken12/youtube-enhancer/commit/f10d43dfc249614d781bfb75b8884de8014b313c))
* Volume boost was enabled when it wasn't enabled ([4b82a05](https://github.com/VampireChicken12/youtube-enhancer/commit/4b82a05c53bb93b819bd0597cd8feb1632af4446))


### Features

* open settings in a new tab button ([feaf58e](https://github.com/VampireChicken12/youtube-enhancer/commit/feaf58e773a50e9f337b3703a9a8524b05a64700))
* pauseBackgroundPlayers [#249](https://github.com/VampireChicken12/youtube-enhancer/issues/249) ([2d4a342](https://github.com/VampireChicken12/youtube-enhancer/commit/2d4a3425df68592e35e753b7d8868837b6789bd5))
* playbackSpeedButtons [#298](https://github.com/VampireChicken12/youtube-enhancer/issues/298) ([ea34f9b](https://github.com/VampireChicken12/youtube-enhancer/commit/ea34f9b4d5f021e6731517a2fba0a1ccd8ca77ef))
* skipContinueWatching [#403](https://github.com/VampireChicken12/youtube-enhancer/issues/403) ([9429774](https://github.com/VampireChicken12/youtube-enhancer/commit/942977428d38eb3a0ef1b430f213f22dcea8c314))
* YouTube DeepDark built in themes [#381](https://github.com/VampireChicken12/youtube-enhancer/issues/381) ([7dfc58c](https://github.com/VampireChicken12/youtube-enhancer/commit/7dfc58cfa7ca771eb2ed19260efd626a66245158))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.24.0-Chrome.zip | d941e8a2f2e410c06b722a1e643092d8e82be6dbfce0d3fa60c8629974b497b9 |
| youtube-enhancer-v1.24.0-Chromium.zip | d941e8a2f2e410c06b722a1e643092d8e82be6dbfce0d3fa60c8629974b497b9 |
| youtube-enhancer-v1.24.0-Edge.zip | d941e8a2f2e410c06b722a1e643092d8e82be6dbfce0d3fa60c8629974b497b9 |
| youtube-enhancer-v1.24.0-Firefox.zip | 66a45c2cafbdb19eff5a32a2bab2451f2cbc02f5f177c303888cbd80f095b57c |

## [1.23.3](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.23.2...v1.23.3) (2024-02-18)


### Bug Fixes

* **cleanup:** remove unused `YoutubeNavigateEvent` interface ([13e7660](https://github.com/VampireChicken12/youtube-enhancer/commit/13e76600f04402765418d0280be0fbb57a33113f))
* use `Promise.all` in `enableFeatures()` function ([5a27d99](https://github.com/VampireChicken12/youtube-enhancer/commit/5a27d9972ac676e1f049cd54999aabdfbd32362a))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.23.3-Chrome.zip | c02aa71b22724667d04bd692161cd7ac3995bdd38a644a8f195ff786aad781d7 |
| youtube-enhancer-v1.23.3-Chromium.zip | c02aa71b22724667d04bd692161cd7ac3995bdd38a644a8f195ff786aad781d7 |
| youtube-enhancer-v1.23.3-Edge.zip | c02aa71b22724667d04bd692161cd7ac3995bdd38a644a8f195ff786aad781d7 |
| youtube-enhancer-v1.23.3-Firefox.zip | 5e3194a969b726167f29cf8a756359aa071ff7313c138ea982d327a05d77d43c |

## [1.23.2](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.23.1...v1.23.2) (2024-02-15)


### Bug Fixes

* video history resuming multiple times ([935d44c](https://github.com/VampireChicken12/youtube-enhancer/commit/935d44cfdf83ac41507f4451073d2541025d5fd8))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.23.2-Chrome.zip | 26c13e2a62fc076c194ade4c805a1193abc2cb94459b9225de93ff8df7bf490c |
| youtube-enhancer-v1.23.2-Chromium.zip | 26c13e2a62fc076c194ade4c805a1193abc2cb94459b9225de93ff8df7bf490c |
| youtube-enhancer-v1.23.2-Edge.zip | 26c13e2a62fc076c194ade4c805a1193abc2cb94459b9225de93ff8df7bf490c |
| youtube-enhancer-v1.23.2-Firefox.zip | fe49e5f339a8a13c7930d78f1d400ef4dcde4ea9f41e7dcd13309afa922bd8a8 |

## [1.23.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.23.0...v1.23.1) (2024-02-14)


### Bug Fixes

* some features not being enabled when they should be ([4cf3194](https://github.com/VampireChicken12/youtube-enhancer/commit/4cf31945482ae1a950d9d3f76bea72de59e1511f))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.23.1-Chrome.zip | eb26f7c5756529110dc6f3102bc39a00ec90bc179201c5de53790aa902e5ea6f |
| youtube-enhancer-v1.23.1-Chromium.zip | eb26f7c5756529110dc6f3102bc39a00ec90bc179201c5de53790aa902e5ea6f |
| youtube-enhancer-v1.23.1-Edge.zip | eb26f7c5756529110dc6f3102bc39a00ec90bc179201c5de53790aa902e5ea6f |
| youtube-enhancer-v1.23.1-Firefox.zip | 43b74750ac8d5f571116e18794803a10f0f06e6916e713e2761d3bfc19c19e33 |

# [1.23.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.22.0...v1.23.0) (2024-02-14)


### Features

* [#340](https://github.com/VampireChicken12/youtube-enhancer/issues/340) ([525d915](https://github.com/VampireChicken12/youtube-enhancer/commit/525d91533eb2337e442e11c288eb29eebcc1f3d2))
* hide shorts ([84f457f](https://github.com/VampireChicken12/youtube-enhancer/commit/84f457f0675988fb730bbfbf0723c0e15d4081b7))
* removeRedirect ([a77e840](https://github.com/VampireChicken12/youtube-enhancer/commit/a77e8403f9e81fd25f829eff2245f10113c0018b))
* shareShortener ([bb3e77d](https://github.com/VampireChicken12/youtube-enhancer/commit/bb3e77de3674f0886b317357d7dfa1d86f9ffa0a))
* shorts auto scroll ([aafc3c8](https://github.com/VampireChicken12/youtube-enhancer/commit/aafc3c8a7b2268184f7a6a3882dca49074e328a4))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.23.0-Chrome.zip | ec3af901a724026f162c33800ce1f042b1214ed091cdc2de00cfe87488e52bf0 |
| youtube-enhancer-v1.23.0-Chromium.zip | ec3af901a724026f162c33800ce1f042b1214ed091cdc2de00cfe87488e52bf0 |
| youtube-enhancer-v1.23.0-Edge.zip | ec3af901a724026f162c33800ce1f042b1214ed091cdc2de00cfe87488e52bf0 |
| youtube-enhancer-v1.23.0-Firefox.zip | bbd0a7a2ceacfd150aaad8d89552883c52e2ed208712418aa36be4aff4d381c2 |

# [1.22.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.21.2...v1.22.0) (2024-02-02)


### Bug Fixes

* close button resuming video, modify styles ([53a30b8](https://github.com/VampireChicken12/youtube-enhancer/commit/53a30b82e15d119fcd4043a807a9ed1206bf505c))
* settings saving repeatedly ([7f670d9](https://github.com/VampireChicken12/youtube-enhancer/commit/7f670d928f938ef562949e8286e5580622463a4f))
* youtube settings closing when clicking the quality, speed item ([f45c0d9](https://github.com/VampireChicken12/youtube-enhancer/commit/f45c0d972d2baca89a641c91e4c7055a9047a4f0))


### Features

* video history resume type (automatic, prompt) ([16da25c](https://github.com/VampireChicken12/youtube-enhancer/commit/16da25c7f54f78ac5b80995265bee8f11ace0ad2))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.22.0-Chrome.zip | 40693d8bbd9c8315a99902658a3b7ab278824fd1b999709903bbd84641e1cb11 |
| youtube-enhancer-v1.22.0-Chromium.zip | 40693d8bbd9c8315a99902658a3b7ab278824fd1b999709903bbd84641e1cb11 |
| youtube-enhancer-v1.22.0-Edge.zip | 40693d8bbd9c8315a99902658a3b7ab278824fd1b999709903bbd84641e1cb11 |
| youtube-enhancer-v1.22.0-Firefox.zip | ae7177babcc1361891571e3ed8b3e0c3d70bb8e96fa3eab4c2a2f212ac7691ca |

## [1.21.2](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.21.1...v1.21.2) (2024-01-27)


### Bug Fixes

* changing open type not working properly ([c5fa4c4](https://github.com/VampireChicken12/youtube-enhancer/commit/c5fa4c4a57b930c8993cfeee932306ae625cf25f))
* hover feature menu hiding when it shouldn't ([078088f](https://github.com/VampireChicken12/youtube-enhancer/commit/078088fe17b04755401bba6721c6c2379e893c0b))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.21.2-Chrome.zip | 6ba939d46f7ebf9dbe0fde85897661e2a477341375d0a14043a6a1cfa784fbd2 |
| youtube-enhancer-v1.21.2-Chromium.zip | 6ba939d46f7ebf9dbe0fde85897661e2a477341375d0a14043a6a1cfa784fbd2 |
| youtube-enhancer-v1.21.2-Edge.zip | 6ba939d46f7ebf9dbe0fde85897661e2a477341375d0a14043a6a1cfa784fbd2 |
| youtube-enhancer-v1.21.2-Firefox.zip | 1819d0badbdc1e22185297299cc14f68a5c559818b0226209b9fef199c40206e |

## [1.21.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.21.0...v1.21.1) (2024-01-27)


### Bug Fixes

* left controls being squished, right controls overflowing ([d191fb9](https://github.com/VampireChicken12/youtube-enhancer/commit/d191fb957c8b08ebb8bb8c5330f7caea48bed0e1))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.21.1-Chrome.zip | 0ea77a5439e878c0588ccdda272eb3cae289d8e322cb8b3c79b193eb25d662e2 |
| youtube-enhancer-v1.21.1-Chromium.zip | 0ea77a5439e878c0588ccdda272eb3cae289d8e322cb8b3c79b193eb25d662e2 |
| youtube-enhancer-v1.21.1-Edge.zip | 0ea77a5439e878c0588ccdda272eb3cae289d8e322cb8b3c79b193eb25d662e2 |
| youtube-enhancer-v1.21.1-Firefox.zip | 7c2f550e70ca8a57556ff886c8f63ed3d0840d3b37cacbf255e1f849c7b607e2 |

# [1.21.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.20.1...v1.21.0) (2024-01-27)


### Bug Fixes

* menu item labels not updated when language changed ([807e6c3](https://github.com/VampireChicken12/youtube-enhancer/commit/807e6c3154244d62487dc0cc8470e13319d7ee76))
* per video volume boost was disabled when adjusting boost ([daef94c](https://github.com/VampireChicken12/youtube-enhancer/commit/daef94c528eddd59685f79dd9b2a68bdde259d44))


### Features

* button placement ([d11de5d](https://github.com/VampireChicken12/youtube-enhancer/commit/d11de5d251091abc5acc3704438cbee2a314f89a)), closes [#247](https://github.com/VampireChicken12/youtube-enhancer/issues/247)





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.21.0-Chrome.zip | f677263384b756d02bf4e5bf4bf3e21ac757efb8e826a51af5e9bde7fe895de3 |
| youtube-enhancer-v1.21.0-Chromium.zip | f677263384b756d02bf4e5bf4bf3e21ac757efb8e826a51af5e9bde7fe895de3 |
| youtube-enhancer-v1.21.0-Edge.zip | f677263384b756d02bf4e5bf4bf3e21ac757efb8e826a51af5e9bde7fe895de3 |
| youtube-enhancer-v1.21.0-Firefox.zip | 3971c940b6b6871489a97befd1132e2cdcef4ec32fb79b460c6c9509cc0926b8 |

## [1.20.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.20.0...v1.20.1) (2024-01-05)


### Bug Fixes

* **custom css:** page CSS didn't update when editor css changed ([443edd8](https://github.com/VampireChicken12/youtube-enhancer/commit/443edd8135e3536e096a47aaaf6c4014c1af1336))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.20.1-Chrome.zip | 684aab8c06264ad3fbfd6b1d4054f81ca0094b2f5078444fa376d3de18e159d8 |
| youtube-enhancer-v1.20.1-Chromium.zip | 684aab8c06264ad3fbfd6b1d4054f81ca0094b2f5078444fa376d3de18e159d8 |
| youtube-enhancer-v1.20.1-Edge.zip | 684aab8c06264ad3fbfd6b1d4054f81ca0094b2f5078444fa376d3de18e159d8 |
| youtube-enhancer-v1.20.1-Firefox.zip | 3f816ff78ce86bdb2db873775d9fbb9140d11964c15bf51ce08dfaa350f0ec61 |

## [1.20.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.20.0...v1.20.1) (2024-01-05)





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.20.1-Chrome.zip | 2cee66543dcc1f03df694d3b0eecfae498cb1936712b1de57e5929b8a9bb4238 |
| youtube-enhancer-v1.20.1-Chromium.zip | 2cee66543dcc1f03df694d3b0eecfae498cb1936712b1de57e5929b8a9bb4238 |
| youtube-enhancer-v1.20.1-Edge.zip | 2cee66543dcc1f03df694d3b0eecfae498cb1936712b1de57e5929b8a9bb4238 |
| youtube-enhancer-v1.20.1-Firefox.zip | 87b5cd3048bc9519c32ba58b747b61e5335f2a01597aac04f4e299c4a8e4fd54 |

# [1.20.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.19.4...v1.20.0) (2024-01-05)


### Bug Fixes

* **open settings on hoover:** fix settings hiding when it shouldn't ([1129f8e](https://github.com/VampireChicken12/youtube-enhancer/commit/1129f8ec208d8e877182be9547aa25cb02e76a06))
* open yt settings on hover not staying open ([50957a0](https://github.com/VampireChicken12/youtube-enhancer/commit/50957a04d1a22f54f9a8ed291ef1b19ae1819e2c))


### Features

* custom css ([268a75f](https://github.com/VampireChicken12/youtube-enhancer/commit/268a75f1540418644831f9928d3aa6a53f3e73f3)), closes [#227](https://github.com/VampireChicken12/youtube-enhancer/issues/227)





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.20.0-Chrome.zip | a298dbd191879f07a69cf16a099899e0c18448974154fed7bd0835bb7455e279 |
| youtube-enhancer-v1.20.0-Chromium.zip | a298dbd191879f07a69cf16a099899e0c18448974154fed7bd0835bb7455e279 |
| youtube-enhancer-v1.20.0-Edge.zip | a298dbd191879f07a69cf16a099899e0c18448974154fed7bd0835bb7455e279 |
| youtube-enhancer-v1.20.0-Firefox.zip | ed644ae2fedda8976dfaad38a4aa15a24460ae5f067f444fef308c54e3eb3c4f |

## [1.19.4](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.19.3...v1.19.4) (2023-12-31)





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.19.4-Chrome.zip | 578e439ab1365139c9213f55305a5b27229aecea94d555f17a7f8f8ee9ec8f36 |
| youtube-enhancer-v1.19.4-Chromium.zip | 578e439ab1365139c9213f55305a5b27229aecea94d555f17a7f8f8ee9ec8f36 |
| youtube-enhancer-v1.19.4-Edge.zip | 578e439ab1365139c9213f55305a5b27229aecea94d555f17a7f8f8ee9ec8f36 |
| youtube-enhancer-v1.19.4-Firefox.zip | 3fca28d36c69aef0a256b26d3d294580ad664f63cda646387abe3b2a623198f7 |

## [1.19.3](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.19.2...v1.19.3) (2023-12-31)





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.19.3-Chrome.zip | cf08fee0fee4a10a27431b1d91fdde4e0ec49444c34798dfe1b6d79a347457ac |
| youtube-enhancer-v1.19.3-Chromium.zip | cf08fee0fee4a10a27431b1d91fdde4e0ec49444c34798dfe1b6d79a347457ac |
| youtube-enhancer-v1.19.3-Edge.zip | cf08fee0fee4a10a27431b1d91fdde4e0ec49444c34798dfe1b6d79a347457ac |
| youtube-enhancer-v1.19.3-Firefox.zip | 977e1d0aafa5e9da2c3783a727872524ffd087cece502218e4aa766ce56d17c2 |

## [1.19.2](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.19.1...v1.19.2) (2023-12-31)


### Bug Fixes

* **feature menu:** being hidden when player is maximized ([7365b64](https://github.com/VampireChicken12/youtube-enhancer/commit/7365b6463dacc18c2170eac9d90d8ea534ceba12))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.19.2-Chrome.zip | 0c4af2f535521c24a5199389bf3fb20aa73466b0ed9bf407abe483c294cc2cfe |
| youtube-enhancer-v1.19.2-Chromium.zip | 0c4af2f535521c24a5199389bf3fb20aa73466b0ed9bf407abe483c294cc2cfe |
| youtube-enhancer-v1.19.2-Edge.zip | 0c4af2f535521c24a5199389bf3fb20aa73466b0ed9bf407abe483c294cc2cfe |
| youtube-enhancer-v1.19.2-Firefox.zip | 270b259ec2d4c50d975a46f20fe2f8c4733ee0d7a519bdf9eb17517a22f2748f |

## [1.19.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.19.0...v1.19.1) (2023-12-30)


### Bug Fixes

* float not working ([ee68665](https://github.com/VampireChicken12/youtube-enhancer/commit/ee686651275a88cb53314be51dbd81b114d7b697))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.19.1-Chrome.zip | 26afa0b596e1002122c237e4b7f2a40c79a79afab80b85db90aa0b762852deda |
| youtube-enhancer-v1.19.1-Chromium.zip | 26afa0b596e1002122c237e4b7f2a40c79a79afab80b85db90aa0b762852deda |
| youtube-enhancer-v1.19.1-Edge.zip | 26afa0b596e1002122c237e4b7f2a40c79a79afab80b85db90aa0b762852deda |
| youtube-enhancer-v1.19.1-Firefox.zip | 7d28ffd3e4c0f1d25e91e9307ee06fa76fd33c1ee73b7569dea4dfe3dbc89a6a |

# [1.19.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.18.0...v1.19.0) (2023-12-30)


### Features

* Open YouTube settings on hover ([cff4db4](https://github.com/VampireChicken12/youtube-enhancer/commit/cff4db481b68b7528195ad5d2f0b51b1d7a4d1d3))
* Scroll Wheel Speed Control ([327eb36](https://github.com/VampireChicken12/youtube-enhancer/commit/327eb36e4d35f7954f18738ba50ff4bd319c2da9)), closes [#177](https://github.com/VampireChicken12/youtube-enhancer/issues/177)





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.19.0-Chrome.zip | dbfbac7e9632061d33f393fb66f94847fb29d0d7026315948421ea762db2641d |
| youtube-enhancer-v1.19.0-Chromium.zip | dbfbac7e9632061d33f393fb66f94847fb29d0d7026315948421ea762db2641d |
| youtube-enhancer-v1.19.0-Edge.zip | dbfbac7e9632061d33f393fb66f94847fb29d0d7026315948421ea762db2641d |
| youtube-enhancer-v1.19.0-Firefox.zip | 3059346f451ccfaf8d9b8562a039322bc6520a7187db2598b51114e4b35fbb9d |

# [1.18.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.17.3...v1.18.0) (2023-12-20)


### Features

* **volume boost:** add mode selection ([ddadc6f](https://github.com/VampireChicken12/youtube-enhancer/commit/ddadc6f91ce609c756b82d7383dd0d4137a3042d))





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.18.0-Chrome.zip | b1bb2c92956239cc577548dd1cc2904c91b590953c137f227459282ee1927fbe |
| youtube-enhancer-v1.18.0-Chromium.zip | b1bb2c92956239cc577548dd1cc2904c91b590953c137f227459282ee1927fbe |
| youtube-enhancer-v1.18.0-Edge.zip | b1bb2c92956239cc577548dd1cc2904c91b590953c137f227459282ee1927fbe |
| youtube-enhancer-v1.18.0-Firefox.zip | 273f6071c3a9b06cea58ff53176795a21a10cf2e84352d4215eb2b9b8a87a64d |

## [1.17.3](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.17.2...v1.17.3) (2023-12-18)





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.17.3-Chrome.zip | 3028c343d0d90dbfcfe529a65e43509d4f48b6e9da8e384a16c3c91a36fcf6b9 |
| youtube-enhancer-v1.17.3-Chromium.zip | 3028c343d0d90dbfcfe529a65e43509d4f48b6e9da8e384a16c3c91a36fcf6b9 |
| youtube-enhancer-v1.17.3-Edge.zip | 3028c343d0d90dbfcfe529a65e43509d4f48b6e9da8e384a16c3c91a36fcf6b9 |
| youtube-enhancer-v1.17.3-Firefox.zip | 2f199825a588002d62004cff06faa540a837499849aed5f463c5b21949b3d06e |

## [1.17.3](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.17.2...v1.17.3) (2023-12-18)





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.17.3-Chrome.zip | a99d6903f2d4c3cbc3a5f9b166bd0669fa759de4a273443c7ce8898181aa5ed0 |
| youtube-enhancer-v1.17.3-Chromium.zip | a99d6903f2d4c3cbc3a5f9b166bd0669fa759de4a273443c7ce8898181aa5ed0 |
| youtube-enhancer-v1.17.3-Edge.zip | a99d6903f2d4c3cbc3a5f9b166bd0669fa759de4a273443c7ce8898181aa5ed0 |
| youtube-enhancer-v1.17.3-Firefox.zip | 9ec9d0705744f5fe9696a2be3fe37fbad0385a4a3f733724d60461b1e0c309f9 |

## [1.17.2](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.17.1...v1.17.2) (2023-12-18)


### Bug Fixes

* **open transcript button:** fix open transcript button not appearing ([3b4392c](https://github.com/VampireChicken12/youtube-enhancer/commit/3b4392c3261cc8ff6807624303f2776cf35e2823)), closes [#164](https://github.com/VampireChicken12/youtube-enhancer/issues/164)





## Release Artifacts
| File Name | SHA-256 Hash |
| :--- | :---: |
| youtube-enhancer-v1.17.2-Chrome.zip | 58082e354dc145f0d93866b7855684affbfc94d240bacc916d99398e125c288c |
| youtube-enhancer-v1.17.2-Chromium.zip | 58082e354dc145f0d93866b7855684affbfc94d240bacc916d99398e125c288c |
| youtube-enhancer-v1.17.2-Edge.zip | 58082e354dc145f0d93866b7855684affbfc94d240bacc916d99398e125c288c |
| youtube-enhancer-v1.17.2-Firefox.zip | 4bd7098d1f06de580462b381b66df1b46d0d99f943ae3cc72172af87f81953c0 |

## [1.17.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.17.0...v1.17.1) (2023-12-15)

### Bug Fixes

- **scroll wheel volume control:** the youtube settings menu can now be scrolled in ([6607ef3](https://github.com/VampireChicken12/youtube-enhancer/commit/6607ef398aa975987927a7795f185ed88f6e3e9d)), closes [#178](https://github.com/VampireChicken12/youtube-enhancer/issues/178)

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.17.1-Chrome.zip   | 21ab80071e7c87c999b1ba51d7c10b37ec7099f1c60b92bba4031c253ddf5f9a |
| youtube-enhancer-v1.17.1-Chromium.zip | 21ab80071e7c87c999b1ba51d7c10b37ec7099f1c60b92bba4031c253ddf5f9a |
| youtube-enhancer-v1.17.1-Edge.zip     | 21ab80071e7c87c999b1ba51d7c10b37ec7099f1c60b92bba4031c253ddf5f9a |
| youtube-enhancer-v1.17.1-Firefox.zip  | 542a774e109469a80edb7976e98d7f0f3d923e8a96132ce978cbc5db16cd6b84 |

# [1.17.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.16.3...v1.17.0) (2023-12-15)

### Bug Fixes

- **feature menu:** ads button now dimmed when feature menu is open ([2dea512](https://github.com/VampireChicken12/youtube-enhancer/commit/2dea512eaca67c9070f5bdae737878cb7d98e720)), closes [#162](https://github.com/VampireChicken12/youtube-enhancer/issues/162)

### Features

- add open transcript button to feature menu ([36d91d7](https://github.com/VampireChicken12/youtube-enhancer/commit/36d91d7f4be417db138cddb62ccdfbaf49b7c9a9)), closes [#164](https://github.com/VampireChicken12/youtube-enhancer/issues/164)

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.17.0-Chrome.zip   | 53f2675ff8b2c8d5324b76314d4c209757874460448b4c847d4329a99adc9c13 |
| youtube-enhancer-v1.17.0-Chromium.zip | 53f2675ff8b2c8d5324b76314d4c209757874460448b4c847d4329a99adc9c13 |
| youtube-enhancer-v1.17.0-Edge.zip     | 53f2675ff8b2c8d5324b76314d4c209757874460448b4c847d4329a99adc9c13 |
| youtube-enhancer-v1.17.0-Firefox.zip  | cd48448b32f9be65e194f7843872ced9b92eeae4992ca446ef38d9d03c941960 |

## [1.16.3](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.16.2...v1.16.3) (2023-12-06)

### Bug Fixes

- **scroll in video bug:** Allow scroll to be used ([0d8a9c0](https://github.com/VampireChicken12/youtube-enhancer/commit/0d8a9c0766649410106726a028756f5652aa1c21))
- **scroll in video bug:** make it work ([6b2af8d](https://github.com/VampireChicken12/youtube-enhancer/commit/6b2af8d74432e7fb93587f662e59baaee41dab35))
- **scroll in video bug:** make it work ([d417fe7](https://github.com/VampireChicken12/youtube-enhancer/commit/d417fe7771173b7380ab59c49050a7dc5be583f2))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.16.3-Chrome.zip   | d3d5bcb979ab923bbc45d775f5203a93b7d551ca29e8fc14cd04cdfe1336d7ee |
| youtube-enhancer-v1.16.3-Chromium.zip | d3d5bcb979ab923bbc45d775f5203a93b7d551ca29e8fc14cd04cdfe1336d7ee |
| youtube-enhancer-v1.16.3-Edge.zip     | d3d5bcb979ab923bbc45d775f5203a93b7d551ca29e8fc14cd04cdfe1336d7ee |
| youtube-enhancer-v1.16.3-Firefox.zip  | 9f17be568828703cebca1c2f76a8eb7382e9a2589b0bdbd9ffb34bece13af92a |

## [1.16.2](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.16.1...v1.16.2) (2023-12-06)

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.16.2-Chrome.zip   | 7ca0f3e0bc0eaf126a3a48ce19ac1b81650497b8ab1bae6ea7ec66f8a4d077ec |
| youtube-enhancer-v1.16.2-Chromium.zip | 7ca0f3e0bc0eaf126a3a48ce19ac1b81650497b8ab1bae6ea7ec66f8a4d077ec |
| youtube-enhancer-v1.16.2-Edge.zip     | 7ca0f3e0bc0eaf126a3a48ce19ac1b81650497b8ab1bae6ea7ec66f8a4d077ec |
| youtube-enhancer-v1.16.2-Firefox.zip  | 07daed3b52043d7c829c3afaf2c82b78316ca00831e9dd21ae9277fcb9cb028c |

## [1.16.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.16.0...v1.16.1) (2023-12-06)

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.16.1-Chrome.zip   | 1a20a46dfc01500f2d29b8161196305bff30261888728bd90a68454b33e3cd6f |
| youtube-enhancer-v1.16.1-Chromium.zip | 1a20a46dfc01500f2d29b8161196305bff30261888728bd90a68454b33e3cd6f |
| youtube-enhancer-v1.16.1-Edge.zip     | 1a20a46dfc01500f2d29b8161196305bff30261888728bd90a68454b33e3cd6f |
| youtube-enhancer-v1.16.1-Firefox.zip  | 99e7c71d78ff61155a787e7e55c4f38e5f5f7c5d66faf923538d7c65cd333e33 |

# [1.16.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.15.1...v1.16.0) (2023-12-05)

### Bug Fixes

- **event manager:** fix multiple events per target not being supported ([999f865](https://github.com/VampireChicken12/youtube-enhancer/commit/999f86536eddc90e2852656bd541529e9c6d6186))
- **import settings:** fix defaults not being saved ([e4ae516](https://github.com/VampireChicken12/youtube-enhancer/commit/e4ae516e816d93b4e009bf0631c08a5846d57356))

### Features

- **feature menu:** Add behaviour setting with click and hover option ([c595f99](https://github.com/VampireChicken12/youtube-enhancer/commit/c595f99a7f8faab7424f7bae2ceb65de35d23855))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.16.0-Chrome.zip   | daab1b724bc43b29bb17f298e38f01c8ca7f4c2cd76db31587b1fdffaf609532 |
| youtube-enhancer-v1.16.0-Chromium.zip | daab1b724bc43b29bb17f298e38f01c8ca7f4c2cd76db31587b1fdffaf609532 |
| youtube-enhancer-v1.16.0-Edge.zip     | daab1b724bc43b29bb17f298e38f01c8ca7f4c2cd76db31587b1fdffaf609532 |
| youtube-enhancer-v1.16.0-Firefox.zip  | 3664a8fc1bf3516912b7ea6343c508d886ebe06d8339ff2bf50a394866945018 |

## [1.15.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.15.0...v1.15.1) (2023-12-01)

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.15.1-Chrome.zip   | 4dea658ce7f79b3bbfdf7742f7fb62756ede94e0c0f18b33da09d0fe0efd4a14 |
| youtube-enhancer-v1.15.1-Chromium.zip | 4dea658ce7f79b3bbfdf7742f7fb62756ede94e0c0f18b33da09d0fe0efd4a14 |
| youtube-enhancer-v1.15.1-Edge.zip     | 4dea658ce7f79b3bbfdf7742f7fb62756ede94e0c0f18b33da09d0fe0efd4a14 |
| youtube-enhancer-v1.15.1-Firefox.zip  | 37a39fe038b7f368a0ae19fbee25aa5ae98ec38c75477fd9182244acab0e5e13 |

# [1.15.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.14.4...v1.15.0) (2023-12-01)

### Bug Fixes

- **notifications:** used old language when switching language ([4954223](https://github.com/VampireChicken12/youtube-enhancer/commit/49542238798b53127649731f882e1df9cd05c2d5))
- **popup:** width was made too wide by long text ([2a88352](https://github.com/VampireChicken12/youtube-enhancer/commit/2a883524f485e7a788317d45e12dbf19b87569c7))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.15.0-Chrome.zip   | 98794847ecec435fb991bf889454eeaec872c896932ff12e5aceb4a131dafb81 |
| youtube-enhancer-v1.15.0-Chromium.zip | 98794847ecec435fb991bf889454eeaec872c896932ff12e5aceb4a131dafb81 |
| youtube-enhancer-v1.15.0-Edge.zip     | 98794847ecec435fb991bf889454eeaec872c896932ff12e5aceb4a131dafb81 |
| youtube-enhancer-v1.15.0-Firefox.zip  | 7aa484939d665d8aba089242fef2a4358600a679e68d1f79fad1fd93ba7c79c3 |

## [1.14.4](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.14.3...v1.14.4) (2023-11-30)

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.14.4-Chrome.zip   | 025e4cde5380e49bcf0a187eb90c46698ab4c294f59ee6146d63379dd8a30bd6 |
| youtube-enhancer-v1.14.4-Chromium.zip | 025e4cde5380e49bcf0a187eb90c46698ab4c294f59ee6146d63379dd8a30bd6 |
| youtube-enhancer-v1.14.4-Edge.zip     | 025e4cde5380e49bcf0a187eb90c46698ab4c294f59ee6146d63379dd8a30bd6 |
| youtube-enhancer-v1.14.4-Firefox.zip  | 0f26d826fb411a7b94eb3cb0102789587c5713c158214a46a81f2859a6cf839c |

## [1.14.3](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.14.2...v1.14.3) (2023-11-30)

### Bug Fixes

- importing old settings error ([55b20e7](https://github.com/VampireChicken12/youtube-enhancer/commit/55b20e7606745a08a1274752f14501e922a2cb5c))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.14.3-Chrome.zip   | 64ba968f7a063a2c296f5ddddeb33c1fe0af189b5024de04dd08676c05c9a4f2 |
| youtube-enhancer-v1.14.3-Chromium.zip | 64ba968f7a063a2c296f5ddddeb33c1fe0af189b5024de04dd08676c05c9a4f2 |
| youtube-enhancer-v1.14.3-Edge.zip     | 64ba968f7a063a2c296f5ddddeb33c1fe0af189b5024de04dd08676c05c9a4f2 |
| youtube-enhancer-v1.14.3-Firefox.zip  | 6bde2d33463a227775c9ac8ef2c1a6218f98661bb523fda32eaa96d820abc845 |

## [1.14.2](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.14.1...v1.14.2) (2023-11-29)

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.14.2-Chrome.zip   | e357d83d5560d838434c0ae1884b3cd66c6a66e41cace6a254ea8b8bfd5d0575 |
| youtube-enhancer-v1.14.2-Chromium.zip | e357d83d5560d838434c0ae1884b3cd66c6a66e41cace6a254ea8b8bfd5d0575 |
| youtube-enhancer-v1.14.2-Edge.zip     | e357d83d5560d838434c0ae1884b3cd66c6a66e41cace6a254ea8b8bfd5d0575 |
| youtube-enhancer-v1.14.2-Firefox.zip  | 36bcafe9cdb8f8f884ba891dd1d0863e50e11a564c3c3b48be2cfc60cf172226 |

## [1.14.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.14.0...v1.14.1) (2023-11-29)

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.14.1-Chrome.zip   | c28715edb67de453bfe9b7b11300421a336bea8d35f148c6f23415088ba70f1a |
| youtube-enhancer-v1.14.1-Chromium.zip | c28715edb67de453bfe9b7b11300421a336bea8d35f148c6f23415088ba70f1a |
| youtube-enhancer-v1.14.1-Edge.zip     | c28715edb67de453bfe9b7b11300421a336bea8d35f148c6f23415088ba70f1a |
| youtube-enhancer-v1.14.1-Firefox.zip  | 3f17c3a79fe8edd48ffbcc76c9b1615d795c43a67bd885ef8f7617617756002f |

# [1.14.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.13.1...v1.14.0) (2023-11-29)

### Features

- hold right click scroll wheel volume control ([3587c4a](https://github.com/VampireChicken12/youtube-enhancer/commit/3587c4a103903533e9b790d74e80d56b5179fe9b))
- hover feature menu ([1006e40](https://github.com/VampireChicken12/youtube-enhancer/commit/1006e40ada448e06bfa6beb9cdbf88195bac4566))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.14.0-Chrome.zip   | 46dcb9ff70f513b0270e3dcdfa3ad3612fde7b1f57834a23d2e50ce47d47ec4c |
| youtube-enhancer-v1.14.0-Chromium.zip | 46dcb9ff70f513b0270e3dcdfa3ad3612fde7b1f57834a23d2e50ce47d47ec4c |
| youtube-enhancer-v1.14.0-Edge.zip     | 46dcb9ff70f513b0270e3dcdfa3ad3612fde7b1f57834a23d2e50ce47d47ec4c |
| youtube-enhancer-v1.14.0-Firefox.zip  | 7b22ad88a317c695d30a6819408c60b5e55292a515c0ef98041ed9e48328ae34 |

## [1.13.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.13.0...v1.13.1) (2023-11-27)

### Bug Fixes

- Settings page show on update when minor/major bump ([9354bd3](https://github.com/VampireChicken12/youtube-enhancer/commit/9354bd360c0e64087f97d40612dcd039e5b57f43))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.13.1-Chrome.zip   | bcf4b42ddab66dba1e9fb4f2a1d39094b9681899a49d048cd521cfe4b41e8a99 |
| youtube-enhancer-v1.13.1-Chromium.zip | 89889f865b700e91d7c1f541a9a9571a4b5b6f55eab5cf5c336a86e42fe31303 |
| youtube-enhancer-v1.13.1-Edge.zip     | 89889f865b700e91d7c1f541a9a9571a4b5b6f55eab5cf5c336a86e42fe31303 |
| youtube-enhancer-v1.13.1-Firefox.zip  | 13bf6b80db517f3e81494382c5dea6e016bb017617d378efb8a9a2f593f89815 |

# [1.13.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.12.1...v1.13.0) (2023-11-27)

### Bug Fixes

- **automatic theater mode:** toggling automatic theater mode would pause/play ([9df7c7f](https://github.com/VampireChicken12/youtube-enhancer/commit/9df7c7fa09ad0bd582730830c4f72d3bb2a32620))
- **video history:** remaining time being overwritten ([416b5f1](https://github.com/VampireChicken12/youtube-enhancer/commit/416b5f19a174ee18f5f70798971bde34d6cc7f04)), closes [#116](https://github.com/VampireChicken12/youtube-enhancer/issues/116)

### Features

- **volume boost:** can now be toggled in the feature menu ([a5875f5](https://github.com/VampireChicken12/youtube-enhancer/commit/a5875f529e566e9eb242d6d8aa7b30eef81188cc))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.13.0-Chrome.zip   | 910741411fa98306338cee6a6642fc9e7ad5ea8d8224a1fdc29c25eecd39a609 |
| youtube-enhancer-v1.13.0-Chromium.zip | 910741411fa98306338cee6a6642fc9e7ad5ea8d8224a1fdc29c25eecd39a609 |
| youtube-enhancer-v1.13.0-Edge.zip     | e583c77d03e3d70276cefb4b906a8b32abfb36e09a960e793f5960a3fac9aea2 |
| youtube-enhancer-v1.13.0-Firefox.zip  | 578f07ca520881073c1535d4a72680121a9444d0a8b268ec4488762461247818 |

## [1.12.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.12.0...v1.12.1) (2023-11-26)

### Bug Fixes

- **remember volumes:** being exported as [object Object] ([418d3f9](https://github.com/VampireChicken12/youtube-enhancer/commit/418d3f9a245f10f8502f069ba6c250fac6d56798)), closes [#117](https://github.com/VampireChicken12/youtube-enhancer/issues/117)
- same notification stacking up repeatedly ([c0b3168](https://github.com/VampireChicken12/youtube-enhancer/commit/c0b31685eb4df5da5022fe9481956c884615e24b))
- **settings:** settings were saved infinitely ([38a8565](https://github.com/VampireChicken12/youtube-enhancer/commit/38a856556d9efcd3530ed197b86a333dccc36114))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.12.1-Chrome.zip   | d83baf779d53311f4c0793e88b1326f3e0cb5291a3cc68ea115c41ce73684045 |
| youtube-enhancer-v1.12.1-Chromium.zip | 3787550d047e2e3e2722840d376c1c6b5136f907a79c7e373e053a7558b75a6a |
| youtube-enhancer-v1.12.1-Edge.zip     | 3787550d047e2e3e2722840d376c1c6b5136f907a79c7e373e053a7558b75a6a |
| youtube-enhancer-v1.12.1-Firefox.zip  | c6717cfcfe435e309f0d6c186c5b2c777023f25d484927b3a7d11f3fd6f0d053 |

# [1.12.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.11.8...v1.12.0) (2023-11-20)

### Bug Fixes

- restore player speed relying on English ([12a80ea](https://github.com/VampireChicken12/youtube-enhancer/commit/12a80ea4a3c235ef160966cafe506b2b5c792711)), closes [#101](https://github.com/VampireChicken12/youtube-enhancer/issues/101)
- screenshot tooltip wasn't appearing ([175ddf0](https://github.com/VampireChicken12/youtube-enhancer/commit/175ddf0661cfafbd46bf6b028711e9793f5378ed))

### Features

- automatic theater mode ([79d425e](https://github.com/VampireChicken12/youtube-enhancer/commit/79d425ebe8064a2fd1a11e02b5214ccdc51ff4ea)), closes [#100](https://github.com/VampireChicken12/youtube-enhancer/issues/100)
- **scroll wheel volume control:** modifier key enables volume adjustment with scroll ([4a11654](https://github.com/VampireChicken12/youtube-enhancer/commit/4a11654bd8b2e89fa886750774b34b5a506eb517)), closes [#104](https://github.com/VampireChicken12/youtube-enhancer/issues/104) [#110](https://github.com/VampireChicken12/youtube-enhancer/issues/110)

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.12.0-Chrome.zip   | 66f45b48286ee2a426521c2151a10a565a68350aba0a4da380fcb7493023fb43 |
| youtube-enhancer-v1.12.0-Chromium.zip | c9b34df55ab99cbc30b5350e77e4e30b7fae4be9b9bcf54f38cd980d24ba7d97 |
| youtube-enhancer-v1.12.0-Edge.zip     | c9b34df55ab99cbc30b5350e77e4e30b7fae4be9b9bcf54f38cd980d24ba7d97 |
| youtube-enhancer-v1.12.0-Firefox.zip  | f97916aef239961142585030cfd23e540dbcf5b91c104e574c57afee6d7196ab |

## [1.11.8](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.11.7...v1.11.8) (2023-11-16)

### Bug Fixes

- Fix on screen display color visibility in settings ([95ad5e9](https://github.com/VampireChicken12/youtube-enhancer/commit/95ad5e9d4ced61c2b8301ba10f14c2d5401cc2d0))
- Fix selected option text being white on light mode ([2781492](https://github.com/VampireChicken12/youtube-enhancer/commit/278149232e9fc34ef46bc9e9f56aa11fb24e9214))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.11.8-Chrome.zip   | 87600763560a4935b8369974d9757c3350f572019ada31d8ec5a79fcdfdcf7a6 |
| youtube-enhancer-v1.11.8-Chromium.zip | 87600763560a4935b8369974d9757c3350f572019ada31d8ec5a79fcdfdcf7a6 |
| youtube-enhancer-v1.11.8-Edge.zip     | 87600763560a4935b8369974d9757c3350f572019ada31d8ec5a79fcdfdcf7a6 |
| youtube-enhancer-v1.11.8-Firefox.zip  | 10acae4d7e87dc4b55258a83d6f63c5c7ca8a25eadeae7e822ab78647f3940f6 |

## [1.11.7](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.11.6...v1.11.7) (2023-11-15)

### Bug Fixes

- fix bug caused by previous bug fix ([68225b6](https://github.com/VampireChicken12/youtube-enhancer/commit/68225b685a4900200c0f3d045972e1b31ee80955))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.11.7-Chrome.zip   | 81372739f88cd91097ee422a48a32af264d3df510e2fa0d9c7a53133bdcb9184 |
| youtube-enhancer-v1.11.7-Chromium.zip | 81372739f88cd91097ee422a48a32af264d3df510e2fa0d9c7a53133bdcb9184 |
| youtube-enhancer-v1.11.7-Edge.zip     | 81372739f88cd91097ee422a48a32af264d3df510e2fa0d9c7a53133bdcb9184 |
| youtube-enhancer-v1.11.7-Firefox.zip  | 23b446cb33e9cbe052a7f823f3e32a3f0522d17c63fea9814fe3bd237a9ef49e |

## [1.11.6](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.11.5...v1.11.6) (2023-11-15)

### Bug Fixes

- remaining time not removed ([35d9e4a](https://github.com/VampireChicken12/youtube-enhancer/commit/35d9e4a0c8e3dca489e92f1a4017fb1b56440d35))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.11.6-Chrome.zip   | 35404730152a7ddb08fc5cb37b970716a7daaa9f9b0d911159ee22bd24a45a88 |
| youtube-enhancer-v1.11.6-Chromium.zip | e010032db390df6c22aae6bf38b63d7f88bf4a42bb39bb8a7bdd4f51a4465b66 |
| youtube-enhancer-v1.11.6-Edge.zip     | e010032db390df6c22aae6bf38b63d7f88bf4a42bb39bb8a7bdd4f51a4465b66 |
| youtube-enhancer-v1.11.6-Firefox.zip  | ff343d066be91dbff89504c8696c424bcc29a28c4997f2c7b93f49fea89be936 |

## [1.11.5](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.11.4...v1.11.5) (2023-11-14)

### Bug Fixes

- bump min version for firefox ([cea061e](https://github.com/VampireChicken12/youtube-enhancer/commit/cea061e336f6f5f079cd5275f93f6cc323813c72))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.11.5-Chrome.zip   | d51e74a69aa24056c4ae4d35d91a7fe1a034c60630a41791877eda56726e212d |
| youtube-enhancer-v1.11.5-Chromium.zip | ffedd63583a275e5b3e46f5d2960ab90ad249b350224317bef9b258b708f2920 |
| youtube-enhancer-v1.11.5-Edge.zip     | ffedd63583a275e5b3e46f5d2960ab90ad249b350224317bef9b258b708f2920 |
| youtube-enhancer-v1.11.5-Firefox.zip  | f6816bc101b23daff08c68d7055443ceaebaff88cb731444ef4747d148ad2f45 |

## [1.11.4](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.11.3...v1.11.4) (2023-11-14)

### Bug Fixes

- change events not received on Firefox ([d21d326](https://github.com/VampireChicken12/youtube-enhancer/commit/d21d32661f05b00ed58137189bcb85969eabdc1a))
- scrollbar was not hidden on firefox ([20bf270](https://github.com/VampireChicken12/youtube-enhancer/commit/20bf2700baa0e26acf4a3dd77b1f36360334ef2c))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.11.4-Chrome.zip   | 2957ae2db84633532dbb88f5e0390ed17f0574fa37888c69a69f53afd69d0bce |
| youtube-enhancer-v1.11.4-Chromium.zip | 2957ae2db84633532dbb88f5e0390ed17f0574fa37888c69a69f53afd69d0bce |
| youtube-enhancer-v1.11.4-Edge.zip     | 2957ae2db84633532dbb88f5e0390ed17f0574fa37888c69a69f53afd69d0bce |
| youtube-enhancer-v1.11.4-Firefox.zip  | eb13251eea6abf379a466efcaba52fe15e9d839e0a2fde076ed1fcd3bdbce328 |

## [1.11.3](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.11.2...v1.11.3) (2023-11-13)

### Bug Fixes

- scroll wheel volume control settings not updating ([6af585a](https://github.com/VampireChicken12/youtube-enhancer/commit/6af585a708d23059c262b8923451c3b9fd6d91df))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.11.3-Chrome.zip   | f2ca9664735d0ac5468dc014103953938bdcdc7a67bbfe38e4849323e4d30a7a |
| youtube-enhancer-v1.11.3-Chromium.zip | f2ca9664735d0ac5468dc014103953938bdcdc7a67bbfe38e4849323e4d30a7a |
| youtube-enhancer-v1.11.3-Edge.zip     | 75ffa5e74b39bb33dfd0cad188e24df2b147fde826b99539819e082a8a48e147 |
| youtube-enhancer-v1.11.3-Firefox.zip  | 08cb85d06d90f589f8724ef3a0852b207ba621030b9a471d1082644dd7ac413b |

## [1.11.2](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.11.1...v1.11.2) (2023-11-12)

### Bug Fixes

- remove lang files that aren't translated ([8a8b78b](https://github.com/VampireChicken12/youtube-enhancer/commit/8a8b78b36b83131d4d15c00133ac28fdfd9338d2))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.11.2-Chrome.zip   | 87b714058ba040a391ae7260307e87971982217c65b9b274bdab9d54d8963271 |
| youtube-enhancer-v1.11.2-Chromium.zip | 50b0e74056b914c109d0c27dd53d64a7c7e33f1dec99dfd66ccb034933116dae |
| youtube-enhancer-v1.11.2-Edge.zip     | 50b0e74056b914c109d0c27dd53d64a7c7e33f1dec99dfd66ccb034933116dae |
| youtube-enhancer-v1.11.2-Firefox.zip  | 3c7ecd3e1c0cfebca198c351011fe5c409f534f2b93986d07f7f6913aa3bafb4 |

## [1.11.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.11.0...v1.11.1) (2023-11-12)

### Bug Fixes

- video history ran on live video ([aac2edf](https://github.com/VampireChicken12/youtube-enhancer/commit/aac2edf1b9692d9d6b3d4a55a5515299cbc120ee))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.11.1-Chrome.zip   | 3b0e758b0474e1b6ef66b18bd0cfac6bb8d07b854e63f208730ba6983c7f7425 |
| youtube-enhancer-v1.11.1-Chromium.zip | 3b0e758b0474e1b6ef66b18bd0cfac6bb8d07b854e63f208730ba6983c7f7425 |
| youtube-enhancer-v1.11.1-Edge.zip     | 27b26b47b0c36e125c02ac64716bd83ee6101cab97c848baec29f5bf03b4474f |
| youtube-enhancer-v1.11.1-Firefox.zip  | 02ab2522494f7a0cae5924c1437a43812ee9c32d046abc9b29566ed1a82ae084 |

# [1.11.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.10.4...v1.11.0) (2023-11-12)

### Features

- i18n support ([9909876](https://github.com/VampireChicken12/youtube-enhancer/commit/9909876a61adce40d659cd9853a62dfe0267698a))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.11.0-Chrome.zip   | d5345622dc8b24eeb635dd0a6ba6bdd920436f984ade0581e74d33eabd7f74df |
| youtube-enhancer-v1.11.0-Chromium.zip | d5345622dc8b24eeb635dd0a6ba6bdd920436f984ade0581e74d33eabd7f74df |
| youtube-enhancer-v1.11.0-Edge.zip     | d5345622dc8b24eeb635dd0a6ba6bdd920436f984ade0581e74d33eabd7f74df |
| youtube-enhancer-v1.11.0-Firefox.zip  | 322ed449aad83684c3addd01a4ae297c2ac5e74478a3bb85103d928bbcfa5896 |

## [1.10.4](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.10.3...v1.10.4) (2023-11-07)

### Bug Fixes

- **loop button:** check box wouldn't check / uncheck ([043b1cc](https://github.com/VampireChicken12/youtube-enhancer/commit/043b1cc231e12a6415fdf0482af7cb1102054fe7))
- **player speed:** Player speed is now restored to what it was. ([b765a14](https://github.com/VampireChicken12/youtube-enhancer/commit/b765a144b0031fa3d3bf446e2b9ea1c370d8a76c))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.10.4-Chrome.zip   | 18256854f0524ef92a0ad68fef2064c1b3865e52823de88718546b440ef0e2da |
| youtube-enhancer-v1.10.4-Chromium.zip | 18256854f0524ef92a0ad68fef2064c1b3865e52823de88718546b440ef0e2da |
| youtube-enhancer-v1.10.4-Edge.zip     | 18256854f0524ef92a0ad68fef2064c1b3865e52823de88718546b440ef0e2da |
| youtube-enhancer-v1.10.4-Firefox.zip  | 4624cc66050c0fd8882ba587a516e19af0a1e6464bd3c7e542026e00f4326cbc |

## [1.10.3](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.10.2...v1.10.3) (2023-11-04)

### Bug Fixes

- **Feature menu:** Navigating from home to watch page ([4495bd3](https://github.com/VampireChicken12/youtube-enhancer/commit/4495bd3d439ddf0af8d5852394b957f6907f770c))
- importing settings from old version ([91afaca](https://github.com/VampireChicken12/youtube-enhancer/commit/91afacabbf4d418b8831db6fb1586c65a13b5ed1))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.10.3-Chrome.zip   | 5e2e08cf11bcc15349ae41600f0b9e2dd578a5cb610693b230afff2878dec584 |
| youtube-enhancer-v1.10.3-Chromium.zip | 5e2e08cf11bcc15349ae41600f0b9e2dd578a5cb610693b230afff2878dec584 |
| youtube-enhancer-v1.10.3-Edge.zip     | f2b19938323133ec9b80cc5184e2e5c6d8a1b89c4b1f8bb45f9458ebeb133a02 |
| youtube-enhancer-v1.10.3-Firefox.zip  | 182a307658882a0c4a185e01d616a4bb99ad289f94a467be36776313bb723d60 |

## [1.10.2](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.10.1...v1.10.2) (2023-11-04)

### Bug Fixes

- fix typo ([0a1ce84](https://github.com/VampireChicken12/youtube-enhancer/commit/0a1ce84bab409b5c79a3c960558d2dc01c42af0a))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.10.2-Chrome.zip   | d2d56ef621037076c030a8ada5c5f8187bce0f6c3fc1cb3f560403ab37b61fd8 |
| youtube-enhancer-v1.10.2-Chromium.zip | d2d56ef621037076c030a8ada5c5f8187bce0f6c3fc1cb3f560403ab37b61fd8 |
| youtube-enhancer-v1.10.2-Edge.zip     | ee712cec1a330a8524f76a1bc7ace6c2f52bf8a2965b5c56019036daa3d2c7b5 |
| youtube-enhancer-v1.10.2-Firefox.zip  | a5c040ce5b64521704f7e1545f39a21b2d1bc8ffa5e94d8a93c876130a2d948a |

## [1.10.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.10.0...v1.10.1) (2023-11-04)

### Bug Fixes

- Forgot to enable hide scrollbar on page load ([1d9b793](https://github.com/VampireChicken12/youtube-enhancer/commit/1d9b793c464237d508156c0b9dab45ad5614edcd))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.10.1-Chrome.zip   | 2d2876fb9054243a920f983ffe3c399afae8cc1ac1b5f36ac6a6698e0140b653 |
| youtube-enhancer-v1.10.1-Chromium.zip | 2d2876fb9054243a920f983ffe3c399afae8cc1ac1b5f36ac6a6698e0140b653 |
| youtube-enhancer-v1.10.1-Edge.zip     | 8e5798116a5dbed4e26d89f39ddb46dfeecac3c657d4417d6d0715d782495ea3 |
| youtube-enhancer-v1.10.1-Firefox.zip  | 5730614890d9b1ba8ad04af4cafd791a4c69eb3c82a3e5c06595acc089fc6e99 |

# [1.10.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.9.0...v1.10.0) (2023-11-04)

### Bug Fixes

- Change default to false for two things ([c57ffe8](https://github.com/VampireChicken12/youtube-enhancer/commit/c57ffe85d999cc4412f0313ef020e52fca4b8ffe))

### Features

- Add option to hide the page scrollbar ([960ee57](https://github.com/VampireChicken12/youtube-enhancer/commit/960ee5760169bb45f050df628cad74a7bb553307))

## Release Artifacts

| File Name                             |                           SHA-256 Hash                           |
| :------------------------------------ | :--------------------------------------------------------------: |
| youtube-enhancer-v1.10.0-Chrome.zip   | f6cbf7dfe26ae7f0dad537a814f399c195760cac55546341ca6ed7a42f1075d2 |
| youtube-enhancer-v1.10.0-Chromium.zip | f6cbf7dfe26ae7f0dad537a814f399c195760cac55546341ca6ed7a42f1075d2 |
| youtube-enhancer-v1.10.0-Edge.zip     | f6cbf7dfe26ae7f0dad537a814f399c195760cac55546341ca6ed7a42f1075d2 |
| youtube-enhancer-v1.10.0-Firefox.zip  | d05ee0248bd604d20ce4d7100fe35f6a0231c9f870d8422c28441d353e497ba5 |

# [1.9.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.8.0...v1.9.0) (2023-11-02)

### Bug Fixes

- Fix remaining time not updating due to bug ([b6be309](https://github.com/VampireChicken12/youtube-enhancer/commit/b6be309c50d33d5b52037b065eeb338fd8a9156e))

### Features

- Move buttons to 'Feature menu' ([2b730db](https://github.com/VampireChicken12/youtube-enhancer/commit/2b730dbef0c387d07ba43f4778ec925f4e8e2c00))

## Release Artifacts

| File Name                            |                           SHA-256 Hash                           |
| :----------------------------------- | :--------------------------------------------------------------: |
| youtube-enhancer-v1.9.0-Chrome.zip   | 772cbae0adedb9704f2db251c5a82eb8ae045aed8c65e8e83bc00621691315c9 |
| youtube-enhancer-v1.9.0-Chromium.zip | 772cbae0adedb9704f2db251c5a82eb8ae045aed8c65e8e83bc00621691315c9 |
| youtube-enhancer-v1.9.0-Edge.zip     | 772cbae0adedb9704f2db251c5a82eb8ae045aed8c65e8e83bc00621691315c9 |
| youtube-enhancer-v1.9.0-Firefox.zip  | 8013239b2b3e9db015effccb79268987e855a853d8fbb1a7132564afb4d2f0bd |

# [1.8.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.7.2...v1.8.0) (2023-10-25)

### Features

- Release artifacts SHA256 ([6a2bd2c](https://github.com/VampireChicken12/youtube-enhancer/commit/6a2bd2c1738bde29d4a50e317ce9d30d40cb27de)), closes [#65](https://github.com/VampireChicken12/youtube-enhancer/issues/65)

## Release Artifacts

| File Name                            |                           SHA-256 Hash                           |
| :----------------------------------- | :--------------------------------------------------------------: |
| youtube-enhancer-v1.8.0-Chrome.zip   | e30bfec14e0af30d89121f7f48327908792384661381a42f5d58e13fdd088ad7 |
| youtube-enhancer-v1.8.0-Chromium.zip | e30bfec14e0af30d89121f7f48327908792384661381a42f5d58e13fdd088ad7 |
| youtube-enhancer-v1.8.0-Edge.zip     | e30bfec14e0af30d89121f7f48327908792384661381a42f5d58e13fdd088ad7 |
| youtube-enhancer-v1.8.0-Firefox.zip  | 3bf64468d5a6c3459991481ff23ac7dd9e34d2c8ef1513dafa027f0f0f9cad0c |

## [1.7.2](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.7.1...v1.7.2) (2023-10-25)

### Bug Fixes

- **remember volume:** remember volume used scroll wheel volume control ([d5b0833](https://github.com/VampireChicken12/youtube-enhancer/commit/d5b0833577df3704370f0ce71579bca712b2a16f))

## [1.7.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.7.0...v1.7.1) (2023-10-25)

### Bug Fixes

- **scroll wheel volume control:** Fix not being able to scroll when over video ([230d07f](https://github.com/VampireChicken12/youtube-enhancer/commit/230d07f512f938f9e8c22ed527cc0c3594f99cba)), closes [#62](https://github.com/VampireChicken12/youtube-enhancer/issues/62)

# [1.7.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.6.1...v1.7.0) (2023-10-24)

### Bug Fixes

- **Event Manager:** elements couldn't have multiple listeners ([51467ad](https://github.com/VampireChicken12/youtube-enhancer/commit/51467adfd0b035d96da745546351cdb692881fb0))

### Features

- **remembered volume:** Separate Shorts & Watch page remembered volume ([7b9cc3c](https://github.com/VampireChicken12/youtube-enhancer/commit/7b9cc3c90985d0988c2d882a698db18827740ef1))

## [1.6.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.6.0...v1.6.1) (2023-10-19)

### Bug Fixes

- forgot to hide overlay when time expires ([1c7d91a](https://github.com/VampireChicken12/youtube-enhancer/commit/1c7d91adfef3392e6bd42f205cae886a44e50aa9))
- loop button not being added or removed. ([ac04a48](https://github.com/VampireChicken12/youtube-enhancer/commit/ac04a485f436b46e97f1ec400962b4605f84582a))

# [1.6.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.5.0...v1.6.0) (2023-10-12)

### Bug Fixes

- attempting to set player speed on live video ([ae774e3](https://github.com/VampireChicken12/youtube-enhancer/commit/ae774e3b72407fa09f1d568a7dd85f4b57753a70))
- volume display bottom padding on shorts page ([295de3d](https://github.com/VampireChicken12/youtube-enhancer/commit/295de3dc7ff1a54090a38f51986575fac591df26))

### Features

- loop / repeat button added ([83b240e](https://github.com/VampireChicken12/youtube-enhancer/commit/83b240ea9dea30025cf7ce7750d9e4f8c851399e))

# [1.5.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.4.2...v1.5.0) (2023-10-09)

### Bug Fixes

- same event listener being added twice ([cedb9d3](https://github.com/VampireChicken12/youtube-enhancer/commit/cedb9d3506a41d84b38ebba9d16ef42c13c71958))

### Features

- Remaining time feature ([8eb062b](https://github.com/VampireChicken12/youtube-enhancer/commit/8eb062bae1e859b86ca01aa6dfc4cd1571bc137a))

## [1.4.2](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.4.1...v1.4.2) (2023-10-06)

### Bug Fixes

- bug related to resume video prompt ([069c913](https://github.com/VampireChicken12/youtube-enhancer/commit/069c913a3b3abf88a2e45e9055e8e66745c5b065))

## [1.4.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.4.0...v1.4.1) (2023-10-04)

### Bug Fixes

- player speed setting not showing in select ([4590420](https://github.com/VampireChicken12/youtube-enhancer/commit/459042084c0c771e9e9324f83c8bf5effc292ebe))

# [1.4.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.3.0...v1.4.0) (2023-10-04)

### Features

- Import/Export settings ([d4bc39f](https://github.com/VampireChicken12/youtube-enhancer/commit/d4bc39f443ead75203f196992f2798f631efd9bc))

# [1.3.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.2.2...v1.3.0) (2023-09-16)

### Features

- Add more speeds to speed watch feature ([68f82d8](https://github.com/VampireChicken12/youtube-enhancer/commit/68f82d844f2128bfa6dd4497a0aea445e18ce643))

## [1.2.2](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.2.1...v1.2.2) (2023-09-10)

### Bug Fixes

- number input on firefox ([6769f6e](https://github.com/VampireChicken12/youtube-enhancer/commit/6769f6e1bc4e3e8b78c762e09d8f3a0ce86362a2))

## [1.2.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.2.0...v1.2.1) (2023-09-10)

### Bug Fixes

- manifest v2 popup ([5b1ef90](https://github.com/VampireChicken12/youtube-enhancer/commit/5b1ef90532e0615e33cd82cfd2fe0d8d6ce24427))

# [1.2.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.1.0...v1.2.0) (2023-09-10)

### Features

- Add support for more browsers ([6057e4b](https://github.com/VampireChicken12/youtube-enhancer/commit/6057e4b81f66c3902163dfc50550395813bc7e1f))

# [1.1.0](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.0.2...v1.1.0) (2023-09-05)

### Features

- **Settings.tsx:** add functionality has been added to automatically save settings ([1f6a3b3](https://github.com/VampireChicken12/youtube-enhancer/commit/1f6a3b30b3f3507d2ad3c7250b0732a850e121e2))

## [1.0.2](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.0.1...v1.0.2) (2023-09-01)

### Bug Fixes

- fix video history not ([1d59799](https://github.com/VampireChicken12/youtube-enhancer/commit/1d59799ce62344c1b78e7152dca5dd7c4704fbaf))

## [1.0.1](https://github.com/VampireChicken12/youtube-enhancer/compare/v1.0.0...v1.0.1) (2023-09-01)

### Bug Fixes

- **content/index.tsx:** Fix code running twice on page load ([44d8e4f](https://github.com/VampireChicken12/youtube-enhancer/commit/44d8e4fcb84f413af7fdc37a42097cf0779c60c4))

# 1.0.0 (2023-08-29)

### Features

- **ci:** Automatic release with prebuilt zip ([a5e6ec8](https://github.com/VampireChicken12/youtube-enhancer/commit/a5e6ec8dffab25f872f03c935d4e0e5ade96c636))
