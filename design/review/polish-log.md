# Layout review

The first dark desktop and mobile captures exposed three issues. The compact header wrapped the app name on a 375px screen. The lesson list repeated the face name without the turn direction. The compact player's move strip used nearly the same chips as the worktable.

The second pass kept the mobile title on one line and shortened the entry action. The lesson list now pairs each face with its direction, and the compact player marks the affected face on a small unfolded diagram beside each move. On phones the physical entry editor expands individual faces into larger paint targets. The example view keeps the complete unfolded net.

Private browser checks covered dark first paint and reload, live system changes, and desktop and phone layouts. An embedded player honored the host’s explicit light setting on a dark system before its first contentful paint. It followed later changes to the host setting and returned to the system preference when the host override was cleared. The cross-origin case used the supplied embed helper on a second loopback origin.

Each portable draft solved a Pocket Cube with the network disabled. The production entry also loaded its original worker and played the example after the shared controller was extracted.

## Production Worktable

The first production captures showed three details worth changing. The Play control changed width when its label became Pause, the guide icon's phone hit area narrowed, and the long mobile painting grid put feedback below the last face. The revised player reserves width for Pause and gives the guide a 44px target. During phone entry, the color palette and its status stay together above the stickers as the user scrolls. A successful phone solve takes focus to the first physical instruction.

| Production pass | Desktop                                            | Phone playback                                  | Phone entry                                           |
| --------------- | -------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------- |
| First           | [Worktable](screens/production/first-desktop.jpg)  | [Playback](screens/production/first-phone.jpg)  | [Sticker editor](screens/production/first-entry.jpg)  |
| Second          | [Worktable](screens/production/second-desktop.jpg) | [Playback](screens/production/second-phone.jpg) | [Sticker editor](screens/production/second-entry.jpg) |

The second capture retained the selected desktop proportions and kept playback and the count together at 375px. Isolated Chromium on the production URL checked dark first contentful paint, reload, live OS changes, a saved preference, same-origin and cross-origin host overrides, and return to System. Separate physical sticker inputs for both sizes solved through the worker and played to completion. Invalid entry, stepping back, keyboard seeking, autoplay/pause and the CSS 3D fallback were exercised. The cross-origin checks used two loopback origins.

The final pass caught a light-theme contrast issue in the compiled stylesheet. The build now serves the CSS as authored so the browser resolves theme-dependent colors directly. The light primary label measured 4.85:1 against its button. The final player also recovered from an intentionally interrupted worker load using **Retry solve**. [Final desktop](screens/production/final-desktop.jpg) · [Final phone playback](screens/production/final-phone.jpg) · [Final phone entry](screens/production/final-entry.jpg).

[Phone entry, first and final passes side by side](screens/production/phone-entry-comparison.jpg). The final editor is on the right.

## Playback motion and setup tabs

The setup tabs previously had 1px of horizontal padding, which left the hovered label against the edge of its background. Both now have 14px on each side inside a 44px or taller target. The hover and selected states were inspected in dark and light, including a 320px phone layout with keyboard focus. [Desktop hover detail](screens/production/setup-tab-hover.png).

The green sequence outline follows the active move with a short spring. Private playback checks covered both cube sizes, reversing, interrupting a jump, wrapping to a second row and reduced motion. The cube layer eases into its final angle, with a longer turn for 180° moves.
