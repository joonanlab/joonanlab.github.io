export interface Tool {
  name: string
  description: string
  descriptionKo: string
  image: string
  links: { label: string; url: string }[]
}

export const TOOLS: Tool[] = [
  {
    name: 'K-GeneBook',
    description:
      'An interactive resource for exploring ASD risk genes identified through whole-genome sequencing of Korean families, SSC, SPARK, and MSSNG cohorts.',
    descriptionKo:
      '한국인 가족, SSC, SPARK, MSSNG 코호트의 전장유전체 시퀀싱에서 찾은 자폐 위험 유전자를 살펴보는 인터랙티브 자료',
    image: '/images/codepic/kgenebook.png',
    links: [
      { label: 'Website', url: 'https://joonan-lab.github.io/k_genebook/' },
    ],
  },
  {
    name: 'Brain Transcriptome Single-cell (BTS) Atlas',
    description:
      'Anndata, Seurat object, and Celltypist model for the atlas. Plots for 3,380 neurological disorder risk genes expression profiles are available.',
    descriptionKo:
      'BTS Atlas의 AnnData, Seurat object, CellTypist 모델. 신경질환 위험 유전자 3,380개의 발현 그림 포함',
    image: '/images/codepic/SCN2A_multiplot.png',
    links: [
      { label: 'Zenodo', url: 'https://zenodo.org/records/14177002' },
      { label: 'UCSC Browser', url: 'https://bts-brain-cell-atlas.cells.ucsc.edu/' },
      { label: 'Paper', url: 'https://www.nature.com/articles/s12276-024-01328-6' },
    ],
  },
  {
    name: 'CWAS-Plus',
    description:
      'A new Python package for category-wide association study with better user-interface. Now available via pip install.',
    descriptionKo:
      '사용자 인터페이스를 개선한 새 category-wide association study Python 패키지. pip install로 설치 가능',
    image: '/images/codepic/cwas.png',
    links: [
      { label: 'GitHub', url: 'https://github.com/joonan-lab/cwas' },
      { label: 'Docs', url: 'https://cwas-plus.readthedocs.io/en/latest/index.html' },
    ],
  },
  {
    name: 'AnnQ',
    description:
      'Reference-based quantification of cellular abnormality at single-cell resolution. AnnQ uses annotation probability distributions to track uncertainty states and out-of-reference signals in perturbation and disease datasets.',
    descriptionKo:
      '세포의 비정상 정도를 단일세포 해상도에서 정량화하는 reference 기반 방법. annotation 확률 분포로 섭동과 질환 데이터의 uncertainty state와 out-of-reference 신호를 추적',
    image: '/images/codepic/annQ.png',
    links: [
      { label: 'GitHub', url: 'https://github.com/joonan-lab/AnnQ' },
      { label: 'Paper', url: 'https://academic.oup.com/bib/article/27/3/bbag278/8698826' },
    ],
  },
  {
    name: 'IDAP',
    description:
      'Integrated literature- and knowledge-graph-driven evidence prioritization pipeline for precision oncology. Combines OncoKB annotation, PubMed text mining, and TxGNN-based drug repurposing to recommend candidate therapies for cancer patients.',
    descriptionKo:
      '문헌과 knowledge graph를 통합해 정밀 종양학의 근거에 우선순위를 매기는 파이프라인. OncoKB annotation, PubMed 텍스트 마이닝, TxGNN 기반 약물 재창출을 결합해 암 환자의 치료제 후보를 추천',
    image: '/images/codepic/idap.png',
    links: [
      { label: 'Manual', url: 'https://joonan-lab.github.io/IDAP-pipeline/' },
      { label: 'GitHub', url: 'https://github.com/joonan-lab/IDAP-pipeline' },
      { label: 'Zenodo', url: 'https://zenodo.org/records/19301367' },
      { label: 'Paper', url: 'https://doi.org/10.1093/bioinformatics/btag300' },
    ],
  },
]
