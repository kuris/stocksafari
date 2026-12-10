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
