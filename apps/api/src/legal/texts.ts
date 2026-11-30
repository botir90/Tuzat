import type { Language } from '@usta/shared';

/**
 * Privacy policy and account-deletion page (Google Play asks for public links to both).
 * Written to match what the app really collects. A lawyer must check it before launch.
 * Plain sections: a title and paragraphs; the route turns them into a simple HTML page.
 */
export interface LegalPage {
  title: string;
  updated: string;
  sections: { heading: string; paragraphs: string[] }[];
}

const UPDATED = '2026-11-30';

export const PRIVACY: Record<Language, LegalPage> = {
  'uz-Latn': {
    title: 'Tuzat — Maxfiylik siyosati',
    updated: `Oxirgi yangilanish: ${UPDATED}`,
    sections: [
      {
        heading: 'Biz kimmiz',
        paragraphs: [
          'Tuzat — mijozlarni uy ustalari (santexnik, elektrik va boshqalar) bilan bog‘laydigan ilova. Savollar uchun: Telegram @tuzat_uz.',
        ],
      },
      {
        heading: 'Qanday ma’lumot yig‘amiz',
        paragraphs: [
          'Telefon raqamingiz (kirish uchun SMS kod yuboriladi), ismingiz (ixtiyoriy) va tanlagan tilingiz.',
          'Buyurtma ma’lumotlari: muammo matni, rasm va ovozli xabarlar, manzil, mo‘ljal va siz xaritada belgilagan nuqta.',
          'Chat xabarlari va qo‘ng‘iroqlar tarixi (kim, qachon, qancha vaqt). Qo‘ng‘iroqlar ovozi yozib olinmaydi.',
          'Ustalar uchun: profil rasmi, ish namunalari, ishlaydigan hududlar va kasblar, reyting va sharhlar.',
          'To‘lovlar haqida yozuvlar (summa, usul, holat). Karta raqamlari bizda saqlanmaydi: ular faqat to‘lov provayderida (Click, Payme) bo‘ladi.',
          'Push bildirishnomalar uchun qurilma tokeni.',
        ],
      },
      {
        heading: 'Nima uchun ishlatamiz',
        paragraphs: [
          'Buyurtmangizni mos ustalarga ko‘rsatish, takliflar yuborish, ish holatini kuzatish, kafolat va nizolarni ko‘rib chiqish, firibgarlikka qarshi kurashish.',
        ],
      },
      {
        heading: 'Kim ko‘radi',
        paragraphs: [
          'Ustalar buyurtmangizni hudud bo‘yicha ko‘radi, aniq manzil esa faqat siz tanlagan ustaga ochiladi.',
          'Ilova ichidagi qo‘ng‘iroqlarda telefon raqamlari yashirin bo‘ladi.',
          'Xizmatni ta’minlovchi hamkorlar: SMS yuboruvchi provayder, to‘lov provayderlari (Click, Payme), qo‘ng‘iroqlar uchun LiveKit, bildirishnomalar uchun Expo, xarita uchun Yandex. Ular faqat o‘z ishi uchun zarur ma’lumotni oladi.',
          'Ma’lumotlaringizni sotmaymiz va reklama uchun bermaymiz.',
        ],
      },
      {
        heading: 'Qayerda va qancha saqlanadi',
        paragraphs: [
          'Ma’lumotlar O‘zbekiston qonunchiligiga muvofiq saqlanadi. Bajarilgan ishlar va to‘lovlar yozuvlari hisob-kitob va nizolar uchun saqlab qolinadi.',
        ],
      },
      {
        heading: 'Hisobni o‘chirish',
        paragraphs: [
          'Ilovada: Uyim → Sozlamalar → “Hisobni o‘chirish”. Yoki Telegram @tuzat_uz ga yozing.',
          'O‘chirilganda ismingiz, telefon raqamingiz, manzillaringiz, jihozlaringiz va bildirishnoma tokenlari o‘chiriladi. Bajarilgan ishlar va to‘lovlar yozuvlari ismsiz qoladi.',
        ],
      },
    ],
  },
  'uz-Cyrl': {
    title: 'Tuzat — Махфийлик сиёсати',
    updated: `Охирги янгиланиш: ${UPDATED}`,
    sections: [
      {
        heading: 'Биз киммиз',
        paragraphs: [
          'Tuzat — мижозларни уй усталари (сантехник, электрик ва бошқалар) билан боғлайдиган илова. Саволлар учун: Telegram @tuzat_uz.',
        ],
      },
      {
        heading: 'Қандай маълумот йиғамиз',
        paragraphs: [
          'Телефон рақамингиз (кириш учун SMS код юборилади), исмингиз (ихтиёрий) ва танлаган тилингиз.',
          'Буюртма маълумотлари: муаммо матни, расм ва овозли хабарлар, манзил, мўлжал ва сиз харитада белгилаган нуқта.',
          'Чат хабарлари ва қўнғироқлар тарихи (ким, қачон, қанча вақт). Қўнғироқлар овози ёзиб олинмайди.',
          'Усталар учун: профил расми, иш намуналари, ишлайдиган ҳудудлар ва касблар, рейтинг ва шарҳлар.',
          'Тўловлар ҳақида ёзувлар (сумма, усул, ҳолат). Карта рақамлари бизда сақланмайди: улар фақат тўлов провайдерида (Click, Payme) бўлади.',
          'Push билдиришномалар учун қурилма токени.',
        ],
      },
      {
        heading: 'Нима учун ишлатамиз',
        paragraphs: [
          'Буюртмангизни мос усталарга кўрсатиш, таклифлар юбориш, иш ҳолатини кузатиш, кафолат ва низоларни кўриб чиқиш, фирибгарликка қарши курашиш.',
        ],
      },
      {
        heading: 'Ким кўради',
        paragraphs: [
          'Усталар буюртмангизни ҳудуд бўйича кўради, аниқ манзил эса фақат сиз танлаган устага очилади.',
          'Илова ичидаги қўнғироқларда телефон рақамлари яширин бўлади.',
          'Хизматни таъминловчи ҳамкорлар: SMS юборувчи провайдер, тўлов провайдерлари (Click, Payme), қўнғироқлар учун LiveKit, билдиришномалар учун Expo, харита учун Yandex. Улар фақат ўз иши учун зарур маълумотни олади.',
          'Маълумотларингизни сотмаймиз ва реклама учун бермаймиз.',
        ],
      },
      {
        heading: 'Қаерда ва қанча сақланади',
        paragraphs: [
          'Маълумотлар Ўзбекистон қонунчилигига мувофиқ сақланади. Бажарилган ишлар ва тўловлар ёзувлари ҳисоб-китоб ва низолар учун сақлаб қолинади.',
        ],
      },
      {
        heading: 'Ҳисобни ўчириш',
        paragraphs: [
          'Иловада: Уйим → Созламалар → “Ҳисобни ўчириш”. Ёки Telegram @tuzat_uz га ёзинг.',
          'Ўчирилганда исмингиз, телефон рақамингиз, манзилларингиз, жиҳозларингиз ва билдиришнома токенлари ўчирилади. Бажарилган ишлар ва тўловлар ёзувлари исмсиз қолади.',
        ],
      },
    ],
  },
  ru: {
    title: 'Tuzat — Политика конфиденциальности',
    updated: `Последнее обновление: ${UPDATED}`,
    sections: [
      {
        heading: 'Кто мы',
        paragraphs: [
          'Tuzat — приложение, которое связывает клиентов с домашними мастерами (сантехник, электрик и другие). Вопросы: Telegram @tuzat_uz.',
        ],
      },
      {
        heading: 'Какие данные мы собираем',
        paragraphs: [
          'Номер телефона (для входа по SMS-коду), имя (по желанию) и выбранный язык.',
          'Данные заказа: описание проблемы, фото и голосовые сообщения, адрес, ориентир и точка на карте.',
          'Сообщения чата и история звонков (кто, когда, сколько длился). Звонки не записываются.',
          'Для мастеров: фото профиля, примеры работ, районы и профессии, рейтинг и отзывы.',
          'Записи об оплатах (сумма, способ, статус). Номера карт у нас не хранятся: они есть только у платёжного провайдера (Click, Payme).',
          'Токен устройства для push-уведомлений.',
        ],
      },
      {
        heading: 'Зачем мы их используем',
        paragraphs: [
          'Чтобы показать заказ подходящим мастерам, передать предложения, вести статус работы, рассматривать гарантию и споры, бороться с мошенничеством.',
        ],
      },
      {
        heading: 'Кто их видит',
        paragraphs: [
          'Мастера видят заказ по району, а точный адрес открывается только выбранному вами мастеру.',
          'При звонках в приложении номера телефонов скрыты.',
          'Партнёры, обеспечивающие работу сервиса: SMS-провайдер, платёжные провайдеры (Click, Payme), LiveKit для звонков, Expo для уведомлений, Yandex для карт. Они получают только то, что нужно для их работы.',
          'Мы не продаём ваши данные и не передаём их для рекламы.',
        ],
      },
      {
        heading: 'Где и сколько хранятся',
        paragraphs: [
          'Данные хранятся в соответствии с законодательством Узбекистана. Записи о выполненных работах и оплатах сохраняются для расчётов и споров.',
        ],
      },
      {
        heading: 'Удаление аккаунта',
        paragraphs: [
          'В приложении: Мой дом → Настройки → «Удалить аккаунт». Или напишите в Telegram @tuzat_uz.',
          'При удалении стираются имя, номер телефона, адреса, техника и токены уведомлений. Записи о выполненных работах и оплатах остаются без имени.',
        ],
      },
    ],
  },
};
