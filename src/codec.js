import wordsRaw from '../data/whatfive-words.txt?raw';
import scenesData from '../data/whatfive-scenes.json';
import funnyData from '../data/whatx-funny.json';
import WhatX from '../whatfive.cjs';

const words = wordsRaw.trimEnd().split('\n');
export const codec = WhatX.createCodec(words, scenesData, funnyData);
export const whatTwoFeasibility = WhatX.whatTwoFeasibility;
export default codec;
