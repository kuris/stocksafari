import type { MarketInvestorFlow, PerStockInvestorFlow, StockItem } from '../types/market'

export interface GlossaryItem {
  term: string
  category: '기초' | '수급' | '가격제한'
  shortDesc: string
  safariAnalogy: string
}

export const GLOSSARY_ITEMS: GlossaryItem[] = [
  {
    term: '시가총액',
    category: '기초',
    shortDesc: '기업의 전체 주식 수 × 현재 주가로 계산한 기업의 시장 가치(몸집)입니다.',
    safariAnalogy: '증권의 숲에서는 시가총액이 클수록 더 크고 듬직한 동물로 표현됩니다.',
  },
  {
    term: '거래량 & 거래대금',
    category: '기초',
    shortDesc: '거래량은 사고팔린 주식 수, 거래대금은 거기에 주가를 곱한 총 거래 금액입니다.',
    safariAnalogy: '거래대금이 활발할수록 동물 주변에 발자국과 먼지 효과가 살아나며 활발히 움직입니다.',
  },
  {
    term: '순매수 / 순매도',
    category: '수급',
    shortDesc: '특정 투자 주체가 산 금액(매수)에서 판 금액(매도)을 뺀 순수한 자금 흐름입니다.',
    safariAnalogy: '개미(개인), 독수리(외국인), 코끼리(기관)가 숲으로 들어오면 순매수, 떠나면 순매도를 뜻합니다.',
  },
  {
    term: '프로그램 매매',
    category: '수급',
    shortDesc: '미리 설정한 알고리즘이나 지수 차익 조건에 따라 컴퓨터가 자동으로 대량 주문을 내는 매매 방식입니다.',
    safariAnalogy: '증권의 숲에서는 빠르고 기계적으로 숲을 스캔하는 드론으로 표현됩니다.',
  },
  {
    term: '상한가 / 하한가',
    category: '가격제한',
    shortDesc: '하루 동안 주가가 오르거나 내릴 수 있는 최대 제한 폭(한국 증시 ±30%)입니다.',
    safariAnalogy: '상한가에 가까워지면 초원 가장 높은 언덕으로, 하한가에 가까워지면 가장 낮은 골짜기로 이동합니다.',
  },
  {
    term: '거래정지',
    category: '가격제한',
    shortDesc: '중요 공시, 급등락, 상장적격성 심사 등의 사유로 매매가 일시 중단된 상태입니다.',
    safariAnalogy: '거래정지 종목은 초원 앞 안전 바리케이드가 설치된 보호구역에 잠시 머무릅니다.',
  },
]

/**
 * 규칙 기반 초보 투자자 쉬운 설명 생성기 (외부 유료 AI API 없이 동작)
 * - 순매수/순매도가 향후 주가 방향을 보장하는 것처럼 단정하지 않는다.
 */
export function buildBeginnerExplanations(
  stock: StockItem,
  speciesKo: string,
  marketFlow: MarketInvestorFlow,
  recentFlow?: PerStockInvestorFlow
): string[] {
  const lines: string[] = []

  if (stock.tradeStop) {
    lines.push(
      `현재 ${stock.name}(${speciesKo})은(는) 거래정지 상태로 보호구역에 머물러 있습니다. 매매가 재개되기 전까지 시세가 변동하지 않습니다.`
    )
    return lines
  }

  if (stock.changeRate >= 29.5) {
    lines.push(
      `${stock.name}(${speciesKo})이(가) 상한가(+30% 제한폭) 부근의 가장 높은 언덕에 올라섰습니다.`
    )
  } else if (stock.changeRate <= -29.5) {
    lines.push(
      `${stock.name}(${speciesKo})이(가) 하한가(-30% 제한폭) 부근의 가장 낮은 지대로 내려와 있습니다.`
    )
  } else if (stock.changeRate >= 3) {
    lines.push(
      `오늘 ${stock.name}(${speciesKo})의 주가가 +${stock.changeRate.toFixed(2)}% 상승하며 높은 언덕 지대로 이동했습니다.`
    )
  } else if (stock.changeRate <= -3) {
    lines.push(
      `오늘 ${stock.name}(${speciesKo})의 주가가 ${stock.changeRate.toFixed(2)}% 하락하며 낮은 지대로 내려와 있습니다.`
    )
  } else if (Math.abs(stock.changeRate) < 0.3) {
    lines.push(
      `${stock.name}(${speciesKo})은(는) 전일 대비 큰 변동 없이 중앙 초원 지대에서 보합권 흐름을 보이고 있습니다.`
    )
  } else {
    const dir = stock.changeRate > 0 ? '소폭 상승' : '소폭 하락'
    lines.push(
      `${stock.name}(${speciesKo})은(는) 현재 전일 대비 ${stock.changeRate > 0 ? '+' : ''}${stock.changeRate.toFixed(2)}%로 ${dir}하며 완만하게 움직이고 있습니다.`
    )
  }

  if (recentFlow) {
    const dateLabel = recentFlow.bizdate
      ? `${recentFlow.bizdate.slice(4, 6)}/${recentFlow.bizdate.slice(6, 8)}`
      : '최근 거래일'

    if (recentFlow.individualShares > 0) {
      lines.push(
        `${dateLabel} 확정 수급 기준 개인 투자자가 ${recentFlow.individualShares.toLocaleString()}주 순매수해 개미들이 관심을 보였습니다.`
      )
    } else if (recentFlow.individualShares < 0) {
      lines.push(
        `${dateLabel} 확정 수급 기준 개인 투자자가 ${Math.abs(recentFlow.individualShares).toLocaleString()}주 순매도하며 개미들이 일부 물량을 정리했습니다.`
      )
    }

    if (recentFlow.foreignShares > 0) {
      lines.push(
        `같은 기간 외국인 투자자(${recentFlow.foreignShares.toLocaleString()}주 순매수)의 자금이 유입되며 독수리 무리가 날아드는 모습을 보였습니다.`
      )
    } else if (recentFlow.foreignShares < 0) {
      lines.push(
        `같은 기간 외국인 투자자가 ${Math.abs(recentFlow.foreignShares).toLocaleString()}주 순매도하여 독수리들이 일부 이탈했습니다.`
      )
    }

    if (recentFlow.organShares > 0) {
      lines.push(
        `기관 투자자도 ${recentFlow.organShares.toLocaleString()}주 순매수하며 코끼리 무리가 묵직하게 다가왔습니다.`
      )
    }
  } else {
    if (marketFlow.personalEok > 200) {
      lines.push(
        `시장 전체적으로 개인 투자자의 순매수(+${marketFlow.personalEok.toLocaleString()}억원)가 우세해 개미굴에서 개미들이 활발히 나오고 있습니다.`
      )
    } else if (marketFlow.personalEok < -200) {
      lines.push(
        `시장 전체적으로 개인 투자자가 순매도(${marketFlow.personalEok.toLocaleString()}억원)를 보여 개미들이 조심스럽게 움직이고 있습니다.`
      )
    }
    if (marketFlow.foreignEok > 200) {
      lines.push(
        `시장 전체 외국인 순매수(+${marketFlow.foreignEok.toLocaleString()}억원)가 유입되며 하늘 위 독수리들이 사파리로 모이고 있습니다.`
      )
    } else if (marketFlow.foreignEok < -200) {
      lines.push(
        `시장 전체 외국인 순매도(${marketFlow.foreignEok.toLocaleString()}억원)가 나타나 독수리들이 숲 바깥으로 날아가고 있습니다.`
      )
    }
  }

  lines.push(
    '※ 수급 현황은 투자 주체별 자금 이동을 보여줄 뿐, 향후 주가의 상승이나 하락을 보장하지 않습니다.'
  )

  return lines
}
