// What people may write to each other. Simple and strict on purpose: players of any age use this.
const flat = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/[1!|]/g, 'i').replace(/0/g, 'o').replace(/[$5]/g, 's').replace(/7/g, 't');
// Stems, so endings are covered. \b keeps ordinary words that contain them.
const BAD = [/\bn[i]+gg?(a|er|uh)s?\b/, /\bf[a]+gg?(o?ts?|y)?\b/, /\bk[i]+kes?\b/, /\bch[i]nks?\b/, /\bsp[i]cs?\b/, /\btrann(y|ies)\b/, /\bretard/, /\brap(e|ed|ist|ing)\b/, /\bkys\b/, /kill\s*(yo)?urself/, /\bfuck/, /\bmotherf/, /\bcunts?\b/, /\bsluts?\b/, /\bwhores?\b/, /\bbitch/, /\bshit/, /\bdick\s?head/, /\bpussy\b/, /\bporn/, /\bcocksuck/, /\bnazis?\b/, /\bhitler\b/, /\bnudes?\b/];
const LINK = /(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|net|org|io|gg|co|me|tv|app|dev|xyz|link|ru|info|ly)\b(\/\S*)?/gi, OK_LINK = /^(https?:\/\/)?(www\.)?(lichess\.org|chess\.com|youtube\.com|youtu\.be|chessbase\.com|fide\.com|wikipedia\.org|en\.wikipedia\.org)(\/|$)/i;
const CONTACT = /[\w.+-]+@[\w-]+\.\w+|(\+?\d[\s().-]?){9,}|\b(snap(chat)?|insta(gram)?|whats\s?app|telegram|discord)\b\s*(is|:|@|=|me|tag|name)/i;
export class Refused extends Error {}
/** Returns the tidied text, or says plainly why it cannot be sent. */
export function check(text: unknown, max: number, links: 'none' | 'some', min = 1): string {
  const s = String(text ?? '').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\u0000-\u0008\u000b-\u001f]/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (s.length < min) throw new Refused(min > 1 ? `Write at least ${min} characters.` : 'Write something first.'); if (s.length > max) throw new Refused(`That is too long. Keep it under ${max} characters.`);
  const f = flat(s), tight = f.replace(/(?<=\b\w)[\s._*-]+(?=\w\b)/g, ''); if (BAD.some((r) => r.test(f) || r.test(tight))) throw new Refused('Please keep it friendly. Change the wording and try again.');
  if (CONTACT.test(s)) throw new Refused('For your safety, Tempo does not allow sharing contact details here.');
  for (const l of s.match(LINK) ?? []) if (links === 'none' || !OK_LINK.test(l)) throw new Refused(links === 'none' ? 'Links are not allowed in chat.' : 'Only links to chess sites, YouTube and Wikipedia are allowed.');
  return s;
}
export function checkName(n: unknown): string { const s = String(n ?? '').trim(); if (!/^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(s)) throw new Refused('Use 3 to 16 letters, numbers or _, starting with a letter.'); const f = flat(s).replace(/_/g, ' '); if (BAD.some((r) => r.test(f) || r.test(f.replace(/ /g, '')))) throw new Refused('Pick a different name.'); if (/^(tempo|admin|mod|moderator|support|stockfish|guest)/i.test(s)) throw new Refused('That name is taken.'); return s; }
