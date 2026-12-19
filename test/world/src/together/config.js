// Where the Garden's rooms are (server/, deployed by .github/workflows/together.yml to Cloudflare). Left empty, walking
// together says it opens soon. For a test on this computer, add ?rooms=ws://127.0.0.1:8787 to a page.
export const ROOMS = 'wss://garden-together.lensdesktop.workers.dev';

// Yoga circles: where the mats lie in a place, round a centre, each facing it.
export const CIRCLES = {
  sun: { centre: [0, 0.3], radius: 2.45, mats: 10, skip: [[-2.15, 1.0], [-2.75, -1.35], [1.72, 2.35], [2.35, -0.3], [0.6, -2.35]] },
  heart: { centre: [0, 0], radius: 4.4, mats: 12 },
  // (the Tree of Self's is in the meadow before the tree: see attachValley)
};
