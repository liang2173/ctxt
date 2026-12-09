// ──────────────────────────────────────
// 13. 示例题库：不填 API Key 也能先试一遍
// ──────────────────────────────────────
const SAMPLE_NAME = '示例：城市规划小常识';

const SAMPLE_DEFS = [
  {
    c: '城市用地按使用性质分为居住用地、公共管理与公共服务用地、商业服务业设施用地、工业用地、物流仓储用地、道路与交通设施用地、公用设施用地、绿地与广场用地等大类。公园绿地属于绿地与广场用地。',
    tags: ['用地分类'],
    choice: {
      text: '城市用地分类中，公园绿地属于哪一类？',
      options: ['绿地与广场用地', '居住用地', '道路与交通设施用地', '公用设施用地'],
      answer: 0,
      explanation: '公园绿地、防护绿地、广场用地统一归入“绿地与广场用地”。'
    },
    fill: {
      text: '城市用地按使用性质分类，除居住、工业、道路与交通设施等大类外，还包括绿地与____用地。',
      answer: '广场',
      explanation: '八大类中最后一项是“绿地与广场用地”。'
    },
    short: {
      text: '简述用地功能混合的主要好处。',
      answer: '把居住、商业、办公、公共服务等功能放在相近空间，可以缩短出行距离、提升街区活力，并提高土地与设施的利用效率。',
      keywords: ['功能复合', '短距离出行', '活力', '土地效率']
    }
  },
  {
    c: '容积率是地块内地上建筑面积与用地面积的比值，反映地块的开发强度。容积率越高，通常意味着建筑更密、人口更多，对采光通风、基础设施和交通的压力也更大。',
    tags: ['开发强度'],
    choice: {
      text: '容积率的计算方式是？',
      options: ['地上建筑面积 ÷ 用地面积', '用地面积 ÷ 建筑面积', '绿地面积 ÷ 用地面积', '建筑基底面积 ÷ 用地面积'],
      answer: 0,
      explanation: '容积率 = 地上建筑面积 / 用地面积，是无量纲比值。'
    },
    fill: {
      text: '容积率等于地块内地上建筑面积与____之比。',
      answer: '用地面积',
      explanation: '注意分母是用地面积，不是建筑基底面积。'
    },
    short: {
      text: '容积率过高可能带来哪些问题？',
      answer: '可能导致日照采光变差、人口过密、基础设施超负荷、交通拥堵，以及公共空间和绿地不足。',
      keywords: ['采光通风', '基础设施压力', '交通拥堵', '环境品质']
    }
  },
  {
    c: '绿地率是一定用地范围内绿地面积占用地面积的比例。提高绿地率有助于缓解热岛效应、改善微气候、提供休闲空间，但也要与建设强度和使用需求平衡。',
    tags: ['绿地系统'],
    choice: {
      text: '绿地率指的是？',
      options: ['绿地面积占用地面积的比例', '绿地面积占建筑面积的比例', '乔木数量与人口的比例', '公园个数与街道的比例'],
      answer: 0,
      explanation: '绿地率的分母是用地面积，和绿化覆盖率不是同一个指标。'
    },
    fill: {
      text: '绿地率是绿地面积占____的比例。',
      answer: '用地面积',
      explanation: '与容积率一样，分母都是用地面积。'
    },
    short: {
      text: '提高绿地率对城市环境有什么意义？',
      answer: '可以缓解热岛效应、净化空气、蓄滞雨水，并为居民提供就近休闲和交往空间，提升环境品质。',
      keywords: ['热岛效应', '生态', '休闲', '环境品质']
    }
  },
  {
    c: 'TOD（以公共交通为导向的开发）主张以公交站点为中心，在步行可达范围内进行高强度、混合功能的开发，减少对小汽车的依赖，提高公交分担率。',
    tags: ['TOD', '公交优先'],
    choice: {
      text: 'TOD 开发模式的核心是什么？',
      options: ['以公共交通站点为中心布局', '以小汽车出行为中心布局', '以工业厂区为中心布局', '以港口码头为中心布局'],
      answer: 0,
      explanation: 'TOD 的三个关键词：公交站点、步行圈、混合高强度开发。'
    },
    fill: {
      text: 'TOD 强调以____为导向，在站点周边进行高强度、混合功能的开发。',
      answer: '公共交通',
      explanation: 'TOD 即 Transit-Oriented Development。'
    },
    short: {
      text: 'TOD 模式有哪些优点？',
      answer: '可以提高公交客流和土地集约利用水平，减少小汽车依赖与通勤距离，营造步行友好的站点周边环境。',
      keywords: ['公交客流', '土地集约', '减少小汽车依赖', '步行友好']
    }
  },
  {
    c: '15 分钟生活圈指以步行 15 分钟范围为基本单元，配置教育、医疗、养老、商业、文体等基本公共服务，强调步行可达和全龄友好。',
    tags: ['生活圈'],
    choice: {
      text: '15 分钟生活圈通常以步行多少分钟为服务半径？',
      options: ['15 分钟', '5 分钟', '30 分钟', '60 分钟'],
      answer: 0,
      explanation: '按常见步行速度，15 分钟大约对应 1 公里左右的服务半径。'
    },
    fill: {
      text: '15 分钟生活圈一般以步行____分钟为服务半径。',
      answer: '15',
      explanation: '名称里的数字就是步行时间。'
    },
    short: {
      text: '15 分钟生活圈规划应重点关注什么？',
      answer: '要保证基本公共服务步行可达、设施布局均衡，并照顾老人儿童等群体的使用需求，同时结合社区治理提升运营水平。',
      keywords: ['基本公共服务', '步行可达', '全龄友好', '社区治理']
    }
  },
  {
    c: '常见城市道路网形态有方格网式、放射环式、自由式和混合式。方格网式路网方向感强、施工方便，但对角线方向出行需要绕行，交叉口数量多。',
    tags: ['道路网'],
    choice: {
      text: '北京老城传统的道路网形态更接近？',
      options: ['方格网式', '放射环式', '自由式', '环形放射式'],
      answer: 0,
      explanation: '老城以横平竖直的棋盘式街巷为主，属于方格网式。'
    },
    fill: {
      text: '常见城市道路网形态包括方格网式、放射环式、自由式和____。',
      answer: '混合式',
      explanation: '大城市常把几种形态组合使用，即混合式。'
    },
    short: {
      text: '方格网式路网有哪些优缺点？',
      answer: '优点是布局整齐、方向感强、施工方便；缺点是对角线出行绕行、交叉口多，容易造成通行效率下降。',
      keywords: ['方向感', '施工方便', '对角线绕行', '交叉口多']
    }
  },
  {
    c: '历史街区保护强调整体保护与渐进式更新，既要保住街巷格局、建筑风貌和非物质文化，也要改善基础设施和居民生活条件，避免大拆大建。',
    tags: ['历史保护'],
    choice: {
      text: '历史街区保护更符合哪种做法？',
      options: ['整体保护、小规模渐进式更新', '整体拆除后重建仿古街', '只保留几栋单体建筑', '把原住民全部迁走'],
      answer: 0,
      explanation: '历史街区的价值在整体格局和生活连续性，不只是几栋房子。'
    },
    fill: {
      text: '历史街区保护强调____保护与渐进式更新。',
      answer: '整体',
      explanation: '与“只保单体建筑”相对。'
    },
    short: {
      text: '历史街区保护怎样兼顾民生改善？',
      answer: '可以通过微更新完善市政基础设施、保留原住民和原有业态，在控制风貌的前提下逐步改善居住条件，避免一次性大拆大建。',
      keywords: ['原住民', '基础设施', '微更新', '业态']
    }
  },
  {
    c: '海绵城市倡导“渗、滞、蓄、净、用、排”六字方针，通过透水铺装、雨水花园、绿色屋顶、调蓄池等措施，让雨水就地消纳和利用，降低内涝风险。',
    tags: ['海绵城市', '防洪排涝'],
    choice: {
      text: '海绵城市的核心思路更接近？',
      options: ['渗、滞、蓄、净、用、排', '尽快把雨水排入河道', '不断加高堤坝', '填湖造地增加建设用地'],
      answer: 0,
      explanation: '先就地消纳、滞蓄和净化，再考虑排放。'
    },
    fill: {
      text: '海绵城市倡导“渗、滞、蓄、净、用、____”六字方针。',
      answer: '排',
      explanation: '前五个字强调消纳利用，最后一个字才是排放。'
    },
    short: {
      text: '海绵城市常用的工程措施有哪些？',
      answer: '常见措施包括透水铺装、雨水花园、绿色屋顶、下凹式绿地和调蓄池等，通过源头滞蓄与末端调蓄结合减少内涝。',
      keywords: ['透水铺装', '雨水花园', '绿色屋顶', '调蓄池']
    }
  },
  {
    c: '职住平衡指一定空间范围内就业岗位与居住人口规模相对匹配。职住失衡会拉长通勤距离，造成潮汐式交通拥堵，并推高生活成本。',
    tags: ['职住平衡'],
    choice: {
      text: '职住平衡的含义是？',
      options: ['就业岗位与居住人口在空间上相对匹配', '所有人工资相同', '通勤全部免费', '工厂和宿舍必须建在一起'],
      answer: 0,
      explanation: '核心是岗位和住地在数量与空间上的匹配。'
    },
    fill: {
      text: '职住平衡指一定范围内就业岗位与____规模相对匹配。',
      answer: '居住人口',
      explanation: '不是工资水平，而是岗位与人口的匹配。'
    },
    short: {
      text: '职住失衡会带来哪些后果？',
      answer: '会拉长平均通勤距离，形成早晚高峰潮汐交通，加剧拥堵和碳排放，也会提高居民的时间与生活成本。',
      keywords: ['通勤距离', '潮汐交通', '交通拥堵', '生活成本']
    }
  },
  {
    c: '城市体检从生态宜居、健康舒适、安全韧性、交通便捷、风貌特色、整洁有序、多元包容、创新活力等维度评估城市运行状况，目的是查找短板、精准施策。',
    tags: ['城市体检'],
    choice: {
      text: '城市体检的主要目的是？',
      options: ['查找城市短板、支撑精准更新', '给城市评比排名', '处罚落后街区', '大规模拆迁'],
      answer: 0,
      explanation: '体检是发现问题的手段，不是评比和处罚。'
    },
    fill: {
      text: '城市体检关注生态宜居、健康舒适、安全韧性、交通便捷、风貌特色、整洁有序、多元包容、____等维度。',
      answer: '创新活力',
      explanation: '八个维度中的最后一项。'
    },
    short: {
      text: '城市体检对城市更新有什么作用？',
      answer: '可以通过指标和居民调查找出设施与环境短板，为更新项目排序和精准施策提供依据，并用于评估更新成效。',
      keywords: ['查找短板', '精准施策', '更新', '评估']
    }
  }
];

function buildSampleKP(def, batch) {
  const mkChoice = q => ({
    id: uid(), type: 'choice', text: q.text, options: q.options.slice(),
    answer: q.options[q.answer], explanation: q.explanation || '', streak: 0, understandOnly: false
  });
  const mkFill = q => ({
    id: uid(), type: 'fill_blank', text: q.text, answer: q.answer,
    explanation: q.explanation || '', blanks: null, streak: 0, understandOnly: false
  });
  const mkShort = q => ({
    id: uid(), type: 'short_answer', text: q.text, answer: q.answer,
    keywords: (q.keywords || []).slice(), streak: 0, understandOnly: false
  });
  return {
    id: uid(),
    content: def.c,
    tags: def.tags || [],
    questions: {
      choice: [mkChoice(def.choice)],
      fill_blank: [mkFill(def.fill)],
      short_answer: [mkShort(def.short)]
    },
    currentLevel: 'choice',
    _peakLevel: null,
    streak: 0,
    weight: 100,
    hidden: false,
    killedAt: null,
    _wasCorrectBefore: false,
    inWrongBook: false,
    wrongCycles: 0,
    masteredAt: null,
    reviewInterval: DEFAULT_REVIEW_DAYS,
    reviewEase: 1.8,
    reviewPasses: 0
  };
}

function loadSampleProject() {
  const existing = (data.projects || []).find(p => p.name === SAMPLE_NAME);
  if (existing) {
    data.activeProjectId = existing.id;
    saveData(data);
    renderProjectList(); renderBank(); renderStudy(); updateTopBar();
    toast('示例题库已经在你的项目里了', 'info');
    return;
  }

  const batch = batchSize();
  // 全新用户会自带一个空的“默认项目”：直接把它变成示例题库，避免留下两个项目
  const emptyDefault = (data.projects || []).find(p => p.name === '默认项目' && !(p.kps || []).length);
  let p;
  if (emptyDefault) {
    p = emptyDefault;
    p.name = SAMPLE_NAME;
    p.stats = { today: todayStr, count: 0, correct: 0, attempts: 0 };
    p.coolingPool = [];
    p.lastKilled = null;
    p._celebrated = false;
    p.activeBatch = 1;
    p.reviewMode = false;
    p.reviewIntervalDays = p.reviewIntervalDays || DEFAULT_REVIEW_DAYS;
  } else {
    p = {
      id: uid(), name: SAMPLE_NAME, kps: [],
      stats: { today: todayStr, count: 0, correct: 0, attempts: 0 },
      coolingPool: [], lastKilled: null, _celebrated: false,
      activeBatch: 1, reviewMode: false, reviewIntervalDays: DEFAULT_REVIEW_DAYS
    };
    data.projects.push(p);
  }
  p.kps = SAMPLE_DEFS.map((def, i) => {
    const kp = buildSampleKP(def, Math.floor(i / batch) + 1);
    kp.batch = Math.floor(i / batch) + 1;
    return kp;
  });

  data.activeProjectId = p.id;
  data.currentKP = null;
  data.currentQuestion = null;
  saveData(data);
  renderProjectList(); renderBank(); renderStudy(); updateTopBar();
  switchTab('study');
  toast('示例题库已加入：10 个知识点，直接开刷', 'success');
}
