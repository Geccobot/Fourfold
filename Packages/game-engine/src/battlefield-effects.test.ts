import { afterEach, describe, expect, it } from "vitest";
import { CARD_REGISTRY, createCreature, createSupport } from "./cards";
import { createGame, playCard, passAction } from "./engine";
import { isModuleProtected } from "./effects";
import { createMatch, playMatchCard, passMatchAction, getMatchActor, getPlayerCardCounts } from "./match";
import type { EffectAction, EffectTargets, GameState } from "./types";

const ID = "test-battlefield-spell";
afterEach(() => { delete CARD_REGISTRY[ID]; });
function register(actions: EffectAction[]) {
  CARD_REGISTRY[ID] = { id: ID, name: "Test Spell", element: "fire", type: "spell", baseScore: 0, effects: [{ trigger: "onReveal", actions }] };
}
function board(): GameState {
  const game = createGame();
  for (const [module, id, card] of [[0,"ally","ember-knight"],[1,"ally2","gale-wanderer"],[3,"enemy","ember-knight"],[4,"enemy2","gale-wanderer"]] as const) {
    game.modules[module].creatures.push({ ...createCreature(card,id,game.modules[module].owner), revealed: true });
  }
  return game;
}
function resolve(game: GameState, actions: EffectAction[], targets: EffectTargets = {}) {
  register(actions);
  return passAction(passAction(playCard(game,"player1",0,ID,"spell",targets),"player2"),"player1");
}
function events(game: GameState, type: string) { return game.lastTurnEvents.filter(e => e.type === type); }

describe("destruction and sacrifice", () => {
  it("destroys an enemy and queues its original instance", () => {
    const result = resolve(board(), [{type:"destroy-creature"}], {targetCreatureId:"enemy"});
    expect(result.modules[3].creatures).toHaveLength(0);
    expect(result.resolvedCards).toContainEqual({id:"enemy",cardId:"ember-knight",owner:"player2"});
    expect(events(result,"creature-destroyed")).toHaveLength(1);
  });
  it("cannot destroy a friendly creature", () => {
    const result = resolve(board(), [{type:"destroy-creature"}], {targetCreatureId:"ally"});
    expect(result.modules[0].creatures).toHaveLength(1);
    expect(events(result,"effect-fizzled")).toHaveLength(1);
  });
  it("destruction bypasses score protection", () => {
    const game = board(); game.modules[3].protectedFromReduction = true;
    expect(resolve(game,[{type:"destroy-creature"}],{targetCreatureId:"enemy"}).modules[3].creatures).toHaveLength(0);
  });
  it("sacrifices a friendly creature with a distinct event", () => {
    const result = resolve(board(),[{type:"sacrifice-creature"}],{sacrificeCreatureId:"ally"});
    expect(result.modules[0].creatures).toHaveLength(0);
    expect(events(result,"creature-sacrificed")).toHaveLength(1);
    expect(events(result,"creature-destroyed")).toHaveLength(0);
    expect(result.resolvedCards).toContainEqual({id:"ally",cardId:"ember-knight",owner:"player1"});
  });
  it("cannot sacrifice an enemy", () => {
    expect(resolve(board(),[{type:"sacrifice-creature"}],{targetCreatureId:"enemy"}).modules[3].creatures).toHaveLength(1);
  });
  it("missing targets fizzle without removing cards", () => {
    const result = resolve(board(),[{type:"destroy-creature"}]);
    expect(events(result,"effect-fizzled")).toHaveLength(1);
    expect(result.resolvedCards).toHaveLength(1);
  });
  it("does not mutate the original battlefield", () => {
    const game = board(); const before = JSON.stringify(game);
    resolve(game,[{type:"destroy-creature"}],{targetCreatureId:"enemy"});
    expect(JSON.stringify(game)).toBe(before);
  });
});

describe("support removal", () => {
  function protectedBoard(owner: "player1" | "player2" = "player2") {
    const game = board(); game.modules[3].supports = [{...createSupport("ancient-bastion","bastion",owner),revealed:true}]; return game;
  }
  it("removes enemy support and disables protection", () => {
    const game = protectedBoard(); expect(isModuleProtected(game.modules[3])).toBe(true);
    const result = resolve(game,[{type:"remove-support"}],{targetSupportId:"bastion"});
    expect(isModuleProtected(result.modules[3])).toBe(false);
    expect(result.resolvedCards).toContainEqual({id:"bastion",cardId:"ancient-bastion",owner:"player2"});
    expect(events(result,"support-removed")).toHaveLength(1);
  });
  it("cannot remove own support even on an enemy module", () => {
    expect(resolve(protectedBoard("player1"),[{type:"remove-support"}],{targetSupportId:"bastion"}).modules[3].supports).toHaveLength(1);
  });
  it("allows subsequent reduction after removal", () => {
    const result = resolve(protectedBoard(),[{type:"remove-support"},{type:"reduce-score",amount:2}],{targetSupportId:"bastion",targetCreatureId:"enemy"});
    expect(result.modules[3].creatures[0].currentScore).toBe(3);
  });
  it("does not remove independent round protection", () => {
    const game = protectedBoard(); game.modules[3].protectedFromReduction = true;
    expect(isModuleProtected(resolve(game,[{type:"remove-support"}],{targetSupportId:"bastion"}).modules[3])).toBe(true);
  });
});

describe("swapping", () => {
  it("swaps friendly creatures and preserves scores and identities", () => {
    const game = board(); game.modules[0].creatures[0].currentScore = 2;
    const result = resolve(game,[{type:"swap-creatures"}],{targetCreatureId:"ally",secondaryCreatureId:"ally2"});
    expect(result.modules[0].creatures[0].id).toBe("ally2");
    expect(result.modules[1].creatures[0]).toMatchObject({id:"ally",currentScore:2,owner:"player1",revealed:true});
    expect(events(result,"creature-moved")).toHaveLength(2);
  });
  it("swaps two enemy creatures", () => {
    const result = resolve(board(),[{type:"swap-creatures"}],{targetCreatureId:"enemy",secondaryCreatureId:"enemy2"});
    expect(result.modules[3].creatures[0].id).toBe("enemy2");
  });
  it("rejects cross-owner swaps", () => {
    const result = resolve(board(),[{type:"swap-creatures"}],{targetCreatureId:"ally",secondaryCreatureId:"enemy"});
    expect(events(result,"effect-fizzled")).toHaveLength(1);
    expect(result.modules[0].creatures[0].id).toBe("ally");
  });
  it("rejects same-module swaps", () => {
    const game = board(); game.modules[0].creatures.push(...game.modules[1].creatures); game.modules[1].creatures=[];
    expect(events(resolve(game,[{type:"swap-creatures"}],{targetCreatureId:"ally",secondaryCreatureId:"ally2"}),"effect-fizzled")).toHaveLength(1);
  });
});

describe("lockdown", () => {
  it("locks for the round", () => {
    const result = resolve(board(),[{type:"lock-module",duration:"round"}],{targetModuleId:3});
    expect(result.modules[3].lockedThroughTurn).toBe("round");
    expect(events(result,"module-locked")).toHaveLength(1);
  });
  it.each(["ember-knight","scorching-ruin","ancient-bastion"])("rejects placement of %s into a locked module", card => {
    const result = resolve(board(),[{type:"lock-module",duration:1}],{targetModuleId:3});
    expect(() => playCard(result,"player2",3,card,"new")).toThrow("Module is locked");
  });
  it("expires after the next turn", () => {
    let result = resolve(board(),[{type:"lock-module",duration:1}],{targetModuleId:3});
    expect(result.modules[3].lockedThroughTurn).toBe(2);
    result = passAction(passAction(passAction(result,"player2"),"player1"),"player2");
    result = passAction(result,"player1");
    expect(() => playCard(result,"player2",3,"ember-knight","new")).not.toThrow();
  });
  it("allows movement into a locked module", () => {
    const game = board(); game.modules[1].lockedThroughTurn="round";
    const result = resolve(game,[{type:"move-creature"}],{targetCreatureId:"ally",destinationModuleId:1});
    expect(result.modules[1].creatures.some(c=>c.id==="ally")).toBe(true);
  });
});

describe("conditional chains", () => {
  const chain: EffectAction[] = [{type:"sacrifice-creature"},{type:"reduce-score",target:"secondary",amount:4,requiresPreviousSuccess:true}];
  it("continues after successful sacrifice", () => {
    const result = resolve(board(),chain,{sacrificeCreatureId:"ally",secondaryCreatureId:"enemy"});
    expect(result.modules[3].creatures[0].currentScore).toBe(1);
  });
  it("skips dependent action after failed sacrifice", () => {
    const result = resolve(board(),chain,{secondaryCreatureId:"enemy"});
    expect(result.modules[3].creatures[0].currentScore).toBe(5);
    expect(events(result,"score-reduced")).toHaveLength(0);
  });
  it("continues independent actions after failure", () => {
    const result = resolve(board(),[{type:"sacrifice-creature"},{type:"reduce-score",target:"secondary",amount:2}],{secondaryCreatureId:"enemy"});
    expect(result.modules[3].creatures[0].currentScore).toBe(3);
  });
});

describe("match integration", () => {
  it("discards sacrificed creature and spell exactly once, conserving cards", () => {
    register([{type:"sacrifice-creature"}]);
    const deck=[ID,"ember-knight","gale-wanderer"];
    let match=createMatch({decks:{player1:deck,player2:deck},deckRules:{deckSize:3,maxCopies:1,startingHandSize:3},random:()=>0});
    const creature=match.players.player1.hand.find(c=>c.cardId==="ember-knight")!;
    const spell=match.players.player1.hand.find(c=>c.cardId===ID)!;
    match=playMatchCard(match,"player1",0,creature.id);
    match=passMatchAction(match,"player2");
    match=playMatchCard(match,"player1",0,spell.id,{sacrificeCreatureId:creature.id});
    expect(match.players.player1.discard.map(c=>c.id).sort()).toEqual([creature.id,spell.id].sort());
    expect(getPlayerCardCounts(match,"player1").total).toBe(3);
    expect(getPlayerCardCounts(match,"player2").total).toBe(3);
    for(let i=0;i<3;i++) match=passMatchAction(match,getMatchActor(match)!);
    expect(match.players.player1.discard).toHaveLength(2);
  });
});
