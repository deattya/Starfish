// FarmFlow — каталог культур
//
// Поля:
//   cycle        [місяць посіву, місяць збирання] (1–12). Якщо збирання раніше за посів — культура озима/багаторічна,
//                цикл переходить на наступний рік.
//   nBalance     вплив на азот у ґрунті: -2 (сильно споживає) … +3 (сильно збагачує)
//   nDemand      потреба в азоті: наскільки культура виграє від бобового попередника
//   returnYears  мінімальний інтервал (у роках) до повернення культури на те саме поле
//   diseases     теги спільних хвороб і шкідників: однакові теги в сусідніх культур = ризик
//   soilGood / soilPoor  придатність ґрунтів: sandy, loamy, clay, chernozem
//   winterMinT   найнижча середньомісячна температура, яку витримує озима або багаторічна культура
//   role         'main' (за замовчуванням) або 'cover' (лише проміжна/покривна)
//   canCover     культуру можна сіяти як проміжну після збирання попередника
// Значення орієнтовні й узагальнені: це допомога у плануванні, а не заміна поради місцевого агронома.

const cropsData = [
    // ---------- Злаки ----------
    { id: "winter-wheat", name: "Пшениця озима", type: "Злак", family: "Poaceae", nFixation: false, waterNeed: "середня", rootDepth: "середня", tempRange: [5, 25], droughtTolerance: 3,
      rotationBenefit: "розрив хвороб", rotationRisk: "низький",
      cycle: [9, 7], winter: true, winterMinT: -12, nBalance: -2, nDemand: "high", returnYears: 2, rowCrop: false,
      diseases: ["fusarium", "takeall", "septoria"], soilGood: ["loamy", "chernozem"], soilPoor: ["sandy"] },
    { id: "spring-wheat", name: "Пшениця яра", type: "Злак", family: "Poaceae", nFixation: false, waterNeed: "середня", rootDepth: "середня", tempRange: [10, 25], droughtTolerance: 2,
      rotationBenefit: "розрив хвороб", rotationRisk: "низький",
      cycle: [4, 8], nBalance: -2, nDemand: "high", returnYears: 2, rowCrop: false,
      diseases: ["fusarium", "takeall", "septoria"], soilGood: ["loamy", "chernozem"], soilPoor: ["sandy", "clay"] },
    { id: "maize", name: "Кукурудза", type: "Злак", family: "Poaceae", nFixation: false, waterNeed: "висока", rootDepth: "глибока", tempRange: [18, 32], droughtTolerance: 2,
      rotationBenefit: "висока біомаса", rotationRisk: "середній",
      cycle: [5, 10], nBalance: -2, nDemand: "high", returnYears: 2, rowCrop: true,
      diseases: ["fusarium", "stalk_rot"], soilGood: ["loamy", "chernozem"], soilPoor: ["sandy", "clay"] },
    { id: "rice", name: "Рис", type: "Злак", family: "Poaceae", nFixation: false, waterNeed: "дуже висока", rootDepth: "середня", tempRange: [20, 35], droughtTolerance: 1,
      rotationBenefit: "пригнічення бур'янів", rotationRisk: "високий",
      cycle: [5, 9], nBalance: -1, nDemand: "high", returnYears: 2, rowCrop: false,
      diseases: ["rice_blast"], soilGood: ["clay"], soilPoor: ["sandy"] },
    { id: "oat", name: "Овес", type: "Злак", family: "Poaceae", nFixation: false, waterNeed: "середня", rootDepth: "глибока", tempRange: [5, 22], droughtTolerance: 3,
      rotationBenefit: "розрив хвороб, глибока коренева система", rotationRisk: "низький",
      cycle: [4, 8], nBalance: -1, nDemand: "medium", returnYears: 2, rowCrop: false,
      diseases: ["fusarium"], soilGood: ["loamy", "sandy", "chernozem"], soilPoor: [] },
    { id: "barley", name: "Ячмінь", type: "Злак", family: "Poaceae", nFixation: false, waterNeed: "низька", rootDepth: "середня", tempRange: [5, 25], droughtTolerance: 4,
      rotationBenefit: "розрив хвороб", rotationRisk: "низький",
      cycle: [3, 7], nBalance: -1, nDemand: "medium", returnYears: 2, rowCrop: false,
      diseases: ["fusarium", "takeall", "septoria"], soilGood: ["loamy", "chernozem"], soilPoor: ["sandy", "clay"] },
    { id: "winter-rye", name: "Жито озиме", type: "Злак", family: "Poaceae", nFixation: false, waterNeed: "низька", rootDepth: "глибока", tempRange: [3, 22], droughtTolerance: 4,
      rotationBenefit: "розрив хвороб, ґрунти легкого складу", rotationRisk: "низький",
      cycle: [9, 7], winter: true, winterMinT: -18, nBalance: -1, nDemand: "low", returnYears: 2, rowCrop: false,
      diseases: ["fusarium", "snow_mold"], soilGood: ["sandy", "loamy"], soilPoor: ["clay"] },
    { id: "sorghum", name: "Сорго", type: "Злак", family: "Poaceae", nFixation: false, waterNeed: "низька", rootDepth: "глибока", tempRange: [20, 35], droughtTolerance: 5,
      rotationBenefit: "посухостійкість, біомаса", rotationRisk: "низький",
      cycle: [5, 10], nBalance: -1, nDemand: "medium", returnYears: 2, rowCrop: true,
      diseases: ["stalk_rot"], soilGood: ["loamy", "sandy", "chernozem"], soilPoor: ["clay"] },
    { id: "millet", name: "Просо", type: "Злак", family: "Poaceae", nFixation: false, waterNeed: "низька", rootDepth: "середня", tempRange: [20, 35], droughtTolerance: 5,
      rotationBenefit: "адаптація до посухи", rotationRisk: "низький",
      cycle: [5, 9], nBalance: -1, nDemand: "low", returnYears: 2, rowCrop: false,
      diseases: ["smut"], soilGood: ["sandy", "loamy", "chernozem"], soilPoor: [] },

    // ---------- Бобові ----------
    { id: "pea", name: "Горох", type: "Бобові", family: "Fabaceae", nFixation: true, waterNeed: "середня", rootDepth: "середня", tempRange: [10, 25], droughtTolerance: 2,
      rotationBenefit: "фіксація азоту", rotationRisk: "середній (кореневі гнилі при повторі)",
      cycle: [3, 7], nBalance: 1, nDemand: "low", returnYears: 5, rowCrop: false,
      diseases: ["aphanomyces", "sclerotinia", "fusarium_legume"], soilGood: ["loamy", "chernozem"], soilPoor: ["sandy", "clay"] },
    { id: "soy", name: "Соя", type: "Бобові", family: "Fabaceae", nFixation: true, waterNeed: "висока", rootDepth: "середня", tempRange: [18, 30], droughtTolerance: 2,
      rotationBenefit: "фіксація азоту", rotationRisk: "середній",
      cycle: [5, 10], nBalance: 1, nDemand: "low", returnYears: 3, rowCrop: true,
      diseases: ["sclerotinia", "fusarium_legume"], soilGood: ["loamy", "chernozem"], soilPoor: ["sandy", "clay"] },
    { id: "alfalfa", name: "Люцерна", type: "Бобові", family: "Fabaceae", role: "forage", nFixation: true, waterNeed: "середня", rootDepth: "дуже глибока", tempRange: [15, 30], droughtTolerance: 4,
      rotationBenefit: "фіксація азоту, глибока коренева система, багаторічне покриття", rotationRisk: "низький",
      cycle: [4, 9], perennial: true, winterMinT: -15, nBalance: 3, nDemand: "low", returnYears: 4, rowCrop: false,
      diseases: ["aphanomyces", "sclerotinia"], soilGood: ["loamy", "chernozem"], soilPoor: ["clay"] },
    { id: "clover", name: "Конюшина", type: "Бобові", family: "Fabaceae", role: "forage", nFixation: true, waterNeed: "середня", rootDepth: "глибока", tempRange: [10, 25], droughtTolerance: 2,
      rotationBenefit: "фіксація азоту, покривна культура", rotationRisk: "низький",
      cycle: [4, 9], perennial: true, winterMinT: -18, nBalance: 2, nDemand: "low", returnYears: 4, rowCrop: false,
      diseases: ["sclerotinia", "aphanomyces"], soilGood: ["loamy", "clay"], soilPoor: ["sandy"] },
    { id: "vetch", name: "Віка", type: "Бобові", family: "Fabaceae", nFixation: true, waterNeed: "середня", rootDepth: "середня", tempRange: [10, 22], droughtTolerance: 2,
      rotationBenefit: "фіксація азоту, покривна культура", rotationRisk: "низький",
      cycle: [4, 8], canCover: true, nBalance: 2, nDemand: "low", returnYears: 4, rowCrop: false,
      diseases: ["aphanomyces", "sclerotinia"], soilGood: ["loamy", "sandy", "clay"], soilPoor: [] },
    { id: "lentil", name: "Сочевиця", type: "Бобові", family: "Fabaceae", nFixation: true, waterNeed: "низька", rootDepth: "середня", tempRange: [15, 28], droughtTolerance: 4,
      rotationBenefit: "фіксація азоту, посухостійкість", rotationRisk: "середній",
      cycle: [3, 8], nBalance: 1, nDemand: "low", returnYears: 4, rowCrop: false,
      diseases: ["aphanomyces", "sclerotinia"], soilGood: ["loamy", "chernozem", "sandy"], soilPoor: ["clay"] },
    { id: "chickpea", name: "Нут", type: "Бобові", family: "Fabaceae", nFixation: true, waterNeed: "низька", rootDepth: "середня", tempRange: [18, 30], droughtTolerance: 4,
      rotationBenefit: "фіксація азоту, посухостійкість", rotationRisk: "середній",
      cycle: [3, 8], nBalance: 1, nDemand: "low", returnYears: 4, rowCrop: false,
      diseases: ["ascochyta", "sclerotinia", "fusarium_legume"], soilGood: ["loamy", "chernozem", "sandy"], soilPoor: ["clay"] },
    { id: "peanut", name: "Арахіс", type: "Бобові", family: "Fabaceae", nFixation: true, waterNeed: "середня", rootDepth: "середня", tempRange: [20, 32], droughtTolerance: 3,
      rotationBenefit: "фіксація азоту", rotationRisk: "середній",
      cycle: [5, 10], nBalance: 1, nDemand: "low", returnYears: 3, rowCrop: true,
      diseases: ["southern_blight", "leaf_spot"], soilGood: ["sandy", "loamy"], soilPoor: ["clay"] },

    // ---------- Олійні ----------
    { id: "sunflower", name: "Соняшник", type: "Олійні", family: "Asteraceae", nFixation: false, waterNeed: "середня", rootDepth: "глибока", tempRange: [18, 30], droughtTolerance: 3,
      rotationBenefit: "глибока коренева система", rotationRisk: "високий (алелопатія, хвороби при повторі)",
      cycle: [4, 9], nBalance: -2, nDemand: "medium", returnYears: 6, rowCrop: true,
      diseases: ["sclerotinia", "verticillium", "broomrape", "phomopsis"], soilGood: ["loamy", "chernozem"], soilPoor: ["sandy", "clay"] },
    { id: "rapeseed", name: "Ріпак озимий", type: "Олійні", family: "Brassicaceae", nFixation: false, waterNeed: "середня", rootDepth: "глибока", tempRange: [5, 22], droughtTolerance: 2,
      rotationBenefit: "розрив хвороб, глибока коренева система", rotationRisk: "середній",
      cycle: [8, 7], winter: true, winterMinT: -10, nBalance: -2, nDemand: "high", returnYears: 4, rowCrop: false,
      diseases: ["sclerotinia", "beet_nematode", "clubroot", "phoma"], soilGood: ["loamy", "chernozem"], soilPoor: ["sandy", "clay"] },
    { id: "mustard", name: "Гірчиця", type: "Олійні", family: "Brassicaceae", nFixation: false, waterNeed: "низька", rootDepth: "середня", tempRange: [10, 25], droughtTolerance: 4,
      rotationBenefit: "біофумігація, покривна культура", rotationRisk: "низький",
      cycle: [4, 8], canCover: true, nBalance: -1, nDemand: "low", returnYears: 3, rowCrop: false,
      diseases: ["sclerotinia", "beet_nematode", "clubroot"], soilGood: ["loamy", "sandy", "chernozem"], soilPoor: [] },
    { id: "sesame", name: "Кунжут", type: "Олійні", family: "Pedaliaceae", nFixation: false, waterNeed: "низька", rootDepth: "середня", tempRange: [25, 35], droughtTolerance: 5,
      rotationBenefit: "посухостійкість", rotationRisk: "низький",
      cycle: [5, 9], nBalance: -1, nDemand: "low", returnYears: 3, rowCrop: false,
      diseases: ["fusarium_wilt", "phytophthora"], soilGood: ["sandy", "loamy"], soilPoor: ["clay"] },

    // ---------- Коренеплоди та бульбоплоди ----------
    { id: "potato", name: "Картопля", type: "Коренеплід", family: "Solanaceae", nFixation: false, waterNeed: "висока", rootDepth: "мілка", tempRange: [15, 25], droughtTolerance: 1,
      rotationBenefit: "розпушення ґрунту", rotationRisk: "високий (нематоди, фітофтороз)",
      cycle: [4, 9], nBalance: -2, nDemand: "high", returnYears: 4, rowCrop: true,
      diseases: ["late_blight", "potato_nematode", "verticillium", "rhizoctonia"], soilGood: ["sandy", "loamy"], soilPoor: ["clay"] },
    { id: "sugar-beet", name: "Буряк цукровий", type: "Коренеплід", family: "Amaranthaceae", nFixation: false, waterNeed: "висока", rootDepth: "глибока", tempRange: [15, 25], droughtTolerance: 2,
      rotationBenefit: "глибока коренева система", rotationRisk: "середній",
      cycle: [4, 10], nBalance: -2, nDemand: "high", returnYears: 4, rowCrop: true,
      diseases: ["beet_nematode", "cercospora", "rhizoctonia"], soilGood: ["loamy", "chernozem"], soilPoor: ["sandy", "clay"] },
    { id: "carrot", name: "Морква", type: "Коренеплід", family: "Apiaceae", nFixation: false, waterNeed: "середня", rootDepth: "середня", tempRange: [10, 25], droughtTolerance: 2,
      rotationBenefit: "розпушення ґрунту", rotationRisk: "середній",
      cycle: [4, 9], nBalance: -1, nDemand: "medium", returnYears: 3, rowCrop: true,
      diseases: ["sclerotinia", "carrot_fly", "alternaria"], soilGood: ["sandy", "loamy"], soilPoor: ["clay"] },
    { id: "sweet-potato", name: "Батат", type: "Коренеплід", family: "Convolvulaceae", nFixation: false, waterNeed: "середня", rootDepth: "середня", tempRange: [20, 35], droughtTolerance: 3,
      rotationBenefit: "покриття ґрунту", rotationRisk: "середній",
      cycle: [5, 10], nBalance: -1, nDemand: "medium", returnYears: 3, rowCrop: true,
      diseases: ["sweet_potato_weevil", "fusarium_wilt"], soilGood: ["sandy", "loamy"], soilPoor: ["clay"] },
    { id: "cassava", name: "Маніок", type: "Коренеплід", family: "Euphorbiaceae", nFixation: false, waterNeed: "низька", rootDepth: "глибока", tempRange: [25, 35], droughtTolerance: 5,
      rotationBenefit: "посухостійкість, глибока коренева система", rotationRisk: "середній",
      cycle: [1, 12], nBalance: -2, nDemand: "low", returnYears: 2, rowCrop: true,
      diseases: ["cassava_mosaic"], soilGood: ["sandy", "loamy"], soilPoor: ["clay"] },

    // ---------- Крупʼяні ----------
    { id: "buckwheat", name: "Гречка", type: "Круп'яна", family: "Polygonaceae", nFixation: false, waterNeed: "середня", rootDepth: "середня", tempRange: [15, 28], droughtTolerance: 2,
      rotationBenefit: "розрив хвороб, нектар для бджіл, мобілізація фосфору", rotationRisk: "низький",
      cycle: [5, 9], nBalance: 0, nDemand: "low", returnYears: 2, rowCrop: false,
      diseases: [], soilGood: ["sandy", "loamy"], soilPoor: ["clay"] },

    // ---------- Трави ----------
    { id: "ryegrass", name: "Райграс", type: "Трава", family: "Poaceae", role: "forage", nFixation: false, waterNeed: "середня", rootDepth: "середня", tempRange: [5, 25], droughtTolerance: 3,
      rotationBenefit: "покриття ґрунту, органічна речовина", rotationRisk: "низький",
      cycle: [4, 9], perennial: true, winterMinT: -15, nBalance: 0, nDemand: "medium", returnYears: 2, rowCrop: false,
      diseases: ["takeall"], soilGood: ["loamy", "clay", "chernozem"], soilPoor: ["sandy"] },
    { id: "fescue", name: "Вівсяниця", type: "Трава", family: "Poaceae", role: "forage", nFixation: false, waterNeed: "низька", rootDepth: "середня", tempRange: [5, 25], droughtTolerance: 4,
      rotationBenefit: "покриття ґрунту, стійкість до витоптування", rotationRisk: "низький",
      cycle: [4, 9], perennial: true, winterMinT: -20, nBalance: 0, nDemand: "low", returnYears: 2, rowCrop: false,
      diseases: ["takeall"], soilGood: ["loamy", "clay", "sandy"], soilPoor: [] },

    // ---------- Покривні (лише проміжні посіви) ----------
    { id: "phacelia", name: "Фацелія", type: "Покривна", family: "Boraginaceae", role: "cover", canCover: true, nFixation: false, waterNeed: "низька", rootDepth: "мілка", tempRange: [10, 28], droughtTolerance: 4,
      rotationBenefit: "швидке покриття, придушення бур'янів, нектар для бджіл", rotationRisk: "низький",
      cycle: [4, 8], nBalance: 0, nDemand: "low", returnYears: 1, rowCrop: false,
      diseases: [], soilGood: ["sandy", "loamy", "clay", "chernozem"], soilPoor: [] },
    { id: "oil-radish", name: "Редька олійна", type: "Покривна", family: "Brassicaceae", role: "cover", canCover: true, nFixation: false, waterNeed: "середня", rootDepth: "глибока", tempRange: [8, 25], droughtTolerance: 3,
      rotationBenefit: "біофумігація, розпушення ґрунту, зменшення нематод", rotationRisk: "низький",
      cycle: [4, 8], nBalance: 0, nDemand: "low", returnYears: 1, rowCrop: false,
      diseases: ["clubroot"], soilGood: ["sandy", "loamy", "clay", "chernozem"], soilPoor: [] },
];

const SOIL_LABELS = { sandy: "Піщаний", loamy: "Суглинковий", clay: "Глинистий", chernozem: "Чорнозем" };

const MONTH_NAMES = ["січень", "лютий", "березень", "квітень", "травень", "червень", "липень", "серпень", "вересень", "жовтень", "листопад", "грудень"];

const DISEASE_LABELS = {
    fusarium: "фузаріоз", takeall: "кореневі гнилі злаків", septoria: "септоріоз", stalk_rot: "стеблові гнилі",
    rice_blast: "пірикуляріоз", snow_mold: "снігова пліснява", smut: "сажка",
    aphanomyces: "кореневі гнилі бобових", sclerotinia: "склеротиніоз (біла гниль)", fusarium_legume: "фузаріозне в'янення бобових",
    ascochyta: "аскохітоз", southern_blight: "південна гниль", leaf_spot: "плямистості листя",
    verticillium: "вертицильоз", broomrape: "вовчок", phomopsis: "фомопсис",
    beet_nematode: "бурякова нематода", clubroot: "кила капустяних", phoma: "фомоз",
    fusarium_wilt: "фузаріозне в'янення", phytophthora: "фітофтороз кореня",
    late_blight: "фітофтороз", potato_nematode: "картопляна нематода", rhizoctonia: "ризоктоніоз",
    cercospora: "церкоспороз", carrot_fly: "морквяна муха", alternaria: "альтернаріоз",
    sweet_potato_weevil: "довгоносик батату", cassava_mosaic: "мозаїка маніоку",
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = { cropsData, SOIL_LABELS, MONTH_NAMES, DISEASE_LABELS };
}
