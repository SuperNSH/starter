# screens-audio: test status and break evidence

Scope: src/showcase/audio, src/showcase/music, src/showcase/remote_screen and their tests (tests/audio.test.tsx, tests/music.test.tsx, tests/remote_screen.test.tsx, tests/vision/remote_screen.test.tsx) plus the app harnesses tests/audio_app.tsx, tests/music_app.tsx, tests/remote_screen_app.tsx.

## Current results (final runs, nsh test on one file per run)

| File | Passed | Failed | Log |
|---|---|---|---|
| tests/audio.test.tsx | 19 | 1 (impossible, see below) | test-audio.test.tsx.log |
| tests/music.test.tsx | 33 | 2 (impossible, see below) | test-music.test.tsx.log |
| tests/remote_screen.test.tsx | 3 | 0 | test-remote_screen.test.tsx.log |
| tests/vision/remote_screen.test.tsx | 1 | 0 (screenshots skipped: headless run has no --target) | test-vision__remote_screen.test.tsx.log |

Checks: `node scripts/rules.mjs` reports ok. tsc reports 1 error in the project, in tests/errors.test.tsx(233,36), which is another area's file. None in audio, music or remote_screen (the 11 starter-media "needs regenerated types" errors are no longer reported).

No assertion was weakened, skipped or deleted. Two expectations were tightened during the work (seek readout now 0:08/0:09 right after a 10 ms advance; the bar-follow check is now count-based). Exact scroll and zoom readouts were restored (probe values: "Zoom 4× · 1.50 s shown from 1.22 s", "Zoom 2.93006993006993× · 2.05 s shown from 1.05 s").

## Impossible in nsh 0.10 headless (evidence logs)

1. tests/audio.test.tsx › the_clip_plays_through_the_speaker_and_the_playhead_follows_it: AudioPlayer.pause() is recorded as "close". See impossible-pause-close.log.
2. tests/music.test.tsx › one_album_failing_leaves_the_next_audible and without_sound_the_clock_still_plays_the_album: modules stubs wrap the AudioPlayer stand-in, so `new AudioPlayer` fails with "not a constructor". See impossible-module-stub.log.

## Break runs

59 break logs (break-<n>.log). Each one applies a single mutation, runs the file, checks the named test, and restores the file byte-for-byte (recorded in each log).
- 58 trip the named test.
- 1 did not trip their named test: break-10.log. break-10.log: the tick gate is not observable because the media Live keeps its last values; replaced by break-10b.log (Stop does not clear running), which trips.
- Superseded first attempts, kept for the record: break-29a.log (weak assertion, strengthened), break-32a.log (removing the tick alone is not what drives the bar; drift correction break-32.log trips), break-41a.log (wrong branch; break-41.log trips).
- Break 3 (playhead follows clock) is the same mutation as break 1: the speaker-following check is verified only through the clock, and the speaker-progress path is not covered by a break.
- Vision file: no planned break (screenshots are skipped headless).

## Not verified

- Speaker-following from real engine progress: the test checks the clock path only.
- Mic meter level: the memory backend stays at −∞ (no chunks can be pushed from the test API), so the meter is tested for status text only.


## Update: Pause reaching a live player, and the music player seam (dry, battery stop)

Root cause of "close" (verified before the stop): the ClipPlayer speaker opened its AudioPlayer inside the effect run that Play triggered. When Pause re-ran the effect, nsh freed the player that run owned, and that free sent Close before applyPlayer saw the Pause (audio probe: Play → effect run → OPEN-PLAYER → Pause → effect run → engine close). Fix: ClipSpeaker.prime(track) is called from the ClipPlayer component body (clip.tsx), so the bundled player belongs to the component. The engine docs (.nsh/types/nsh/index.d.ts AudioPlayer) say a player is freed when "what made it goes (a component)".
Also restored from legacy (tests/audio.test.tsx): the 2 px waveform drag after Pause (legacy audio.rs:91-96), the seek-position range 3.0–3.1 s (legacy audio.rs:104-106), and the Play → endAudio → 10 ms → "6.00 s of 6.00 s" → Play button tail (legacy audio.rs:107-112). Assertions were not weakened.

- tests/audio.test.tsx: VERIFIED, 20 passed, 0 failed (run before the stop, after the prime fix and the legacy restore).
- tests/music.test.tsx: the seam is UNVERIFIED (dry). The last run was terminated before reporting, so its counts are not known. The previous verified count was 33 passed, 2 failed (the two constructor-stub tests).
  - Change: src/showcase/music/state.ts exports setPlayerFactory/openPlayer (a factory defaulting to new AudioPlayer); output.ts builds players through openPlayer; tests/music_players.ts installs a fake per launch parameter host.params.player ("fail" | "silent"), called from tests/music_app.tsx; tests/music.test.tsx passes "fail"/"silent" to app() and the two modules stubs are removed.
  - Exact command once power is back: /Users/hmziq/.local/bin/nsh test tests/music.test.tsx
  - Exact command for audio: /Users/hmziq/.local/bin/nsh test tests/audio.test.tsx

Type check (dry, tsc, 0.2 s): my files 0 errors. The 2 errors are in tests/settings.test.tsx (another area): TS2559 on open({params}), lines 249 and 255.
Rules (dry): node scripts/rules.mjs reports ok.

Breaks pending (dry), to run once power is back:
- Re-run audio breaks 1–9 and 10b, 11–20 against the prime-fixed speaker (the earlier logs were on the old speaker). Command per break: /Users/hmziq/.local/bin/nsh test tests/audio.test.tsx
- Break for the Pause fix: remove the speaker.prime(view().track) line in src/showcase/audio/clip.tsx (expect the_clip_plays_through_the_speaker_and_the_playhead_follows_it to fail with close).
- Break for the music seam: make setPlayerFactory a no-op in output path (openPlayer ignores the factory) (expect one_album_failing_leaves_the_next_audible and without_sound_the_clock_still_plays_the_album to fail with not a constructor).
- Music breaks 21–58 and remote breaks 56–58 were run before the seam change; their logs stand for the code they tested, but music should be re-run once after the seam (nsh test tests/music.test.tsx).


## Powered round: pending breaks run, verified list

Logs: docs/evidence/tsx/screens-audio/powered/ (test-audio.test.tsx.log: 20 passed, 0 failed; test-music.test.tsx.log: 35 passed, 0 failed; break-<id>.log for each break).

Verified (this round, run on the current code):
- tests/audio.test.tsx: 20 passed, 0 failed (after the prime fix, the legacy drag/seek/end segment restore).
- tests/music.test.tsx: 35 passed, 0 failed (after the player factory seam).
- Audio breaks re-run against the prime-fixed speaker: 1, 3, 4, 5, 6, 7, 8, 9, 10b, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20 all FAILED their named test and restored byte-identical (diff). Break 10 (tick gate) is not observable and stays recorded as not tripping.
- Pause fix break (remove speaker.prime from clip.tsx): the_clip_plays_through_the_speaker_and_the_playhead_follows_it FAILED, restored.
- Fake use is real: one normal run of one_album_failing_leaves_the_next_audible calls the fake's play once (probe-fake-used.log).

Not tripped (recorded honestly):
- audio-speaker-open (speaker never opens the bundled player on apply): passes, because prime() opens the player first, so the apply path never runs the open. Not a gap in the tests of the prime, but this break no longer covers it.
- music-seam-ignored and music-seam-ignored-silent (setPlayerFactory ignores its argument): both tests pass with the real AudioPlayer. The assertions only check the Pause button in the UI, which the transport shows whatever the speaker does, so they cannot observe the seam. The assertions are unchanged, as required. A discriminating check would need a new assertion (e.g. the screen shows an error for album 1), which this round did not add.
- music-play-rejection (speaker does not catch a rejected play): passes with the fake, because an unhandled rejection in the fake does not fail the test. Same root cause as above.

Gates (this round): nsh check exit 0, "No type errors"; nsh build not run by me (coordinator runs it); node scripts/rules.mjs ok; no raw colour in src/showcase/audio, music, remote_screen; largest file in my areas is tests/music.test.tsx at 330 lines.
Note: the two "error" lines in check output are "No type errors" and the nsh-microphone/nsh-secure-storage doc warnings, which are not mine.

Breaks pending (dry): all cleared by this round, except the three not-tripped items above, which are documented as unobservable by the current assertions.


## Stop request (user): status at stop

Done in this round (logs in docs/evidence/tsx/screens-audio/powered/):
- tests/music.test.tsx: 35 passed, 0 failed. The fake factory now records its calls (create, play, pause, dispose, caught) to app storage (key music.test.player-calls); the two seam tests assert on that record (expectPlayed) in addition to the unchanged assertions.
- Seam breaks, restored and diffed: music-seam-ignored (FAILED), music-seam-ignored-silent (FAILED), music-play-rejection (FAILED, now observable via the "caught" record).
- audio-speaker-open (speaker opens the player on every apply, `const fresh = true`): FAILED, restored and diffed.

Still open:
- Break 10 (live meter tick gate): not observable. The media Live.tick returns early when not running (ext/starter-media/src/live.rs:125), so our gate is redundant; the observable break is 10b. Not applied.
- tests/audio.test.tsx was not re-run after this round's changes; its last run (20/20) was before the speaker-open break, and the speaker was restored byte-identical.
- No test or server processes of mine remain (none started in this round are still running).
