import { afterEach, describe, expect, it } from "vitest";
import { CARD_REGISTRY, createCreature, createSupport } from "./cards";
import { createGame, playCard, passAction } from "./engine";
import { isModuleProtected } from "./effects";
import { createMatch, playMatchCard, passMatchAction, getMatchActor, getPlayerCardCounts } from "./match";
import type { EffectAction, EffectTargets, GameState, PlayerId } from "./types";
import type { PlayerResources } from "./deck";
const ID = "test-resource-spell";
afterEach(() => { delete CARD_REGISTRY[ID]; });
function register(actions: EffectAction[]) {
  CARD_REGISTRY[ID] = { id: ID, name: "Resource Test", element: "water", type: "spell", baseScore: 0, effects: [{ trigger: "onReveal", actions }] };
}
function resources(playerId: PlayerId, deckSize: number, handSize: number): PlayerResources {
  const card = (id: string) => ({ id: `${playerId}-${id}`, cardId: "ember-knight", owner: playerId });
  return { playerId, deck: Array.from({length:deckSize}, (_,i)=>card(`deck-${i}`)), hand: Array.from({length:handSize}, (_,i)=>card(`hand-${i}`)), discard: [] };
}
function board(deckSize=3, handSize=2): GameState {
  const game=createGame();
  game.resolutionResources={player1:resources("player1",deckSize,handSize),player2:resources("player2",deckSize,handSize)};
  game.modules[0].creatures.push({...createCreature("ember-knight","ally","player1"),revealed:true,currentScore:2});
  game.modules[3].creatures.push({...createCreature("ember-knight","enemy","player2"),revealed:true});
  game.modules[3].supports=[{...createSupport("ancient-bastion","support","player2"),revealed:true}];
  return game;
}
function resolve(game:GameState, actions:EffectAction[], targets:EffectTargets={}) {
  register(actions);
  return passAction(passAction(playCard(game,"player1",0,ID,"spell",targets),"player2"),"player1");
}
const draw=(amount:number):EffectAction=>({type:"draw-cards",amount});
const discard=(amount:number,player:"self"|"opponent"="self"):EffectAction=>({type:"discard-cards",amount,player});
const buff:EffectAction={type:"increase-score",amount:3,requiresPreviousSuccess:true};
const target={targetCreatureId:"ally"};
const p1=(g:GameState)=>g.resolutionResources!.player1;
const p2=(g:GameState)=>g.resolutionResources!.player2;
const log=(g:GameState,type:string)=>g.lastTurnEvents.filter(e=>e.type===type);
const gameplay=(g:GameState,type:string)=>(g.gameplayEvents??[]).filter(e=>e.type===type);
describe("draw effects",()=>{
  it("draws immediately in deck order",()=>{const g=board();const r=resolve(g,[draw(2)]);expect(p1(r).hand).toEqual([...p1(g).hand,...p1(g).deck.slice(0,2)]);expect(p1(r).deck).toHaveLength(1);});
  it("emits one gameplay event per actual card",()=>{const g=board();const r=resolve(g,[draw(2)]);expect(gameplay(r,"onCardDrawn").map(e=>e.card)).toEqual(p1(g).deck.slice(0,2));});
  it("reports partial draws accurately",()=>{const r=resolve(board(1),[draw(3)]);expect(log(r,"cards-drawn")[0].amount).toBe(1);expect(gameplay(r,"onCardDrawn")).toHaveLength(1);});
  it("emits no gameplay draw events for an empty deck",()=>{const r=resolve(board(0),[draw(2)]);expect(gameplay(r,"onCardDrawn")).toHaveLength(0);expect(log(r,"cards-drawn")[0].amount).toBe(0);});
  it("rejects invalid draw amounts",()=>{const r=resolve(board(),[draw(-1)]);expect(log(r,"effect-fizzled")).toHaveLength(1);expect(p1(r).deck).toHaveLength(3);});
});
describe("discard effects",()=>{
  it("discards oldest friendly cards",()=>{const g=board();const r=resolve(g,[discard(1)]);expect(p1(r).discard).toEqual(p1(g).hand.slice(0,1));expect(p1(r).hand).toEqual(p1(g).hand.slice(1));});
  it("can discard from the opponent",()=>{const g=board();const r=resolve(g,[discard(1,"opponent")]);expect(p2(r).discard).toEqual(p2(g).hand.slice(0,1));expect(p1(r)).toEqual(p1(g));});
  it("emits one event per discarded card",()=>{const g=board();const r=resolve(g,[discard(2)]);expect(gameplay(r,"onCardDiscarded").map(e=>e.card)).toEqual(p1(g).hand);});
  it("handles partial discards",()=>{const r=resolve(board(3,1),[discard(3)]);expect(log(r,"cards-discarded")[0].amount).toBe(1);expect(p1(r).hand).toHaveLength(0);});
  it("handles an empty hand",()=>{const r=resolve(board(3,0),[discard(2)]);expect(gameplay(r,"onCardDiscarded")).toHaveLength(0);expect(log(r,"cards-discarded")[0].amount).toBe(0);});
  it("rejects fractional discard amounts",()=>{const r=resolve(board(),[discard(1.5)]);expect(log(r,"effect-fizzled")).toHaveLength(1);expect(p1(r).hand).toHaveLength(2);});
});
describe("return to hand",()=>{
  const bounce:EffectAction={type:"return-to-hand",cardType:"creature"};
  it("returns friendly creatures with their original identity",()=>{const r=resolve(board(),[bounce],target);expect(r.modules[0].creatures).toHaveLength(0);expect(p1(r).hand).toContainEqual({id:"ally",cardId:"ember-knight",owner:"player1"});});
  it("returns enemy creatures to their owner",()=>{const r=resolve(board(),[bounce],{targetCreatureId:"enemy"});expect(r.modules[3].creatures).toHaveLength(0);expect(p2(r).hand).toContainEqual({id:"enemy",cardId:"ember-knight",owner:"player2"});});
  it("returns support and disables protection",()=>{const r=resolve(board(),[{type:"return-to-hand",cardType:"support"}],{targetSupportId:"support"});expect(isModuleProtected(r.modules[3])).toBe(false);expect(p2(r).hand).toContainEqual({id:"support",cardId:"ancient-bastion",owner:"player2"});});
  it("does not treat returning as a draw or discard",()=>{const r=resolve(board(),[bounce],target);expect(gameplay(r,"onCardDrawn")).toHaveLength(0);expect(gameplay(r,"onCardDiscarded")).toHaveLength(0);expect(r.resolvedCards?.some(c=>c.id==="ally")).toBe(false);});
  it("fizzles for missing targets",()=>{const r=resolve(board(),[bounce]);expect(log(r,"effect-fizzled")).toHaveLength(1);});
});
describe("conditional resource chains",()=>{
  it("draw success enables a dependent buff",()=>{expect(resolve(board(),[draw(1),buff],target).modules[0].creatures[0].currentScore).toBe(5);});
  it("empty deck prevents a dependent buff",()=>{expect(resolve(board(0),[draw(1),buff],target).modules[0].creatures[0].currentScore).toBe(2);});
  it("partial discard counts as success",()=>{expect(resolve(board(3,1),[discard(2),buff],target).modules[0].creatures[0].currentScore).toBe(5);});
  it("empty hand prevents a dependent draw",()=>{const r=resolve(board(3,0),[discard(1),{...draw(2),requiresPreviousSuccess:true}]);expect(p1(r).deck).toHaveLength(3);});
  it("drawn cards are available to later discard actions",()=>{const g=board(3,0);const r=resolve(g,[draw(1),discard(1)]);expect(p1(r).discard).toEqual(p1(g).deck.slice(0,1));expect(p1(r).hand).toHaveLength(0);});
  it("does not mutate the input resources or board",()=>{const g=board();const before=JSON.stringify(g);resolve(g,[draw(2),discard(1),{type:"return-to-hand",cardType:"creature"}],target);expect(JSON.stringify(g)).toBe(before);});
});
describe("match resource integration",()=>{
  function matchWith(actions:EffectAction[]) {register(actions);const deck=[ID,"ember-knight","gale-wanderer"];return createMatch({decks:{player1:deck,player2:deck},deckRules:{deckSize:3,maxCopies:1,startingHandSize:3},random:()=>0});}
  it("does not discard the spell itself from hand during resolution",()=>{let m=matchWith([discard(3)]);const spell=m.players.player1.hand.find(c=>c.cardId===ID)!;m=playMatchCard(m,"player1",0,spell.id);m=passMatchAction(m,"player2");m=passMatchAction(m,"player1");expect(m.players.player1.discard).toHaveLength(3);expect(new Set(m.players.player1.discard.map(c=>c.id)).size).toBe(3);expect(log(m.game,"cards-discarded")[0].amount).toBe(2);expect(getPlayerCardCounts(m,"player1").total).toBe(3);});
  it("conserves a returned creature and permits replay at base score",()=>{let m=matchWith([{type:"return-to-hand",cardType:"creature"}]);const ally=m.players.player1.hand.find(c=>c.cardId==="ember-knight")!;const spell=m.players.player1.hand.find(c=>c.cardId===ID)!;m=playMatchCard(m,"player1",0,ally.id);m=passMatchAction(m,"player2");m=playMatchCard(m,"player1",0,spell.id,{targetCreatureId:ally.id});expect(m.players.player1.hand).toContainEqual(ally);expect(getPlayerCardCounts(m,"player1").total).toBe(3);m=passMatchAction(m,getMatchActor(m)!);m=playMatchCard(m,"player1",0,ally.id);expect(m.game.modules[0].creatures[0]).toMatchObject({id:ally.id,currentScore:5,revealed:false});expect(getPlayerCardCounts(m,"player1").total).toBe(3);});
});
