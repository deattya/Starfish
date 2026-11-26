// Данные о культурах всех регионов
const cropsData = [
    
    { name: "Пшениця озима", type: "Злак", nFixation: false, waterNeed: "середня", rootDepth: "середня", tempRange: [5, 25], droughtTolerance: 3, rotationBenefit: "розрив хвороб", rotationRisk: "низький" },
    { name: "Пшениця яра", type: "Злак", nFixation: false, waterNeed: "середня", rootDepth: "середня", tempRange: [10, 25], droughtTolerance: 2, rotationBenefit: "розрив хвороб", rotationRisk: "низький" },
    { name: "Кукурудза", type: "Злак", nFixation: false, waterNeed: "висока", rootDepth: "глибока", tempRange: [18, 32], droughtTolerance: 2, rotationBenefit: "висока біомаса", rotationRisk: "середній" },
    { name: "Рис", type: "Злак", nFixation: false, waterNeed: "дуже висока", rootDepth: "середня", tempRange: [20, 35], droughtTolerance: 1, rotationBenefit: "подавлення бур'янів", rotationRisk: "високий" },
    { name: "Овес", type: "Злак", nFixation: false, waterNeed: "середня", rootDepth: "глибока", tempRange: [5, 22], droughtTolerance: 3, rotationBenefit: "розрив хвороб, глибока корінна система", rotationRisk: "низький" },
    { name: "Ячмінь", type: "Злак", nFixation: false, waterNeed: "низька", rootDepth: "середня", tempRange: [5, 25], droughtTolerance: 4, rotationBenefit: "розрив хвороб", rotationRisk: "низький" },
    { name: "Сорго", type: "Злак", nFixation: false, waterNeed: "низька", rootDepth: "глибока", tempRange: [20, 35], droughtTolerance: 5, rotationBenefit: "засухостійкість, біомаса", rotationRisk: "низький" },
    { name: "Просо", type: "Злак", nFixation: false, waterNeed: "низька", rootDepth: "середня", tempRange: [20, 35], droughtTolerance: 5, rotationBenefit: "адаптація до засухи", rotationRisk: "низький" },
    
    
    { name: "Горох", type: "Бобові", nFixation: true, waterNeed: "середня", rootDepth: "середня", tempRange: [10, 25], droughtTolerance: 2, rotationBenefit: "фіксація азоту", rotationRisk: "середній (корінневі гнилі при повторі)" },
    { name: "Соя", type: "Бобові", nFixation: true, waterNeed: "висока", rootDepth: "середня", tempRange: [18, 30], droughtTolerance: 2, rotationBenefit: "фіксація азоту", rotationRisk: "середній" },
    { name: "Люцерна", type: "Бобові", nFixation: true, waterNeed: "середня", rootDepth: "дуже глибока", tempRange: [15, 30], droughtTolerance: 4, rotationBenefit: "фіксація азоту, глибока корінна система, багатолітнє покриття", rotationRisk: "низький" },
    { name: "Конюшина", type: "Бобові", nFixation: true, waterNeed: "середня", rootDepth: "глибока", tempRange: [10, 25], droughtTolerance: 2, rotationBenefit: "фіксація азоту, покривна культура", rotationRisk: "низький" },
    { name: "Віка", type: "Бобові", nFixation: true, waterNeed: "середня", rootDepth: "середня", tempRange: [10, 22], droughtTolerance: 2, rotationBenefit: "фіксація азоту, покривна культура", rotationRisk: "низький" },
    { name: "Чечевиця", type: "Бобові", nFixation: true, waterNeed: "низька", rootDepth: "середня", tempRange: [15, 28], droughtTolerance: 4, rotationBenefit: "фіксація азоту, засухостійкість", rotationRisk: "середній" },
    { name: "Нут", type: "Бобові", nFixation: true, waterNeed: "низька", rootDepth: "середня", tempRange: [18, 30], droughtTolerance: 4, rotationBenefit: "фіксація азоту, засухостійкість", rotationRisk: "середній" },
    
    
    { name: "Соняшник", type: "Олійні", nFixation: false, waterNeed: "середня", rootDepth: "глибока", tempRange: [18, 30], droughtTolerance: 3, rotationBenefit: "глибока корінна система", rotationRisk: "високий (аллелопатія, хвороби при повторі)" },
    { name: "Ріпак", type: "Олійні", nFixation: false, waterNeed: "середня", rootDepth: "глибока", tempRange: [5, 22], droughtTolerance: 2, rotationBenefit: "разрив хвороб, глибока корінна система", rotationRisk: "середній" },
    { name: "Гірчиця", type: "Олійні", nFixation: false, waterNeed: "низька", rootDepth: "середня", tempRange: [10, 25], droughtTolerance: 4, rotationBenefit: "біофумігація, покривна культура", rotationRisk: "низький" },
    
    
    { name: "Картопля", type: "Коренеплід", nFixation: false, waterNeed: "висока", rootDepth: "мілка", tempRange: [15, 25], droughtTolerance: 1, rotationBenefit: "розпушення грунту", rotationRisk: "високий (нематоди, фітофтора)" },
    { name: "Буряк цукровий", type: "Коренеплід", nFixation: false, waterNeed: "висока", rootDepth: "глибока", tempRange: [15, 25], droughtTolerance: 2, rotationBenefit: "глибока корінна система", rotationRisk: "середній" },
    { name: "Морква", type: "Коренеплід", nFixation: false, waterNeed: "середня", rootDepth: "середня", tempRange: [10, 25], droughtTolerance: 2, rotationBenefit: "розпушення грунту", rotationRisk: "середній" },
    
    
    { name: "Райграс", type: "Трава", nFixation: false, waterNeed: "середня", rootDepth: "середня", tempRange: [5, 25], droughtTolerance: 3, rotationBenefit: "покриття грунту, органічна речовина", rotationRisk: "низький" },
    { name: "Вівсяниця", type: "Трава", nFixation: false, waterNeed: "низька", rootDepth: "середня", tempRange: [5, 25], droughtTolerance: 4, rotationBenefit: "покриття грунту, стійкість до витаптування", rotationRisk: "низький" },
    { name: "Фацелія", type: "Покрівна", nFixation: false, waterNeed: "низька", rootDepth: "мілка", tempRange: [10, 28], droughtTolerance: 4, rotationBenefit: "швидке покриття, придушення бур'янів, нектар для бджіл", rotationRisk: "низький" },
    
    
    { name: "Батат", type: "Коренеплід", nFixation: false, waterNeed: "середня", rootDepth: "середня", tempRange: [20, 35], droughtTolerance: 3, rotationBenefit: "покриття грунту", rotationRisk: "середній" },
    { name: "Маніок", type: "Коренеплід", nFixation: false, waterNeed: "низька", rootDepth: "глибока", tempRange: [25, 35], droughtTolerance: 5, rotationBenefit: "засухоустійкість, глибока коренева система", rotationRisk: "середній" },
    { name: "Арахіс", type: "Бобові", nFixation: true, waterNeed: "середня", rootDepth: "середня", tempRange: [20, 32], droughtTolerance: 3, rotationBenefit: "фіксація азоту", rotationRisk: "середній" },
    { name: "Кунжут", type: "Олійні", nFixation: false, waterNeed: "низька", rootDepth: "середня", tempRange: [25, 35], droughtTolerance: 5, rotationBenefit: "засухостійкість", rotationRisk: "низький" },
];