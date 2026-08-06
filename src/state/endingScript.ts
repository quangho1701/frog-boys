export interface EndingCard {
  ko: string
  en: string
  /** seconds fully visible */
  holdSec: number
  /** seconds for fade in and fade out each */
  fadeSec: number
  /** larger, ceremonial typography (used for the names card) */
  style?: 'names' | 'final'
}

/**
 * Shared factual cards — shown on both paths.
 * Facts follow the 2002 forensic record; no speculation beyond it.
 */
const caseCards: EndingCard[] = [
  {
    ko: '1991년 3월 26일 아침,\n다섯 아이들이 도롱뇽 알을 찾으러\n와룡산에 올랐습니다.',
    en: 'On the morning of March 26, 1991, five boys went up Mt. Waryong to look for salamander eggs.',
    holdSec: 6,
    fadeSec: 2.5,
  },
  {
    ko: '아이들은 집으로 돌아오지 못했습니다.',
    en: 'They never came home.',
    holdSec: 5,
    fadeSec: 2.5,
  },
  {
    ko: '연인원 30만 명이 아이들을 찾았습니다.\n와룡산은 500번 넘게 수색되었습니다.',
    en: '300,000 searchers looked for them. The mountain was searched more than 500 times.',
    holdSec: 6,
    fadeSec: 2.5,
  },
  {
    ko: '11년 6개월이 지난 2002년 9월 26일,\n집에서 2킬로미터 떨어진 산기슭에서\n아이들이 발견되었습니다.',
    en: 'Eleven and a half years later, on September 26, 2002, they were found — two kilometers from home.',
    holdSec: 7,
    fadeSec: 2.5,
  },
  {
    ko: '범인은 아직 밝혀지지 않았습니다.',
    en: 'No one was ever held to answer.',
    holdSec: 5.5,
    fadeSec: 2.5,
  },
  {
    ko: '우철원\n조호연\n김영규\n박찬인\n김종식',
    en: 'Woo Chul-won · Jo Ho-yeon · Kim Yeong-gyu · Park Chan-in · Kim Jong-sik',
    holdSec: 9,
    fadeSec: 3,
    style: 'names',
  },
  {
    ko: '아이들을 기억합니다.',
    en: 'We remember them.',
    holdSec: 7,
    fadeSec: 3.5,
    style: 'final',
  },
]

/** Extra opening card when the player chose to turn back home. */
const villageOpening: EndingCard[] = [
  {
    ko: '여섯 번째 아이, 김태룡은\n어머니의 부름에 집으로 돌아갔습니다.',
    en: 'The sixth boy, Kim Tae-ryong, went home when his mother called.',
    holdSec: 5.5,
    fadeSec: 2.5,
  },
  {
    ko: '모두가 그렇게 운이 좋았던 것은 아닙니다.',
    en: 'Not everyone was so lucky.',
    holdSec: 5.5,
    fadeSec: 2.5,
  },
]

/** Extra opening card when the player followed the five up the mountain. */
const mountainOpening: EndingCard[] = [
  {
    ko: '여기서부터는\n아무도 알지 못합니다.',
    en: 'From here, no one knows.',
    holdSec: 5.5,
    fadeSec: 2.5,
  },
]

export function getEndingScript(choice: 'mountain' | 'village' | null): EndingCard[] {
  if (choice === 'village') return [...villageOpening, ...caseCards]
  return [...mountainOpening, ...caseCards]
}

export const creditsCard = {
  ko: '개구리 소년 사건 (1991–  )',
  en: 'In memory of the boys of Seongseo Elementary School, Daegu.\nThe case remains open.',
}
