/** Справочники демо-данных. Цены — в рублях, в копейки переводит seed.ts. */

export type CategorySeed = {
  slug: string;
  ru: string;
  uz: string;
  en: string;
  /** Имя иконки lucide-react. */
  icon: string;
};

export const CATEGORIES: CategorySeed[] = [
  { slug: 'tools', ru: 'Инструменты', uz: 'Asboblar', en: 'Tools', icon: 'Drill' },
  { slug: 'garden', ru: 'Сад и дача', uz: 'Bog‘ va dala hovli', en: 'Garden', icon: 'Shovel' },
  { slug: 'travel', ru: 'Туризм и походы', uz: 'Sayohat va turizm', en: 'Camping', icon: 'Tent' },
  { slug: 'photo', ru: 'Фото и видео', uz: 'Foto va video', en: 'Photo & video', icon: 'Camera' },
  { slug: 'tech', ru: 'Техника', uz: 'Texnika', en: 'Electronics', icon: 'Projector' },
  { slug: 'audio', ru: 'Звук и музыка', uz: 'Ovoz va musiqa', en: 'Audio', icon: 'Speaker' },
  { slug: 'sport', ru: 'Спорт и фитнес', uz: 'Sport va fitnes', en: 'Sport', icon: 'Dumbbell' },
  {
    slug: 'bikes',
    ru: 'Велосипеды и самокаты',
    uz: 'Velosiped va samokat',
    en: 'Bikes',
    icon: 'Bike',
  },
  {
    slug: 'winter',
    ru: 'Зимний спорт',
    uz: 'Qishki sport',
    en: 'Winter sports',
    icon: 'Snowflake',
  },
  { slug: 'kids', ru: 'Детям', uz: 'Bolalar uchun', en: 'Kids', icon: 'Baby' },
  { slug: 'party', ru: 'Праздники', uz: 'Bayramlar', en: 'Party', icon: 'PartyPopper' },
  { slug: 'games', ru: 'Игры и консоли', uz: 'O‘yinlar', en: 'Games', icon: 'Gamepad2' },
  { slug: 'luggage', ru: 'Чемоданы и поездки', uz: 'Chamadonlar', en: 'Luggage', icon: 'Luggage' },
  { slug: 'auto', ru: 'Для авто', uz: 'Avto uchun', en: 'Car', icon: 'Car' },
  { slug: 'home', ru: 'Для дома', uz: 'Uy uchun', en: 'Home', icon: 'Sofa' },
  {
    slug: 'clothes',
    ru: 'Одежда и костюмы',
    uz: 'Kiyim va liboslar',
    en: 'Clothes',
    icon: 'Shirt',
  },
  { slug: 'kitchen', ru: 'Кухня и посуда', uz: 'Oshxona', en: 'Kitchen', icon: 'ChefHat' },
  { slug: 'books', ru: 'Книги и учёба', uz: 'Kitoblar va o‘qish', en: 'Books', icon: 'BookOpen' },
];

export type ItemTemplate = {
  title: string;
  about: string;
  /** ₽ за сутки. */
  day: number;
  /** ₽ за час, если есть почасовая аренда. */
  hour?: number;
  /** Оценочная стоимость, ₽. */
  value: number;
};

export const TEMPLATES: Record<string, ItemTemplate[]> = {
  tools: [
    {
      title: 'Перфоратор Bosch GBH 2-28 F',
      about: 'SDS-plus, 880 Вт, в кейсе с набором буров',
      day: 450,
      hour: 120,
      value: 18000,
    },
    {
      title: 'Шуруповёрт Makita DF333D',
      about: 'два аккумулятора и зарядка, набор бит',
      day: 300,
      hour: 80,
      value: 9000,
    },
    {
      title: 'Лазерный уровень Bosch GLL 3-80',
      about: 'три плоскости, штатив в комплекте',
      day: 500,
      value: 30000,
    },
    {
      title: 'Строительный пылесос Kärcher WD 3',
      about: 'мешки и шланг 2 м, подходит для ремонта',
      day: 400,
      value: 12000,
    },
    {
      title: 'Плиткорез ручной 600 мм',
      about: 'режет керамогранит до 12 мм',
      day: 350,
      value: 7000,
    },
    {
      title: 'Лобзик DeWalt DWE349',
      about: 'маятниковый ход, пилки по дереву и металлу',
      day: 300,
      hour: 90,
      value: 8500,
    },
  ],
  garden: [
    {
      title: 'Газонокосилка электрическая Bosch Rotak 34',
      about: 'травосборник 40 л, ширина 34 см',
      day: 500,
      value: 15000,
    },
    {
      title: 'Мойка высокого давления Kärcher K4',
      about: 'пенная насадка и щётка для авто',
      day: 600,
      value: 22000,
    },
    {
      title: 'Садовый триммер Greenworks',
      about: 'аккумуляторный, леска и диск',
      day: 400,
      value: 11000,
    },
    {
      title: 'Мангал складной с решёткой',
      about: 'на 8 шампуров, шампуры в комплекте',
      day: 250,
      value: 4000,
    },
    {
      title: 'Секатор и садовый набор',
      about: 'секатор, сучкорез, грабли и перчатки',
      day: 150,
      value: 3000,
    },
  ],
  travel: [
    {
      title: 'Палатка Naturehike Cloud Up 3',
      about: 'трёхместная, 2,1 кг, ставится за 5 минут',
      day: 600,
      value: 20000,
    },
    { title: 'Спальник до −5 °C', about: 'кокон, компрессионный мешок', day: 300, value: 6000 },
    {
      title: 'Рюкзак Deuter Aircontact 65+10',
      about: 'регулируемая спина, накидка от дождя',
      day: 450,
      value: 18000,
    },
    {
      title: 'Газовая горелка и котелок',
      about: 'горелка, котелок 1,5 л, баллон не входит',
      day: 200,
      value: 3500,
    },
    {
      title: 'Треккинговые палки Black Diamond',
      about: 'пара, карбон, складные',
      day: 200,
      value: 9000,
    },
    {
      title: 'Кемпинговый стол и 4 стула',
      about: 'алюминий, складываются в сумку',
      day: 400,
      value: 8000,
    },
  ],
  photo: [
    {
      title: 'Камера Sony A7 III с объективом 28-70',
      about: 'полный кадр, две батареи, карта 128 ГБ',
      day: 2500,
      hour: 600,
      value: 150000,
    },
    {
      title: 'GoPro HERO12 Black с креплениями',
      about: 'бокс для воды, крепление на шлем и грудь',
      day: 900,
      value: 45000,
    },
    {
      title: 'Дрон DJI Mini 4 Pro',
      about: 'три аккумулятора, пульт с экраном',
      day: 2000,
      value: 95000,
    },
    { title: 'Стабилизатор DJI RS 3', about: 'для беззеркалок до 3 кг', day: 1200, value: 50000 },
    {
      title: 'Студийный свет Godox SL60W, 2 шт.',
      about: 'софтбоксы и стойки',
      day: 1000,
      hour: 250,
      value: 35000,
    },
  ],
  tech: [
    {
      title: 'Проектор Epson EF-12',
      about: 'Full HD, Android TV, экран 100″ в аренду отдельно',
      day: 1200,
      hour: 300,
      value: 60000,
    },
    {
      title: 'Экран для проектора 100″ на треноге',
      about: 'собирается за 3 минуты',
      day: 400,
      value: 8000,
    },
    {
      title: 'Ноутбук MacBook Air M2',
      about: '8/256 ГБ, для презентаций и поездок',
      day: 1500,
      value: 110000,
    },
    {
      title: 'Планшет iPad 10 с клавиатурой',
      about: 'для занятий и поездок',
      day: 800,
      value: 45000,
    },
    {
      title: 'Портативная электростанция EcoFlow River 2',
      about: '256 Вт·ч, розетки и USB-C',
      day: 700,
      value: 30000,
    },
  ],
  audio: [
    {
      title: 'Колонка JBL PartyBox 310',
      about: 'подсветка, микрофонный вход, 18 ч работы',
      day: 1500,
      hour: 400,
      value: 55000,
    },
    {
      title: 'Радиомикрофоны Shure, 2 шт.',
      about: 'для ведущего и тостов',
      day: 700,
      value: 25000,
    },
    {
      title: 'Цифровое пианино Yamaha P-45',
      about: '88 клавиш, стойка и педаль',
      day: 900,
      value: 40000,
    },
    {
      title: 'Акустическая гитара Yamaha F310',
      about: 'чехол и запасные струны',
      day: 300,
      value: 12000,
    },
    {
      title: 'DJ-контроллер Pioneer DDJ-400',
      about: 'для начинающих диджеев',
      day: 1000,
      value: 30000,
    },
  ],
  sport: [
    { title: 'Гантели разборные 2×20 кг', about: 'гриф и блины в кейсе', day: 250, value: 7000 },
    { title: 'Беговая дорожка складная', about: 'до 12 км/ч, до 110 кг', day: 800, value: 40000 },
    { title: 'Сапборд надувной с веслом', about: 'насос и рюкзак, 320 см', day: 900, value: 30000 },
    { title: 'Ракетки для бадминтона и сетка', about: 'набор на четверых', day: 200, value: 3500 },
    {
      title: 'Коврик и роллер для йоги',
      about: 'два коврика, роллер, блоки',
      day: 150,
      value: 3000,
    },
    {
      title: 'Боксёрские перчатки и лапы',
      about: '12 oz, бинты в комплекте',
      day: 200,
      value: 5000,
    },
  ],
  bikes: [
    {
      title: 'Горный велосипед Trek Marlin 5',
      about: 'рама M, 29″, шлем в комплекте',
      day: 800,
      hour: 200,
      value: 50000,
    },
    {
      title: 'Электросамокат Xiaomi Pro 2',
      about: 'запас хода до 45 км',
      day: 700,
      hour: 180,
      value: 40000,
    },
    { title: 'Детский велосипед 20″', about: 'для 6–9 лет, ручной тормоз', day: 300, value: 12000 },
    { title: 'Велосипедный багажник на фаркоп', about: 'на 3 велосипеда', day: 500, value: 18000 },
    {
      title: 'Шоссейный велосипед Giant Contend',
      about: 'рама L, педали контакт',
      day: 1000,
      value: 70000,
    },
  ],
  winter: [
    {
      title: 'Сноуборд Burton с креплениями',
      about: 'ростовка 152, ботинки 42',
      day: 1200,
      value: 45000,
    },
    { title: 'Горные лыжи Rossignol 160 см', about: 'палки и ботинки 41', day: 1100, value: 40000 },
    {
      title: 'Горнолыжный шлем и маска',
      about: 'размер M, маска с двумя линзами',
      day: 400,
      value: 12000,
    },
    { title: 'Санки-ватрушка 100 см', about: 'усиленное дно', day: 200, value: 3000 },
    { title: 'Термокомбинезон детский', about: 'рост 116, до −25 °C', day: 300, value: 8000 },
  ],
  kids: [
    { title: 'Коляска Cybex 2 в 1', about: 'люлька и прогулочный блок', day: 600, value: 60000 },
    {
      title: 'Автокресло Britax Römer 0–18 кг',
      about: 'Isofix, после химчистки',
      day: 400,
      value: 25000,
    },
    { title: 'Детский манеж-кровать', about: 'складной, с матрасом', day: 300, value: 9000 },
    {
      title: 'Электромобиль детский',
      about: 'для 3–6 лет, пульт для родителей',
      day: 700,
      value: 25000,
    },
    { title: 'Радионяня с камерой', about: 'ночное видение, экран 5″', day: 300, value: 10000 },
  ],
  party: [
    {
      title: 'Шатёр 3×6 м',
      about: 'боковые стенки, ставят двое за 20 минут',
      day: 1500,
      value: 30000,
    },
    {
      title: 'Генератор мыльных пузырей и дым-машина',
      about: 'для детского праздника',
      day: 500,
      value: 9000,
    },
    {
      title: 'Фотозона с аркой и гирляндами',
      about: 'арка 2 м, тёплый свет',
      day: 1200,
      value: 15000,
    },
    {
      title: 'Складные столы 180 см, 3 шт.',
      about: 'пластиковые, выдерживают до 150 кг',
      day: 600,
      value: 12000,
    },
    { title: 'Казан 22 л с печкой', about: 'на 40–50 порций плова', day: 700, value: 15000 },
  ],
  games: [
    {
      title: 'PlayStation 5 с двумя геймпадами',
      about: '5 игр на диске, HDMI-кабель',
      day: 1000,
      hour: 250,
      value: 70000,
    },
    { title: 'Nintendo Switch OLED', about: 'Mario Kart и Zelda', day: 800, value: 45000 },
    { title: 'VR-шлем Meta Quest 3', about: '128 ГБ, 10 игр', day: 1200, value: 65000 },
    {
      title: 'Настольные игры: набор из 5',
      about: 'Каркассон, Кодовые имена, Имаджинариум и другие',
      day: 300,
      value: 12000,
    },
    { title: 'Руль Logitech G29 с педалями', about: 'для PS5 и ПК', day: 700, value: 35000 },
  ],
  luggage: [
    {
      title: 'Чемодан Samsonite L, 105 л',
      about: 'поликарбонат, кодовый замок',
      day: 350,
      value: 25000,
    },
    {
      title: 'Чемодан ручная кладь 55 см',
      about: 'подходит большинству авиакомпаний',
      day: 250,
      value: 12000,
    },
    { title: 'Автобокс на крышу 450 л', about: 'дуги в комплекте', day: 900, value: 40000 },
    {
      title: 'Портативный холодильник 30 л',
      about: 'от прикуривателя и сети',
      day: 500,
      value: 18000,
    },
    {
      title: 'Переходник-адаптер и power bank 20 000',
      about: 'для поездок в Европу и Азию',
      day: 150,
      value: 4000,
    },
  ],
  auto: [
    {
      title: 'Автомобильный компрессор и набор для шин',
      about: 'до 10 атм, ремкомплект',
      day: 200,
      value: 5000,
    },
    {
      title: 'Пусковое устройство для аккумулятора',
      about: '1200 А, с фонарём',
      day: 300,
      value: 8000,
    },
    { title: 'Видеорегистратор 70mai A800', about: '4K, задняя камера', day: 250, value: 9000 },
    {
      title: 'Пылесос автомобильный беспроводной',
      about: 'с насадками для салона',
      day: 200,
      value: 4000,
    },
    { title: 'Детская автолюлька 0–13 кг', about: 'с базой Isofix', day: 350, value: 18000 },
  ],
  home: [
    {
      title: 'Пароочиститель Kärcher SC 3',
      about: 'для плитки, окон и мебели',
      day: 500,
      value: 20000,
    },
    {
      title: 'Моющий пылесос для мебели Thomas',
      about: 'химчистка диванов и ковров',
      day: 700,
      value: 30000,
    },
    { title: 'Надувной матрас двуспальный с насосом', about: 'для гостей', day: 250, value: 5000 },
    { title: 'Швейная машина Janome', about: 'подшить шторы и брюки', day: 400, value: 15000 },
    { title: 'Масляный радиатор 2 кВт', about: '9 секций, термостат', day: 250, value: 6000 },
  ],
  clothes: [
    {
      title: 'Вечернее платье в пол, размер 44',
      about: 'изумрудный шёлк, после химчистки',
      day: 900,
      value: 25000,
    },
    {
      title: 'Мужской костюм-тройка, размер 50',
      about: 'тёмно-синий, рубашка и галстук в комплекте',
      day: 800,
      value: 30000,
    },
    {
      title: 'Национальный костюм: чапан и тюбетейка',
      about: 'для свадьбы и праздников, размер 52',
      day: 700,
      value: 20000,
    },
    {
      title: 'Детский карнавальный костюм «Супергерой»',
      about: 'на 5–7 лет, маска и плащ',
      day: 300,
      value: 4000,
    },
    {
      title: 'Горнолыжный костюм женский, размер 46',
      about: 'мембрана 10 000 мм, до −20 °C',
      day: 600,
      value: 18000,
    },
  ],
  kitchen: [
    {
      title: 'Кофемашина De’Longhi Magnifica',
      about: 'зерновая, капучинатор',
      day: 700,
      value: 45000,
    },
    { title: 'Блендер Vitamix 2 л', about: 'смузи, супы, орехи', day: 500, value: 35000 },
    {
      title: 'Набор посуды на 30 персон',
      about: 'тарелки, приборы, бокалы',
      day: 1200,
      value: 30000,
    },
    {
      title: 'Электрический гриль Tefal OptiGrill',
      about: 'автопрограммы для мяса и рыбы',
      day: 400,
      value: 15000,
    },
    {
      title: 'Самовар электрический 7 л',
      about: 'для чайной церемонии на празднике',
      day: 450,
      value: 12000,
    },
  ],
  books: [
    {
      title: 'Учебники IELTS Cambridge 14–18',
      about: 'пять книг с аудио по QR-коду',
      day: 150,
      value: 6000,
    },
    {
      title: 'Графический калькулятор Casio fx-CG50',
      about: 'для экзаменов и инженерных задач',
      day: 200,
      value: 12000,
    },
    {
      title: 'Электронная книга Kindle Paperwhite',
      about: 'с подсветкой, 300 книг на русском',
      day: 250,
      value: 14000,
    },
    {
      title: 'Микроскоп школьный 1200×',
      about: 'набор препаратов, для детей 8+',
      day: 250,
      value: 8000,
    },
    {
      title: 'Телескоп Celestron 70 мм',
      about: 'штатив, окуляры, для начинающих',
      day: 500,
      value: 20000,
    },
  ],
};

export const USERS: { name: string; email: string; bio: string }[] = [
  { name: 'Тимур Каримов', email: 'timur', bio: 'Люблю инструменты и порядок в гараже.' },
  { name: 'Анна Ли', email: 'anna', bio: 'Хожу в горы, делюсь снаряжением.' },
  { name: 'Дилноза Рахимова', email: 'dilnoza', bio: 'Фотограф, сдаю свет и камеры.' },
  { name: 'Сардор Юсупов', email: 'sardor', bio: 'Геймер и киноман.' },
  { name: 'Екатерина Смирнова', email: 'ekaterina', bio: 'Мама двоих детей.' },
  { name: 'Бобур Алимов', email: 'bobur', bio: 'Катаюсь на велосипеде каждый день.' },
  { name: 'Мадина Ташпулатова', email: 'madina', bio: 'Организую праздники.' },
  { name: 'Игорь Петров', email: 'igor', bio: 'Ремонтирую квартиры.' },
  { name: 'Нигора Каюмова', email: 'nigora', bio: 'Путешествую с семьёй.' },
  { name: 'Азиз Хамидов', email: 'aziz', bio: 'Сноубордист, Чимган и Амирсой.' },
  { name: 'Ольга Ким', email: 'olga', bio: 'Дача и сад — моё хобби.' },
  { name: 'Жасур Нурматов', email: 'jasur', bio: 'Музыкант, гитара и клавиши.' },
  { name: 'Лола Исмаилова', email: 'lola', bio: 'Йога и бег по утрам.' },
  { name: 'Рустам Абдуллаев', email: 'rustam', bio: 'Автолюбитель.' },
  { name: 'Шахзода Мирзаева', email: 'shahzoda', bio: 'Студентка, люблю настолки.' },
  { name: 'Дмитрий Ковалёв', email: 'dmitry', bio: 'Снимаю видео для блога.' },
  { name: 'Гульнора Саидова', email: 'gulnora', bio: 'Готовлю плов на большие компании.' },
  { name: 'Улугбек Ахмедов', email: 'ulugbek', bio: 'Инженер, электроника и гаджеты.' },
  { name: 'Мария Иванова', email: 'maria', bio: 'Часто летаю в командировки.' },
  { name: 'Отабек Расулов', email: 'otabek', bio: 'Тренер по фитнесу.' },
];

export const REVIEW_TEXTS = {
  good: [
    'Всё как в описании, владелец на связи. Возьму ещё.',
    'Вещь в отличном состоянии, передача заняла пять минут.',
    'Очень выручило, спасибо! Чисто и аккуратно.',
    'Удобно встретились у метро, всё работает.',
    'Рекомендую: честный залог и быстрый возврат холда.',
    'Взяли на выходные — всё отлично, дети в восторге.',
    'Цена честная, залог вернулся сразу после возврата.',
    'Владелец объяснил, как пользоваться, всё понятно.',
    'Состояние как новое, упаковано аккуратно.',
    'Беру уже второй раз, всегда без проблем.',
    'Выручило перед поездкой — не пришлось покупать.',
    'Быстро ответил и подстроился под моё время.',
    'Фото в объявлении честные, всё совпало.',
    'Отличный сервис, удобно, что всё через приложение.',
    'Пришёл к метро, передал за две минуты. Спасибо!',
  ],
  ok: [
    'В целом нормально, немного опоздал на встречу.',
    'Работает, но инструкция была бы кстати.',
    'Есть следы использования, но на работу не влияют.',
    'Хорошо, только встреча перенеслась на час.',
  ],
  renterAboutOwner: [
    'Вернул вовремя и в том же состоянии.',
    'Аккуратный арендатор, всё вернул чистым.',
    'Приятно иметь дело, приходите ещё.',
    'Пунктуальный и вежливый, рекомендую.',
    'Всё вернул без замечаний, спасибо!',
    'Бережно обращался с вещью, буду рад снова.',
  ],
};

export const BADGES = [
  {
    slug: 'first-deal',
    title: 'Первая сделка',
    description: 'Завершена первая аренда',
    icon: 'Handshake',
  },
  { slug: 'superhost', title: 'Супер-хост', description: 'Уровень доверия 80+', icon: 'Crown' },
  {
    slug: 'fast-reply',
    title: 'Быстрый ответ',
    description: 'Отвечает в среднем меньше чем за час',
    icon: 'Zap',
  },
  { slug: 'eco-hero', title: 'Эко-герой', description: '10 сделок вместо покупки', icon: 'Leaf' },
];
