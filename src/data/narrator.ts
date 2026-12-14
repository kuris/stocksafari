import { getAnimalProfile } from './animals'
import type { MarketSnapshot, TimePhaseOverride, WeatherOverride } from '../types/market'

function fmtEok(v: number): string {
  const sign = v > 0 ? '+' : ''
  return `${sign}${v.toLocaleString('ko-KR')}억`
}

export function buildSafariNarrations(
  snap: MarketSnapshot | null,
  phase: Exclude<TimePhaseOverride, 'auto'>,
  weather: Exclude<WeatherOverride, 'auto'>
): Array<{ tag: string; text: string }> {
  if (!snap) {
    return [{ tag: '중계 준비', text: '오늘, 개미들은 어디로 향하고 있을까요? 사파리 시세 데이터를 불러오는 중입니다.' }]
  }

  const { index, breadth, investorFlow, stocks } = snap
  const prefix = snap.isTestData ? '[테스트] ' : ''
  const idxDir =
    index.changeRate >= 1.0
      ? '강세를 보이며 초원 위 동물들이 높은 언덕으로 모이고 있습니다.'
      : index.changeRate > 0.1
        ? '완만한 상승 흐름 속에 평화로운 움직임이 이어집니다.'
        : index.changeRate <= -1.0
          ? '하락세를 보이며 동물들이 낮은 골짜기 지대로 내려오고 있습니다.'
          : index.changeRate < -0.1
            ? '소폭 약세 흐름 속에서 차분히 숨을 고르고 있습니다.'
            : '보합권에서 0% 중앙 초원에 머무르고 있습니다.'

  const topGainer = [...stocks].sort((a, b) => b.changeRate - a.changeRate)[0]
  const topTurnover = [...stocks].sort((a, b) => b.tradingValueEok - a.tradingValueEok)[0]
  const topLoser = [...stocks].sort((a, b) => a.changeRate - b.changeRate)[0]

  const lines: Array<{ tag: string; text: string }> = [
    {
      tag: '시황 중계',
      text: `${prefix}${index.name} 지수는 현재 ${index.closePrice.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}(${index.changeRate > 0 ? '+' : ''}${index.changeRate.toFixed(2)}%)로 ${idxDir}`,
    },
    {
      tag: '수급 속보',
      text: `${prefix}시장 전체 기준 개인 ${fmtEok(investorFlow.personalEok)}, 외국인 ${fmtEok(investorFlow.foreignEok)}, 기관 ${fmtEok(investorFlow.institutionalEok)}, 프로그램 ${fmtEok(investorFlow.programTotalEok)}의 자금 흐름이 관측됩니다.`,
    },
    {
      tag: '종목 분포',
      text: `${prefix}현재 ${snap.market}에서는 상승 ${breadth.rise.toLocaleString()}종목, 보합 ${breadth.steady.toLocaleString()}종목, 하락 ${breadth.fall.toLocaleString()}종목이 초원 곳곳에 자리 잡고 있습니다.`,
    },
  ]

  if (topGainer) {
    const p = getAnimalProfile(topGainer.code, topGainer.name)
    lines.push({
      tag: '선두 동향',
      text: `${prefix}${topGainer.name}(${p.speciesKo})가 ${topGainer.changeRate > 0 ? '+' : ''}${topGainer.changeRate.toFixed(2)}%를 기록하며 높은 언덕 지대에서 시선을 끌고 있습니다.`,
    })
  }

  if (topTurnover) {
    const p = getAnimalProfile(topTurnover.code, topTurnover.name)
    lines.push({
      tag: '거래 활발',
      text: `${prefix}거래대금 상위 ${topTurnover.name}(${p.speciesKo}, 약 ${topTurnover.tradingValueEok.toLocaleString()}억원) 주변으로 프로그램 드론과 발자국 먼지가 활발히 움직입니다.`,
    })
  }

  if (topLoser && topLoser.changeRate < -0.5) {
    const p = getAnimalProfile(topLoser.code, topLoser.name)
    lines.push({
      tag: '약세 관찰',
      text: `${prefix}${topLoser.name}(${p.speciesKo})는 ${topLoser.changeRate.toFixed(2)}%로 낮은 지대로 이동해 차분히 휴식을 취하고 있습니다.`,
    })
  }

  const envMsg =
    phase === 'night'
      ? '밤이 찾아온 증권의 숲, 동물들이 달빛 아래 반딧불과 함께 휴식을 취하고 있습니다.'
      : weather === 'rain'
        ? '빗방울이 내리는 사파리에서 동물들이 빗소리를 들으며 조심스럽게 움직이고 있습니다.'
        : weather === 'windy'
          ? '활발한 거래 열기처럼 시원한 바람이 초원의 들꽃과 나뭇잎을 흔들고 있습니다.'
          : '오늘, 개미들은 어디로 향하고 있을까요? 살아 움직이는 대한민국 증권 생태계입니다.'

  lines.push({ tag: '다큐 내레이션', text: envMsg })

  return lines
}

export function buildSantaNarrations(
  snap: MarketSnapshot | null,
  phase: Exclude<TimePhaseOverride, 'auto'>,
  weather: Exclude<WeatherOverride, 'auto'>
): Array<{ tag: string; text: string }> {
  if (!snap) {
    return [{ tag: '산타 관리인', text: '호호호! 산타마을에 눈이 내리고 있어요. 오늘 증시 선물 보따리를 확인하는 중입니다.' }]
  }

  const { index, breadth, investorFlow, stocks } = snap
  const prefix = snap.isTestData ? '[테스트] ' : ''
  const idxDir =
    index.changeRate >= 1.0
      ? '호호호! 오늘은 눈 덮인 언덕 위로 올라가는 동물들이 많군요!'
      : index.changeRate > 0.1
        ? '따뜻한 햇살 아래 언덕을 향해 발걸음을 옮기는 친구들이 보이네요.'
        : index.changeRate <= -1.0
          ? '오늘은 얼어붙은 연못 쪽에서 차분히 쉬어가는 동물들이 많군요.'
          : index.changeRate < -0.1
            ? '눈 내리는 마을에서 잠시 숨을 고르며 연못가를 산책하고 있어요.'
            : '마을 중앙 크리스마스트리 주변에 친구들이 고르게 모여 있네요.'

  const topGainer = [...stocks].sort((a, b) => b.changeRate - a.changeRate)[0]
  const topTurnover = [...stocks].sort((a, b) => b.tradingValueEok - a.tradingValueEok)[0]

  const lines: Array<{ tag: string; text: string }> = [
    {
      tag: '산타 시황',
      text: `${prefix}${index.name} ${index.closePrice.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}(${index.changeRate > 0 ? '+' : ''}${index.changeRate.toFixed(2)}%) — ${idxDir}`,
    },
    {
      tag: '수급 선물',
      text: `${prefix}${
        investorFlow.foreignEok >= 0
          ? `외국인 독수리들이 마을에 선물(${fmtEok(investorFlow.foreignEok)})을 가져오고 있어요!`
          : `외국인 독수리들이 오늘은 선물 보따리(${fmtEok(investorFlow.foreignEok)})를 잠시 정리 중이네요.`
      } ${
        investorFlow.personalEok >= 0
          ? `개미 요정들은 ${fmtEok(investorFlow.personalEok)} 규모로 부지런히 선물을 모으고 있어요.`
          : `개미 요정들이 오늘은 선물 꾸러미(${fmtEok(investorFlow.personalEok)})를 조금 내려놓고 있네요.`
      }`,
    },
    {
      tag: '마을 분포',
      text: `${prefix}현재 ${snap.market} 산타마을에는 상승 ${breadth.rise.toLocaleString()}종목, 보합 ${breadth.steady.toLocaleString()}종목, 하락 ${breadth.fall.toLocaleString()}종목이 함께하고 있습니다. (기관 ${fmtEok(investorFlow.institutionalEok)}, 프로그램 ${fmtEok(investorFlow.programTotalEok)})`,
    },
  ]

  if (topGainer) {
    const p = getAnimalProfile(topGainer.code, topGainer.name)
    lines.push({
      tag: '언덕 위 친구',
      text: `${prefix}${topGainer.name}(${p.speciesKo})가 ${topGainer.changeRate > 0 ? '+' : ''}${topGainer.changeRate.toFixed(2)}%로 눈 덮인 언덕 위에서 반짝이고 있어요!`,
    })
  }

  if (topTurnover) {
    const p = getAnimalProfile(topTurnover.code, topTurnover.name)
    lines.push({
      tag: '선물 배송',
      text: `${prefix}거래대금 상위 ${topTurnover.name}(${p.speciesKo}, 약 ${topTurnover.tradingValueEok.toLocaleString()}억원) 주변으로 선물 배송 드론들이 바쁘게 날아다녀요.`,
    })
  }

  const envMsg =
    phase === 'night'
      ? '호호호! 밤이 찾아온 산타마을, 반짝이는 트리와 오두막 불빛 아래 오늘도 동물 친구들과 편안하게 시장을 지켜봐요.'
      : weather === 'rain' || weather === 'cloudy'
        ? '포근한 눈송이가 흩날리는 산타마을, 따뜻한 코코아 한 잔과 함께 오늘의 시장 흐름을 살펴보세요.'
        : '호호호! 오늘도 동물 친구들과 함께 따뜻하고 평화롭게 산타마을 시장을 지켜봐요.'

  lines.push({ tag: '산타 관리인', text: envMsg })

  return lines
}

export function pickSantaManagerBubble(
  snap: MarketSnapshot | null,
  phase: Exclude<TimePhaseOverride, 'auto'>,
  step: number
): string {
  if (!snap) return '호호호! 산타마을에 오신 것을 환영해요!'
  const { index, investorFlow, breadth } = snap
  const candidates: string[] = [
    index.changeRate >= 0.5
      ? `호호호! 오늘은 언덕 위로 올라가는 동물들이 많군요! (${index.name} ${index.changeRate > 0 ? '+' : ''}${index.changeRate.toFixed(2)}%)`
      : index.changeRate <= -0.5
        ? `연못가에서 잠시 쉬어가는 친구들도 있네요. (${index.name} ${index.changeRate.toFixed(2)}%)`
        : `마을 중앙에 친구들이 오순도순 모여 있어요! (${index.name} ${index.changeRate >= 0 ? '+' : ''}${index.changeRate.toFixed(2)}%)`,
    investorFlow.personalEok >= 0
      ? `개미 요정들이 선물을 부지런히 나르고 있어요! (개인 ${fmtEok(investorFlow.personalEok)})`
      : `개미 요정들이 오늘은 선물 꾸러미를 조금 내려놓고 있네요. (개인 ${fmtEok(investorFlow.personalEok)})`,
    investorFlow.foreignEok >= 0
      ? `외국인 독수리들이 마을에 선물을 가져오고 있어요! (외국인 ${fmtEok(investorFlow.foreignEok)})`
      : `외국인 독수리들이 하늘을 선회하며 숨을 고르고 있어요. (외국인 ${fmtEok(investorFlow.foreignEok)})`,
    `상승 ${breadth.rise} · 보합 ${breadth.steady} · 하락 ${breadth.fall}, 기관 ${fmtEok(investorFlow.institutionalEok)} 흐름이에요!`,
    phase === 'night'
      ? '반짝이는 밤 불빛 아래 오늘도 편안하게 시장을 지켜봐요!'
      : '오늘도 동물 친구들과 함께 편안하게 시장을 지켜봐요!',
  ]
  return candidates[step % candidates.length]
}

export function buildAquariumNarrations(
  snap: MarketSnapshot | null,
  phase: Exclude<TimePhaseOverride, 'auto'>,
  weather: Exclude<WeatherOverride, 'auto'>
): Array<{ tag: string; text: string }> {
  if (!snap) {
    return [{ tag: '아쿠아리움 큐레이터', text: '푸른 심해 수족관의 물결이 일렁이고 있어요. 오늘의 증시 데이터를 불러오는 중입니다.' }]
  }

  const { index, breadth, investorFlow, stocks } = snap
  const prefix = snap.isTestData ? '[테스트] ' : ''
  const idxDir =
    index.changeRate >= 1.0
      ? '상승 물결을 타고 동물 친구들이 햇살 비치는 수중 상층부로 헤엄쳐 올라가고 있습니다.'
      : index.changeRate > 0.1
        ? '잔잔한 물살을 따라 상층부 쪽으로 부드럽게 유영하는 흐름입니다.'
        : index.changeRate <= -1.0
          ? '하락 흐름 속에 동물 친구들이 고요한 심해 모래 바닥 쪽으로 내려와 휴식 중입니다.'
          : index.changeRate < -0.1
            ? '소폭 약세 흐름 속에서 산호초 주변을 천천히 맴돌고 있습니다.'
            : '보합권에서 아쿠아리움 중간 수심대를 평온하게 유영하고 있습니다.'

  const topGainer = [...stocks].sort((a, b) => b.changeRate - a.changeRate)[0]
  const topTurnover = [...stocks].sort((a, b) => b.tradingValueEok - a.tradingValueEok)[0]

  const lines: Array<{ tag: string; text: string }> = [
    {
      tag: '수중 시황',
      text: `${prefix}${index.name} ${index.closePrice.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}(${index.changeRate > 0 ? '+' : ''}${index.changeRate.toFixed(2)}%) — ${idxDir}`,
    },
    {
      tag: '수급 해류',
      text: `${prefix}개인 ${fmtEok(investorFlow.personalEok)}, 외국인 ${fmtEok(investorFlow.foreignEok)}, 기관 ${fmtEok(investorFlow.institutionalEok)}, 프로그램 ${fmtEok(investorFlow.programTotalEok)} 규모의 해류가 관측됩니다.`,
    },
    {
      tag: '수심 분포',
      text: `${prefix}현재 ${snap.market} 아쿠아리움에는 상승 ${breadth.rise.toLocaleString()}종목, 보합 ${breadth.steady.toLocaleString()}종목, 하락 ${breadth.fall.toLocaleString()}종목이 각 수심에서 유영 중입니다.`,
    },
  ]

  if (topGainer) {
    const p = getAnimalProfile(topGainer.code, topGainer.name)
    lines.push({
      tag: '수면 상층부',
      text: `${prefix}${topGainer.name}(${p.speciesKo})가 ${topGainer.changeRate > 0 ? '+' : ''}${topGainer.changeRate.toFixed(2)}%를 기록하며 빛줄기가 쏟아지는 상층부에서 반짝이고 있습니다.`,
    })
  }

  if (topTurnover) {
    const p = getAnimalProfile(topTurnover.code, topTurnover.name)
    lines.push({
      tag: '기포 활발',
      text: `${prefix}거래대금 상위 ${topTurnover.name}(${p.speciesKo}, 약 ${topTurnover.tradingValueEok.toLocaleString()}억원) 주변으로 영롱한 물방울과 해류가 활발히 일렁입니다.`,
    })
  }

  const envMsg =
    phase === 'night'
      ? '은은한 심해의 밤, 발광 산호와 해파리 불빛 아래 동물 친구들이 고요하게 유영하고 있습니다.'
      : weather === 'rain' || weather === 'cloudy'
        ? '잔잔한 심해 물결 위로 가오리와 바다거북이 느긋하게 지나가는 평화로운 아쿠아리움입니다.'
        : '수면에서 내려오는 찬란한 빛줄기 아래 동물 친구들과 해양 생물들이 조화롭게 어우러집니다.'

  lines.push({ tag: '아쿠아리움 큐레이터', text: envMsg })

  return lines
}
