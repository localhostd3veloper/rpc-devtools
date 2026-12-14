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

export const frameHex = (base64Body: string, skip = 0) => {
  const bytes = Buffer.from(base64Body, 'base64');
  const frames: string[] = [];
  for (let at = 0; at < bytes.length; ) {
    const end = at + 5 + bytes.readUInt32BE(at + 1);
    frames.push(bytes.subarray(at + 5, end).toString('hex').replace(/(..)(?!$)/g, '$1 '));
    at = end;
  }
  return frames.slice(skip);
};
