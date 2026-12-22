/**
 * The four opponents, drawn in a 100 x 100 box. Each has a set of features for every
 * mood, and the stylesheet shows the one that fits.
 */
import type { Mood } from "../banter"
import type { Level } from "../engine/think"

type Drawing = Readonly<Record<Mood | "body", string>>

const DRAWINGS: Readonly<Record<Level, Drawing>> = {
  easy: {
    body: `
      <circle cx="50" cy="53" r="37" fill="#c67f2a"/><circle cx="50" cy="49" r="37" fill="#f3b95c"/>
      <path d="M22 36a32 32 0 0 1 22-18" fill="none" stroke="#ffe0a3" stroke-width="5" stroke-linecap="round"/>
      <g fill="#8a4f1d"><circle cx="64" cy="22" r="4"/><circle cx="24" cy="62" r="4"/><circle cx="77" cy="64" r="3.5"/><circle cx="50" cy="78" r="3"/></g>
      <g fill="#f58d7a" opacity=".75"><ellipse cx="27" cy="54" rx="6" ry="4"/><ellipse cx="73" cy="54" rx="6" ry="4"/></g>`,
    calm: `
      <g fill="#3b2412"><circle cx="37" cy="44" r="5.5"/><circle cx="63" cy="42" r="5.5"/></g>
      <g fill="#fff"><circle cx="39" cy="42" r="2"/><circle cx="65" cy="40" r="2"/></g>
      <path d="M41 59q9 9 18 0" fill="none" stroke="#3b2412" stroke-width="4" stroke-linecap="round"/>`,
    pleased: `
      <path d="M31 45q6-8 12 0M57 45q6-8 12 0" fill="none" stroke="#3b2412" stroke-width="4" stroke-linecap="round"/>
      <path d="M37 56h26a13 13 0 0 1-26 0z" fill="#3b2412"/><path d="M43 65a9 9 0 0 1 14 0 13 13 0 0 1-14 0z" fill="#f4796b"/>`,
    upset: `
      <g fill="#fff"><circle cx="37" cy="43" r="8"/><circle cx="63" cy="43" r="8"/></g>
      <g fill="#3b2412"><circle cx="37" cy="43" r="3.5"/><circle cx="63" cy="43" r="3.5"/><ellipse cx="50" cy="63" rx="5" ry="6.5"/></g>`,
    drowsy: `
      <path d="M31 44h12M57 42h12" stroke="#3b2412" stroke-width="4" stroke-linecap="round"/>
      <path d="M33 47a4.5 4.5 0 0 0 8 0zM59 45a4.5 4.5 0 0 0 8 0z" fill="#3b2412"/><path d="M44 62h11" stroke="#3b2412" stroke-width="4" stroke-linecap="round"/>`,
    asleep: `
      <path d="M31 43q6 6 12 0M57 42q6 6 12 0" fill="none" stroke="#3b2412" stroke-width="4" stroke-linecap="round"/><ellipse cx="50" cy="62" rx="4" ry="3" fill="#3b2412"/>`,
  },
  medium: {
    body: `
      <path d="M22 44v10a13 13 0 0 0 13 13M79 36v14a13 13 0 0 1-13 13" fill="none" stroke="#2c8a45" stroke-width="13" stroke-linecap="round"/>
      <rect x="29" y="14" width="42" height="80" rx="21" fill="#2c8a45"/><rect x="29" y="10" width="42" height="80" rx="21" fill="#46b85f"/>
      <path d="M38 24v10M62 76v8M38 74v10" stroke="#8be09a" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M29 30h42v9H29z" fill="#e8455a"/><path d="M71 32l11-5-3 8 5 6-13-3z" fill="#c22f44"/>
      <circle cx="50" cy="10" r="6" fill="#ff8fc0"/><circle cx="50" cy="10" r="2.5" fill="#ffe37a"/>`,
    calm: `
      <g fill="#fff"><circle cx="41" cy="51" r="6.5"/><circle cx="59" cy="51" r="6.5"/></g>
      <g fill="#14351d"><circle cx="42.5" cy="51" r="3"/><circle cx="60.5" cy="51" r="3"/></g>
      <path d="M34 43l12 2M54 41l12-1M43 66q9 3 14-4" fill="none" stroke="#14351d" stroke-width="3.5" stroke-linecap="round"/>`,
    pleased: `
      <path d="M33 47h34v6a8 8 0 0 1-15 2h-4a8 8 0 0 1-15-2z" fill="#14351d"/><path d="M37 50l5 0M56 50l5 0" stroke="#9fd8ff" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M39 64h22a11 11 0 0 1-22 0z" fill="#fff" stroke="#14351d" stroke-width="3" stroke-linejoin="round"/>`,
    upset: `
      <g fill="#fff"><circle cx="41" cy="51" r="7.5"/><circle cx="59" cy="51" r="7.5"/></g>
      <g fill="#14351d"><circle cx="41" cy="52" r="2.5"/><circle cx="59" cy="52" r="2.5"/></g>
      <path d="M41 69q4-5 9 0t9 0" fill="none" stroke="#14351d" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M67 42q6 8 0 10-6-2 0-10z" fill="#8fd6ff"/>`,
    drowsy: `
      <g fill="#fff"><circle cx="41" cy="51" r="6.5"/><circle cx="59" cy="51" r="6.5"/></g>
      <g fill="#14351d"><circle cx="41" cy="53" r="3"/><circle cx="59" cy="53" r="3"/></g>
      <path d="M34 51a7 7 0 0 1 14 0zM52 51a7 7 0 0 1 14 0z" fill="#2c8a45"/><path d="M45 67h11" stroke="#14351d" stroke-width="3.5" stroke-linecap="round"/>`,
    asleep: `
      <path d="M35 51q6 5 12 0M53 51q6 5 12 0" fill="none" stroke="#14351d" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="50" cy="67" rx="4" ry="3" fill="#14351d"/>`,
  },
  hard: {
    body: `
      <path d="M18 14l20 14h24l20-14-4 34v20a28 28 0 0 1-56 0V48z" fill="#4a3572"/>
      <path d="M18 10l20 14h24l20-14-4 34v20a28 28 0 0 1-56 0V44z" fill="#765aa8"/>
      <path d="M34 74a16 16 0 0 1 32 0 20 20 0 0 1-32 0z" fill="#cbb8ea"/>
      <path d="M42 76l4 4 4-4 4 4 4-4" fill="none" stroke="#765aa8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="35" cy="45" r="14" fill="#fff6e0"/><circle cx="65" cy="45" r="14" fill="#fff6e0"/>
      <path d="M44 57l6-6 6 6-6 9z" fill="#f2a93b"/>`,
    calm: `
      <g fill="#241638"><circle cx="35" cy="47" r="6"/><circle cx="65" cy="47" r="6"/></g>
      <path d="M21 45a14 14 0 0 1 28 0zM51 45a14 14 0 0 1 28 0z" fill="#5d4589"/>`,
    pleased: `
      <g fill="#241638"><circle cx="39" cy="47" r="5.5"/><circle cx="69" cy="47" r="5.5"/></g>
      <path d="M21 46a14 14 0 0 1 28 0zM51 40a14 14 0 0 1 28 0z" fill="#5d4589"/>
      <path d="M23 53a14 14 0 0 0 24 0zM53 53a14 14 0 0 0 24 0z" fill="#5d4589"/>
      <path d="M52 27l26-8" stroke="#4a3572" stroke-width="5" stroke-linecap="round"/>
      <circle cx="65" cy="45" r="15.5" fill="none" stroke="#f7c843" stroke-width="3.5"/><path d="M79 52q7 14 0 28" fill="none" stroke="#f7c843" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M57 38l5-5" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
    upset: `
      <g fill="#241638"><circle cx="35" cy="45" r="8.5"/><circle cx="65" cy="45" r="8.5"/></g>
      <g fill="#fff"><circle cx="38" cy="42" r="2.5"/><circle cx="68" cy="42" r="2.5"/></g>
      <path d="M22 28l16-3M78 28l-16-3" stroke="#4a3572" stroke-width="4" stroke-linecap="round"/>`,
    drowsy: `
      <g fill="#241638"><circle cx="35" cy="51" r="5"/><circle cx="65" cy="51" r="5"/></g>
      <path d="M20 50a15 15 0 0 1 30 0zM50 50a15 15 0 0 1 30 0z" fill="#5d4589"/>`,
    asleep: `
      <circle cx="35" cy="45" r="14.5" fill="#5d4589"/><circle cx="65" cy="45" r="14.5" fill="#5d4589"/>
      <path d="M25 48q10 7 20 0M55 48q10 7 20 0" fill="none" stroke="#241638" stroke-width="3.5" stroke-linecap="round"/><path d="M44 57l6-6 6 6-6 9z" fill="#f2a93b"/>`,
  },
  max: {
    body: `
      <rect x="13" y="30" width="74" height="62" rx="16" fill="#0c1226"/><rect x="13" y="26" width="74" height="62" rx="16" fill="#2a3560"/>
      <rect x="21" y="34" width="58" height="46" rx="10" fill="#0c1226"/>
      <path d="M31 27l-4-19 13 9 10-13 10 13 13-9-4 19z" fill="#f7c843"/><path d="M31 27l-1-5h40l-1 5z" fill="#d79a1c"/>
      <circle cx="50" cy="16" r="3" fill="#ff5d73"/>`,
    calm: `
      <path d="M31 52h12M57 52h12M40 68h20" stroke="#5ff0e4" stroke-width="5" stroke-linecap="round"/>`,
    pleased: `
      <path d="M29 43l15 8M71 43l-15 8" stroke="#5ff0e4" stroke-width="6" stroke-linecap="round"/>
      <path d="M32 58h36q-2 17-18 17T32 58z" fill="#5ff0e4"/><path d="M34 65h32M44 59v14M56 59v14" stroke="#0c1226" stroke-width="2.5"/>`,
    upset: `
      <g fill="none" stroke="#ff7d8c" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="37" cy="50" r="5"/><circle cx="63" cy="50" r="5"/><path d="M36 69l6-5 5 6 6-6 5 6 6-5"/></g>`,
    drowsy: `
      <path d="M32 54h10M58 54h10M43 68h14" stroke="#2f9c97" stroke-width="4" stroke-linecap="round"/>`,
    asleep: `
      <path d="M30 53q6 4 12 0M58 53q6 4 12 0M46 68h8" fill="none" stroke="#2b6f78" stroke-width="4" stroke-linecap="round"/>`,
  },
}

const MOODS = ["calm", "pleased", "upset", "drowsy", "asleep"] as const satisfies readonly Mood[]

export function face(level: Level): string {
  const { body, ...moods } = DRAWINGS[level]
  return `<svg class="face" viewBox="0 0 100 100" aria-hidden="true">${body}${MOODS.map((mood) => `<g class="${mood}">${moods[mood]}</g>`).join("")}</svg>`
}
