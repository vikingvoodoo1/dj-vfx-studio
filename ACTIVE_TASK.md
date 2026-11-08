# Active Task: Fix Live Deck Telemetry Play/Pause Detection & Tempo Sync

## 1. User Goal
Fix bug where connected live decks show as "PAUSED" in the console, causing live tempo and beats to fail to update.

## 2. Root Cause Analysis
1. **Unanchored Regex in `server/stagelinq-bridge.js` matching `PlayStatePath`**:
   - `const deckPlayMatch = name.match(/Engine\/Deck(\d+)\/Play(?:State)?/i);` without a trailing `$` matches `/Engine/Deck1/PlayStatePath`.
   - Denon Engine OS sends `/Engine/Deck1/PlayStatePath` containing `{ string: "/Engine/Deck1/PlayState" }`.
   - `json.state` and `json.value` are `undefined`, causing `Boolean(json.state ?? json.value)` to evaluate to `false`.
   - As a result, every `PlayStatePath` message continually forces `currentDeck.play = false`, reporting all live decks as "PAUSED".
2. **Missing Play State Extraction in `stateChanged`**:
   - `stagelinqInstance.on('stateChanged')` receives `status.playState` and `status.play` from `Player.js`, but never updated `currentDeck.play`.
3. **Missing Play State Assertion in `beatMessage`**:
   - When real-time beat clock ticks (`beatMessage`) advance, the track is actively playing, but `beatMessage` handler never flagged `currentDeck.play = true`.
4. **Console Deck Card & Sync State Handling in `src/main.js`**:
   - `onDecksSnapshot` reads `deckData.play` and marks the card "PAUSED" when `deckData.play` is false.
   - If `onBeat` is actively firing for a deck, it should also reinforce active playback state.

## 3. Planned Changes
- `server/stagelinq-bridge.js`:
  - Anchor `deckPlayMatch` to `/Engine\/Deck(\d+)\/(?:Track\/)?Play(?:State)?$/i` to prevent matching `PlayStatePath`.
  - Handle boolean, integer (1/0), and string ('playing'/'true') values robustly.
  - In `stateChanged`, extract `status.playState` and `status.play` and update `currentDeck.play`.
  - In `beatMessage`, whenever beats or samples are advancing, mark `currentDeck.play = true` and broadcast.
- `src/main.js`:
  - Ensure `onBeat` and `onDeckTelemetry` keep `deckCards` active and ensure `isHardwareConnected = true`.

## 4. Verification
- `node --check server/stagelinq-bridge.js`
- `npm run verify`
- Test WebSocket state broadcast
