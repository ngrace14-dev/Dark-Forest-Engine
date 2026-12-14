// [INDEXED_KEY]: RIG_CONTROLLER_ADDENDUM
// Procedural spine/sway logic for HUMANOID chassis.

export const applyBipedalSway = (refs, rests, time) => {
    if (!refs.torso || !rests.torso) return;

    // Breathing rise-and-fall (applied to chest/upper torso)
    const breathFreq = 1.8;
    const breathAmp = 0.04;
    const breath = Math.sin(time * breathFreq) * breathAmp;
    
    // Slight side-to-side torso sway during movement (simulate stride)
    const strideFreq = 4.0;
    const strideAmp = 0.02;
    const sway = Math.sin(time * strideFreq) * strideAmp;

    refs.torso.position.y = rests.torso.pos.y + breath;
    refs.torso.rotation.z = rests.torso.rot.z + sway;

    // Head tilt counter-sway
    if (refs.head) {
        refs.head.rotation.z = rests.head.rot.z - (sway * 0.5);
    }
};
