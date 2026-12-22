import { sound } from '../lib/sound';
export const AUD = { load() { sound.unlock(); }, play(kind, mute) { if (mute === true || kind === 'lift') return; void sound.play(kind); } };
