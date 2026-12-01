/**
 * The pages of the book in Room 06. Every story stops mid-sentence.
 * Content lives here, apart from code — edit freely.
 *
 * `titlePage` is the left page you see when the book is first opened.
 * `pages` turn one by one; each has a front (right-hand side) and a back
 * (left-hand side once turned). `null` = a blank side.
 */
export const TITLE_PAGE = {
  heading: 'Unfinished Stories',
  body: 'A book of beginnings.',
  folio: '',
};

export const PAGES = [
  {
    front: {
      heading: 'I',
      body: 'The summer we bought the boat, we promised each other we would sail it to the island before the end of August, and every evening we said tomorrow, and then',
      folio: '1',
    },
    back: {
      heading: 'II',
      body: 'Dear reader — I began this book for my daughter. I wanted to tell her about the year her grandfather came home from the sea, and the song he used to sing when he thought no one was listening. It went',
      folio: '2',
    },
  },
  {
    front: {
      heading: 'III',
      body: 'It was raining the night the letter came. She read it twice at the kitchen table, folded it along its old creases, and',
      folio: '3',
    },
    back: {
      heading: 'IV',
      body: 'There is a house at the end of our road where the lights are always on. Every evening I tell myself that tomorrow I will knock on the door and ask',
      folio: '4',
    },
  },
  {
    front: {
      heading: 'V',
      body: 'We had planned the whole journey. The map is still on the table, the route drawn in pencil as far as',
      folio: '5',
    },
    back: {
      heading: 'VI',
      body: 'Once upon a time',
      folio: '6',
    },
  },
  { front: { heading: '', body: '', folio: '7' }, back: null },
];
