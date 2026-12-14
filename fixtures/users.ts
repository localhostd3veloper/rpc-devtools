export const adaJson = (id: number) => ({
  id,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  tags: ['admin', 'math'],
  scores: [3, 1, 4],
  address: { city: 'London', zip: 'W1' },
  balance: 12.5,
  active: true,
  avatar: '/9j/',
});


export const adaTree = (id: number) => ({
  '#1 varint': id,
  '#2 string': 'Ada Lovelace',
  '#3 string': 'ada@example.com',
  '#4 string[]': ['admin', 'math'],
  '#5 packed': [3, 1, 4],
  '#6 message': { '#1 string': 'London', '#2 string': 'W1' },
  '#7 double': 12.5,
  '#8 varint': 1,
  '#9 bytes': 'ff d8 ff',
});
