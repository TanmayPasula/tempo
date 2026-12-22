// Chess news (headlines and links, never the articles) and tournaments being played right now.
import { useEffect, useState } from 'react';
import { MODE, ask } from '../net/net';
export type News = { title: string; url: string; from: string; at: number };
export type Cast = { name: string; round: string; url: string; live: boolean; at: number; image?: string };
let news: News[] | null = null, casts: Cast[] | null = null;
async function getNews(): Promise<News[]> { if (news) return news; let l: News[] = []; if (MODE === 'cloud') l = await ask('news').then((r) => r.items).catch(() => []); if (!l.length) l = await fetch('./news.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : [])).then((x) => x.items ?? x).catch(() => []); if (l.length) news = l; return l; }
async function getCasts(): Promise<Cast[]> { if (casts) return casts; const r = await fetch('https://lichess.org/api/broadcast/top').then((x) => (x.ok ? x.json() : null)).catch(() => null); const l: Cast[] = (r?.active ?? []).map((x: any) => ({ name: x.tour?.name ?? '', round: x.round?.name ?? '', url: x.round?.url ?? x.tour?.url ?? '', live: !!x.round?.ongoing, at: x.round?.startsAt ?? 0, image: x.tour?.image })).filter((x: Cast) => x.name && /^https:\/\/lichess\.org\//.test(x.url)); if (l.length) casts = l; return l; }
export function useNews() { const [s, setS] = useState<{ news: News[] | null; casts: Cast[] | null }>({ news, casts }); useEffect(() => { void getNews().then((n) => setS((x) => ({ ...x, news: n }))); void getCasts().then((c) => setS((x) => ({ ...x, casts: c }))); }, []); return s; }
