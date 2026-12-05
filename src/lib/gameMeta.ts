export type GameCategory =
  | "Write"
  | "Draw"
  | "Trivia"
  | "Social"
  | "Real-time"
  | "Strategy";

import type { IconName } from "@/components/ui/Icon";

export type GameMeta = {
  id: string;
  name: string;
  icon: IconName;
  category: GameCategory;
  description: string;
  color: string;
};

const COLORS = [
  "#FF5C8A",
  "#3D5AFE",
  "#FFD400",
  "#00C853",
  "#00B8D9",
  "#FF8A00",
  "#9B5DE5",
  "#00A896",
] as const;

const DATA: Record<
  string,
  { name: string; icon: IconName; category: GameCategory; description: string }
> = {
  "most-likely-to": { name: "Most Likely To", icon: "eye", category: "Social", description: "Vote for the friend most likely to cause the chaos." },
  "guess-impostor": { name: "Guess the Impostor", icon: "search", category: "Social", description: "Find the player who never got the secret prompt." },
  "five-second": { name: "Five Second Frenzy", icon: "zap", category: "Real-time", description: "Name three things before the clock runs out." },
  "overrated-underrated": { name: "Overrated / Underrated", icon: "scale", category: "Trivia", description: "Defend the hottest takes on everyday things." },
  "hive-mind": { name: "Hive Mind", icon: "brain", category: "Write", description: "Match answers with the group without coordinating." },
  "odd-one-out": { name: "Odd One Out", icon: "search", category: "Strategy", description: "Spot the answer that does not belong." },
  bluff: { name: "Bluff", icon: "mask", category: "Write", description: "Invent a convincing lie and fool the table." },
  "lie-detector": { name: "Lie Detector", icon: "search", category: "Social", description: "Write a lie that sounds truer than the truth." },
  "grid-duel": { name: "Grid Duel", icon: "grid", category: "Strategy", description: "Connect 4 or Ultimate Tic-Tac-Toe, one on one." },
  "hidden-grid": { name: "Hidden Grid", icon: "target", category: "Strategy", description: "Battleship for two, or two against two on one fleet." },
  "codenames-duet": { name: "Codenames: Duet", icon: "users", category: "Strategy", description: "Two players, one board, and a key only you can see." },
  "hot-takes": { name: "Hot Takes", icon: "flame", category: "Social", description: "Agree, disagree, and defend your wildest opinions." },
  "liars-bar": { name: "Liar's Bar", icon: "glass", category: "Strategy", description: "Play cards face-down, claim the rank, and catch the liar." },
  cheat: { name: "Cheat", icon: "mask", category: "Strategy", description: "Play cards face-down in rank order and risk being caught." },
  "skull-duel": { name: "Skull Duel", icon: "flame", category: "Strategy", description: "Hide your hazard, raise the bid, and flip without a sting." },
  "blackjack-showdown": { name: "Blackjack Showdown", icon: "chart", category: "Strategy", description: "Hit, stand, and outlast the dealer across eight chip rounds." },
  "higher-or-lower": { name: "Higher or Lower", icon: "trending", category: "Trivia", description: "Guess whether the number goes up or down." },
  "avoid-the-answer": { name: "Avoid the Answer", icon: "ban", category: "Strategy", description: "Answer without saying the obvious thing." },
  "would-you-rather": { name: "Would You Rather", icon: "shuffle", category: "Social", description: "Pick a side and see who joins you." },
  "caption-this": { name: "Caption This", icon: "image", category: "Write", description: "Write the caption that makes the room lose it." },
  wavelength: { name: "Wavelength", icon: "signal", category: "Strategy", description: "Find the secret point between two extremes." },
  "category-rush": { name: "Category Rush", icon: "folder", category: "Real-time", description: "Race to name something that fits the category." },
  "roast-battle": { name: "Roast Battle", icon: "flame", category: "Write", description: "Trade playful roasts and vote for the best hit." },
  "acronym-wars": { name: "Acronym Wars", icon: "type", category: "Write", description: "Turn nonsense letters into a believable phrase." },
  "pitch-perfect": { name: "Pitch Perfect", icon: "mic", category: "Write", description: "Pitch a ridiculous idea like it is a real business." },
  "mad-libs": { name: "Mad Libs", icon: "puzzle", category: "Write", description: "Fill the blanks and unleash a cursed story." },
  "two-truths": { name: "Two Truths", icon: "mask", category: "Social", description: "Separate the truth from two impressive lies." },
  "fact-or-fiction": { name: "Fact or Fiction", icon: "book", category: "Trivia", description: "Decide whether the strange fact is real." },
  "fill-the-blank": { name: "Fill the Blank", icon: "puzzle", category: "Write", description: "Play the strangest card that completes the prompt." },
  connections: { name: "Connections", icon: "grid", category: "Strategy", description: "Find four groups of four before time runs out." },
  "survey-says": { name: "Survey Says", icon: "chart", category: "Trivia", description: "Match the answers the group would put on the board." },
  scattergories: { name: "Scattergories", icon: "folder", category: "Write", description: "Race a letter and avoid matching the room." },
  "pattern-memory": { name: "Pattern Memory", icon: "brain", category: "Real-time", description: "Watch the sequence and replay it under pressure." },
  "reaction-duel": { name: "Reaction Duel", icon: "zap", category: "Real-time", description: "Wait for green and tap faster than the room." },
  "story-chain": { name: "Story Chain", icon: "book", category: "Write", description: "Build one absurd story together, sentence by sentence." },
  password: { name: "Password", icon: "key", category: "Social", description: "Give one-word clues without saying the secret word." },
  "boggle-rush": { name: "Boggle Rush", icon: "grid", category: "Real-time", description: "Trace words on a shared grid before the clock runs out." },
  "buzzer-trivia": { name: "Buzzer Trivia", icon: "bell", category: "Trivia", description: "Buzz first, answer fast, and avoid a wrong guess." },
  "liars-dice": { name: "Liar's Dice", icon: "dice", category: "Strategy", description: "Hide your dice, raise the bid, and call the bluff." },
  "blur-guess": { name: "Blur Guess", icon: "image", category: "Trivia", description: "Name the picture as the blur lifts stage by stage." },
  codenames: { name: "Codenames", icon: "search", category: "Strategy", description: "Two teams decode a spymaster's one-word clue." },
  "blind-sketch": { name: "Blind Sketch", icon: "image", category: "Draw", description: "Draw blind while your team guesses the strokes." },
  "duel-bracket": { name: "Duel Bracket", icon: "sword", category: "Strategy", description: "Tiny duels. One live bracket. One survivor." },
  chameleon: { name: "Chameleon", icon: "eye", category: "Social", description: "Blend in without knowing the secret word." },
  spyfall: { name: "Spyfall", icon: "search", category: "Social", description: "Find the spy who does not know the location." },
  "closest-wins": { name: "Closest Wins", icon: "target", category: "Trivia", description: "Estimate the number closest to the truth." },
  timeline: { name: "Timeline", icon: "clock", category: "Trivia", description: "Put historical events in the right order." },
  "rank-it": { name: "Rank It", icon: "chart", category: "Trivia", description: "Rank four things by a hidden number." },
  "speed-trivia": { name: "Speed Trivia", icon: "zap", category: "Trivia", description: "Pick the right answer before the clock runs out." },
  "flag-rush": { name: "Flag Rush", icon: "flag", category: "Trivia", description: "Name the country behind the flag." },
  "emoji-decode": { name: "Emoji Decode", icon: "smile", category: "Trivia", description: "Turn emoji clues into films and characters." },
  "just-one": { name: "Just One", icon: "users", category: "Social", description: "Co-op clues where matching answers cancel out." },
  "split-or-steal": { name: "Split or Steal", icon: "hand", category: "Social", description: "Share the pot or take it all. Trust nobody." },
  "auction-bluff": { name: "Auction Bluff", icon: "megaphone", category: "Strategy", description: "Bid blind on mystery lots and bluff the room." },
  "bomb-party": { name: "Bomb Party", icon: "flame", category: "Real-time", description: "Say a word with the letters before the bomb pops." },
  "word-chain": { name: "Word Chain", icon: "link", category: "Real-time", description: "Keep the chain going, one last letter at a time." },
  "type-race": { name: "Type Race", icon: "type", category: "Real-time", description: "Retype the passage faster and cleaner than the room." },
  "wordle-race": { name: "Wordle Race", icon: "grid", category: "Strategy", description: "Everyone gets the same word. Solve it first." },
  "hot-potato": { name: "Hot Potato", icon: "heart", category: "Real-time", description: "Pass the ticking potato before it explodes." },
  "the-mind": { name: "The Mind", icon: "brain", category: "Strategy", description: "Play your cards in order without speaking." },
  "draw-guess": { name: "Draw & Guess", icon: "image", category: "Draw", description: "Draw the secret word while the room guesses." },
  "draw-telephone": { name: "Draw Telephone", icon: "shuffle", category: "Draw", description: "A drawing becomes a guess, then another drawing." },
  "bad-artist": { name: "Bad Artist", icon: "image", category: "Draw", description: "Draw absurd scenes as badly as possible." },
  werewolf: { name: "Werewolf", icon: "moon", category: "Social", description: "Wolves hunt at night. The village votes by day." },
  resistance: { name: "Resistance", icon: "shield", category: "Social", description: "Complete missions while spies sabotage them." },
  undercover: { name: "Undercover", icon: "search", category: "Social", description: "Everyone shares a word. One player has a similar one." },
  "impostor-artist": { name: "Impostor Artist", icon: "image", category: "Draw", description: "Add one line each. One player never knew the word." },
  "impostor-dance": { name: "Impostor Dance", icon: "sparkles", category: "Social", description: "Perform the move in the room while one player fakes it." },
};

function hash(id: string) {
  let value = 0;
  for (let index = 0; index < id.length; index += 1) {
    value = (value * 31 + id.charCodeAt(index)) >>> 0;
  }
  return value;
}

export function gameMeta(id: string): GameMeta {
  const item = DATA[id];
  const fallbackName = id
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  return {
    id,
    name: item?.name || fallbackName || "Mystery game",
    icon: item?.icon || "dice",
    category: item?.category || "Social",
    description: item?.description || "A new GroupLore game is waiting to be played.",
    color: COLORS[hash(id) % COLORS.length],
  };
}

export const GAME_CATEGORIES: GameCategory[] = [
  "Write",
  "Draw",
  "Trivia",
  "Social",
  "Real-time",
  "Strategy",
];

export { COLORS as GAME_ACCENTS };
