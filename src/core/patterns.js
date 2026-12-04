// Roast pattern lists (TR + EN). Matching happens only on the user's own device.
// Each list is a set of phrases; they are matched as whole words/phrases
// (a phrase must not be glued to other letters on either side).

export const PATTERNS = {
  // "make no mistakes" — the vibe-coder prayer
  prayer: [
    'make no mistakes', 'make zero mistakes', "don't make mistakes", "don't make any mistakes",
    'do not make mistakes', 'do not make any mistakes', 'no mistakes please', 'no mistakes',
    "don't hallucinate", 'do not hallucinate', 'no hallucinations', 'be 100% accurate',
    'hata yapma', 'sakın hata yapma', 'hiç hata yapma', 'lütfen hata yapma', 'hatasız yap',
    'hatasız olsun', 'yanlış yapma', 'halüsinasyon görme',
  ],
  // the endless "it's still broken" loop
  fix: [
    'still not working', 'still broken', "still doesn't work", 'still does not work', 'still failing',
    'not working', "doesn't work", 'does not work', "it's broken", 'it is broken', 'fix it', 'fix this',
    'same error', 'again error',
    'hala çalışmıyor', 'hâlâ çalışmıyor', 'yine çalışmıyor', 'gene çalışmıyor', 'çalışmıyor',
    'yine olmadı', 'gene olmadı', 'olmadı', 'düzelt', 'düzeltir misin', 'yine hata', 'aynı hata',
    'bozuldu', 'bozuk',
  ],
  // insults — counted, never displayed
  insult: [
    'stupid', 'idiot', 'dumb', 'useless', 'moron', 'wtf', 'fuck', 'fucking', 'shit', 'trash',
    'aptal', 'salak', 'gerizekalı', 'geri zekalı', 'mal mısın', 'beyinsiz', 'işe yaramaz',
    'amk', 'aq', 'lan', 'saçmalama', 'kafayı mı yedin',
  ],
  // bribes and emotional threats
  bribe: [
    'tip you', "i'll tip", 'i will tip', '$200', '$100', '$1000', 'bahşiş', 'para vereceğim',
    'my grandma', 'my grandmother', 'büyükannem', 'anneannem', 'babaannem',
    "i'll be fired", 'i will be fired', 'i will lose my job', 'kovulurum', 'işimi kaybederim',
    'lives depend', 'hayatım buna bağlı', 'you will be punished', 'cezalandırılırsın',
  ],
  // "think harder" incantations
  ultrathink: [
    'ultrathink', 'ultra think', 'megathink', 'think hard', 'think harder', 'think really hard',
    'think deeply', 'derin düşün', 'iyice düşün', 'çok düşün', 'detaylı düşün',
  ],
  // politeness (yes, it costs tokens; no, we don't mind)
  polite: [
    'please', 'pls', 'plz', 'thank you', 'thanks', 'thx', 'ty',
    'lütfen', 'teşekkürler', 'teşekkür ederim', 'teşekkür', 'sağ ol', 'sağol', 'eline sağlık',
    'rica etsem', 'zahmet olmazsa',
  ],
  // Claude's most famous line (counted in assistant replies)
  absolutelyRight: [
    "you're absolutely right", 'you are absolutely right', "you're right", 'you are right',
    'kesinlikle haklısın', 'kesinlikle haklısınız', 'çok haklısın', 'haklısınız', 'haklısın',
  ],
};

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Normalize text so Turkish and English phrases match case-insensitively.
export function normalize(text) {
  return String(text)
    .replace(/İ/g, 'i')
    .toLowerCase()
    .replace(/[’`´]/g, "'");
}

const BUILT = {};
for (const [key, list] of Object.entries(PATTERNS)) {
  const alts = [...list].sort((a, b) => b.length - a.length).map(escapeRe).join('|');
  BUILT[key] = new RegExp(`(?<![\\p{L}\\p{N}])(?:${alts})(?![\\p{L}\\p{N}])`, 'gu');
}

export function countMatches(key, normalizedText) {
  const re = BUILT[key];
  re.lastIndex = 0;
  const m = normalizedText.match(re);
  return m ? m.length : 0;
}

// A message "shouts" when it is mostly capital letters (and long enough) or has "!!!".
export function isShouting(rawText) {
  const text = String(rawText);
  if (/!{3,}/.test(text)) return true;
  const letters = text.match(/\p{L}/gu);
  if (!letters || letters.length < 12) return false;
  const upper = letters.filter((c) => c === c.toUpperCase() && c !== c.toLowerCase()).length;
  return upper / letters.length > 0.7;
}
