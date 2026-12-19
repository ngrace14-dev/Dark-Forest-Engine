// ============================================================================
// Dark Forest Engine - 1:1 Astronomical Ephemeris, Star Catalog & Sky State
// Pure-JS Headless Kernel (Zero DOM / Zero Three.js)
// File: src/systems/astronomy_engine.js
// ============================================================================

export const SKY_DEG2RAD = Math.PI / 180;
export const SKY_RAD2DEG = 180 / Math.PI;
export const SKY_MONTHS = Object.freeze(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);

export const ALASKAN_LOCATIONS = Object.freeze({
    fairbanks: Object.freeze({ id: 'fairbanks', name: 'Fairbanks, AK', lat: 64.8378, lon: -147.7164, desc: 'Auroral Oval' }),
    denali:    Object.freeze({ id: 'denali',    name: 'Denali Park, AK', lat: 63.1148, lon: -151.1926, desc: 'Alpine Peak' }),
    anchorage: Object.freeze({ id: 'anchorage', name: 'Anchorage, AK', lat: 61.2181, lon: -149.9003, desc: 'Southcentral' }),
    utqiagvik: Object.freeze({ id: 'utqiagvik', name: 'Utqiaġvik, AK', lat: 71.2906, lon: -156.7886, desc: 'Arctic Circle' })
});

export const AURORA_PALETTES_HEX = Object.freeze({
    classic:  Object.freeze({ id: 'classic',  label: 'Classic Fairbanks Emerald', bottom: 0x28ff8c, mid: 0x0ed4b4, top: 0x7c3aed, fringe: 0xd946ef }),
    substorm: Object.freeze({ id: 'substorm', label: 'G4 Substorm Magenta-Crimson', bottom: 0x34ff9a, mid: 0x10b981, top: 0xef233c, fringe: 0xff2e93 }),
    arctic:   Object.freeze({ id: 'arctic',   label: 'Arctic Twilight Blue-Cyan', bottom: 0x38f9d7, mid: 0x0ea5e9, top: 0x6366f1, fringe: 0x22d3ee })
});

export const STAR_CATALOG = Object.freeze([
    ['Polaris', 2.530, 89.264, 1.98, 0.60, 'UMi'], ['Kochab', 14.845, 74.156, 2.08, 1.47, 'UMi'],
    ['Pherkad', 15.345, 71.834, 3.05, 0.05, 'UMi'], ['Yildun', 17.537, 86.586, 4.35, 0.02, 'UMi'],
    ['Urodelus', 16.766, 82.037, 4.21, 0.89, 'UMi'], ['Alifa', 15.734, 77.794, 4.32, 0.04, 'UMi'],
    ['Anwar', 16.292, 75.755, 4.95, 0.35, 'UMi'], ['Dubhe', 11.062, 61.751, 1.79, 1.07, 'UMa'],
    ['Merak', 11.031, 56.382, 2.37, -0.02, 'UMa'], ['Phecda', 11.897, 53.695, 2.44, 0.00, 'UMa'],
    ['Megrez', 12.257, 57.033, 3.31, 0.08, 'UMa'], ['Alioth', 12.900, 55.960, 1.77, -0.02, 'UMa'],
    ['Mizar', 13.399, 54.925, 2.23, 0.02, 'UMa'], ['Alkaid', 13.792, 49.313, 1.86, -0.19, 'UMa'],
    ['Caph', 0.153, 59.150, 2.28, 0.34, 'Cas'], ['Schedar', 0.675, 56.537, 2.24, 1.17, 'Cas'],
    ['Gamma Cas', 0.945, 60.717, 2.15, -0.15, 'Cas'], ['Ruchbah', 1.430, 60.235, 2.68, 0.13, 'Cas'],
    ['Segin', 1.907, 63.670, 3.38, -0.15, 'Cas'], ['Alderamin', 21.310, 62.586, 2.45, 0.22, 'Cep'],
    ['Alfirk', 21.478, 70.561, 3.23, -0.22, 'Cep'], ['Errai', 23.656, 77.632, 3.21, 1.03, 'Cep'],
    ['Zeta Cep', 22.181, 58.201, 3.39, 1.56, 'Cep'], ['Iota Cep', 22.828, 66.200, 3.50, 1.05, 'Cep'],
    ['Eltanin', 17.943, 51.489, 2.24, 1.52, 'Dra'], ['Rastaban', 17.507, 52.301, 2.79, 0.98, 'Dra'],
    ['Kuma', 17.537, 55.184, 4.86, 0.26, 'Dra'], ['Grumium', 17.892, 56.873, 3.73, 1.18, 'Dra'],
    ['Athebyne', 16.399, 61.514, 2.73, 0.91, 'Dra'], ['Aldhibah', 17.147, 65.715, 3.17, -0.12, 'Dra'],
    ['Edasich', 15.415, 58.966, 3.29, 1.17, 'Dra'], ['Thuban', 14.073, 64.376, 3.67, -0.05, 'Dra'],
    ['Gianfar', 11.523, 69.331, 3.82, 1.62, 'Dra'], ['Mirfak', 3.405, 49.861, 1.79, 0.48, 'Per'],
    ['Algol', 3.136, 40.956, 2.12, -0.05, 'Per'], ['Zeta Per', 3.902, 31.884, 2.85, 0.12, 'Per'],
    ['Epsilon Per', 3.964, 40.010, 2.89, -0.18, 'Per'], ['Gamma Per', 3.080, 53.506, 2.91, 0.70, 'Per'],
    ['Delta Per', 3.715, 47.788, 3.01, -0.13, 'Per'], ['Eta Per', 2.845, 55.895, 3.77, 1.69, 'Per'],
    ['Capella', 5.278, 45.998, 0.08, 0.80, 'Aur'], ['Menkalinan', 5.992, 44.947, 1.90, 0.03, 'Aur'],
    ['Mahasim', 5.995, 37.213, 2.62, -0.08, 'Aur'], ['Hassaleh', 4.950, 33.166, 2.69, 1.53, 'Aur'],
    ['Elnath', 5.438, 28.607, 1.65, -0.13, 'Tau'], ['Betelgeuse', 5.919, 7.407, 0.45, 1.85, 'Ori'],
    ['Rigel', 5.242, -8.202, 0.18, -0.03, 'Ori'], ['Bellatrix', 5.419, 6.350, 1.64, -0.22, 'Ori'],
    ['Mintaka', 5.533, -0.299, 2.25, -0.22, 'Ori'], ['Alnilam', 5.603, -1.202, 1.69, -0.19, 'Ori'],
    ['Alnitak', 5.679, -1.943, 1.74, -0.21, 'Ori'], ['Saiph', 5.796, -9.670, 2.07, -0.18, 'Ori'],
    ['Meissa', 5.586, 9.934, 3.39, -0.18, 'Ori'], ['Aldebaran', 4.599, 16.509, 0.85, 1.54, 'Tau'],
    ['Alcyone (Pleiades)', 3.791, 24.105, 2.87, -0.09, 'Tau'], ['Tianguan', 5.627, 21.143, 3.00, -0.19, 'Tau'],
    ['Ain', 4.477, 19.180, 3.53, 1.01, 'Tau'], ['Hyadum I', 4.330, 15.628, 3.65, 0.99, 'Tau'],
    ['Pollux', 7.755, 28.026, 1.14, 1.00, 'Gem'], ['Castor', 7.577, 31.888, 1.58, 0.03, 'Gem'],
    ['Alhena', 6.629, 16.399, 1.93, 0.00, 'Gem'], ['Tejat', 6.383, 22.514, 2.87, 1.64, 'Gem'],
    ['Mebsuta', 6.732, 25.131, 3.06, 1.40, 'Gem'], ['Wasat', 7.335, 21.982, 3.53, 0.34, 'Gem'],
    ['Sirius', 6.752, -16.716, -1.46, 0.00, 'CMa'], ['Mirzam', 6.378, -17.956, 1.98, -0.24, 'CMa'],
    ['Procyon', 7.655, 5.225, 0.34, 0.42, 'CMi'], ['Gomeisa', 7.452, 8.289, 2.89, -0.09, 'CMi'],
    ['Regulus', 10.139, 11.967, 1.36, -0.11, 'Leo'], ['Denebola', 11.818, 14.572, 2.14, 0.09, 'Leo'],
    ['Algieba', 10.333, 19.842, 2.01, 1.15, 'Leo'], ['Zosma', 11.235, 20.524, 2.56, 0.12, 'Leo'],
    ['Chertan', 11.237, 15.430, 3.33, -0.01, 'Leo'], ['Adhafera', 10.278, 23.417, 3.44, 0.31, 'Leo'],
    ['Rasalas', 9.879, 26.007, 3.88, 1.22, 'Leo'], ['Algenubi', 9.764, 23.774, 2.98, 0.80, 'Leo'],
    ['Eta Leo', 10.122, 16.763, 3.48, -0.03, 'Leo'], ['Arcturus', 14.261, 19.182, -0.05, 1.23, 'Boo'],
    ['Izar', 14.750, 27.074, 2.35, 0.97, 'Boo'], ['Muphrid', 13.911, 18.398, 2.68, 0.58, 'Boo'],
    ['Seginus', 14.535, 38.308, 3.04, 0.19, 'Boo'], ['Nekkar', 15.032, 40.391, 3.49, 0.97, 'Boo'],
    ['Delta Boo', 15.258, 33.315, 3.46, 0.95, 'Boo'], ['Rho Boo', 14.531, 30.371, 3.57, 1.30, 'Boo'],
    ['Alphecca', 15.578, 26.715, 2.22, -0.02, 'CrB'], ['Nusakan', 15.464, 29.106, 3.66, 0.27, 'CrB'],
    ['Spica', 13.420, -11.161, 0.98, -0.23, 'Vir'], ['Vindemiatrix', 13.036, 10.959, 2.85, 0.94, 'Vir'],
    ['Porrima', 12.694, -1.449, 2.74, 0.36, 'Vir'], ['Vega', 18.616, 38.784, 0.03, 0.00, 'Lyr'],
    ['Sheliak', 18.835, 33.363, 3.52, 0.00, 'Lyr'], ['Sulafat', 18.982, 32.690, 3.25, -0.05, 'Lyr'],
    ['Delta2 Lyr', 18.908, 36.899, 4.22, 1.67, 'Lyr'], ['Zeta Lyr', 18.746, 37.605, 4.34, 0.19, 'Lyr'],
    ['Deneb', 20.690, 45.280, 1.25, 0.09, 'Cyg'], ['Sadr', 20.370, 40.257, 2.23, 0.67, 'Cyg'],
    ['Gienah Cyg', 20.770, 33.970, 2.48, 1.03, 'Cyg'], ['Fawaris', 19.750, 45.131, 2.86, -0.03, 'Cyg'],
    ['Albireo', 19.512, 27.960, 3.05, 1.13, 'Cyg'], ['Altair', 19.846, 8.868, 0.76, 0.22, 'Aql'],
    ['Tarazed', 19.771, 10.613, 2.72, 1.52, 'Aql'], ['Alshain', 19.922, 6.407, 3.71, 0.86, 'Aql'],
    ['Okab', 19.090, 13.863, 2.99, 0.01, 'Aql'], ['Theta Aql', 20.188, -0.821, 3.24, -0.07, 'Aql'],
    ['Kornephoros', 16.504, 21.490, 2.78, 0.94, 'Her'], ['Zeta Her', 16.688, 31.603, 2.81, 0.65, 'Her'],
    ['Pi Her', 17.251, 36.809, 3.16, 1.44, 'Her'], ['Eta Her', 16.715, 38.922, 3.48, 0.92, 'Her'],
    ['Epsilon Her', 17.005, 30.926, 3.92, -0.01, 'Her'], ['Rasalgethi', 17.244, 14.390, 3.31, 1.44, 'Her'],
    ['Rasalhague', 17.582, 12.560, 2.08, 0.15, 'Oph'], ['Cebalrai', 17.724, 4.567, 2.77, 1.16, 'Oph'],
    ['Markab', 23.079, 15.205, 2.49, -0.04, 'Peg'], ['Scheat', 23.063, 28.083, 2.44, 1.67, 'Peg'],
    ['Algenib', 0.220, 15.184, 2.83, -0.23, 'Peg'], ['Enif', 21.736, 9.875, 2.38, 1.52, 'Peg'],
    ['Homam', 22.691, 10.831, 3.41, -0.09, 'Peg'], ['Matar', 22.717, 30.221, 2.93, 0.86, 'Peg'],
    ['Alpheratz', 0.140, 29.091, 2.07, -0.11, 'And'], ['Mirach', 1.162, 35.621, 2.07, 1.58, 'And'],
    ['Almach', 2.065, 42.330, 2.10, 1.37, 'And'], ['Delta And', 0.655, 30.861, 3.27, 1.28, 'And'],
    ['Hamal', 2.120, 23.462, 2.01, 1.15, 'Ari'], ['Sheratan', 1.911, 20.808, 2.64, 0.13, 'Ari'],
    ['Mesarthim', 1.892, 19.294, 3.88, -0.04, 'Ari'], ['Sualocin', 20.660, 15.912, 3.77, -0.06, 'Del'],
    ['Rotanev', 20.626, 14.595, 3.63, 0.44, 'Del'], ['Alderamin-Ref', 20.000, 19.492, 3.47, 1.57, 'Sge']
]);
export const CONSTELLATION_LINES = Object.freeze([
    ['Polaris', 'Yildun'], ['Yildun', 'Urodelus'], ['Urodelus', 'Alifa'],
    ['Alifa', 'Kochab'], ['Kochab', 'Pherkad'], ['Pherkad', 'Anwar'], ['Anwar', 'Alifa'],
    ['Dubhe', 'Merak'], ['Merak', 'Phecda'], ['Phecda', 'Megrez'], ['Megrez', 'Dubhe'],
    ['Megrez', 'Alioth'], ['Alioth', 'Mizar'], ['Mizar', 'Alkaid'],
    ['Caph', 'Schedar'], ['Schedar', 'Gamma Cas'], ['Gamma Cas', 'Ruchbah'], ['Ruchbah', 'Segin'],
    ['Alderamin', 'Alfirk'], ['Alfirk', 'Errai'], ['Errai', 'Iota Cep'],
    ['Iota Cep', 'Zeta Cep'], ['Zeta Cep', 'Alderamin'], ['Alfirk', 'Iota Cep'],
    ['Eltanin', 'Rastaban'], ['Rastaban', 'Kuma'], ['Kuma', 'Grumium'], ['Grumium', 'Eltanin'],
    ['Grumium', 'Aldhibah'], ['Aldhibah', 'Athebyne'], ['Athebyne', 'Edasich'],
    ['Edasich', 'Thuban'], ['Thuban', 'Gianfar'],
    ['Eta Per', 'Gamma Per'], ['Gamma Per', 'Mirfak'], ['Mirfak', 'Delta Per'],
    ['Delta Per', 'Epsilon Per'], ['Epsilon Per', 'Zeta Per'], ['Mirfak', 'Algol'],
    ['Capella', 'Menkalinan'], ['Menkalinan', 'Mahasim'], ['Mahasim', 'Elnath'],
    ['Elnath', 'Hassaleh'], ['Hassaleh', 'Capella'],
    ['Meissa', 'Betelgeuse'], ['Meissa', 'Bellatrix'], ['Betelgeuse', 'Bellatrix'],
    ['Betelgeuse', 'Alnitak'], ['Bellatrix', 'Mintaka'], ['Mintaka', 'Alnilam'],
    ['Alnilam', 'Alnitak'], ['Mintaka', 'Rigel'], ['Alnitak', 'Saiph'], ['Rigel', 'Saiph'],
    ['Elnath', 'Ain'], ['Ain', 'Hyadum I'], ['Hyadum I', 'Aldebaran'], ['Aldebaran', 'Tianguan'],
    ['Castor', 'Pollux'], ['Castor', 'Mebsuta'], ['Mebsuta', 'Tejat'],
    ['Pollux', 'Wasat'], ['Wasat', 'Alhena'],
    ['Sirius', 'Mirzam'], ['Procyon', 'Gomeisa'],
    ['Rasalas', 'Algenubi'], ['Algenubi', 'Adhafera'], ['Adhafera', 'Algieba'],
    ['Algieba', 'Eta Leo'], ['Eta Leo', 'Regulus'], ['Regulus', 'Chertan'],
    ['Chertan', 'Denebola'], ['Denebola', 'Zosma'], ['Zosma', 'Algieba'], ['Zosma', 'Chertan'],
    ['Arcturus', 'Muphrid'], ['Arcturus', 'Izar'], ['Izar', 'Delta Boo'],
    ['Delta Boo', 'Nekkar'], ['Nekkar', 'Seginus'], ['Seginus', 'Rho Boo'], ['Rho Boo', 'Arcturus'],
    ['Spica', 'Porrima'], ['Porrima', 'Vindemiatrix'],
    ['Vega', 'Zeta Lyr'], ['Zeta Lyr', 'Delta2 Lyr'], ['Delta2 Lyr', 'Sulafat'],
    ['Sulafat', 'Sheliak'], ['Sheliak', 'Zeta Lyr'],
    ['Deneb', 'Sadr'], ['Sadr', 'Albireo'], ['Fawaris', 'Sadr'], ['Sadr', 'Gienah Cyg'],
    ['Tarazed', 'Altair'], ['Altair', 'Alshain'], ['Altair', 'Okab'], ['Alshain', 'Theta Aql'],
    ['Eta Her', 'Pi Her'], ['Pi Her', 'Epsilon Her'], ['Epsilon Her', 'Zeta Her'],
    ['Zeta Her', 'Eta Her'], ['Zeta Her', 'Kornephoros'],
    ['Markab', 'Scheat'], ['Scheat', 'Alpheratz'], ['Alpheratz', 'Algenib'], ['Algenib', 'Markab'],
    ['Markab', 'Homam'], ['Homam', 'Enif'], ['Scheat', 'Matar'],
    ['Alpheratz', 'Delta And'], ['Delta And', 'Mirach'], ['Mirach', 'Almach'],
    ['Hamal', 'Sheratan'], ['Sheratan', 'Mesarthim']
]);

export const CONSTELLATION_NAMES = Object.freeze({
    UMi: 'Ursa Minor', UMa: 'Ursa Major', Cas: 'Cassiopeia', Cep: 'Cepheus',
    Dra: 'Draco', Per: 'Perseus', Aur: 'Auriga', Ori: 'Orion', Tau: 'Taurus',
    Gem: 'Gemini', CMa: 'Canis Major', Leo: 'Leo', Boo: 'Boötes',
    Lyr: 'Lyra', Cyg: 'Cygnus', Aql: 'Aquila', Her: 'Hercules',
    Peg: 'Pegasus', And: 'Andromeda', Ari: 'Aries'
});
export function dayOfYearToDate(year, doy) {
    const d = new Date(Date.UTC(year, 0, 1));
    d.setUTCDate(Math.floor(doy));
    return d;
}

export function computeJulianDate(year, doy, localHour, tzOffset = -9) {
    const d = dayOfYearToDate(year, doy);
    const utcHour = localHour - tzOffset;
    let Y = d.getUTCFullYear();
    let M = d.getUTCMonth() + 1;
    const day = d.getUTCDate() + utcHour / 24.0;
    if (M <= 2) { Y -= 1; M += 12; }
    const A = Math.floor(Y / 100);
    const B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + day + B - 1524.5;
}

export function eqToCelestialVec(raRad, decRad, radius = 1) {
    const cosD = Math.cos(decRad);
    return {
        x: radius * cosD * Math.sin(raRad),
        y: radius * Math.sin(decRad),
        z: radius * cosD * Math.cos(raRad)
    };
}

export function eqToHorizontalVec(raRad, decRad, latRad, lstRad) {
    const H = lstRad - raRad;
    const sinD = Math.sin(decRad), cosD = Math.cos(decRad);
    const sinL = Math.sin(latRad), cosL = Math.cos(latRad);
    const x = -cosD * Math.sin(H);
    const y = cosD * Math.cos(H) * cosL + sinD * sinL;
    const z = cosD * Math.cos(H) * sinL - sinD * cosL;
    const len = Math.hypot(x, y, z) || 1;
    return { x: x / len, y: y / len, z: z / len };
}

export function getMoonPhaseName(cycle) {
    if (cycle < 0.03 || cycle >= 0.97) return 'New Moon';
    if (cycle < 0.22) return 'Waxing Crescent';
    if (cycle < 0.28) return 'First Quarter';
    if (cycle < 0.47) return 'Waxing Gibbous';
    if (cycle < 0.53) return 'Full Moon';
    if (cycle < 0.72) return 'Waning Gibbous';
    if (cycle < 0.78) return 'Last Quarter';
    return 'Waning Crescent';
}

export function bvToRGB(bv) {
    const c = Math.max(-0.4, Math.min(2.0, bv));
    let r = 1, g = 1, b = 1;
    if (c < 0.0) {
        const t = (c + 0.4) / 0.4;
        r = 0.62 + 0.38 * t; g = 0.74 + 0.26 * t; b = 1.0;
    } else if (c < 0.4) {
        const t = c / 0.4;
        r = 1.0; g = 1.0 - 0.05 * t; b = 1.0 - 0.14 * t;
    } else if (c < 1.0) {
        const t = (c - 0.4) / 0.6;
        r = 1.0; g = 0.95 - 0.18 * t; b = 0.86 - 0.42 * t;
    } else {
        const t = (c - 1.0) / 1.0;
        r = 1.0; g = 0.77 - 0.30 * t; b = 0.44 - 0.28 * t;
    }
    return [r, g, b];
}

export function mulberry32(seed) {
    let s = seed | 0;
    return function () {
        s = (s + 0x6D2B79F5) | 0;
        let t = Math.imul(s ^ (s >>> 15), s | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function getSeasonLabel(doy) {
    if (doy >= 335 || doy < 60) return 'Winter';
    if (doy < 152) return 'Spring';
    if (doy < 244) return 'Summer';
    return 'Autumn';
}

export function formatHours(h) {
    const wrapped = ((h % 24) + 24) % 24;
    const hr = Math.floor(wrapped);
    const mn = Math.floor((wrapped - hr) * 60);
    return `${String(hr).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
}

export function createAlaskanSkyState(opts = {}) {
    return {
        enabled: opts.enabled !== false,
        locationName: opts.locationName || 'Fairbanks, AK',
        lat: opts.lat ?? 64.8378,
        lon: opts.lon ?? -147.7164,
        tzOffset: opts.tzOffset ?? -9,
        year: opts.year ?? 2026,
        dayOfYear: opts.dayOfYear ?? 355,
        localHour: opts.localHour ?? 23.5,
        isPlaying: Boolean(opts.isPlaying),
        speedMode: opts.speedMode ?? 900,
        kpIndex: opts.kpIndex ?? 5.5,
        auroraBrightness: opts.auroraBrightness ?? 1.15,
        auroraSpeed: opts.auroraSpeed ?? 1.0,
        auroraHeightScale: opts.auroraHeightScale ?? 1.0,
        auroraPalette: opts.auroraPalette || 'classic',
        moonManual: Boolean(opts.moonManual),
        manualPhase: opts.manualPhase ?? 0.38,
        moonScale: opts.moonScale ?? 2.2,
        starExposure: opts.starExposure ?? 1.25,
        milkyWayIntensity: opts.milkyWayIntensity ?? 1.0,
        haze: opts.haze ?? 0.2,
        starFlareIntensity: opts.starFlareIntensity ?? 1.15,
        starFlareScale: opts.starFlareScale ?? 1.10,
        starFlareMode: opts.starFlareMode ?? 0,
        starAtlasSource: opts.starAtlasSource || 'Built-in 4×4',
        showConstellations: opts.showConstellations !== false,
        showStarLabels: opts.showStarLabels !== false,
        showGrid: Boolean(opts.showGrid),
        showCompass: opts.showCompass !== false,
        ephem: null
    };
}

export function updateEphemeris(state) {
    const jd = computeJulianDate(state.year ?? 2026, state.dayOfYear ?? 355, state.localHour ?? 23.5, state.tzOffset ?? -9);
    const d = jd - 2451545.0;

    let gmstDeg = (280.46061837 + 360.98564736629 * d) % 360;
    if (gmstDeg < 0) gmstDeg += 360;
    let lstDeg = (gmstDeg + (state.lon ?? -147.7164)) % 360;
    if (lstDeg < 0) lstDeg += 360;
    const lstRad = lstDeg * SKY_DEG2RAD;
    const obliq = (23.4393 - 0.0000003563 * d) * SKY_DEG2RAD;

    const sunM = ((357.5291 + 0.98560028 * d) % 360) * SKY_DEG2RAD;
    const sunL = ((280.4665 + 0.98564736 * d) % 360) * SKY_DEG2RAD;
    const sunLon = sunL + (1.9148 * Math.sin(sunM) + 0.0200 * Math.sin(2 * sunM)) * SKY_DEG2RAD;
    const sunRA = Math.atan2(Math.cos(obliq) * Math.sin(sunLon), Math.cos(sunLon));
    const sunDec = Math.asin(Math.sin(obliq) * Math.sin(sunLon));

    const L0 = (218.316 + 13.176396 * d) * SKY_DEG2RAD;
    const Mm = (134.963 + 13.064993 * d) * SKY_DEG2RAD;
    const F  = (93.272  + 13.229350 * d) * SKY_DEG2RAD;
    const D  = (297.850 + 12.190749 * d) * SKY_DEG2RAD;

    const moonLon = L0 + (
        6.289 * Math.sin(Mm) + 1.274 * Math.sin(2 * D - Mm) +
        0.658 * Math.sin(2 * D) + 0.214 * Math.sin(2 * Mm) - 0.186 * Math.sin(sunM)
    ) * SKY_DEG2RAD;
    const moonLat = (5.128 * Math.sin(F) + 0.280 * Math.sin(Mm + F)) * SKY_DEG2RAD;

    const cosML = Math.cos(moonLat), sinML = Math.sin(moonLat);
    const moonRA = Math.atan2(
        Math.sin(moonLon) * cosML * Math.cos(obliq) - sinML * Math.sin(obliq),
        Math.cos(moonLon) * cosML
    );
    const moonDec = Math.asin(sinML * Math.cos(obliq) + cosML * Math.sin(obliq) * Math.sin(moonLon));

    let elong = (moonLon - sunLon) % (2 * Math.PI);
    if (elong < 0) elong += 2 * Math.PI;
    const trueCycle = elong / (2 * Math.PI);
    const activeCycle = state.moonManual ? (state.manualPhase ?? 0.38) : trueCycle;
    const phaseFrac = 0.5 * (1 - Math.cos(activeCycle * 2 * Math.PI));

    const latRad = (state.lat ?? 64.8378) * SKY_DEG2RAD;
    const sunDir = eqToHorizontalVec(sunRA, sunDec, latRad, lstRad);
    let moonDir = eqToHorizontalVec(moonRA, moonDec, latRad, lstRad);
    if (state.moonManual && moonDir.y < 0.18) {
        const az = 148 * SKY_DEG2RAD, alt = 32 * SKY_DEG2RAD;
        moonDir = { x: Math.cos(alt) * Math.sin(az), y: Math.sin(alt), z: -Math.cos(alt) * Math.cos(az) };
    }

    const clamp1 = (v) => Math.max(-1, Math.min(1, v));
    const sunAltDeg = Math.asin(clamp1(sunDir.y)) * SKY_RAD2DEG;
    const moonAltDeg = Math.asin(clamp1(moonDir.y)) * SKY_RAD2DEG;
    let moonAzDeg = Math.atan2(moonDir.x, -moonDir.z) * SKY_RAD2DEG;
    if (moonAzDeg < 0) moonAzDeg += 360;

    state.ephem = {
        jd, lstRad, sunRA, sunDec, sunAltDeg, sunDir,
        moonRA, moonDec, moonAltDeg, moonAzDeg, moonDir,
        moonPhaseFrac: phaseFrac,
        moonCycle: activeCycle,
        moonPhaseName: getMoonPhaseName(activeCycle),
        moonWorldPos: { x: moonDir.x * 540, y: moonDir.y * 540, z: moonDir.z * 540 }
    };
    return state.ephem;
}

export function buildSkyExportJson(state, zHex = '#02040a', hHex = '#081426', aHex = '#28ff8c') {
    const ep = state.ephem || updateEphemeris(state);
    const dObj = dayOfYearToDate(state.year ?? 2026, state.dayOfYear ?? 355);
    const r3 = (n) => Number((n || 0).toFixed(3));
    return {
        studio: 'AlaskanNightSkyStudio',
        observer: {
            location: state.locationName,
            latitude: r3(state.lat),
            longitude: r3(state.lon),
            date: `${state.year ?? 2026}-${String(dObj.getUTCMonth() + 1).padStart(2, '0')}-${String(dObj.getUTCDate()).padStart(2, '0')}`,
            localTimeAKST: formatHours(state.localHour),
            julianDate: Number(ep.jd.toFixed(4)),
            lstHours: r3((ep.lstRad * SKY_RAD2DEG) / 15)
        },
        sun: { direction: [r3(ep.sunDir.x), r3(ep.sunDir.y), r3(ep.sunDir.z)], altitudeDeg: r3(ep.sunAltDeg) },
        moon: {
            phaseName: ep.moonPhaseName, illumination: r3(ep.moonPhaseFrac), synodicCycle: r3(ep.moonCycle),
            direction: [r3(ep.moonDir.x), r3(ep.moonDir.y), r3(ep.moonDir.z)],
            altitudeDeg: r3(ep.moonAltDeg), azimuthDeg: r3(ep.moonAzDeg),
            luxEstimate: r3(Math.max(0, ep.moonDir.y) * ep.moonPhaseFrac * 0.27)
        },
        aurora: { kpIndex: state.kpIndex, palette: state.auroraPalette, brightness: state.auroraBrightness, bounceColorHex: aHex },
        skyPalette: { zenithHex: zHex, horizonHex: hHex, haze: state.haze, milkyWayIntensity: state.milkyWayIntensity },
        starOptics: {
            atlasGrid: '4x4', atlasSource: state.starAtlasSource,
            flareIntensity: state.starFlareIntensity, flareScale: state.starFlareScale,
            mappingMode: ['auto_spectral', 'clean_spikes', 'chromatic_halo', 'hero_prismatic'][state.starFlareMode || 0]
        }
    };
}

export const AstronomyEngine = {
    SKY_DEG2RAD, SKY_RAD2DEG, SKY_MONTHS,
    ALASKAN_LOCATIONS, AURORA_PALETTES_HEX,
    STAR_CATALOG, CONSTELLATION_LINES, CONSTELLATION_NAMES,
    dayOfYearToDate, computeJulianDate, eqToCelestialVec, eqToHorizontalVec,
    getMoonPhaseName, bvToRGB, mulberry32, getSeasonLabel, formatHours,
    createAlaskanSkyState, updateEphemeris, buildSkyExportJson
};

export default AstronomyEngine;


