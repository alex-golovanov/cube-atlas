# AXGV player review

The player is an interactive figure for readers holding a real cube. The orientation, move labels, verified five-move example, and sticker colors come from the working Cube Solver. All three layouts open on the same state. The desktop comparison uses 1440 × 900. Mobile uses 375 × 812.

AXGV's `styles/global.css` supplies the exact OKLCH background, foreground, border, muted, and accent values in both themes. Archivo uses its wide display axis and Recursive uses its proportional text and mono notation axes. The two Latin WOFF2 assets are copied from AXGV's existing Fontsource assets; their SIL Open Font Licenses accompany them. Checked December 1, 2026.

AXGV's `pages/+Head.tsx` restores the saved `theme` before paint. Its `components/ThemeToggle.tsx` changes the root's `data-theme`. Same-origin frames read and observe that root. For separate origins, the supplied embed helper puts the host choice in the initial iframe URL and forwards later host changes with postMessage. Choosing system clears the explicit setting and lets CSS follow the browser. The helper is an optional integration artifact in this repo. An unframed review uses the same-origin saved preference or the OS. The review-only query `preview=dark` pins a dark draft for sharing.

The selected component direction is shadcn/ui. These layout studies use native interactive controls to test the arrangement before adopting component source or installing dependencies. Production integration follows layout selection. The official component reference is [shadcn/ui Button](https://ui.shadcn.com/docs/components/button).
