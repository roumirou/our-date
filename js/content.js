// ===== كل الكلام اللي بيظهر في الديت هنا. عدّل اللي بين علامات التنصيص بس. =====

export const NAMES = { body: 'Body Bou', mariam: 'Roumi Rou' };

// true = يمسكوا إيد بعض وهما ماشيين جنب بعض، false = يمشوا جنب بعض بس
export const HOLD_HANDS = true;

// true = شخصية مريم بالحجاب، false = بشعرها
export const MARIAM_HIJAB = false;

// الدعوة من غير ما تقول رايحين فين. التذكرة في المطار هي المفاجأة.
export const INVITE = {
  title: 'Ready to travel today?',
  body: "We have a date, Roumi Rou. Put your shoes on, I'll be waiting at the airport. 🌙",
};

// ملف الموسيقى جوه فولدر site. سيبها فاضية '' لو مش عايز موسيقى.
// لو غيّرت الأغنية، غيّر سطر اسم العازف في آخر index.html كمان.
export const MUSIC = 'clair-de-lune.mp3';

export const LETTERS = {
  arrival: "Welcome to Desenzano. The lake is calm, the sky is clear, and you're the prettiest thing here. As usual. 🤍",
  gelato: "First stop, gelato. You choose the flavor, I'll just steal a bite. 😌",
  boat: "No rush, we're not going anywhere tonight. 🌅",
  flowers: "Flowers for the prettiest girl in the world. 🤍",
  cafe: "It's getting cold. Hot chocolate, a quiet table, and you. That's all I wanted tonight. ☕️🤍",
  moon: "Look up, Roumi Rou. 🌕 Even in Italy, the moon came to see you.",
  finale: "Our real walk here is still coming, inshallah. Forever my moon. 🤍",
};

// جملة مع كل قلب في البحيرة، بالترتيب اللي بتلمّوهم بيه
export const HEART_NOTES = [
  'love you 🤍',
  'my heart was yours first',
  "I'd stay up till four a thousand times for you",
  'you watch the moon, I watch you',
  'to the moon and back 🌙',
];

export const GELATO = [
  { id: 'pistacchio', name: 'Pistachio', color: '#a9c46c' },
  { id: 'fragola', name: 'Strawberry', color: '#f08a94' },
  { id: 'stracciatella', name: 'Stracciatella', color: '#fff3dc' },
];

export const FLOWERS = [
  { id: 'lily', name: 'Lilies', color: '#fffdf6', has: ['lily'] },
  { id: 'sunflower', name: 'Sunflowers', color: '#ffd84a', has: ['sunflower'] },
  { id: 'both', name: 'A bit of both', color: 'linear-gradient(90deg, #fffdf6 50%, #ffd84a 50%)', has: ['lily', 'sunflower'] },
];

export const DRINKS = [
  { id: 'classic', name: 'Classic', color: '#4a2617' },
  { id: 'panna', name: 'Whipped cream', color: '#fff6e6' },
  { id: 'marsh', name: 'Marshmallows', color: '#f7c6cf' },
];
