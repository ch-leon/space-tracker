export type TrickyLevel = 1 | 2 | 3

export interface TrickyWord {
  word: string
  /** Positions of the letters that don't make their usual sound. */
  tricky: readonly number[]
  /** Uses the word once, so a child can tell "to" from "two" by ear. */
  sentence: string
}

/**
 * Common words that can't be sounded out, roughly in the order UK and Australian phonics
 * programmes teach them. If school uses another order, move words between levels here.
 */
export const TRICKY_WORDS: Record<TrickyLevel, readonly TrickyWord[]> = {
  1: [
    { word: 'the', tricky: [2], sentence: 'Pat the dog.' },
    { word: 'to', tricky: [1], sentence: 'We go to bed.' },
    { word: 'no', tricky: [1], sentence: 'Mum said no.' },
    { word: 'go', tricky: [1], sentence: 'Ready, set, go!' },
    { word: 'he', tricky: [1], sentence: 'Yes, he is my dad.' },
    { word: 'she', tricky: [2], sentence: 'Yes, she is my mum.' },
    { word: 'we', tricky: [1], sentence: 'Can we play?' },
    { word: 'me', tricky: [1], sentence: 'Look at me!' },
    { word: 'be', tricky: [1], sentence: 'I will be good.' },
    { word: 'was', tricky: [1], sentence: 'It was a big dog.' },
    { word: 'my', tricky: [1], sentence: 'This is my hat.' },
    { word: 'you', tricky: [1, 2], sentence: 'I can see you.' },
  ],
  2: [
    { word: 'said', tricky: [1, 2], sentence: 'Dad said yes.' },
    { word: 'they', tricky: [2, 3], sentence: 'Look, they can swim.' },
    { word: 'are', tricky: [0, 1, 2], sentence: 'You are funny.' },
    { word: 'all', tricky: [0], sentence: 'We all fell down.' },
    { word: 'have', tricky: [3], sentence: 'I have a red bus.' },
    { word: 'like', tricky: [1, 3], sentence: 'I like jam.' },
    { word: 'some', tricky: [1, 3], sentence: 'Can I have some milk?' },
    { word: 'come', tricky: [1, 3], sentence: 'Please come here.' },
    { word: 'do', tricky: [1], sentence: 'What can we do?' },
    { word: 'so', tricky: [1], sentence: 'It is so hot.' },
    { word: 'what', tricky: [1, 2], sentence: 'Tell me what you see.' },
    { word: 'one', tricky: [0, 1, 2], sentence: 'I have one nose.' },
  ],
  3: [
    { word: 'there', tricky: [2, 3, 4], sentence: 'Put it over there.' },
    { word: 'were', tricky: [1, 2, 3], sentence: 'We were at the park.' },
    { word: 'where', tricky: [1, 2, 3, 4], sentence: 'Tell me where it is.' },
    { word: 'who', tricky: [0, 1, 2], sentence: 'Guess who I am.' },
    { word: 'little', tricky: [4, 5], sentence: 'It is a little bug.' },
    { word: 'could', tricky: [1, 2, 3], sentence: 'I could help you.' },
    { word: 'would', tricky: [1, 2, 3], sentence: 'I would love a biscuit.' },
    { word: 'should', tricky: [2, 3, 4], sentence: 'You should have a rest.' },
    { word: 'people', tricky: [1, 2, 4, 5], sentence: 'The bus is full of people.' },
    { word: 'their', tricky: [2, 3, 4], sentence: 'The kids put on their hats.' },
    { word: 'friend', tricky: [2, 3], sentence: 'You are my best friend.' },
    { word: 'because', tricky: [3, 4, 6], sentence: 'I am wet because it rained.' },
  ],
}

/** The sentence split around its word, so the word can be left blank while a child spells it. */
export function splitSentence({ word, sentence }: TrickyWord): [before: string, after: string] {
  const [before, after] = sentence.split(new RegExp(`\\b${word}\\b`, 'i'))
  return [before ?? '', after ?? '']
}
