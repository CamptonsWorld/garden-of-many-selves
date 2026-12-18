// Lumina's body as her hair and robe meet it, and how each of them swings: shared by the valley and her guide
// bubble on the site's pages.
// her body, as the hair and robe meet it: spheres and capsules on her bones (offsets in the bone's own space,
// where +Y runs down the bone to the next joint), a little fuller than her body for the cloth over it
export const BODY = {
  head: { from: 'Head', offset: [0, 0.1, 0], r: 0.1 },
  neck: { from: 'neck_01', to: 'Head', r: 0.055 },
  back: { from: 'spine_03', to: 'neck_01', r: 0.12 },
  chest: { from: 'spine_01', to: 'spine_03', r: 0.14 },
};
for (const s of ['l', 'r']) {
  Object.assign(BODY, {
    [`shoulder_${s}`]: { from: `clavicle_${s}`, to: `upperarm_${s}`, r: 0.06 },
    [`upperarm_${s}`]: { from: `upperarm_${s}`, to: `lowerarm_${s}`, r: 0.065 },
    [`lowerarm_${s}`]: { from: `lowerarm_${s}`, to: `hand_${s}`, r: 0.05 },
    [`thigh_${s}`]: { from: `thigh_${s}`, to: `calf_${s}`, r: 0.09 },
    [`calf_${s}`]: { from: `calf_${s}`, to: `foot_${s}`, r: 0.065 },
    [`foot_${s}`]: { from: `foot_${s}`, to: `ball_${s}`, r: 0.045 },
  });
}
const LEGS = Object.keys(BODY).filter((n) => /^(thigh|calf|foot)_/.test(n));
const UPPER = Object.keys(BODY).filter((n) => !/^(thigh|calf|foot|lowerarm)_/.test(n));
// how each swings: a robe is heavier and stiffer than hair; both are carried most of the way with her as she
// travels, so a run trails them back a little and a turn swings them out
export const ROBE = { stiffness: 1.3, drag: 0.25, gravity: 0.6, wind: 0.08, carry: 0.9, radius: 0.015, colliders: LEGS, around: 'pelvis', ring: 'robe' };
export const HAIR = { stiffness: 1.1, drag: 0.3, gravity: 0.5, wind: 0.1, carry: 0.85, radius: 0.015, colliders: UPPER };
