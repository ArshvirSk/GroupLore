import acronymWars from "./acronymWars.js";
import { contentAllowed, contentForGame } from "./content.js";
import avoidTheAnswer from "./avoidTheAnswer.js";
import blindSketch from "./blindSketch.js";
import blurGuess from "./blurGuess.js";
import bluff from "./bluff.js";
import lieDetector from "./lieDetector.js";
import gridDuel from "./gridDuel.js";
import hiddenGrid from "./hiddenGrid.js";
import codenamesDuet from "./codenamesDuet.js";
import boggleRush from "./boggleRush.js";
import buzzerTrivia from "./buzzerTrivia.js";
import captionThis from "./captionThis.js";
import categoryRush from "./categoryRush.js";
import blackjackShowdown from "./blackjackShowdown.js";
import cheat from "./cheat.js";
import skullDuel from "./skullDuel.js";
import codenames from "./codenames.js";
import connections from "./connections.js";
import duelBracket from "./duelBracket.js";
import fiveSecond from "./fiveSecond.js";
import factOrFiction from "./factOrFiction.js";
import fillTheBlank from "./fillTheBlank.js";
import higherLower from "./higherLower.js";
import hiveMind from "./hiveMind.js";
import hotTakes from "./hotTakes.js";
import impostor from "./impostor.js";
import liarsBar from "./liarsBar.js";
import liarsDice from "./liarsDice.js";
import madLibs from "./madLibs.js";
import mostLikelyTo from "./mostLikelyTo.js";
import oddOneOut from "./oddOneOut.js";
import overrated from "./overrated.js";
import password from "./password.js";
import patternMemory from "./patternMemory.js";
import pitchPerfect from "./pitchPerfect.js";
import reactionDuel from "./reactionDuel.js";
import roastBattle from "./roastBattle.js";
import scattergories from "./scattergories.js";
import stub from "./stub.js";
import chameleon from "./chameleon.js";
import spyfall from "./spyfall.js";
import closestWins from "./closestWins.js";
import timeline from "./timeline.js";
import rankIt from "./rankIt.js";
import speedTrivia from "./speedTrivia.js";
import flagRush from "./flagRush.js";
import emojiDecode from "./emojiDecode.js";
import justOne from "./justOne.js";
import splitOrSteal from "./splitOrSteal.js";
import auctionBluff from "./auctionBluff.js";
import bombParty from "./bombParty.js";
import wordChain from "./wordChain.js";
import typeRace from "./typeRace.js";
import wordleRace from "./wordleRace.js";
import hotPotato from "./hotPotato.js";
import theMind from "./theMind.js";
import drawGuess from "./drawGuess.js";
import drawTelephone from "./drawTelephone.js";
import badArtist from "./badArtist.js";
import werewolf from "./werewolf.js";
import resistance from "./resistance.js";
import undercover from "./undercover.js";
import impostorArtist from "./impostorArtist.js";
import impostorDance from "./impostorDance.js";
import storyChain from "./storyChain.js";
import surveySays from "./surveySays.js";
import twoTruths from "./twoTruths.js";
import wavelength from "./wavelength.js";
import wouldYouRather from "./wouldYouRather.js";

const registry = new Map();

export function registerGame(module) {
  if (!module?.id) throw new Error("Game module needs an id");
  if (!module.modes || !module.init || !module.viewFor) {
    throw new Error(`Game ${module.id} is missing required methods`);
  }
  registry.set(module.id, module);
  return module;
}

export function getGame(id) {
  return registry.get(id) || null;
}

export function listGames() {
  return [...registry.values()].filter(
    (module) =>
      !module.hidden && contentAllowed(contentForGame(module.id)),
  );
}

registerGame(mostLikelyTo);
registerGame(impostor);
registerGame(fiveSecond);
registerGame(overrated);
registerGame(liarsBar);
registerGame(cheat);
registerGame(skullDuel);
registerGame(blackjackShowdown);
registerGame(higherLower);
registerGame(avoidTheAnswer);
registerGame(wouldYouRather);
registerGame(captionThis);
registerGame(wavelength);
registerGame(categoryRush);
registerGame(hiveMind);
registerGame(oddOneOut);
registerGame(bluff);
registerGame(lieDetector);
registerGame(gridDuel);
registerGame(hiddenGrid);
registerGame(codenamesDuet);
registerGame(hotTakes);
registerGame(roastBattle);
registerGame(acronymWars);
registerGame(pitchPerfect);
registerGame(madLibs);
registerGame(twoTruths);
registerGame(factOrFiction);
registerGame(fillTheBlank);
registerGame(connections);
registerGame(surveySays);
registerGame(scattergories);
registerGame(patternMemory);
registerGame(reactionDuel);
registerGame(storyChain);
registerGame(password);
registerGame(boggleRush);
registerGame(buzzerTrivia);
registerGame(liarsDice);
registerGame(blurGuess);
registerGame(codenames);
registerGame(blindSketch);
registerGame(duelBracket);
registerGame(stub);
registerGame(chameleon);
registerGame(spyfall);
registerGame(closestWins);
registerGame(timeline);
registerGame(rankIt);
registerGame(speedTrivia);
registerGame(flagRush);
registerGame(emojiDecode);
registerGame(justOne);
registerGame(splitOrSteal);
registerGame(auctionBluff);
registerGame(bombParty);
registerGame(wordChain);
registerGame(typeRace);
registerGame(wordleRace);
registerGame(hotPotato);
registerGame(theMind);
registerGame(drawGuess);
registerGame(drawTelephone);
registerGame(badArtist);
registerGame(werewolf);
registerGame(resistance);
registerGame(undercover);
registerGame(impostorArtist);
registerGame(impostorDance);

export default registry;
