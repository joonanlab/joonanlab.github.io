import Image from 'next/image'
import type { Metadata } from 'next'
import { ScrollReveal } from '@/components/shared/ScrollReveal'
import { L } from '@/components/site/L'

export const metadata: Metadata = {
  title: 'K-ARC Consortium',
  description: 'Korean Autism Research Consortium (K-ARC) - advancing autism research through genomic and multi-omics approaches.',
}

const KEY_PUBLICATIONS = [
  {
    citation: 'Kim et al. 2025, Genome Medicine',
    url: 'https://genomemedicine.biomedcentral.com/articles/10.1186/s13073-025-01532-7',
    highlighted: true,
    en: 'Within-family analysis: de novo PTV and missense variants show stronger phenotypic effects accounting for familial background.',
    ko: '가족 내 분석: 가족 배경을 고려하면 de novo PTV와 missense variant의 표현형 효과가 더 크게 나타남',
  },
  {
    citation: 'Kim et al. 2024, Genome Medicine',
    url: 'https://genomemedicine.biomedcentral.com/articles/10.1186/s13073-024-01385-6',
    highlighted: true,
    en: 'Sex differences and familial patterns contributing to phenotypic diversity in autism.',
    ko: '자폐의 표현형 다양성에 기여하는 성별 차이와 가족 내 패턴',
  },
  {
    citation: 'Kim et al. 2024, Briefings in Bioinformatics',
    url: 'https://academic.oup.com/bib/article/25/4/bbae323/7706421',
    highlighted: false,
    en: 'CWAS-Plus: identifying noncoding variant associations.',
    ko: 'CWAS-Plus: noncoding variant의 연관성을 찾는 방법',
  },
  {
    citation: 'Kim et al. 2024, Psychiatry and Clinical Neurosciences',
    url: 'https://onlinelibrary.wiley.com/doi/10.1111/pcn.13676',
    highlighted: false,
    en: 'Short tandem repeat expansions in East Asian ASD cases.',
    ko: '동아시아인 자폐 당사자의 tandem repeat expansion (TRE)',
  },
]

const INTERNATIONAL = [
  { names: 'Stephan Sanders', en: 'University of Oxford', ko: '옥스퍼드대학교' },
  { names: 'Donna Werling', en: 'University of Wisconsin-Madison', ko: '위스콘신대학교 매디슨' },
  { names: 'Brett Trost & Stephen Scherer', en: 'SickKids Hospital', ko: 'SickKids 병원' },
  {
    names: 'Anders D. Børglum & Jakob Grove',
    en: 'iPSYCH, Aarhus University, Denmark',
    ko: '덴마크 오르후스대학교 iPSYCH',
  },
]

export default function KARCPage() {
  return (
    <div className="doc-page">
      <div className="container-text">

        <ScrollReveal>
          <div className="flex items-center gap-6 mb-8">
            <Image
              src="/images/logopic/logo-K-ARC.png"
              alt="K-ARC Logo"
              width={200}
              height={202}
              className="h-20 w-auto"
            />
            <h1 className="t-h1">Korean Autism Research Consortium (K-ARC)</h1>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.1}>
          <div className="card mb-8">
            <p className="leading-relaxed mb-4" style={{ color: 'var(--text-secondary)' }}>
              <L
                en="The Korean Autism Research Consortium (K-ARC) is a collaborative initiative led by Dr. Hee Jeong Yoo at Seoul National University Bundang Hospital, bringing together leading researchers to advance autism spectrum disorder research through comprehensive genomic and multi-omics approaches. The consortium includes Dr. Eunjoon Kim (Synaptic Brain Dysfunctions, Institute for Basic Science), who provided early large seed funding for genomic resources. Dr. Joon-Yong An (Korea University) leads genomics analysis of whole-genome sequencing data."
                ko="K-ARC는 분당서울대학교병원 유희정 교수가 이끄는 공동연구 컨소시엄입니다. 여러 기관의 연구자가 모여 유전체와 멀티오믹스로 자폐스펙트럼장애(ASD)를 연구합니다. 기초과학연구원(IBS) 시냅스 뇌질환 연구단의 김은준 단장은 유전체 자원을 구축하는 데 필요한 대규모 시드 연구비를 초기에 지원했습니다. 전장유전체 시퀀싱 자료의 유전체 분석은 고려대학교 안준용 교수가 이끕니다."
              />
            </p>
            <p className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              <L
                en="Clinicians Drs. So Hyun (Sophy) Kim (Korea University), Mi Ae Oh (Kyung Hee University), and Jae Hyun Han (Seoul National University Bundang Hospital) conduct clinical and behavioral assessment. Drs. Yong-Seok Lee (Seoul National University), Eunha Kim (Korea University) and Dae-Ki Lee (Ewha Womans University) conduct animal model studies. Drs. Jae Sang Kim (Ewha Womans University), Woong Sun (Korea University) and Ji Yeon Lee (Seoul National University) conduct organoid research. Additional collaborators include Drs. Ilbin Kim (Gangnam CHA Hospital), Min-Sik Kim (DGIST), Jun Kim (Chungnam National University), Hong-Hee Won (Sungkyunkwan University), Woo-Jae Myung (Seoul National University Bundang Hospital), and Minji Jeon (Korea University) for genomics/multiomics analysis and AI model development."
                ko="임상 평가와 행동 평가는 임상 연구자인 김소현(고려대학교), 오미애(경희대학교), 한재현(분당서울대학교병원)이 맡습니다. 동물 모델 연구는 이용석(서울대학교), 김은하(고려대학교), 이대기(이화여자대학교)가 맡고 오가노이드 연구는 김재상(이화여자대학교), 선웅(고려대학교), 이지연(서울대학교)이 맡습니다. 유전체와 멀티오믹스 분석, AI 모델 개발에는 김일빈(강남차병원), 김민식(DGIST), 김준(충남대학교), 원홍희(성균관대학교), 명우재(분당서울대학교병원), 전민지(고려대학교)가 참여합니다."
              />
            </p>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.2}>
          <section className="mb-8">
            <h2 className="t-h3 mb-4">
              <L en="Cohort & Key Findings" ko="코호트와 주요 성과" />
            </h2>
            <p className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              <L
                en="K-ARC has established one of the largest autism whole-genome sequencing cohorts of East Asian ancestry, with over 1,000 Korean families, enabling discoveries in genetic architecture underlying Korean ASD families."
                ko="K-ARC는 한국인 1,000가족 이상이 참여한 자폐 전장유전체 시퀀싱 코호트를 구축했습니다. 동아시아인 자폐 코호트 가운데 가장 큰 규모에 속하며 한국인 ASD 가족의 유전적 조성을 밝히는 데 쓰입니다."
              />
            </p>
          </section>
        </ScrollReveal>

        <ScrollReveal delay={0.3}>
          <section className="mb-8">
            <h2 className="t-h3 mb-4">
              <L en="Key Publications" ko="주요 논문" />
            </h2>
            <div className="space-y-3">
              {KEY_PUBLICATIONS.map((pub) => (
                <a
                  key={pub.url}
                  href={pub.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`pub-card ${pub.highlighted ? 'highlighted ' : ''}block`}
                >
                  <p className="text-base font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
                    {pub.citation}
                  </p>
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    <L en={pub.en} ko={pub.ko} />
                  </p>
                </a>
              ))}
            </div>
          </section>
        </ScrollReveal>

        <ScrollReveal delay={0.4}>
          <section>
            <h2 className="t-h3 mb-4">
              <L en="International Collaborations" ko="국제 공동연구" />
            </h2>
            <div className="card">
              <ul className="text-base space-y-2" style={{ color: 'var(--text-secondary)' }}>
                {INTERNATIONAL.map((group) => (
                  <li key={group.names}>
                    <strong style={{ color: 'var(--text-primary)' }}>{group.names}</strong>
                    <L en={` - ${group.en}`} ko={`, ${group.ko}`} />
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </ScrollReveal>
      </div>
    </div>
  )
}
