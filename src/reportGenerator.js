const periodLabels = { '7d': '최근 7일', '30d': '최근 30일', '1y': '최근 1년', all: '전체 기간' };
const sourceLabels = { public: '정부·공공기관', research: '연구·학술', news: '뉴스', company: '기업', global: '국제기구' };

export function generateExampleReport({ input, reportType, period, sources }) {
  const topic = input.trim() || '지역 상권 활성화 정책';
  const sourceText = sources.map((source) => sourceLabels[source]).join(', ');
  const scopeText = `${periodLabels[period]} · ${sourceText || '선택된 소스 없음'}`;
  if (reportType === 'status') {
    return {
      title: `${topic} 관련 현황 및 대응방향`,
      meta: scopeText,
      sections: [
        ['현황', `${topic}에 대한 관심과 관련 논의가 확대되고 있습니다. 최근 공개 자료를 종합하면 주요 이해관계자들은 실효성 있는 지원과 지속 가능한 실행 체계를 공통적으로 요구하고 있습니다.`],
        ['문제점', '자료 간 기준과 집계 시점이 달라 성과를 일관되게 비교하기 어렵고, 현장 수요에 비해 지원 정보의 전달 속도가 늦다는 점이 확인됩니다.'],
        ['대응방향', '핵심 지표를 중심으로 현황을 정기 점검하고, 관계기관 간 데이터 공유와 현장 의견 수렴을 병행하는 단계적 대응이 필요합니다.'],
      ],
      actions: ['핵심 지표 및 기준 정리', '관계기관 실무 협의체 운영', '월별 성과·리스크 점검'],
    };
  }
  return {
    title: `${topic} 이슈 대응 보고`,
    meta: scopeText,
    sections: [
      ['핵심 요약', `${topic}의 최근 동향과 주요 쟁점을 검토한 결과, 단기 대응과 중장기 성과 관리 체계를 함께 설계할 필요가 있습니다.`],
      ['주요 동향', '관련 정책·시장·사회적 논의가 이어지고 있으며, 현장 체감도와 실행 속도가 향후 성과를 좌우할 핵심 요인으로 보입니다.'],
      ['제안', '실행 가능한 과제를 우선순위화하고, 담당 주체와 측정 지표를 명확히 정의해 신속하게 후속 조치를 추진합니다.'],
    ],
    actions: ['상황 모니터링 체계 고도화', '부서별 실행 과제 확정', '성과지표 기반 후속 보고'],
  };
}
