import { afterEach, describe, expect, it } from "vitest";
import { CARD_REGISTRY, createCreature, createSupport } from "./cards";
import { createGame, playCard, passAction } from "./engine";
import { resolveEffects } from "./effects";
import { createMatch, playMatchCard, passMatchAction, getMatchActor } from "./match";
import type { CardEffect, GameState, GameplayEvent, PlayerId } from "./types";
const registered = new Set<string>();
afterEach(() => { for (const id of registered) delete CARD_REGISTRY[id]; registered.clear(); });
function register(id: string, effects: CardEffect[], type: "creature" | "support" | "spell" = "creature") {
  registered.add(id);
  CARD_REGISTRY[id] = {id, name:id, element:"water", type, baseScore:type === "creature" ? 2 : 0, effects};
  return id;
}
const buff = {type:"increase-score", target:"source", amount:1} as const;
function listener(overrides: Partial<CardEffect> = {}): CardEffect {
  return {trigger:"onCardDrawn", relationship:"friendly", actions:[buff], ...overrides};
}
function add(g:GameState, id:string, module=0, revealed=true, instance=id) {
  g.modules[module].creatures.push({...createCreature(id,instance,g.modules[module].owner),revealed});
}
function event(player:PlayerId="player1", type:GameplayEvent["type"]="onCardDrawn"):GameplayEvent {
  return {type,player,round:1,turn:1,card:{id:"drawn",cardId:"ember-knight",owner:player}};
}
const score=(g:GameState,id:string)=>g.modules.flatMap(m=>m.creatures).find(c=>c.id===id)?.currentScore;
const activate=(g:GameState,...events:GameplayEvent[])=>resolveEffects(g,events,false);
const logs=(g:GameState)=>g.lastTurnEvents.filter(e=>e.type==="trigger-activated");
function resources(g:GameState,n=3) {
  g.resolutionResources={player1:{playerId:"player1",deck:Array.from({length:n},(_,i)=>({id:`d${i}`,cardId:"ember-knight",owner:"player1" as const})),hand:[],discard:[]},player2:{playerId:"player2",deck:[],hand:[],discard:[]}};
}
function cast(g:GameState,actions:CardEffect["actions"],targets:Parameters<typeof playCard>[5]={}) {
  const id=register("test-trigger-spell",[{trigger:"onReveal",actions}],"spell");
  return passAction(passAction(playCard(g,"player1",0,id,"spell",targets),"player2"),"player1");
}
describe("persistent listeners",()=>{
  it("activates once per friendly draw",()=>{const g=createGame();add(g,register("a",[listener()]));expect(score(activate(g,event(),event()),"a")).toBe(4);});
  it("ignores enemy draws for friendly listeners",()=>{const g=createGame();add(g,register("a",[listener()]));expect(score(activate(g,event("player2")),"a")).toBe(2);});
  it("matches enemy relationship",()=>{const g=createGame();add(g,register("a",[listener({relationship:"enemy"})]));expect(score(activate(g,event(),event("player2")),"a")).toBe(3);});
  it("matches any relationship",()=>{const g=createGame();add(g,register("a",[listener({relationship:"any"})]));expect(score(activate(g,event(),event("player2")),"a")).toBe(4);});
  it("ignores face-down listeners",()=>{const g=createGame();add(g,register("a",[listener()]),0,false);expect(logs(activate(g,event()))).toHaveLength(0);});
  it("matches self by instance identity",()=>{const g=createGame();add(g,register("a",[listener({trigger:"onCreatureMoved",relationship:"self"})]));const e=event("player1","onCreatureMoved");expect(score(activate(g,e,{...e,card:{id:"a",cardId:"a",owner:"player1"}}),"a")).toBe(3);});
  it("does not mutate the original board",()=>{const g=createGame();add(g,register("a",[listener()]));const before=JSON.stringify(g);activate(g,event());expect(JSON.stringify(g)).toBe(before);});
  it("does not redispatch historical events",()=>{const g=createGame();add(g,register("a",[listener()]));const r=activate(g,event());expect(score(activate(r),"a")).toBe(3);});
});
describe("ordering and limits",()=>{
  it("sorts listeners by timing for one event",()=>{const g=createGame();add(g,register("a",[listener({timing:"delayed"})]));add(g,register("b",[listener({timing:"priority"})]));add(g,register("c",[listener()]));expect(logs(activate(g,event())).map(e=>e.sourceCardId)).toEqual(["b","c","a"]);});
  it("enforces limits across resolution calls",()=>{const g=createGame();add(g,register("a",[listener({maxTriggersPerTurn:1})]));expect(score(activate(activate(g,event()),event()),"a")).toBe(3);});
  it("tracks limits separately per instance",()=>{const g=createGame();const id=register("a",[listener({maxTriggersPerTurn:1})]);add(g,id);add(g,id,1,true,"b");const r=activate(g,event(),event());expect([score(r,"a"),score(r,"b")]).toEqual([3,3]);});
  it("tracks limits separately per effect",()=>{const g=createGame();add(g,register("a",[listener({maxTriggersPerTurn:1}),listener({maxTriggersPerTurn:1})]));expect(score(activate(g,event(),event()),"a")).toBe(4);});
  it("skips a queued listener removed by an earlier listener",()=>{const g=createGame();add(g,register("a",[listener({timing:"priority",actions:[{type:"destroy-creature",target:"enemy-in-opposing-module"}]})]));add(g,register("b",[listener({relationship:"any"})]),3);const r=activate(g,event());expect(score(r,"b")).toBeUndefined();expect(logs(r).map(e=>e.sourceCardId)).toEqual(["a"]);});
});
describe("dynamic targets and real events",()=>{
  it("buffs all friendly creatures in a support's module",()=>{const g=createGame();const id=register("s",[listener({actions:[{type:"increase-score",target:"friendly-in-source-module",amount:1}]})],"support");g.modules[0].supports=[{...createSupport(id,id,"player1"),revealed:true}];add(g,"ember-knight",0,true,"a");add(g,"ember-knight",0,true,"b");add(g,"ember-knight",1,true,"c");const r=activate(g,event());expect([score(r,"a"),score(r,"b"),score(r,"c")]).toEqual([6,6,5]);});
  it("reduces all opposing module creatures",()=>{const g=createGame();add(g,register("a",[listener({actions:[{type:"reduce-score",target:"enemy-in-opposing-module",amount:1}]})]));add(g,"ember-knight",3,true,"b");add(g,"ember-knight",3,true,"c");add(g,"ember-knight",4,true,"d");const r=activate(g,event());expect([score(r,"b"),score(r,"c"),score(r,"d")]).toEqual([4,4,5]);});
  it("targets the creature associated with an event",()=>{const g=createGame();add(g,register("a",[listener({trigger:"onCreatureMoved",actions:[{...buff,target:"event-card"}]})]));add(g,"ember-knight",1,true,"b");const r=activate(g,{...event("player1","onCreatureMoved"),card:{id:"b",cardId:"ember-knight",owner:"player1"}});expect(score(r,"b")).toBe(6);});
  it("reacts to actual spell draws",()=>{const g=createGame();resources(g);add(g,register("a",[listener()]));expect(score(cast(g,[{type:"draw-cards",amount:2}]),"a")).toBe(4);});
  it("does not react to empty deck draws",()=>{const g=createGame();resources(g,0);add(g,register("a",[listener()]));expect(score(cast(g,[{type:"draw-cards",amount:2}]),"a")).toBe(2);});
  it("reacts to actual sacrifice",()=>{const g=createGame();add(g,register("a",[listener({trigger:"onCreatureSacrificed"})]));add(g,"ember-knight",0,true,"b");expect(score(cast(g,[{type:"sacrifice-creature"}],{targetCreatureId:"b"}),"a")).toBe(3);});
  it("reacts to actual movement",()=>{const g=createGame();add(g,register("a",[listener({trigger:"onCreatureMoved",relationship:"self"})]));expect(score(cast(g,[{type:"move-creature"}],{targetCreatureId:"a",destinationModuleId:1}),"a")).toBe(3);});
  it("reacts to turn end",()=>{const g=createGame();add(g,register("a",[listener({trigger:"onTurnEnd",relationship:"any"})]));expect(score(cast(g,[]),"a")).toBe(3);});
  it("chains draw triggers until the deck is exhausted",()=>{const g=createGame();resources(g);add(g,register("a",[listener({actions:[buff,{type:"draw-cards",amount:1}]})]));const r=activate(g,event());expect(score(r,"a")).toBe(6);expect(r.resolutionResources!.player1.deck).toHaveLength(0);});
});
describe("match turn integration",()=>{
  it("automatically triggers on turn draws and resets limits next turn",()=>{const id=register("a",[listener({maxTriggersPerTurn:1})]);const deck=[id,"ember-knight","gale-wanderer","stone-warden"];let m=createMatch({decks:{player1:deck,player2:deck},deckRules:{deckSize:4,maxCopies:1,startingHandSize:2},random:()=>0.99});const actor=getMatchActor(m)!;const card=m.players[actor].hand.find(c=>c.cardId===id)!;m=playMatchCard(m,actor,actor==="player1"?0:3,card.id);for(let i=0;i<2;i++)m=passMatchAction(m,getMatchActor(m)!);expect(score(m.game,card.id)).toBe(3);for(let i=0;i<3;i++)m=passMatchAction(m,getMatchActor(m)!);expect(score(m.game,card.id)).toBe(4);});
});
