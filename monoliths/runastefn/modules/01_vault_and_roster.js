'use strict';

// Permanently baked Base64 asset dictionary (populated automatically on Export)
window.EMBEDDED_ASSETS = window.EMBEDDED_ASSETS || {};

// =========================================================================
// STAGE 4 (0% -> 25%): INDEXEDDB ASSET VAULT & STANDALONE HTML BUNDLER
// =========================================================================
const AssetVault = (() => {
    const DB_NAME = 'RunastefnAssetVault';
    const STORE_NAME = 'images';
    const memoryCache = new Map();

    function openDB() {
        return new Promise((resolve, reject) => {
            if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
            const req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME);
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    async function put(key, dataUrl) {
        memoryCache.set(key, dataUrl);
        try {
            const db = await openDB();
            await new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readwrite');
                tx.objectStore(STORE_NAME).put(dataUrl, key);
                tx.oncomplete = () => resolve();
                tx.onerror = () => reject(tx.error);
            });
        } catch (_) {}
    }

    async function get(key) {
        if (window.EMBEDDED_ASSETS && window.EMBEDDED_ASSETS[key]) {
            return window.EMBEDDED_ASSETS[key];
        }
        if (memoryCache.has(key)) {
            return memoryCache.get(key);
        }
        try {
            const db = await openDB();
            const val = await new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readonly');
                const req = tx.objectStore(STORE_NAME).get(key);
                req.onsuccess = () => resolve(req.result || null);
                req.onerror = () => reject(req.error);
            });
            if (val) memoryCache.set(key, val);
            return val;
        } catch (_) {
            return null;
        }
    }

    async function getAllMap() {
        const combined = Object.assign({}, window.EMBEDDED_ASSETS || {});
        try {
            const db = await openDB();
            await new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readonly');
                const store = tx.objectStore(STORE_NAME);
                const cursorReq = store.openCursor();
                cursorReq.onsuccess = (e) => {
                    const cursor = e.target.result;
                    if (cursor) {
                        combined[cursor.key] = cursor.value;
                        memoryCache.set(cursor.key, cursor.value);
                        cursor.continue();
                    } else {
                        resolve();
                    }
                };
                cursorReq.onerror = () => reject(cursorReq.error);
            });
        } catch (_) {}
        for (const [k, v] of memoryCache.entries()) {
            combined[k] = v;
        }
        return combined;
    }

    return { put, get, getAllMap };
})();

// =========================================================================
// STAGE 2 (0% -> 25%): 20-RIVAL COURT ROSTER & 10 TACTICAL BOARD SKINS
// =========================================================================
const BOARD_SKINS = Object.freeze([
    { id: 'bog-oak', name: '01 · Carved Bog-Oak & Ember', previewImg: 'IMG_4235.jpeg', accent: '#f59e0b' },
    { id: 'draugr-bone', name: '02 · Draugr Bone & Dried Blood', previewImg: 'IMG_4236.jpeg', accent: '#ef4444' },
    { id: 'obsidian-silver', name: '03 · Obsidian Glass & Moon-Silver', previewImg: 'IMG_4237.jpeg', accent: '#cbd5e1' },
    { id: 'frost-steel', name: '04 · Valkyrie Frost-Steel', previewImg: 'IMG_4238.jpeg', accent: '#38bdf8' },
    { id: 'velvet-boudoir', name: '05 · Velvet Boudoir & Rose-Gold', previewImg: 'IMG_4239.jpeg', accent: '#f472b6' },
    { id: 'verdigris-brass', name: '06 · Alchemist Verdigris Brass', previewImg: 'IMG_4240.jpeg', accent: '#10b981' },
    { id: 'cathedral-slate', name: '07 · Ashen Cathedral Slate', previewImg: 'IMG_4241.jpeg', accent: '#eab308' },
    { id: 'wyrm-cinder', name: '08 · Wyrm-Scale & Cinder', previewImg: 'IMG_4242.jpeg', accent: '#f97316' },
    { id: 'ivory-relic', name: '09 · Ivory Relic & Rosary Chain', previewImg: 'IMG_4243.jpeg', accent: '#e7e5e4' },
    { id: 'astral-abyss', name: '10 · Astral Abyss (Endgame)', previewImg: 'IMG_4244.jpeg', accent: '#c084fc' }
]);

const RIVAL_ROSTER = Object.freeze([
    { id: 'soren', num: '01', name: 'Lady Soren', title: 'Wolf-Crested Valkyrie', portraitImg: 'watermarked_img_5982208604769690134.jpg', defaultSkin: 'bog-oak', primary: '#2d1118', secondary: '#0d070a', aura: 'rgba(225, 29, 72, 0.32)', taunt: '“Another horn, little lord? Your vowels are trembling.”' },
    { id: 'freja', num: '02', name: 'Lady Freja', title: 'The Blood-Mead Matriarch', portraitImg: 'IMG_4215.jpeg', defaultSkin: 'velvet-boudoir', primary: '#3b0f19', secondary: '#120609', aura: 'rgba(220, 38, 38, 0.35)', taunt: '“Lean closer to the hearth… let me pour your forfeit.”' },
    { id: 'astrid', num: '03', name: 'Sister Astrid', title: 'Fallen Abbess of the Ash-Choir', portraitImg: 'IMG_4216.jpeg', defaultSkin: 'cathedral-slate', primary: '#1f1824', secondary: '#09070c', aura: 'rgba(168, 85, 247, 0.25)', taunt: '“Forgive me, Father, for the consonant trap I am about to lay.”' },
    { id: 'brynhild', num: '04', name: 'Valkyrie Brynhild', title: 'Shieldmaiden Off-Duty', portraitImg: 'IMG_4217.jpeg', defaultSkin: 'wyrm-cinder', primary: '#2b1b14', secondary: '#0d0806', aura: 'rgba(249, 115, 22, 0.28)', taunt: '“D-don’t stare at my cloak! Watch the rune stave, whelp!”' },
    { id: 'morrigan', num: '05', name: 'Morrigan', title: 'The Raven-Feather Seeress', portraitImg: 'IMG_4218.jpeg', defaultSkin: 'astral-abyss', primary: '#161329', secondary: '#070612', aura: 'rgba(139, 92, 246, 0.34)', taunt: '“My ravens already whispered your final three shifts.”' },
    { id: 'ylva', num: '06', name: 'Countess Ylva', title: 'Pale Heiress of Frost-Keep', portraitImg: 'IMG_4220.jpeg', defaultSkin: 'frost-steel', primary: '#102233', secondary: '#060d14', aura: 'rgba(56, 189, 248, 0.3)', taunt: '“How quaint—you think a common three-rune root can pierce my court?”' },
    { id: 'helga', num: '07', name: 'Helga', title: 'The Forge-Master’s Daughter', portraitImg: 'IMG_4221.jpeg', defaultSkin: 'wyrm-cinder', primary: '#33160c', secondary: '#120704', aura: 'rgba(234, 88, 12, 0.36)', taunt: '“Careful—this iron stave bites harder than the forge!”' },
    { id: 'sigrid', num: '08', name: 'Sigrid', title: 'The Chained Oracle of Wyrd', portraitImg: 'IMG_4222.jpeg', defaultSkin: 'obsidian-silver', primary: '#112426', secondary: '#060e10', aura: 'rgba(45, 212, 191, 0.28)', taunt: '“Blindfolded, yet I see every dead end you walk toward.”' },
    { id: 'thyra', num: '09', name: 'Thyra', title: 'Fenrir’s Hound-Mistress', portraitImg: 'IMG_4223.jpeg', defaultSkin: 'draugr-bone', primary: '#291811', secondary: '#0d0705', aura: 'rgba(217, 119, 6, 0.3)', taunt: '“Run if you like, little hare—my wolves love a cornered prey.”' },
    { id: 'eira', num: '10', name: 'Eira', title: 'The Alchemist of Black Nightshade', portraitImg: 'IMG_4224.jpeg', defaultSkin: 'verdigris-brass', primary: '#0f291e', secondary: '#05120c', aura: 'rgba(16, 185, 129, 0.34)', taunt: '“Oops—mind the fumes! That draught might make you dizzy.”' },
    { id: 'gudrun', num: '11', name: 'Gudrun', title: 'Corsair Queen of the Iron Fjords', portraitImg: 'IMG_4225.jpeg', defaultSkin: 'bog-oak', primary: '#16222b', secondary: '#070c10', aura: 'rgba(245, 158, 11, 0.28)', taunt: '“Drink up, landlubber—the sea claims those who hesitate!”' },
    { id: 'svala', num: '12', name: 'Svala', title: 'The Doll-Jointed Clockwork Maiden', portraitImg: 'IMG_4226.jpeg', defaultSkin: 'verdigris-brass', primary: '#261e16', secondary: '#0c0906', aura: 'rgba(251, 191, 36, 0.3)', taunt: '“Tick… tock… my runic core calculates a 99.4% checkmate.”' },
    { id: 'ragna', num: '13', name: 'Ragna', title: 'Berserker Countess of the Crimson Jarl', portraitImg: 'IMG_4227.jpeg', defaultSkin: 'draugr-bone', primary: '#331111', secondary: '#120505', aura: 'rgba(239, 68, 68, 0.36)', taunt: '“Hah! Finally a rival with enough spine to reach five runes!”' },
    { id: 'liv', num: '14', name: 'Liv', title: 'The Whispering Courtesan of Uppsal', portraitImg: 'IMG_4228.jpeg', defaultSkin: 'velvet-boudoir', primary: '#361024', secondary: '#12050c', aura: 'rgba(244, 114, 182, 0.36)', taunt: '“One more misstep, darling, and you owe me far more than ale…”' },
    { id: 'hilda', num: '15', name: 'Hilda', title: 'The Plague-Doctor Inquisitor', portraitImg: 'IMG_4229.jpeg', defaultSkin: 'cathedral-slate', primary: '#181c20', secondary: '#07090b', aura: 'rgba(148, 163, 184, 0.26)', taunt: '“Every illegal consonant is a sin—and I love issuing penance.”' },
    { id: 'solveig', num: '16', name: 'Solveig', title: 'The Hearth-Warden’s Widow', portraitImg: 'IMG_4230.jpeg', defaultSkin: 'ivory-relic', primary: '#261b14', secondary: '#0d0906', aura: 'rgba(217, 119, 6, 0.25)', taunt: '“Stay by the fire a little longer… there is no rush to lose.”' },
    { id: 'kara', num: '17', name: 'Kára', title: 'Storm-Caller of the Valkyrie Choir', portraitImg: 'IMG_4231.jpeg', defaultSkin: 'frost-steel', primary: '#111d30', secondary: '#060a12', aura: 'rgba(96, 165, 250, 0.38)', taunt: '“Thunder answers my runes! Let’s see your stave weather the gale!”' },
    { id: 'ingrid', num: '18', name: 'Ingrid', title: 'The Tax-Collector of the Obsidian Crown', portraitImg: 'IMG_4232.jpeg', defaultSkin: 'ivory-relic', primary: '#241b12', secondary: '#0b0805', aura: 'rgba(234, 179, 8, 0.3)', taunt: '“Your draught debt is compounding with interest, Lord Valen.”' },
    { id: 'disa', num: '19', name: 'Disa', title: 'The Barrow-Wight Princess', portraitImg: 'IMG_4233.jpeg', defaultSkin: 'obsidian-silver', primary: '#0f2424', secondary: '#050d0d', aura: 'rgba(52, 211, 153, 0.3)', taunt: '“Join me in the quiet dark… where no legal shifts remain…”' },
    { id: 'skadi', num: '20', name: 'Queen Skadi', title: 'Sovereign of the Endless Winter', portraitImg: 'IMG_4234.jpeg', defaultSkin: 'frost-steel', primary: '#122036', secondary: '#060b14', aura: 'rgba(125, 211, 252, 0.38)', taunt: '“Kneel before the winter throne. Your chain ends in frost.”' }
]);
